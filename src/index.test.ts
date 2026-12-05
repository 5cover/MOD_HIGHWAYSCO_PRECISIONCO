import assert from "node:assert/strict";
import { test } from "node:test";
import activate from "./index.ts";

type ModApi = Parameters<typeof activate>[0];

test("activation reports missing or incompatible native engine internals", () => {
  assert.throws(() => activate({} as ModApi), /The mod API does not expose internals\.getEngine\(\)/);
  assert.throws(() => activate({ internals: { getEngine: () => null } } as ModApi), /internals\.getEngine\(\) returned null/);
  assert.throws(
    () => activate({ internals: { getEngine: () => ({}) } } as ModApi),
    /Native engine checks failed: .*engine\.tryEdit is not a function.*engine\.map\.strokes is not a Map/,
  );
});
