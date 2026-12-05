import assert from "node:assert/strict";
import { test } from "node:test";
import { curveToolStrokes } from "./geometry.ts";
import { findRoute as searchSteps } from "./route.ts";
import { roadSpeeds } from "./speed.ts";

function findRoute(...args: Parameters<typeof searchSteps>) {
  const search = searchSteps(...args);
  let step = search.next();
  while (!step.done) step = search.next();
  return step.value;
}

test("retains ranked alternatives within a route family for native checks", () => {
  const result = findRoute(
    { x: 0, y: 0, heading: Math.PI / 2 },
    { x: 100, y: 100, heading: 0 },
    { cruise: roadSpeeds.avenue, radius: 4, approach: 90, departure: 0, maxLength: 700, monotone: false },
  );
  const fillets = result.candidates.filter(candidate => candidate.family === "fillet");
  assert.ok(fillets.length > 1);
  assert.ok(fillets.every((candidate, index) => index === 0 || fillets[index - 1].metrics.corridorSeconds <= candidate.metrics.corridorSeconds));
});

test("finds a flared return in either direction when the lane gap is less than a turning diameter", () => {
  const start = { x: 0, y: 0, heading: 0 };
  for (const gap of [-3.4, 3.4]) {
    const end = { x: 0, y: gap, heading: Math.PI };
    const limits = { cruise: roadSpeeds.country, radius: 4, approach: 90, departure: 0, maxLength: 100, monotone: false };
    const bulb = findRoute(start, end, limits).candidates.find(candidate => candidate.family === "return-bulb");
    assert.ok(bulb);
    assert.equal(bulb.pieces.length, 3);
    assert.ok(bulb.pieces.every(piece => Math.abs(piece.curvature) <= 1 / limits.radius));
    assert.equal(Math.sign(bulb.pieces[0].curvature), -Math.sign(gap));
    assert.ok(!findRoute(start, end, { ...limits, monotone: true }).candidates.some(candidate => candidate.family === "return-bulb"));
  }
});

test("keeps the pinned square winner after time-slicing", () => {
  const result = findRoute(
    { x: 0, y: 0, heading: Math.PI / 2 },
    { x: 100, y: 100, heading: 0 },
    { cruise: roadSpeeds.avenue, radius: 4, approach: 90, departure: 0, maxLength: 700, monotone: false, bounds: [0, 0, 100, 100] },
  );
  assert.ok(Math.abs(result.candidates[0].length - 157.079) < 0.001);
  assert.ok(Math.abs(result.candidates[0].metrics.corridorSeconds - 17.711) < 0.001);
});

test("keeps the waypoint-biarc winner on the pinned 292 m chord", () => {
  const result = findRoute(
    { x: 0, y: 0, heading: (41 * Math.PI) / 180 },
    { x: 292, y: 0, heading: (-3 * Math.PI) / 180 },
    { cruise: roadSpeeds.avenue, radius: 4, approach: 90, departure: 0, maxLength: 4 * 292 + 8 * Math.PI * 4, monotone: false },
  );
  assert.equal(result.candidates[0].family, "waypoint-biarcs");
});

test("rejects tiny steering corrections before ranking chord routes", () => {
  const result = findRoute(
    { x: 0, y: 0, heading: (3 * Math.PI) / 180 },
    { x: 228, y: 0, heading: (-23 * Math.PI) / 180 },
    {
      cruise: roadSpeeds.avenue,
      radius: 4,
      approach: 90,
      departure: 0,
      maxLength: 4 * 228 + 8 * Math.PI * 4,
      monotone: false,
    },
  );

  const winner = result.candidates[0];
  assert.ok(winner);
  assert.ok(result.shortest);
  assert.ok(result.cruising);
  for (const candidate of [
    ...result.candidates,
    result.shortest,
    result.cruising,
  ]) {
    for (const stroke of curveToolStrokes(candidate.pieces)) {
      assert.ok(stroke.length >= (stroke.curvature === 0 ? 0.5 : 3.4) - 1e-7);
    }
  }
  const opening = curveToolStrokes(winner.pieces)[0];
  assert.ok(opening.curvature > 0 && opening.curvature < 1 / 50);
  assert.equal(winner.minimumLimit, roadSpeeds.avenue);
});

test("accepts short arc pieces that combine into one buildable gesture", () => {
  const result = findRoute(
    { x: 0, y: 0, heading: Math.PI / 2 },
    { x: 4, y: 4, heading: 0 },
    {
      cruise: roadSpeeds.country,
      radius: 4,
      approach: 90,
      departure: 0,
      maxLength: 7,
      bounds: [0, 0, 4, 4],
      monotone: false,
    },
  );

  const quarterCircle = result.candidates.find(
    ({ family }) => family === "biarc",
  );
  assert.ok(quarterCircle);
  assert.equal(quarterCircle.pieces.length, 2);
  assert.ok(quarterCircle.pieces.every(({ length }) => length < 3.4));
  const strokes = curveToolStrokes(quarterCircle.pieces);
  assert.equal(strokes.length, 1);
  assert.ok(Math.abs(strokes[0].length - 2 * Math.PI) < 1e-7);
});
