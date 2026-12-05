import { at, curveToolStrokes, sampleLane } from "./solver/geometry.ts";
import type { Pose } from "./solver/geometry.ts";
import type { Candidate } from "./solver/route.ts";
import { BIN_METERS } from "./solver/speed.ts";

type End = "start" | "end";
type RoadClass = "street" | "avenue" | "highway";
type Point = { x: number; y: number; z: number };
type RoadSpec = { cls: RoadClass; lanes: number; oneWay: boolean; speed: number; trees?: boolean };
type EndJoin = { onto: number; at: number; on: { end: End; lane: number }; dir: number };
type Join = { stroke: number; end: End; onto: number; at: number; on: { end?: End; lane?: number } };
type Section = { fwd: number; back: number; shift?: number; median?: number };
type Stroke = { cls: RoadClass; sections: Section[]; points: (Point & { dir?: number; held?: boolean })[] };
type RoadMap = { strokes: Map<number, Stroke>; joins: Join[]; nextId: number };
type Polyline = { pts: Float64Array; cum: Float64Array; zs: Float64Array; length: number };
type Read = { length: number; oneWay: boolean; line: Polyline; arcs: { s: number; len: number; k: number }[] };
type Link = {
  id: number;
  segId: number;
  dir: number;
  laneIndex: number;
  kind: string;
  fromNode: number;
  toNode: number;
  succ: number[];
  poly: Polyline;
  speed: number;
  bends?: Float64Array;
};
type LanePiece = { id: number; host: number; s0: number; s1: number };
type Network = {
  links: Link[];
  junctions: Map<number, unknown>;
  crossings: unknown[];
  road: {
    map: RoadMap;
    layout: { pieces: LanePiece[] };
    graph: { lanes: { host: number; stroke: number; dir: number; off: number }[] };
  };
};
type Snap = { kind: string; addLane?: unknown; anchor?: { joinsAt?: End; join?: Omit<EndJoin, "dir"> } };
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

function plainStroke(stroke: Stroke | undefined): stroke is Stroke {
  const section = stroke?.sections[0];
  return !!stroke && ROAD_CLASSES.includes(stroke.cls) && stroke.sections.length === 1 && section?.fwd === 1 && section.back === 0 && !section.shift && !section.median;
}

function singleLane(rt: Network, stroke: number): { link: Link; piece: LanePiece } | null {
  const lanes = rt.road.graph.lanes.filter(lane => lane.host === stroke || lane.stroke === stroke);
  const pieces = rt.road.layout.pieces.filter(piece => piece.host === stroke);
  if (lanes.length !== 1 || lanes[0].host !== stroke || lanes[0].stroke !== stroke || lanes[0].dir !== 1 || lanes[0].off !== 0 || pieces.length !== 1) return null;
  const [piece] = pieces;
  const links = rt.links.filter(link => link.kind === "lane" && link.segId === piece.id);
  return links.length === 1 && links[0].dir === 1 && links[0].laneIndex === 0 ? { link: links[0], piece } : null;
}

export function snapEnd(engine: Engine, x: number, y: number, end: End): Endpoint | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || engine.connectTool.from) return null;
  const snap = engine.connectTool.snapped(x, y);
  const join = snap.anchor?.join;
  const hostEnd = end === "start" ? "end" : "start";
  if (snap.kind !== "end" || snap.addLane || snap.anchor?.joinsAt !== end || join?.on?.end !== hostEnd || join.on.lane !== 0) return null;
  const read = engine.reads.get(join.onto);
  if (!read?.oneWay || !plainStroke(engine.map.strokes.get(join.onto)) || read.line.zs.some(z => Math.abs(z) > GROUND_EPSILON)) return null;
  if (engine.map.joins.some(existing => (existing.stroke === join.onto && existing.end === hostEnd) || (existing.onto === join.onto && (existing.on.end === hostEnd || Math.abs(existing.at - join.at) <= FIT_TOLERANCE)))) return null;
  const lane = singleLane(engine.rt, join.onto);
  if (!lane || Math.abs(lane.piece.s0) > FIT_TOLERANCE || Math.abs(lane.piece.s1 - read.length) > FIT_TOLERANCE) return null;
  if (end === "start" ? lane.link.succ.length > 0 : engine.rt.links.some(other => other.succ.includes(lane.link.id))) return null;
  const ends = engine.connectTool.endsAt(snap);
  const resolved = ends[0];
  if (ends.length !== 1 || resolved.kind !== "continue" || resolved.flow !== (end === "start" ? "out" : "in") || Math.abs(resolved.z) > GROUND_EPSILON) return null;
  const travel = end === "start" ? 1 : -1;
  const heading = Math.atan2(travel * resolved.ty, travel * resolved.tx);
  return { x: resolved.x, y: resolved.y, z: 0, heading, join: { ...join, on: { ...join.on }, dir: heading } };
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

function throughConnector(rt: Network, from: Link, to: Link): Link | null {
  if (from.succ.length !== 1 || from.toNode !== to.fromNode) return null;
  const connector = rt.links[from.succ[0]];
  if (connector?.kind !== "conn" || connector.fromNode !== from.toNode || connector.toNode !== to.fromNode || connector.succ.length !== 1 || connector.succ[0] !== to.id) return null;
  if (rt.links.some(other => (other !== from && other.succ.includes(connector.id)) || (other !== connector && other.succ.includes(to.id)))) return null;
  return connector;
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
  if (!reads || !read?.oneWay || !plainStroke(stroke) || stroke.cls !== pair.spec.cls) return "The game did not form one centered lane of the selected class.";
  const compiled = engine.releaseCompile(map);
  const lane = singleLane(compiled, drawn.stroke);
  const transitionCount = 2 - merged.size;
  if (!lane || compiled.links.length !== engine.rt.links.length + 1 - merged.size + transitionCount || compiled.junctions.size !== engine.rt.junctions.size - merged.size || compiled.crossings.length !== engine.rt.crossings.length) return "The draft would add a junction or change other connections.";

  const attachments = new Set<Join>();
  const transitions: Link[] = [];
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
    const pointIndex = anchor.on.end === "start" ? 0 : originalStroke.points.length - 1;
    const pinned = { ...originalStroke, points: originalStroke.points.map((point, index) => index === pointIndex ? { ...point, held: true } : point) };
    const hostStroke = serialized(strokes.get(anchor.onto));
    const host = reads.get(anchor.onto);
    if ((hostStroke !== serialized(originalStroke) && hostStroke !== serialized(pinned)) || !host || !preservesHost(host.line, original.line, 0, host.length)) return "The draft changes an existing approach.";
    const attachment = joins.find(join => join.stroke === drawn.stroke && join.end === end && join.onto === anchor.onto && join.on.end === anchor.on.end && join.on.lane === anchor.on.lane && Math.abs(join.at - anchor.at) <= FIT_TOLERANCE);
    const adjacent = singleLane(compiled, anchor.onto)?.link;
    const connector = adjacent && (end === "start" ? throughConnector(compiled, adjacent, lane.link) : throughConnector(compiled, lane.link, adjacent));
    if (!attachment || !connector) return "The draft does not connect both ends in the direction of travel.";
    attachments.add(attachment);
    transitions.push(connector);
  }
  if (serialized(joins.filter(join => !attachments.has(join))) !== serialized(liveJoins)) return "The draft changes other connections.";

  const length = drawn.to - drawn.from;
  if (!Number.isFinite(length) || length <= 0 || Math.abs(length - candidate.length) > FIT_TOLERANCE || read.arcs.some(arc => arc.s + arc.len > drawn.from + FIT_TOLERANCE && arc.s < drawn.to - FIT_TOLERANCE && Math.abs(arc.k) > 1 / (minimumRadius - 0.02))) {
    return "The fitted lane does not preserve the requested geometry.";
  }

  // Native connectors take over where the compiler trims the lane at a join.
  const { link, piece } = lane;
  const start = Math.max(drawn.from, piece.s0);
  const end = Math.min(drawn.to, piece.s1);
  if (!(end > start)) return "The compiled lane is missing the connection.";
  const laneStation = (station: number) => link.poly.length * (station - piece.s0) / (piece.s1 - piece.s0);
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
