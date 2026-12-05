# Precision & Co.

Precision & Co. adds **Path**, an experimental road connection tool for the unofficial **0.48.1-modding** archive posted on 23 November 2026 at 15:14. Path works in Sandbox, Campaign, and the other road-building screens. The stock game, the 0.50.5 demo, and other 0.48.1 archives are not supported. Automatic elevation is not included.

## Install

With Node.js 22.18 or later, build the local mod folder:

```sh
npm ci
npm run build
```

In the pinned game, open **Mods > Install from Folder...** and choose `dist/MOD_HIGHWAYSCO_PRECISIONCO`. When building from WSL, run `wslpath -w "$PWD/dist/MOD_HIGHWAYSCO_PRECISIONCO"` to get the Windows path. To update the mod, build and import that folder again. **Reload** reactivates the installed snapshot; it does not read the folder again.

If activation fails, the error names the failed check. Missing renderer timing entries do not by themselves mean the executable is wrong. See [startup troubleshooting](docs/maintenance.md#identify-the-host-and-diagnose-startup).

## Use Path

1. Select the ground-level, one-lane one-way road type you want to build. Each host must have an open end and an uninterrupted, flat, centered one-way lane, but the road classes can differ. Path optimizes for the selected type, not either host type.
2. Click **Path** in the mod toolbar or press **P**. Click the end that traffic leaves, then the end it enters on a different road. The shortcut is rebindable in Mods settings.
3. Choose native minimum radius, class cruise speed, or a custom radius. Set the maximum connection length (up to 1,000 m) and click **Search**.
4. Review the guide, native construction cost, and minimum compiled speed cap along the new lane and its transitions. The free-flow estimate models the selected road type and includes a 90 m approach; it is not a prediction of traffic. Click **Build** to add the connection, or cancel with **Cancel**, **Esc**, or right-click. One native **Undo** removes the build.

Path checks a shortlist from a finite geometric search. A failed search does not mean no possible route exists. Class cruise mode checks the compiled lane and its transitions, so a connection to a slower road can be buildable without meeting that mode. In Campaign, the native editor still controls available roads, build phases, boundaries, and costs. The guide is a mod overlay, not the native road ghost.

## Development

```sh
npm test
npm run typecheck
```

Run the integration tests with an existing Chromium or Chromium headless-shell binary, `xz` on PATH, and the pinned archive's unpacked `dist/renderer` directory:

```sh
HNCO_RENDERER_DIR=/path/to/0.48.1-modding/unpacked/dist/renderer \
  CHROMIUM_BIN=/path/to/chromium \
  npm run test:renderer
```

The runner checks the pinned assets, builds the mod, and runs the Sandbox and Campaign fixtures in isolated browser contexts. It does not download Chromium, include game assets, or use your game profile. Set `CHROMIUM_NO_SANDBOX=1` only if running in an isolated environment that does not support Chromium's sandbox.

The portable solver comes from `hnc-re` at `f7010b8`. Search yields between candidate evaluations so cancellation and camera input do not have to wait for the full search. The pinned adapter uses native Connect snaps, evaluates a detached draw, and verifies that each end either merges or gains one directed continuation without changing the existing approaches or adding a crossing junction. Build rechecks the proposal against the current map and uses the game's native transaction. The mod does not write the authoring graph directly or patch the native road tools.

See the [maintenance handoff](docs/maintenance.md) for implementation decisions, debugging, and what the tests prove. The [feasibility assessment](docs/feasibility.md) records the original scope and native API findings.
