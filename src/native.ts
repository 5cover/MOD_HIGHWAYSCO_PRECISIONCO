import { at, curveToolStrokes, sampleLane } from "./solver/geometry.ts";
import type { Pose } from "./solver/geometry.ts";
import type { Candidate } from "./solver/route.ts";
import { BIN_METERS } from "./solver/speed.ts";

type End = "start" | "end";
type RoadClass = "street" | "avenue" | "highway";
type Point = { x: number; y: number; z: number };
type RoadSpec = { cls: RoadClass; lanes: number; oneWay: boolean; speed: number; trees?: boolean };
type EndJoin = { onto: number; at: number; on: { end?: End; dir?: number; lane: number }; dir: number };
type Join = { stroke: number; end: End; onto: number; at: number; on: { end?: End; dir?: number; lane?: number } };
type Section = { fwd: number; back: number; shift?: number; median?: number };
type Stroke = { cls: RoadClass; sections: Section[]; points: (Point & { dir?: number; held?: boolean })[] };
type RoadMap = { strokes: Map<number, Stroke>; joins: Join[]; nextId: number };
type Polyline = { pts: Float64Array; cum: Float64Array; zs: Float64Array; length: number };
type Read = { length: number; oneWay: boolean; line: Polyline; arcs: { s: number; len: number; k: number }[] };
type Link = {
  id: number;
  dir: number;
  kind: string;
  succ: number[];
  poly: Polyline;
  speed: number;
  bends?: Float64Array;
};
type LanePiece = { host: number; s0: number; s1: number; fwd: number[]; back: number[] };
type Network = {
  links: Link[];
  crossings: unknown[];
  road: {
    lanePieces: Map<number, LanePiece[]>;
    linksOfLane: Map<number, number[]>;
    graph: { lanes: { off: number }[] };
  };
};
type Snap = Point & { kind: string; addLane?: unknown; portCands?: { x: number; y: number; sel: boolean }[]; anchor?: { joinsAt?: End; join?: Omit<EndJoin, "dir"> } };
type ResolvedEnd = Point & { tx: number; ty: number; flow: string; kind: string };
type Gesture = {
  kind: "draw";
  cls: RoadClass;
  points: (Point & { dir: number })[];
  sections: Section[];
  start: EndJoin;
  end: EndJoin;
  flags?: { trees: true };
};
type Answer = {
  own?: unknown;
  why: string | null;
  price: number;
  result: { map: RoadMap; drawn?: { stroke: number; from: number; to: number }; reads(): Map<number, Read> | null };
};

export type Engine = {
  map: RoadMap;
  rt: Network;
  reads: Map<number, Read>;
  campaign: { allowsTool(tool: "road"): boolean } | null;
  pending: { any: boolean };
  modActivePointerTool: { key: string } | null;
  netAge: number;
  connectTool: {
    from: unknown;
    spec(): RoadSpec;
    snapped(x: number, y: number): Snap;
    endsAt(snap: Snap): ResolvedEnd[];
  };
  aimed: { tried: { gesture: unknown } } | null;
  drawZ(): number;
  answerAt(): string;
  whyNotPick(spec: RoadSpec): string | null;
  groundShot(): unknown;
  cancelActiveTool(): void;
  tryEdit(gesture: Gesture, mode: "release"): Answer;
  settle(answer: Answer): void;
  releaseCompile(map: RoadMap): Network;
  commitEdit(gesture: Gesture): unknown;
};

export type Endpoint = Pose & { z: number; join: EndJoin };
export type Pair = {
  start: Endpoint;
  end: Endpoint;
  spec: RoadSpec;
  revision: Revision;
};
export type Accepted = {
  gesture: Gesture;
  guide: Point[];
  price: number;
  length: number;
  speed: number;
};
type Revision = { map: RoadMap; answerAt: string; age: number; ground: string };

const GROUND_EPSILON = 0.001;
const FIT_TOLERANCE = 0.20;
const ROAD_CLASSES = ["street", "avenue", "highway"];
export const NATIVE_MIN_RADIUS = 4;
export const MAX_LENGTH = 1000;

export function engineMismatch(value: unknown): string | undefined {
  if (!value || typeof value !== "object") {
    return `internals.getEngine() returned ${value === null ? "null" : "a value of type " + typeof value}, not an engine object.`;
  }
  const engine = value as Engine;
  const problems = [];
  for (const method of ["drawZ", "answerAt", "whyNotPick", "groundShot", "cancelActiveTool", "tryEdit", "settle", "releaseCompile", "commitEdit"] as const) {
    if (typeof engine[method] !== "function") problems.push(`engine.${method} is not a function`);
  }
  for (const method of ["spec", "snapped", "endsAt"] as const) {
    if (typeof engine.connectTool?.[method] !== "function") problems.push(`engine.connectTool.${method} is not a function`);
  }
  if (!(engine.map?.strokes instanceof Map)) problems.push("engine.map.strokes is not a Map");
  if (!(engine.reads instanceof Map)) problems.push("engine.reads is not a Map");
  if (typeof engine.pending?.any !== "boolean") problems.push("engine.pending.any is not a boolean");
  if (!("modActivePointerTool" in engine)) problems.push("engine.modActivePointerTool is missing");
  if (!("aimed" in engine)) problems.push("engine.aimed is missing");
  if (!Number.isFinite(engine.netAge)) problems.push("engine.netAge is not a finite number");
  if (problems.length) return `Native engine checks failed: ${problems.join("; ")}.`;
}

function serialized(value: unknown): string {
  return JSON.stringify(value, (_, item) => item instanceof Map ? Array.from(item) : item instanceof Set ? Array.from(item) : item);
}

export function revision(engine: Engine): Revision {
  return { map: engine.map, answerAt: engine.answerAt(), age: engine.netAge, ground: serialized(engine.groundShot()) };
}

export function isCurrent(engine: Engine, captured: Revision, spec: RoadSpec): boolean {
  return engine.map === captured.map && engine.answerAt() === captured.answerAt && engine.netAge === captured.age && serialized(selectedSpec(engine)) === serialized(spec) && serialized(engine.groundShot()) === captured.ground;
}

export function selectedSpec(engine: Engine): RoadSpec | null {
  const spec = engine.connectTool.spec();
  return ROAD_CLASSES.includes(spec.cls) && spec.oneWay && spec.lanes === 1 && Number.isFinite(spec.speed) && spec.speed > 0 && Math.abs(engine.drawZ()) <= GROUND_EPSILON && (!engine.campaign || engine.whyNotPick(spec) === null) ? { ...spec } : null;
}

function laneSpans(rt: Network) {
  return rt.links.flatMap(link => {
    const pieces = rt.road.lanePieces.get(link.id);
    if (!pieces?.length) return [];
    const first = pieces[0];
    const last = pieces[pieces.length - 1];
    const keys = link.dir === 1 ? first.fwd : first.back;
    const key = keys.find(key => rt.road.linksOfLane.get(key)?.includes(link.id));
    if (key === undefined) return [];
    return [{ link, host: first.host, off: rt.road.graph.lanes[key].off, s0: Math.min(first.s0, last.s0), s1: Math.max(first.s1, last.s1) }];
  });
}

export function snapEnd(engine: Engine, x: number, y: number, end: End) {
  const missing = "Click a lane-end point on a road.";
  if (!Number.isFinite(x) || !Number.isFinite(y) || engine.connectTool.from) return { reason: missing };
  const snap = engine.connectTool.snapped(x, y);
  const join = snap.anchor?.join;
  if (snap.kind !== "end" || snap.addLane || !join || !Number.isInteger(join.on.lane)) return { reason: missing };
  const hints = (snap.portCands ?? [snap]).map(port => ({ x: port.x, y: port.y, z: snap.z }));
  const resolved = engine.connectTool.endsAt(snap).find(pose => (pose.kind === "continue" || pose.kind === "lane") && pose.flow === (end === "start" ? "out" : "in"));
  if (!resolved) return { hints, reason: end === "start" ? "Traffic enters this lane. Pick a lane traffic leaves." : "Traffic leaves this lane. Pick a lane traffic enters." };
  if (Math.abs(resolved.z) > GROUND_EPSILON) return { hints, reason: "Pick a ground-level lane end." };
  const travel = end === "start" ? 1 : -1;
  const heading = Math.atan2(travel * resolved.ty, travel * resolved.tx);
  return { hints, endpoint: { x: resolved.x, y: resolved.y, z: resolved.z, heading, join: { ...join, on: { ...join.on }, dir: heading } } };
}

function pointAt(poly: Polyline, station: number): Point {
  let low = 0;
  let high = poly.cum.length - 1;
  while (high - low > 1) {
    const mid = Math.floor((high + low) / 2);
    if (poly.cum[mid] <= station) low = mid;
    else high = mid;
  }
  const span = poly.cum[high] - poly.cum[low];
  const fraction = span > 0 ? Math.max(0, Math.min(1, (station - poly.cum[low]) / span)) : 0;
  const lerp = (a: number, b: number) => a + fraction * (b - a);
  return { x: lerp(poly.pts[2 * low], poly.pts[2 * high]), y: lerp(poly.pts[2 * low + 1], poly.pts[2 * high + 1]), z: lerp(poly.zs[low], poly.zs[high]) };
}

function matches(actual: Point, expected: { x: number; y: number; z?: number }): boolean {
  return Math.hypot(actual.x - expected.x, actual.y - expected.y) <= FIT_TOLERANCE && Math.abs(actual.z - (expected.z ?? 0)) <= GROUND_EPSILON;
}

function preservesHost(lane: Polyline, host: Polyline, from: number, to: number): boolean {
  return Math.abs(to - from - host.length) <= FIT_TOLERANCE && host.cum.every((station, i) => matches(pointAt(lane, from + (to - from) * station / host.length), { x: host.pts[2 * i], y: host.pts[2 * i + 1], z: host.zs[i] }));
}

export function evaluate(engine: Engine, pair: Pair, candidate: Candidate, minimumRadius: number, requireCruise: boolean): Accepted | string {
  const parts = curveToolStrokes(candidate.pieces);
  const gesture: Gesture = {
    kind: "draw",
    cls: pair.spec.cls,
    points: parts.slice(0, -1).map(part => {
      const { x, y, heading } = at(part, part.length);
      return { x, y, z: 0, dir: heading };
    }),
    sections: [{ fwd: 1, back: 0 }],
    start: pair.start.join,
    end: pair.end.join,
    ...(pair.spec.trees ? { flags: { trees: true } } : {}),
  };
  return inspectGesture(engine, pair, candidate, minimumRadius, requireCruise, gesture);
}

function inspectGesture(engine: Engine, pair: Pair, candidate: Candidate, minimumRadius: number, requireCruise: boolean, gesture: Gesture): Accepted | string {
  const answer = engine.tryEdit(gesture, "release");
  engine.settle(answer);
  if (answer.own || answer.why !== null || !Number.isFinite(answer.price)) return answer.why ?? "The native check did not settle.";
  const { map, drawn } = answer.result;
  if (!drawn || map === engine.map) return "The game did not produce a detached road.";
  const { strokes, joins, nextId: _nextId, ...other } = map;
  const { strokes: liveStrokes, joins: liveJoins, nextId: _liveNextId, ...liveOther } = engine.map;
  const a = pair.start.join.onto;
  const b = pair.end.join.onto;
  const merged = new Set([a, b].filter(id => id === drawn.stroke || !strokes.has(id)));
  if (strokes.size !== liveStrokes.size + 1 - merged.size || serialized(other) !== serialized(liveOther) || [...liveStrokes].some(([id, road]) => id !== a && id !== b && (id === drawn.stroke || serialized(strokes.get(id)) !== serialized(road)))) {
    return "This draft changes more than the two ends.";
  }

  const reads = answer.result.reads();
  const read = reads?.get(drawn.stroke);
  const stroke = strokes.get(drawn.stroke);
  if (!reads || !read || stroke?.cls !== pair.spec.cls) return "The game did not form a road of the selected class.";
  const compiled = engine.releaseCompile(map);
  const spans = laneSpans(compiled);
  const drawnSpans = spans.filter(span => span.host === drawn.stroke && span.s1 > drawn.from + FIT_TOLERANCE && span.s0 < drawn.to - FIT_TOLERANCE);
  if (drawnSpans.length !== 1) return "The game split the proposed lane into multiple sections, or did not compile it.";
  if (compiled.crossings.length !== engine.rt.crossings.length) return "The draft changes the number of road crossings.";
  const lane = drawnSpans[0];
  if (lane.link.dir !== 1 || lane.off !== 0) return "The fitted lane has the wrong direction or offset.";

  const attachments = new Set<Join>();
  const transitions: Link[] = [];
  const endpointMovements = new Set<Link>();
  for (const [end, endpoint] of [["start", pair.start], ["end", pair.end]] as const) {
    const anchor = endpoint.join;
    const original = engine.reads.get(anchor.onto);
    const originalStroke = liveStrokes.get(anchor.onto);
    if (!original || !originalStroke) return "An existing approach is missing.";
    if (merged.has(anchor.onto)) {
      const from = end === "start" ? 0 : drawn.to;
      const to = end === "start" ? drawn.from : read.length;
      if (originalStroke.cls !== stroke.cls || !preservesHost(read.line, original.line, from, to)) return "The draft changes an existing approach.";
      continue;
    }
    // A native end join can pin the host control without changing its alignment.
    const changed = strokes.get(anchor.onto);
    const ends = [pair.start, pair.end].filter(port => port.join.onto === anchor.onto).map(port => port.join.on.end);
    const points = originalStroke.points.map((point, index) => {
      const selected = (index === 0 && ends.includes("start")) || (index === originalStroke.points.length - 1 && ends.includes("end"));
      return selected && changed?.points[index]?.held ? { ...point, held: true } : point;
    });
    const host = reads.get(anchor.onto);
    if (serialized(changed) !== serialized({ ...originalStroke, points }) || !host || !preservesHost(host.line, original.line, 0, host.length)) return "The draft changes an existing approach.";
    const attachment = joins.find(join => join.stroke === drawn.stroke && join.end === end && join.onto === anchor.onto && join.on.end === anchor.on.end && join.on.dir === anchor.on.dir && join.on.lane === anchor.on.lane && Math.abs(join.at - anchor.at) <= FIT_TOLERANCE);
    const forward = (anchor.on.end === "end") === (end === "start");
    const dir = anchor.on.dir ?? (forward ? 1 : -1);
    const center = pointAt(host.line, anchor.at);
    const off = dir * ((endpoint.x - center.x) * Math.sin(endpoint.heading) - (endpoint.y - center.y) * Math.cos(endpoint.heading));
    let connector: Link | undefined;
    for (const span of spans) {
      if (span.host !== anchor.onto || span.link.dir !== dir) continue;
      const [from, to] = end === "start" ? [span.link, lane.link] : [lane.link, span.link];
      for (const id of from.succ) {
        const movement = compiled.links[id];
        if (movement.kind !== "conn" || !movement.succ.includes(to.id)) continue;
        endpointMovements.add(movement);
        if (Math.abs(span.off - off) < FIT_TOLERANCE) connector = movement;
      }
    }
    if (!attachment || !connector) return "The draft does not connect both ends in the direction of travel.";
    attachments.add(attachment);
    transitions.push(connector);
  }
  const mappedHost = (id: number) => merged.has(id) ? drawn.stroke : id;
  const stationOffset = (id: number) => merged.has(id) && id === b && id !== a ? drawn.to : 0;
  const remaining = joins.filter(join => !attachments.has(join));
  if (remaining.length !== liveJoins.length || liveJoins.some((original, index) => {
    const join = remaining[index];
    const expected = { ...original, stroke: mappedHost(original.stroke), onto: mappedHost(original.onto), at: original.at + stationOffset(original.onto) };
    return Math.abs(join.at - expected.at) > FIT_TOLERANCE || serialized({ ...join, at: expected.at }) !== serialized(expected);
  })) return "The draft changes other connections.";

  // Match old lanes by station rather than transient compiled link IDs.
  const oldToNew = new Map<number, number>();
  const byHost = new Map<number, typeof spans>();
  for (const span of spans) {
    const group = byHost.get(span.host);
    if (group) group.push(span);
    else byHost.set(span.host, [span]);
  }
  for (const old of laneSpans(engine.rt)) {
    const station = (old.s0 + old.s1) / 2 + stationOffset(old.host);
    const replacement = byHost.get(mappedHost(old.host))?.find(span => span.link.dir === old.link.dir && span.off === old.off && span.s0 <= station && span.s1 >= station);
    if (!replacement) return "The draft changes an existing lane.";
    oldToNew.set(old.link.id, replacement.link.id);
  }
  const accounted = new Set([lane.link.id, ...oldToNew.values()]);
  if (spans.some(span => !accounted.has(span.link.id))) return "The draft divides an existing lane.";
  const movements = (rt: Network, ids?: Map<number, number>, excluded?: Set<Link>) => {
    const edges: string[] = [];
    for (const from of rt.links) {
      if (from.kind !== "lane") continue;
      for (const id of from.succ) {
        const connector = rt.links[id];
        if (excluded?.has(connector)) continue;
        for (const to of connector.succ) edges.push(`${ids?.get(from.id) ?? from.id}:${ids?.get(to) ?? to}`);
      }
    }
    return edges.sort().join(",");
  };
  if (movements(engine.rt, oldToNew) !== movements(compiled, undefined, endpointMovements)) return "The draft changes existing traffic movements.";

  const length = drawn.to - drawn.from;
  if (!Number.isFinite(length) || length <= 0 || Math.abs(length - candidate.length) > FIT_TOLERANCE || read.arcs.some(arc => arc.s + arc.len > drawn.from + FIT_TOLERANCE && arc.s < drawn.to - FIT_TOLERANCE && Math.abs(arc.k) > 1 / (minimumRadius - 0.02))) {
    return "The fitted lane does not preserve the requested geometry.";
  }

  // Native connectors take over where the compiler trims the lane at a join.
  const { link, s0, s1 } = lane;
  const start = Math.max(drawn.from, s0);
  const end = Math.min(drawn.to, s1);
  if (!(end > start)) return "The compiled lane is missing the connection.";
  const laneStation = (station: number) => link.poly.length * (station - s0) / (s1 - s0);
  const ideal = sampleLane(candidate.pieces);
  const guide = ideal.stations.map(station => {
    const at = drawn.from + length * station / ideal.length;
    return at < start || at > end ? pointAt(read.line, at) : pointAt(link.poly, laneStation(at));
  });
  if (guide.some((point, i) => !matches(point, ideal.points[i]))) return "The fitted lane diverges from the route.";
  const laneSpeed = link.bends
    ? Math.min(...link.bends.slice(Math.max(0, Math.floor((laneStation(start) - FIT_TOLERANCE) / BIN_METERS)), Math.ceil((laneStation(end) + FIT_TOLERANCE) / BIN_METERS)))
    : link.speed;
  const speed = Math.min(laneSpeed, ...transitions.map(connector => connector.speed));
  if (!Number.isFinite(speed) || speed <= 0 || (requireCruise && speed < pair.spec.speed - 1e-6)) return "The compiled lane does not hold class cruise speed.";
  return { gesture, guide, price: answer.price, length, speed };
}

export function build(engine: Engine, pair: Pair, candidate: Candidate, minimumRadius: number, requireCruise: boolean, accepted: Accepted): true | string {
  if (!isCurrent(engine, pair.revision, pair.spec)) return "The map or road settings changed. Pick the ends again.";
  if (engine.pending.any || (engine.aimed && serialized(engine.aimed.tried.gesture) === serialized(accepted.gesture))) return "A native road gesture conflicts with Path.";
  const checked = inspectGesture(engine, pair, candidate, minimumRadius, requireCruise, accepted.gesture);
  if (typeof checked === "string") return checked;
  if (checked.price !== accepted.price || checked.length !== accepted.length || checked.speed !== accepted.speed) return "The native result changed. Search again to review it.";
  return engine.commitEdit(accepted.gesture) ? true : "The game refused the build.";
}
