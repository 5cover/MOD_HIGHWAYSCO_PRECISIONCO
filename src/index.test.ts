import assert from "node:assert/strict";
import { test } from "node:test";
import activate from "./index.ts";

type ModApi = Parameters<typeof activate>[0];
const env = { apiVersion: 1, gameVersion: "0.48.1" };

test("activation reports expected and actual host versions", () => {
  assert.throws(
    () => activate({ env: { apiVersion: 2, gameVersion: "0.50.5" } } as ModApi),
    /Expected mod API version 1 and game version 0\.48\.1; the host reported mod API version 2 and game version 0\.50\.5/,
  );
});

test("activation reports missing resource timing entries and incompatible engine fields", t => {
  Object.defineProperty(globalThis, "document", { configurable: true, value: { baseURI: "app://game/index.html" } });
  t.after(() => Reflect.deleteProperty(globalThis, "document"));
  const entries = t.mock.method(performance, "getEntriesByName", (url: string) => url.endsWith("App-BmOPtlLX.js") ? [{}] : []);
  const api = { env } as ModApi;
  assert.throws(
    () => activate(api),
    /No renderer resource timing entry for: app:\/\/game\/assets\/runtime-BHyCMfYu\.js\. This check uses the renderer's timing log, not the game executable\./,
  );

  entries.mock.mockImplementation(() => [{}]);
  assert.throws(() => activate(api), /The mod API does not expose internals\.getEngine\(\)/);
  assert.throws(() => activate({ ...api, internals: { getEngine: () => null } }), /internals\.getEngine\(\) returned null/);
  assert.throws(
    () => activate({ ...api, internals: { getEngine: () => ({}) } }),
    /Native engine checks failed: .*engine\.tryEdit is not a function.*engine\.map\.strokes is not a Map/,
  );
});
