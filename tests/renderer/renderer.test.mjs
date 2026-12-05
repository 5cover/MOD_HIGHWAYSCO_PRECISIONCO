import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { extname, resolve, sep } from "node:path";
import { test } from "node:test";
import { brotliDecompressSync, zstdDecompressSync } from "node:zlib";
import puppeteer from "puppeteer-core";
import { campaign } from "./campaign.mjs";
import { sandbox } from "./sandbox.mjs";

const app = "assets/App-BmOPtlLX.js";
const runtime = "assets/runtime-BHyCMfYu.js";
const origin = "http://localhost";
const mime = { ".js": "text/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".webp": "image/webp", ".webm": "video/webm" };

function readPack(root) {
  const pack = execFileSync("xz", ["-dc", resolve(root, "assets.pak.xz")], { maxBuffer: 128 * 1024 * 1024 });
  if (pack.subarray(0, 4).toString() !== "HNKP") throw new Error("Not a Highways & Co. renderer asset pack.");
  const files = new Map();
  for (let i = 0, offset = 8; i < pack.readUInt32LE(4); i++) {
    const nameLength = pack.readUInt16LE(offset);
    offset += 2;
    const path = pack.toString("utf8", offset, offset + nameLength);
    offset += nameLength;
    const length = pack.readUInt32LE(offset);
    offset += 4;
    files.set(path, pack.subarray(offset, offset + length));
    offset += length;
  }
  for (const [path, digest] of [
    [app, "c7ffedd7fdf97898d91601099e4894cd5d09eea94c5bcd4761df27c8be746cd8"],
    [runtime, "7f7ab32d608ed76a279f99693720314bff854febc863309b1d952f4dd74b5fab"],
  ]) {
    const content = asset(root, files, path);
    if (!content || createHash("sha256").update(content).digest("hex") !== digest) {
      throw new Error(`Unexpected ${path}; use the renderer from the test archive described in docs/maintenance.md.`);
    }
    files.set(path, content);
  }
  // Expose the real loader to the fixture without modifying the renderer files on disk.
  files.set(app, Buffer.concat([files.get(app), Buffer.from("\nexport { ye as testRuntime };")]));
  return files;
}

function asset(root, files, path) {
  const packed = files.get(path);
  if (packed) return packed;
  const file = resolve(root, path);
  if (!file.startsWith(root + sep)) return;
  for (const [suffix, decode] of [["", data => data], [".br", brotliDecompressSync], [".zst", zstdDecompressSync]]) {
    try {
      return decode(readFileSync(file + suffix));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
}

test("Pinned renderer", { timeout: 240_000 }, async t => {
  const { HNCO_RENDERER_DIR, CHROMIUM_BIN, CHROMIUM_NO_SANDBOX } = process.env;
  if (!HNCO_RENDERER_DIR || !CHROMIUM_BIN) throw new Error("Set HNCO_RENDERER_DIR and CHROMIUM_BIN as described in README.md.");
  const root = resolve(HNCO_RENDERER_DIR);
  const files = readPack(root);
  const output = new URL("../../dist/MOD_HIGHWAYSCO_PRECISIONCO/", import.meta.url);
  const record = JSON.parse(readFileSync(new URL("mod.json", output), "utf8"));
  record.enabled = true;
  record.files = Object.fromEntries([record.entry, record.styles].map(file => [file, readFileSync(new URL(file, output), "utf8")]));

  const browser = await puppeteer.launch({
    executablePath: resolve(CHROMIUM_BIN),
    headless: true,
    pipe: true,
    args: [
      "--disable-dev-shm-usage", "--enable-unsafe-swiftshader", "--use-gl=angle", "--use-angle=swiftshader",
      ...(CHROMIUM_NO_SANDBOX === "1" ? ["--no-sandbox"] : []),
    ],
    defaultViewport: { width: 1100, height: 750 },
  });
  t.after(() => browser.close());

  for (const [name, run] of [["Sandbox construction and reload", sandbox], ["Campaign rules and mixed classes", campaign]]) {
    await t.test(name, async caseTest => {
      const context = await browser.createBrowserContext();
      caseTest.after(() => context.close());
      const page = await context.newPage();
      await page.setRequestInterception(true);
      page.on("request", async request => {
        const url = new URL(request.url());
        if (url.origin !== origin) return request.abort();
        const path = url.pathname.slice(1) || "index.html";
        const body = asset(root, files, path);
        await request.respond({
          status: body ? 200 : 404,
          body,
          contentType: mime[extname(path)] ?? "application/octet-stream",
          headers: { "Cross-Origin-Opener-Policy": "same-origin", "Cross-Origin-Embedder-Policy": "require-corp" },
        });
      });
      await page.goto(origin, { waitUntil: "domcontentloaded" });
      caseTest.diagnostic(JSON.stringify(await page.evaluate(run, record)));
    });
  }
});
