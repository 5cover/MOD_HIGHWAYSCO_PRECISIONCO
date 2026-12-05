export type Point = { x: number; y: number };
export type Pose = Point & { heading: number };
export type Piece = { start: Pose; length: number; curvature: number };

export const TAU = 2 * Math.PI;
const EPSILON = 1e-8;
const positiveAngle = (angle: number) => ((angle % TAU) + TAU) % TAU;

export const add = (a: Point, b: Point): Point => ({
  x: a.x + b.x,
  y: a.y + b.y,
});
export const subtract = (a: Point, b: Point): Point => ({
  x: a.x - b.x,
  y: a.y - b.y,
});
export const scale = (p: Point, factor: number): Point => ({
  x: p.x * factor,
  y: p.y * factor,
});
export const dot = (a: Point, b: Point) => a.x * b.x + a.y * b.y;
const cross = (a: Point, b: Point) => a.x * b.y - a.y * b.x;
export const magnitude = (p: Point) => Math.hypot(p.x, p.y);
export const tangent = (heading: number): Point => ({
  x: Math.cos(heading),
  y: Math.sin(heading),
});
export const normal = (heading: number) => tangent(heading + Math.PI / 2);
export const angleOf = (p: Point) => Math.atan2(p.y, p.x);
export const wrap = (angle: number) =>
  Math.atan2(Math.sin(angle), Math.cos(angle));

export function at(piece: Piece, station: number): Pose {
  const turn = piece.curvature * station;
  const half = turn / 2;
  const chord =
    station * (Math.abs(half) < EPSILON ? 1 : Math.sin(half) / half);
  return {
    ...add(piece.start, scale(tangent(piece.start.heading + half), chord)),
    heading: piece.start.heading + turn,
  };
}

export function curveToolStrokes(pieces: Piece[]): Piece[] {
  const merged: Piece[] = [];
  for (const piece of pieces) {
    const previous = merged.at(-1);
    if (
      previous &&
      Math.abs((previous.curvature - piece.curvature) * piece.length) < 1e-8
    ) {
      previous.length += piece.length;
    } else {
      merged.push({ ...piece });
    }
  }
  return merged.flatMap((piece) => {
    const sweep = Math.abs(piece.curvature * piece.length);
    const count = Math.max(1, Math.ceil(sweep / (Math.PI / 2) - 1e-9));
    const length = piece.length / count;
    return Array.from({ length: count }, (_, index) => ({
      start: at(piece, index * length),
      length,
      curvature: sweep < 1e-8 ? 0 : piece.curvature,
    }));
  });
}

export function straight(start: Pose, length: number): Piece {
  return { start, length, curvature: 0 };
}

// Flare outward before reversing when a semicircle cannot fit between the ports.
export function returnBulb(start: Pose, end: Pose, radius: number): Piece[] {
  const chord = subtract(end, start);
  const width = dot(chord, normal(start.heading));
  if (Math.abs(dot(chord, tangent(start.heading))) > EPSILON || Math.abs(wrap(end.heading - start.heading - Math.PI)) > EPSILON || !width || Math.abs(width) > 2 * radius) return [];
  const flare = Math.acos((2 * radius + Math.abs(width)) / (4 * radius));
  const turn = Math.sign(width) / radius;
  const first = { start, curvature: -turn, length: radius * flare };
  const middle = { start: at(first, first.length), curvature: turn, length: radius * (Math.PI + 2 * flare) };
  return [first, middle, { start: at(middle, middle.length), curvature: -turn, length: first.length }];
}

function arcTo(start: Pose, end: Point): Piece {
  const chord = subtract(end, start);
  const distance = magnitude(chord);
  const half = wrap(angleOf(chord) - start.heading);
  const curvature = (2 * Math.sin(half)) / distance;
  const length = Math.abs(half) < EPSILON ? distance : (2 * half) / curvature;
  return { start, length, curvature };
}

export function biarc(start: Pose, end: Pose): Piece[] {
  const chord = subtract(end, start);
  const first = tangent(start.heading);
  const last = tangent(end.heading);
  const a = dot(chord, add(first, last));
  const distance = magnitude(chord);
  if (distance < EPSILON) return [];
  const c = 2 * (1 - dot(first, last));
  const denominator =
    a + Math.sqrt(Math.max(0, a * a + c * distance * distance));
  const d =
    denominator > EPSILON ? (distance * distance) / denominator : distance / 2;
  const join = scale(
    add(add(start, end), scale(subtract(first, last), d)),
    0.5,
  );
  if (
    magnitude(subtract(start, join)) < EPSILON ||
    magnitude(subtract(end, join)) < EPSILON
  )
    return [];
  const head = arcTo(start, join);
  const tail = arcTo(at(head, head.length), end);
  if (
    Math.max(
      Math.abs(head.curvature * head.length),
      Math.abs(tail.curvature * tail.length),
    ) >
      1.5 * Math.PI ||
    head.length + tail.length > 4 * distance
  )
    return [];
  return [head, tail];
}

export function filletLimit(start: Pose, end: Pose): number {
  const turn = wrap(end.heading - start.heading);
  const sine = Math.sin(turn);
  if (Math.abs(sine) < EPSILON) return 0;
  const chord = subtract(end, start);
  const before = cross(chord, tangent(end.heading)) / sine;
  const after = cross(tangent(start.heading), chord) / sine;
  return Math.min(before, after) / Math.tan(Math.abs(turn) / 2);
}

export function fillet(start: Pose, end: Pose, radius: number): Piece[] {
  const turn = wrap(end.heading - start.heading);
  const chord = subtract(end, start);
  const sine = Math.sin(turn);
  const cut = radius * Math.tan(Math.abs(turn) / 2);
  const before = Math.max(0, cross(chord, tangent(end.heading)) / sine - cut);
  const after = Math.max(0, cross(tangent(start.heading), chord) / sine - cut);
  const arc = {
    start: at(straight(start, before), before),
    length: radius * Math.abs(turn),
    curvature: Math.sign(turn) / radius,
  };
  return [straight(start, before), arc, straight(at(arc, arc.length), after)];
}

export function arcStraightArc(
  start: Pose,
  end: Pose,
  curvatures: [number, number],
): Piece[] {
  const [first, second] = curvatures;
  const centers = subtract(
    add(end, scale(normal(end.heading), 1 / second)),
    add(start, scale(normal(start.heading), 1 / first)),
  );
  const distance = magnitude(centers);
  const offset = 1 / second - 1 / first;
  if (distance < EPSILON || Math.abs(offset) > distance + EPSILON) return [];
  const heading =
    angleOf(centers) - Math.asin(Math.max(-1, Math.min(1, offset / distance)));
  const sweep = (from: number, to: number, curvature: number) => {
    const delta = wrap(to - from);
    return Math.abs(delta) < EPSILON
      ? 0
      : positiveAngle(delta * Math.sign(curvature));
  };
  const firstArc = {
    start,
    length: sweep(start.heading, heading, first) / Math.abs(first),
    curvature: first,
  };
  const line = straight(
    at(firstArc, firstArc.length),
    Math.sqrt(Math.max(0, distance * distance - offset * offset)),
  );
  const lastArc = {
    start: at(line, line.length),
    length: sweep(heading, end.heading, second) / Math.abs(second),
    curvature: second,
  };
  return [firstArc, line, lastArc];
}

export function sampleLane(pieces: Piece[]) {
  const length = pieces.reduce((sum, piece) => sum + piece.length, 0);
  const count = Math.ceil(length / 0.75);
  const stations = [0];
  const headings: number[] = [];
  const points = [pieces[0].start];
  let index = 0;
  let pieceStart = 0;
  for (let i = 1; i <= count; i++) {
    const station = (i * length) / count;
    while (
      index < pieces.length - 1 &&
      station > pieceStart + pieces[index].length
    ) {
      pieceStart += pieces[index].length;
      index++;
    }
    const point = at(pieces[index], station - pieceStart);
    const chord = subtract(point, points[i - 1]);
    points.push(point);
    stations.push(stations[i - 1] + magnitude(chord));
    headings.push(angleOf(chord));
  }
  return { length: stations[count], stations, headings, points };
}

export function withinBounds(piece: Piece, bounds: number[]): boolean {
  const [minX, minY, maxX, maxY] = bounds;
  const contains = ({ x, y }: Point) =>
    x >= minX - EPSILON &&
    x <= maxX + EPSILON &&
    y >= minY - EPSILON &&
    y <= maxY + EPSILON;
  if (!contains(piece.start) || !contains(at(piece, piece.length)))
    return false;
  if (Math.abs(piece.curvature) < EPSILON) return true;
  return [0, Math.PI / 2, Math.PI, 1.5 * Math.PI].every((heading) => {
    const turn = positiveAngle(
      (heading - piece.start.heading) * Math.sign(piece.curvature),
    );
    const station = turn / Math.abs(piece.curvature);
    return station >= piece.length || contains(at(piece, station));
  });
}
