# Repository Guidelines

## Project Structure

- `src/index.ts` registers the Path tool and manages the UI lifecycle. `src/native.ts` handles native snapping, validation, cost, and commit. Keep the portable geometry, search, and speed model in `src/solver/`.
- The root directory contains the game manifest and stylesheet. `scripts/build.mjs` bundles the mod into `dist/MOD_HIGHWAYSCO_PRECISIONCO/`. Do not commit generated output, dependencies, or game assets.
- Unit tests live beside source files; renderer fixtures live in `tests/renderer/`. See [the maintenance handoff](docs/maintenance.md) for native adapter details and test archive provenance.

## Build and Local Development

- Use Node.js 22.18 or later. Run `npm ci` to install locked dependencies.
- `npm run build` creates the installable folder. Update the installed mod with **Mods > Install from Folder...**; **Reload** in the tested game build reuses the installed snapshot.
- `npm run typecheck` runs TypeScript without emitting files. `npm test` runs the Node.js unit suite.

## Coding Style

Use two spaces, double quotes, semicolons, and descriptive camelCase names in TypeScript. Match the surrounding module's style and consult the TypeScript language server for symbols and diagnostics. There is no separate formatter or linter command. Keep the solver independent of game state. Search and Cancel must not change the live map, cost, or history; Build must revalidate before a single native commit.

## Testing

Name unit tests `*.test.ts` and use `node:test` with `node:assert/strict`. Add focused regression coverage when existing tests would miss a behavioral change. For activation or native construction changes, also run `npm run test:renderer` with `HNCO_RENDERER_DIR`, `CHROMIUM_BIN`, and `xz` as described in the [README](README.md#development). Keep the fixture repeatable without a game profile or scratch scripts.

## Commits and Pull Requests

Use Conventional Commits, for example `fix: preserve the native undo step`. Commit significant work units on the current branch; create or switch branches only when requested. Explain why the change was made and what you verified. In pull requests, summarize behavior changes, list tests run, link related issues when available, and include screenshots when the UI changes.
