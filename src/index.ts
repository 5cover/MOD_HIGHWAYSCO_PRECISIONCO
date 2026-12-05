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
type View = { route: Candidate; native: Accepted; radius: number; cruise: boolean; diagnostics: string };
type Session = {
  engine: Engine;
  start?: { endpoint: Endpoint; spec: Pair["spec"]; revision: Pair["revision"] };
  pair?: Pair;
  hover?: Endpoint;
  hints?: Point[];
  view?: View;
  views?: View[];
  busy: boolean;
  message: string;
};

const ID = "path";
const PICK = "Select a ground-level, one-lane one-way road, then click the end traffic leaves.";
const ROAD_CONTROLS = ["roadId", "roadPick", "roadTrees", "roadMedian", "height", "snap", "drawMode", "laneMode"];
const GAME_SCREENS = new Set(["sandbox", "campaign", "editor", "bench", "proof"]);
const FAMILY_LABELS: Record<Candidate["family"], string> = {
  straight: "Straight equivalent",
  fillet: "Simple curve / Connect-like",
  biarc: "Two-arc curve",
  "arc-straight-arc": "Arc-straight-arc / Connect-like",
  "waypoint-biarcs": "Waypoint curves",
  "return-bulb": "Return bulb",
};

export default function activate(api: ModApi) {
  function reject(reason: string): never {
    throw new Error(`Precision & Co. could not activate: ${reason}`);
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
          <option value="custom">Custom radius</option>
          <option value="cruise">Class cruise speed</option>
        </select>
      </label>
      <label class="precision-custom">Minimum radius (m)
        <input name="radius" type="number" step="any" value="4" required>
      </label>
      <label>Approach distance (m)<input name="approach" type="number" min="0" step="any" value="90" required></label>
      <label>Departure distance (m)<input name="departure" type="number" min="0" step="any" value="0" required></label>
      <label>Maximum path length (m)
        <input name="length" type="number" step="any" required>
      </label>
      <fieldset class="precision-bounds"><legend>Centreline bounds (optional)</legend>
        <label>Min X<input name="min-x" type="number" step="any"></label><label>Min Y<input name="min-y" type="number" step="any"></label>
        <label>Max X<input name="max-x" type="number" step="any"></label><label>Max Y<input name="max-y" type="number" step="any"></label>
      </fieldset>
      <label class="precision-check"><input name="monotone" type="checkbox"> Require monotone turn direction</label>
    </div>
    <label class="precision-strategies" hidden>Strategy
      <select aria-label="Strategy"></select>
    </label>
    <p class="precision-result" hidden></p>
    <details class="precision-diagnostics" hidden>
      <summary>Solution parameters</summary>
      <textarea aria-label="Solution parameters" readonly spellcheck="false"></textarea>
    </details>
    <div class="precision-actions">
      <button type="button" class="precision-search">Search</button>
      <button type="button" class="precision-build">Build</button>
      <button type="button" class="precision-cancel">Cancel</button>
    </div>`;
  const status = card.querySelector<HTMLElement>(".precision-status")!;
  const summary = card.querySelector<HTMLElement>(".precision-result")!;
  const strategies = card.querySelector<HTMLElement>(".precision-strategies")!;
  const strategySelect = strategies.querySelector<HTMLSelectElement>("select")!;
  const diagnostics = card.querySelector<HTMLDetailsElement>(".precision-diagnostics")!;
  const parameters = diagnostics.querySelector<HTMLTextAreaElement>("textarea")!;
  const fields = card.querySelector<HTMLElement>(".precision-fields")!;
  const customField = card.querySelector<HTMLElement>(".precision-custom")!;
  const radiusMode = card.querySelector<HTMLSelectElement>('[name="radius-mode"]')!;
  const customRadius = card.querySelector<HTMLInputElement>('[name="radius"]')!;
  const maxLength = card.querySelector<HTMLInputElement>('[name="length"]')!;
  const approach = card.querySelector<HTMLInputElement>('[name="approach"]')!;
  const departure = card.querySelector<HTMLInputElement>('[name="departure"]')!;
  const monotone = card.querySelector<HTMLInputElement>('[name="monotone"]')!;
  const boundInputs = ["min-x", "min-y", "max-x", "max-y"].map((name) => card.querySelector<HTMLInputElement>(`[name="${name}"]`)!);
  const searchButton = card.querySelector<HTMLButtonElement>(".precision-search")!;
  const buildButton = card.querySelector<HTMLButtonElement>(".precision-build")!;
  const cancelButton = card.querySelector<HTMLButtonElement>(".precision-cancel")!;
  customRadius.min = String(NATIVE_MIN_RADIUS);
  customRadius.max = "2000";
  customRadius.value = "4";
  radiusMode.value = "custom";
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
    strategies.hidden = !view;
    strategySelect.replaceChildren(...(session?.views ?? []).map((item, index) => {
      const option = document.createElement("option");
      option.value = String(index);
      option.textContent = `${index === 0 ? "Fastest - " : ""}${FAMILY_LABELS[item.route.family]} - ${api.format.number(item.route.metrics.corridorSeconds, 1)} s - ${api.format.number(item.native.length, 1)} m`;
      option.selected = item === view;
      return option;
    }));
    diagnostics.hidden = !view;
    parameters.value = view?.diagnostics ?? "";
    summary.textContent = view
      ? `${api.format.number(view.native.length, 1)} m  |  Cost: ${api.format.number(view.native.price)}\nConnection speed cap: ${api.format.speedMps(view.native.speed)}\nFree-flow estimate: ${api.format.number(view.route.metrics.corridorSeconds, 1)} s`
      : "";
  }

  function clearSearch(current: Session) {
    clearTimeout(task);
    current.view = undefined;
    current.views = undefined;
    current.busy = false;
  }

  function reset(current: Session, message: string) {
    clearSearch(current);
    current.start = undefined;
    current.pair = undefined;
    current.hover = undefined;
    current.hints = undefined;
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
    const pick = spec && snapEnd(engine, event.x, event.y, start ? "end" : "start");
    current.hover = pick?.endpoint;
    current.hints = pick?.hints;
    if (event.type !== "down") return true;
    if (start && !isCurrent(engine, start.revision, start.spec)) {
      reset(current, "The map or road settings changed. Pick the ends again.");
      return true;
    }
    if (!spec || !current.hover) {
      current.message = pick?.reason ?? PICK;
    } else if (start) {
      current.pair = { start: start.endpoint, end: current.hover, revision: start.revision, spec: start.spec };
      const chord = Math.hypot(current.hover.x - start.endpoint.x, current.hover.y - start.endpoint.y);
      maxLength.value = String(Math.min(MAX_LENGTH, 4 * chord + 8 * Math.PI * 4));
      current.hover = undefined;
      current.hints = undefined;
      current.message = "Set the limits, then Search.";
    } else {
      current.start = { endpoint: current.hover, spec, revision: revision(engine) };
      current.hover = undefined;
      current.message = "Click the end traffic enters.";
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
    if (!maxLength.reportValidity() || !approach.reportValidity() || !departure.reportValidity() || (radiusMode.value === "custom" && !customRadius.reportValidity())) return;
    const cruise = radiusMode.value === "cruise";
    const radius = cruise ? fullSpeedRadius(pair.spec.speed) : customRadius.valueAsNumber;
    const max = maxLength.valueAsNumber;
    const boundsValues = boundInputs.map((input) => input.value === "" ? undefined : input.valueAsNumber);
    const hasBounds = boundsValues.some((value) => value !== undefined);
    if (hasBounds && boundsValues.some((value) => value === undefined || !Number.isFinite(value))) {
      current.message = "Enter all four centreline bounds, or leave them all blank.";
      update();
      return;
    }
    const bounds = hasBounds ? boundsValues as number[] : undefined;
    if (bounds && (bounds[0] >= bounds[2] || bounds[1] >= bounds[3])) {
      current.message = "Each minimum bound must be less than its maximum.";
      update();
      return;
    }
    if (Math.hypot(pair.end.x - pair.start.x, pair.end.y - pair.start.y) > max) {
      current.message = "The ends are farther apart than the maximum path length.";
      update();
      return;
    }

    clearSearch(current);
    current.busy = true;
    current.message = "Searching route families...";
    update();
    const options = {
      cruise: pair.spec.speed,
      radius: cruise ? 1.15 * radius : radius,
      maxLength: max,
      approach: approach.valueAsNumber,
      departure: departure.valueAsNumber,
      bounds,
      monotone: monotone.checked,
    };
    const solver = findRoute(pair.start, pair.end, options);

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
          const { candidates: ranked, evaluated } = next.value;
          if (!ranked.length) {
            finish(cruise ? "No sampled route meets the cruise radius and length limits." : "No sampled route meets these limits.");
            return;
          }
          current.message = "Checking the shortlist in the native editor...";
          update();
          let reason = "";
          const families = new Set(ranked.map(route => route.family));
          const accepted = new Map<Candidate["family"], { route: Candidate; native: Accepted }>();
          const shortlist: { route: Candidate; verdict: string }[] = [];
          let index = 0;
          const validateNext = () => {
            if (!currentSearch()) return;
            if (!isCurrent(current.engine, pair.revision, pair.spec)) {
              reset(current, "The map or road settings changed. Pick the ends again.");
              return;
            }
            while (index < ranked.length && accepted.has(ranked[index].family)) index++;
            const route = ranked[index++];
            if (!route || accepted.size === families.size) {
              current.views = [...accepted.values()].map(({ route, native }) => ({
                route, native, radius, cruise,
                diagnostics: JSON.stringify({
                  format: "precision-and-co-search-v1",
                  units: { distance: "m", speed: "m/s", time: "s", heading: "radians", curvature: "1/m" },
                  start: pair.start, end: pair.end, road: pair.spec,
                  radiusMode: radiusMode.value, minimumRadius: radius,
                  solverOptions: { ...options, bounds: options.bounds ?? null },
                  evaluated, shortlist, selected: route,
                  native: { length: native.length, speed: native.speed, price: native.price },
                }, null, 2),
              }));
              current.view = current.views[0];
              finish(current.view ? "Native checks passed. The line on the map is a Path guide." : `${cruise ? "No sampled route was accepted at class cruise speed." : "No sampled route passed construction checks."}${reason ? " " + reason : ""}`);
              return;
            }
            const entry = { route, verdict: "not checked" };
            shortlist.push(entry);
            try {
              const checked = evaluate(current.engine, pair, route, radius, cruise);
              if (!currentSearch()) return;
              if (typeof checked !== "string" && checked.length <= max + 1e-6) {
                entry.verdict = "accepted";
                accepted.set(route.family, { route, native: checked });
              } else {
                entry.verdict = typeof checked === "string" ? checked : "The fitted lane is longer than the limit.";
                reason ||= entry.verdict;
              }
            } catch (error) {
              api.mod.warn("Could not evaluate a native draft", error);
              entry.verdict = "The native draft could not be evaluated.";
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
  strategySelect.addEventListener("change", () => {
    if (!session?.views) return;
    session.view = session.views[Number(strategySelect.value)];
    update();
  });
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
    const neighbors = (session.hints ?? []).map(point => [point, "#abc3ce"] as const);
    for (const [point, color] of [...neighbors, [start?.endpoint, "#91f3cb"], [pair?.end, "#f5cf82"], [hover, "#ffffff"]] as const) {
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
