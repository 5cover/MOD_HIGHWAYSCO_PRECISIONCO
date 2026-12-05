import { copyFile, mkdir } from "node:fs/promises";
import { build } from "esbuild";

const destination = "dist/MOD_HIGHWAYSCO_PRECISIONCO";
await mkdir(destination, { recursive: true });
await Promise.all([
  build({
    entryPoints: ["src/index.ts"],
    outfile: destination + "/index.js",
    platform: "browser",
    format: "cjs",
    bundle: true,
    target: "es2022",
  }),
  copyFile("mod/mod.json", destination + "/mod.json"),
  copyFile("mod/styles.css", destination + "/styles.css"),
]);
