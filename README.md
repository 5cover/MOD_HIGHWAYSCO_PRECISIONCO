# Precision & Co.

Precision & Co. adds **Path**, an experimental road connection tool for the unofficial **0.48.1-modding** archive posted on 23 November 2026 at 15:14. It runs in Sandbox only. The stock game, the 0.50.5 demo, and other 0.48.1 archives are not supported. Automatic elevation is not included.

## Install

With Node.js 22.18 or later, build the local mod folder:

```sh
npm ci
npm run build
```

In the pinned game, open **Mods > Install from Folder...** and choose `dist/MOD_HIGHWAYSCO_PRECISIONCO`. When building from WSL, run `wslpath -w "$PWD/dist/MOD_HIGHWAYSCO_PRECISIONCO"` to get the Windows path. To update the mod, build and import that folder again. **Reload** reactivates the installed snapshot; it does not read the folder again.

## Use Path

1. In Sandbox, select a ground-level, one-lane one-way road. Both host lanes must match its road class and have an open end and an uninterrupted, flat, centered lane.
2. Click **Path** in the mod toolbar or press **P**. Click the end that traffic leaves, then the end it enters on a different road. The shortcut is rebindable in Mods settings.
3. Choose native minimum radius, class cruise speed, or a custom radius. Set the maximum connection length (up to 1,000 m) and click **Search**.
4. Review the guide, native construction cost, and compiled lane speed cap. The free-flow estimate includes a 90 m approach; it is not a prediction of traffic. Click **Build** to add the connection, or cancel with **Cancel**, **Esc**, or right-click. One native **Undo** removes the build.

Path checks a shortlist from a finite geometric search. A failed search does not mean no possible route exists. Class cruise mode uses a radius margin for search and separately checks the actual compiled lane's speed cap before offering Build. The guide is a mod overlay, not the native road ghost.

## Development

```sh
npm test
npm run typecheck
```

The portable solver comes from `hnc-re` at `f7010b8`. Search yields between candidate evaluations so cancellation and camera input do not have to wait for the full search. The pinned adapter uses native Connect snaps, evaluates a detached draw, and verifies that the two host lanes merge without adding junctions or changing the existing approaches. Build rechecks the proposal against the current map and uses the game's native transaction. The mod does not write the authoring graph directly or patch the native road tools.

See the [feasibility assessment](docs/feasibility.md#implementation-handoff-for-the-pinned-prototype) for the scope and native API findings.
