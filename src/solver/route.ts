import {
  add,
  angleOf,
  arcStraightArc,
  at,
  biarc,
  curveToolStrokes,
  fillet,
  filletLimit,
  magnitude,
  normal,
  returnBulb,
  sampleLane,
  scale,
  straight,
  subtract,
  tangent,
  withinBounds,
  wrap,
} from "./geometry.ts";
import type { Piece, Pose } from "./geometry.ts";
import { fullSpeedRadius, speedLimits, traverse } from "./speed.ts";

type Family =
  "straight" | "fillet" | "biarc" | "arc-straight-arc" | "waypoint-biarcs" | "return-bulb";
export type Candidate = {
  family: Family;
  length: number;
  minimumLimit: number;
  pieces: Piece[];
  metrics: ReturnType<typeof traverse>;
};
type RouteOptions = {
  cruise: number;
  radius: number;
  approach: number;
  departure: number;
  maxLength: number;
  bounds?: number[];
  monotone: boolean;
};

const LENGTH_EPSILON = 1e-7;
const MIN_STRAIGHT_STROKE = 0.5;
const MIN_CURVED_STROKE = 3.4;

export function* findRoute(start: Pose, end: Pose, options: RouteOptions) {
  const { cruise, radius, bounds, approach, departure, maxLength, monotone } =
    options;
  const chord = subtract(end, start);
  const distance = magnitude(chord);
  const direction = angleOf(chord);
  const fastest = new Map<Family, Candidate>();
  let shortest: Candidate | undefined;
  let cruising: Candidate | undefined;
  let evaluated = 0;
  const result = () => ({
    evaluated,
    shortest,
    cruising,
    candidates: [...fastest.values()].sort(
      (a, b) =>
        a.metrics.corridorSeconds - b.metrics.corridorSeconds ||
        a.length - b.length,
    ),
  });

  const consider = (family: Family, pieces: Piece[]) => {
    pieces = pieces.filter((piece) => piece.length > LENGTH_EPSILON);
    const last = pieces.at(-1);
    if (!last) return Infinity;
    const finish = at(last, last.length);
    if (
      magnitude(subtract(finish, end)) > Math.max(1e-6, 1e-9 * distance) ||
      Math.abs(wrap(finish.heading - end.heading)) > 1e-6
    )
      return Infinity;
    if (
      monotone &&
      pieces.some((piece) => piece.curvature > 1e-9) &&
      pieces.some((piece) => piece.curvature < -1e-9)
    )
      return Infinity;
    if (
      pieces.some(
        (piece) =>
          Math.abs(piece.curvature) > 1 / radius + 1e-9 ||
          (bounds && !withinBounds(piece, bounds)),
      )
    )
      return Infinity;
    const idealLength = pieces.reduce((sum, piece) => sum + piece.length, 0);
    if (
      !Number.isFinite(idealLength) ||
      idealLength > maxLength + LENGTH_EPSILON
    )
      return Infinity;

    if (
      curveToolStrokes(pieces).some(
        ({ length, curvature }) =>
          length + LENGTH_EPSILON <
          (curvature === 0 ? MIN_STRAIGHT_STROKE : MIN_CURVED_STROKE),
      )
    )
      return Infinity;

    const lane = sampleLane(pieces);
    const lowerBound = (approach + lane.length + departure) / cruise;
    const best = fastest.get(family);
    if (
      best &&
      lowerBound > best.metrics.corridorSeconds + LENGTH_EPSILON &&
      shortest &&
      lane.length >= shortest.length &&
      cruising &&
      lane.length >= cruising.length
    )
      return Infinity;
    const limits = speedLimits(lane, cruise);
    const metrics = traverse(lane.length, limits, cruise, approach, departure);
    evaluated++;
    const candidate = {
      family,
      length: lane.length,
      minimumLimit: Math.min(...limits),
      pieces,
      metrics,
    };
    if (!shortest || lane.length < shortest.length - LENGTH_EPSILON)
      shortest = candidate;
    if (
      candidate.minimumLimit === cruise &&
      (!cruising || lane.length < cruising.length - LENGTH_EPSILON)
    )
      cruising = candidate;
    if (
      !best ||
      metrics.corridorSeconds < best.metrics.corridorSeconds - LENGTH_EPSILON ||
      (Math.abs(metrics.corridorSeconds - best.metrics.corridorSeconds) <=
        LENGTH_EPSILON &&
        lane.length < best.length)
    ) {
      fastest.set(family, candidate);
    }
    return metrics.corridorSeconds;
  };

  if (
    Math.abs(wrap(start.heading - direction)) < 1e-8 &&
    Math.abs(wrap(end.heading - direction)) < 1e-8
  ) {
    yield;
    consider("straight", [straight(start, distance)]);
    if (fastest.size > 0) return result();
  }

  yield;
  consider("biarc", biarc(start, end));
  const capRadius = fullSpeedRadius(cruise);
  const maxFilletRadius = filletLimit(start, end);
  if (maxFilletRadius >= radius - LENGTH_EPSILON) {
    for (let i = 0; i <= 80; i++) {
      yield;
      consider(
        "fillet",
        fillet(
          start,
          end,
          radius + ((Math.max(radius, maxFilletRadius) - radius) * i) / 80,
        ),
      );
    }
    if (capRadius > radius && capRadius < maxFilletRadius) {
      yield;
      consider("fillet", fillet(start, end, capRadius));
    }
  }

  const upperRadius = Math.max(
    radius,
    Math.min(2000, Math.max(2 * distance, capRadius)),
  );
  const radii = new Set([radius, upperRadius]);
  if (capRadius >= radius && capRadius <= upperRadius) radii.add(capRadius);
  if (maxFilletRadius >= radius && maxFilletRadius <= upperRadius)
    radii.add(maxFilletRadius);
  for (let i = 1; i < 24; i++)
    radii.add(radius * (upperRadius / radius) ** (i / 24));

  for (const turnRadius of radii) {
    consider("return-bulb", returnBulb(start, end, turnRadius));
  }

  for (const firstSign of [-1, 1]) {
    for (const lastSign of [-1, 1]) {
      let best = { time: Infinity, first: radius, last: radius };
      const score = (first: number, last: number) => {
        const time = consider(
          "arc-straight-arc",
          arcStraightArc(start, end, [firstSign / first, lastSign / last]),
        );
        if (time < best.time) best = { time, first, last };
      };
      for (const first of radii) {
        for (const last of radii) {
          yield;
          score(first, last);
        }
      }
      for (
        let spacing = Math.log(upperRadius / radius) / 24;
        spacing > 0.001;
        spacing /= 2
      ) {
        const center = best;
        if (!Number.isFinite(center.time)) break;
        for (const a of [-1, 0, 1])
          for (const b of [-1, 0, 1]) {
            yield;
            score(
              Math.max(
                radius,
                Math.min(upperRadius, center.first * Math.exp(a * spacing)),
              ),
              Math.max(
                radius,
                Math.min(upperRadius, center.last * Math.exp(b * spacing)),
              ),
            );
          }
      }
    }
  }

  const axis = tangent(direction);
  const lateral = normal(direction);
  const span = Math.max(distance, 2 * radius);
  let best = { time: Infinity, along: 0, across: 0, angle: 0 };
  const scoreWaypoint = (along: number, across: number, angle: number) => {
    const point = add(
      start,
      add(
        scale(axis, distance / 2 + along * span),
        scale(lateral, across * span),
      ),
    );
    const waypoint = { ...point, heading: direction + angle };
    const first = biarc(start, waypoint);
    const last = biarc(waypoint, end);
    if (!first.length || !last.length) return;
    const time = consider("waypoint-biarcs", [...first, ...last]);
    if (time < best.time) best = { time, along, across, angle };
  };
  for (let along = -4; along <= 4; along++) {
    for (let across = -4; across <= 4; across++) {
      for (let angle = 0; angle < 16; angle++) {
        yield;
        scoreWaypoint(along / 4, across / 4, (angle * Math.PI) / 8);
      }
    }
  }
  for (
    let spacing = 0.125;
    spacing >= 1 / 512 && Number.isFinite(best.time);
    spacing /= 2
  ) {
    const center = best;
    for (const a of [-1, 0, 1])
      for (const b of [-1, 0, 1])
        for (const c of [-1, 0, 1]) {
          yield;
          scoreWaypoint(
            center.along + a * spacing,
            center.across + b * spacing,
            center.angle + c * Math.PI * spacing,
          );
        }
  }

  return result();
}
