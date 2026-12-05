import { build, engineMismatch, evaluate, isCurrent, MAX_LENGTH, NATIVE_MIN_RADIUS, revision, selectedSpec, snapEnd } from "./native.ts";
import type { Accepted, Endpoint, Engine, Pair } from "./native.ts";
import { findRoute } from "./solver/route.ts";
import type { Candidate } from "./solver/route.ts";
import { fullSpeedRadius } from "./solver/speed.ts";

type StoreState = Record<string, unknown> & { screen: string };
type Point = { x: number; y: number; z: number };
type PointerEvent = Point & { type: "down" | "move" | "up" | "right" };
type Overlay = { ctx: CanvasRenderingContext2D; worldToScreen(x: number, y: number, z?: number): { x: number; y: number; depth: number } };
type ModApi = {
  env: { apiVersion: number; gameVersion: string };
  internals?: { getEngine(): unknown };
  mod: { id: string; warn(...items: unknown[]): void };
  events: { on(event: string, handler: () => void): void };
  store: { getState(): StoreState; subscribe(handler: (state: StoreState, previous: StoreState) => void): void };
  ui: {
    registerPointerTool(tool: { id: string; label: string; cursor: string; handler(event: PointerEvent): boolean }): void;
    setActivePointerTool(id: string | null): void;
    registerHudWidget(widget: { id: string; position: "top-right"; render(host: HTMLElement): void }): void;
    showToast(message: string, options?: { bad: boolean }): void;
  };
  input: { registerKeybind(keybind: { id: string; label: string; defaultKey: string; handler(event: KeyboardEvent): void }): void };
  overlay: { registerLayer(id: string, draw: (layer: Overlay) => void): void };
  format: { number(value: number, digits?: number): string; speedMps(value: number): string };
};
type View = { route: Candidate; native: Accepted; radius: number; cruise: boolean };
type Session = {
  engine: Engine;
  start?: { endpoint: Endpoint; spec: Pair["spec"]; revision: Pair["revision"] };
  pair?: Pair;
  hover?: Endpoint;
  view?: View;
  busy: boolean;
  message: string;
};

const ID = "path";
const PICK = "Select a ground-level, one-lane one-way road, then click the end traffic leaves.";
const ASSETS = ["App-BmOPtlLX.js", "runtime-BHyCMfYu.js"];
const ROAD_CONTROLS = ["roadId", "roadPick", "roadTrees", "roadMedian", "height", "snap", "drawMode", "laneMode"];
const GAME_SCREENS = new Set(["sandbox", "campaign", "editor", "bench", "proof"]);

export default function activate(api: ModApi) {
  function reject(reason: string): never {
    throw new Error(`Precision & Co. could not activate: ${reason} Requires the pinned 0.48.1-modding archive from 23 Nov 2026, 15:14.`);
  }
  if (api.env.apiVersion !== 1 || api.env.gameVersion !== "0.48.1") {
    reject(`Expected mod API version 1 and game version 0.48.1; the host reported mod API version ${api.env.apiVersion} and game version ${api.env.gameVersion}.`);
  }
  const missingAssets = ASSETS.map(asset => new URL("assets/" + asset, document.baseURI).href)
    .filter(url => !performance.getEntriesByName(url, "resource").length);
  if (missingAssets.length) {
    reject(`No renderer resource timing entry for: ${missingAssets.join(", ")}. This check uses the renderer's timing log, not the game executable.`);
  }
  if (typeof api.internals?.getEngine !== "function") {
    reject("The mod API does not expose internals.getEngine().");
  }
  const mismatch = engineMismatch(api.internals.getEngine());
  if (mismatch) reject(mismatch);

  const card = document.createElement("section");
  card.className = "precision-path";
  card.setAttribute("aria-label", "Precision & Co. Path");
  card.innerHTML = `
    <h2>Path</h2>
    <p class="precision-status" role="status"></p>
    <div class="precision-fields" hidden>
      <label>Minimum radius
        <select name="radius-mode">
          <option value="native">Native minimum (4 m)</option>
          <option value="cruise">Class cruise speed</option>
          <option value="custom">Custom radius</option>
        </select>
      </label>
      <label class="precision-custom" hidden>Custom radius (m)
        <input name="radius" type="number" step="any" value="4" required>
      </label>
      <label>Maximum path length (m)
        <input name="length" type="number" step="any" required>
      </label>
    </div>
    <p class="precision-result" hidden></p>
    <div class="precision-actions">
      <button type="button" class="precision-search">Search</button>
      <button type="button" class="precision-build">Build</button>
      <button type="button" class="precision-cancel">Cancel</button>
    </div>`;
  const status = card.querySelector<HTMLElement>(".precision-status")!;
  const summary = card.querySelector<HTMLElement>(".precision-result")!;
  const fields = card.querySelector<HTMLElement>(".precision-fields")!;
  const customField = card.querySelector<HTMLElement>(".precision-custom")!;
  const radiusMode = card.querySelector<HTMLSelectElement>('[name="radius-mode"]')!;
  const customRadius = card.querySelector<HTMLInputElement>('[name="radius"]')!;
  const maxLength = card.querySelector<HTMLInputElement>('[name="length"]')!;
  const searchButton = card.querySelector<HTMLButtonElement>(".precision-search")!;
  const buildButton = card.querySelector<HTMLButtonElement>(".precision-build")!;
  const cancelButton = card.querySelector<HTMLButtonElement>(".precision-cancel")!;
  customRadius.min = String(NATIVE_MIN_RADIUS);
  customRadius.max = "2000";
  maxLength.min = "1";
  maxLength.max = String(MAX_LENGTH);

  let session: Session | undefined;
  let task = 0;
  let building = false;
  const activeKey = api.mod.id + ":" + ID;
  const ownsPointer = (engine: Engine | null) => engine?.modActivePointerTool?.key === activeKey;
  const liveEngine = () => api.internals?.getEngine() as Engine | null;
  const canUsePath = (state: StoreState, engine: Engine | null) => !!engine && GAME_SCREENS.has(state.screen) && !state.pause && !state.modsOpen && !state.confirmAsk && !state.workOrder && !state.demoEnd && (!engine.campaign || engine.campaign.allowsTool("road"));

  function update() {
    const view = session?.view;
    card.hidden = !session;
    fields.hidden = !session?.pair;
    customField.hidden = radiusMode.value !== "custom";
    status.textContent = session?.message ?? "";
    searchButton.hidden = !session?.pair;
    searchButton.disabled = !!session?.busy;
    buildButton.hidden = !view;
    buildButton.disabled = building || !view;
    summary.hidden = !view;
    summary.textContent = view
      ? `${api.format.number(view.native.length, 1)} m  |  Cost: ${api.format.number(view.native.price)}\nConnection speed cap: ${api.format.speedMps(view.native.speed)}\nFree-flow estimate: ${api.format.number(view.route.metrics.corridorSeconds, 1)} s (includes 90 m approach)`
      : "";
  }

  function clearSearch(current: Session) {
    clearTimeout(task);
    current.view = undefined;
    current.busy = false;
  }

  function reset(current: Session, message: string) {
    clearSearch(current);
    current.start = undefined;
    current.pair = undefined;
    current.hover = undefined;
    current.message = message;
    update();
  }

  function close() {
    if (session) clearSearch(session);
    session = undefined;
    if (ownsPointer(liveEngine())) api.ui.setActivePointerTool(null);
    update();
  }

  function syncSession() {
    const engine = liveEngine();
    if (!ownsPointer(engine)) {
      if (session) close();
      return;
    }
    if (!engine || !canUsePath(api.store.getState(), engine)) {
      close();
      return;
    }
    if (session?.engine === engine) return;
    if (engine.pending.any) {
      close();
      api.ui.showToast("Finish the current road gesture before starting Path.");
      return;
    }
    if (session) clearSearch(session);
    engine.cancelActiveTool();
    session = { engine, busy: false, message: PICK };
    update();
  }

  function pointer(event: PointerEvent) {
    syncSession();
    const current = session;
    if (!current) return true;
    if (event.type === "right") {
      close();
      return true;
    }
    if (current.pair || event.type === "up") return true;
    const { engine, start } = current;
    const spec = start?.spec ?? selectedSpec(engine);
    const target = spec && snapEnd(engine, event.x, event.y, start ? "end" : "start");
    current.hover = target && target.join.onto !== start?.endpoint.join.onto ? target : undefined;
    if (event.type !== "down") return true;
    if (start && !isCurrent(engine, start.revision, start.spec)) {
      reset(current, "The map or road settings changed. Pick the ends again.");
      return true;
    }
    if (!spec || !current.hover) {
      current.message = spec
        ? start ? "Click the open entrance of a different one-way lane." : "Click the open exit of a one-way lane."
        : PICK;
    } else if (start) {
      current.pair = { start: start.endpoint, end: current.hover, revision: start.revision, spec: start.spec };
      const chord = Math.hypot(current.hover.x - start.endpoint.x, current.hover.y - start.endpoint.y);
      maxLength.value = String(Math.min(MAX_LENGTH, Math.ceil(4 * chord + 8 * Math.PI * NATIVE_MIN_RADIUS)));
      current.hover = undefined;
      current.message = "Set the limits, then Search.";
    } else {
      current.start = { endpoint: current.hover, spec, revision: revision(engine) };
      current.hover = undefined;
      current.message = "Click the end traffic enters on a different one-way lane.";
    }
    update();
    return true;
  }

  function search() {
    const current = session;
    const pair = current?.pair;
    if (!current || !pair || current.busy) return;
    if (!isCurrent(current.engine, pair.revision, pair.spec)) {
      reset(current, "The map or road settings changed. Pick the ends again.");
      return;
    }
    if (!maxLength.reportValidity() || (radiusMode.value === "custom" && !customRadius.reportValidity())) return;
    const cruise = radiusMode.value === "cruise";
    const radius = radiusMode.value === "custom" ? customRadius.valueAsNumber : NATIVE_MIN_RADIUS;
    const max = maxLength.valueAsNumber;
    if (Math.hypot(pair.end.x - pair.start.x, pair.end.y - pair.start.y) > max) {
      current.message = "The ends are farther apart than the maximum path length.";
      update();
      return;
    }

    current.view = undefined;
    current.busy = true;
    current.message = "Searching route families...";
    update();
    const solver = findRoute(pair.start, pair.end, {
      cruise: pair.spec.speed,
      radius: cruise ? 1.15 * fullSpeedRadius(pair.spec.speed) : radius,
      maxLength: max,
      approach: 90,
      departure: 0,
      monotone: false,
    });

    const currentSearch = () => session === current && current.busy && liveEngine() === current.engine && ownsPointer(current.engine);
    const finish = (message: string) => {
      current.busy = false;
      current.message = message;
      update();
    };
    const step = () => {
      if (!currentSearch()) return;
      const deadline = performance.now() + 6;
      do {
        const next = solver.next();
        if (next.done) {
          const { candidates, shortest, cruising } = next.value;
          const ranked = [...new Set([...(shortest ? [shortest] : []), ...(cruising ? [cruising] : []), ...candidates])];
          ranked.sort((a, b) => a.metrics.corridorSeconds - b.metrics.corridorSeconds || a.length - b.length);
          if (!ranked.length) {
            finish(cruise ? "No sampled route meets the cruise radius and length limits." : "No sampled route meets these limits.");
            return;
          }
          current.message = "Checking the shortlist in the native editor...";
          update();
          let reason = "";
          const validateNext = () => {
            if (!currentSearch()) return;
            if (!isCurrent(current.engine, pair.revision, pair.spec)) {
              reset(current, "The map or road settings changed. Pick the ends again.");
              return;
            }
            const route = ranked.shift();
            if (!route) {
              finish(`${cruise ? "No sampled route was accepted at class cruise speed." : "No sampled route passed construction checks."}${reason ? " " + reason : ""}`);
              return;
            }
            try {
              const checked = evaluate(current.engine, pair, route, radius, cruise);
              if (!currentSearch()) return;
              if (typeof checked !== "string" && checked.length <= max + 1e-6) {
                current.view = { route, native: checked, radius, cruise };
                finish("Native checks passed. The line on the map is a Path guide.");
                return;
              }
              reason ||= typeof checked === "string" ? checked : "The fitted lane is longer than the limit.";
            } catch (error) {
              api.mod.warn("Could not evaluate a native draft", error);
              reason ||= "The native draft could not be evaluated.";
            }
            task = window.setTimeout(validateNext, 0);
          };
          task = window.setTimeout(validateNext, 0);
          return;
        }
      } while (performance.now() < deadline);
      task = window.setTimeout(step, 0);
    };
    task = window.setTimeout(step, 0);
  }

  fields.addEventListener("input", () => {
    if (!session?.pair) return;
    clearSearch(session);
    session.message = "Search with the updated limits.";
    update();
  });
  searchButton.addEventListener("click", search);
  cancelButton.addEventListener("click", close);
  buildButton.addEventListener("click", () => {
    const current = session;
    if (building || !current?.pair || !current.view || liveEngine() !== current.engine || !ownsPointer(current.engine)) return;
    const { engine, pair, view } = current;
    building = true;
    update();
    try {
      const result = build(engine, pair, view.route, view.radius, view.cruise, view.native);
      if (result === true) {
        close();
        api.ui.showToast("Path built. Use the game's Undo to remove it.");
      } else if (!isCurrent(engine, pair.revision, pair.spec)) {
        reset(current, result);
      } else {
        clearSearch(current);
        current.message = result;
      }
    } catch (error) {
      api.mod.warn("Native Build did not finish normally", error);
      reset(current, "The native build did not finish normally. Check the road before retrying.");
    } finally {
      building = false;
      update();
    }
  });

  api.ui.registerPointerTool({ id: ID, label: "Path", cursor: "crosshair", handler: pointer });
  api.input.registerKeybind({
    id: ID,
    label: "Path shortcut",
    defaultKey: "KeyP",
    handler(event) {
      if (event.repeat || event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey || !canUsePath(api.store.getState(), liveEngine())) return;
      if (ownsPointer(liveEngine())) close();
      else {
        api.ui.setActivePointerTool(ID);
        syncSession();
      }
    },
  });
  function escape(event: KeyboardEvent) {
    if (event.key !== "Escape" || !ownsPointer(liveEngine())) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    close();
  }
  window.addEventListener("keydown", escape, true);

  api.ui.registerHudWidget({
    id: ID,
    position: "top-right",
    render(host) {
      host.append(card);
      syncSession();
      update();
    },
  });
  api.events.on("frame", syncSession);
  api.events.on("screenChange", close);
  api.events.on("netChange", () => {
    if (session && !building) reset(session, "The road network changed. Pick the ends again.");
  });
  api.store.subscribe((state, previous) => {
    if (!session || building) return;
    if (!canUsePath(state, session.engine) || state.tool !== previous.tool || state.roadVerb !== previous.roadVerb) close();
    else if (ROAD_CONTROLS.some(key => state[key] !== previous[key])) reset(session, PICK);
  });

  api.overlay.registerLayer(ID, ({ ctx, worldToScreen }) => {
    if (!session || !ownsPointer(session.engine)) return;
    const { view, start, pair, hover } = session;
    const project = (point: Point) => worldToScreen(point.x, point.y, point.z);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    if (view) {
      ctx.beginPath();
      let penDown = false;
      for (const point of view.native.guide) {
        const { x, y, depth } = project(point);
        if (depth <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) {
          penDown = false;
          continue;
        }
        if (penDown) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
        penDown = true;
      }
      ctx.lineWidth = 6;
      ctx.strokeStyle = "#18312e";
      ctx.stroke();
      ctx.lineWidth = 3;
      ctx.strokeStyle = "#91f3cb";
      ctx.stroke();
    }
    for (const [point, color] of [[start?.endpoint, "#91f3cb"], [pair?.end, "#f5cf82"], [hover, "#ffffff"]] as const) {
      if (!point) continue;
      const { x, y, depth } = project(point);
      if (depth <= 0 || !Number.isFinite(x) || !Number.isFinite(y)) continue;
      ctx.beginPath();
      ctx.arc(x, y, 5, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#18312e";
      ctx.stroke();
    }
  });

  update();
  return () => {
    window.removeEventListener("keydown", escape, true);
    close();
    card.remove();
  };
}
