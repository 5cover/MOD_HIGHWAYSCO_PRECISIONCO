# Precision & Co.

Precision & Co. adds **Path**, an experimental road connection tool for Highways & Co. It needs a game build with the v1 mod loader and the native road-editing methods Path uses. Path works in Sandbox, Campaign, and other road-building screens. Automatic elevation is not included.

## Install

With Node.js 22.18 or later, build the local mod folder:

```sh
npm ci
npm run build
```

In the game, open **Mods > Install from Folder...** and choose `dist/MOD_HIGHWAYSCO_PRECISIONCO`. When building from WSL, run `wslpath -w "$PWD/dist/MOD_HIGHWAYSCO_PRECISIONCO"` to get the Windows path. To update the mod, build and import that folder again. In the tested build, **Reload** reactivates the installed snapshot; it does not read the folder again.

If activation fails, the error names the missing or incompatible engine capability. See [startup troubleshooting](docs/maintenance.md#identify-the-host-and-diagnose-startup).

## Use Path

1. Select the ground-level, one-lane one-way road type you want Path to build. The roads you connect can be multi-lane, two-way, or a different class. You do not need to build a stub first.
2. Click **Path** in the mod toolbar or press **P**. At a ground-level road end, point at the lane traffic leaves and click its highlighted point. Then click the lane traffic enters. The two lanes can belong to the same road, including opposite directions at the same end. The shortcut is rebindable in Mods settings.
3. Choose native minimum radius, class cruise speed, or a custom radius. Set the maximum connection length (up to 1,000 m) and click **Search**.
4. Choose a strategy from the results, ordered by estimated free-flow time. The selected strategy controls the guide, statistics, and route to build. Straight, simple curve, and Connect-like results are solver equivalents, not exact native tool outputs. Review the native construction cost and minimum compiled speed cap along the new lane and its transitions. The free-flow estimate models the selected road type and includes the configured approach and departure; it is not a prediction of traffic. Click **Build** to add the connection, or cancel with **Cancel**, **Esc**, or right-click. One native **Undo** removes the build.

Path checks a shortlist from a finite geometric search. A failed search does not mean no possible route exists. Class cruise mode checks the compiled lane and its transitions, so a connection to a slower road can be buildable without meeting that mode. In Campaign, the native editor still controls available roads, build phases, boundaries, and costs. The guide is a mod overlay, not the native road ghost.

To share a result for investigation, open **Solution parameters** beneath the result and copy the JSON. It records the endpoints, search settings, selected geometry, and native shortlist verdicts. The surrounding map is not included, so native construction refusals may also require the map layout.

## Development

```sh
npm test
npm run typecheck
```

Run the integration tests with an existing Chromium or Chromium headless-shell binary, `xz` on PATH, and the pinned archive's unpacked `dist/renderer` directory. Copy `.env.example` to `.env` and set the local paths once:

```sh
cp .env.example .env
```

`.env` is ignored by Git. Shell environment variables still take precedence, so one-off overrides remain possible.

```sh
npm run test:renderer
```

The runner checks the pinned assets, builds the mod, and runs the Sandbox and Campaign fixtures in isolated browser contexts. It does not download Chromium, include game assets, or use your game profile. Set `CHROMIUM_NO_SANDBOX=1` only if running in an isolated environment that does not support Chromium's sandbox.

Search yields between candidate evaluations so cancellation and camera input do not have to wait for the full search. The pinned adapter uses native Connect snaps and evaluates a detached draw. Paths can cross existing roads and railways where the native editor permits it. Build rechecks the proposal against the current map and uses the game's native transaction. The mod does not write the authoring graph directly or patch the native road tools.

See the [maintenance handoff](docs/maintenance.md) for implementation decisions, debugging, and what the tests prove. The [feasibility assessment](docs/feasibility.md) records the original scope and native API findings.
