// Copies the self hosted ffmpeg.wasm single thread core into public/ffmpeg so it is served same origin.
// The in-browser video brander loads ffmpeg-core.js and ffmpeg-core.wasm from /ffmpeg, not from a CDN.
// Run: node scripts/copy-ffmpeg-core.mjs  (also runs on postinstall)
// Resilient by design: if the source is missing it warns and exits 0, so it never breaks an install.
import { existsSync, mkdirSync, copyFileSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..");
const srcDir = join(repoRoot, "node_modules", "@ffmpeg", "core", "dist", "umd");
const destDir = join(repoRoot, "public", "ffmpeg");

const files = ["ffmpeg-core.js", "ffmpeg-core.wasm"];

const missing = files.filter((f) => !existsSync(join(srcDir, f)));
if (missing.length) {
  console.warn("copy-ffmpeg-core: source not found (" + missing.join(", ") + ") in " + srcDir);
  console.warn("copy-ffmpeg-core: skipping copy. Run npm install to restore @ffmpeg/core, then re-run this script.");
  process.exit(0);
}

mkdirSync(destDir, { recursive: true });

for (const f of files) {
  const from = join(srcDir, f);
  const to = join(destDir, f);
  copyFileSync(from, to);
  const bytes = statSync(to).size;
  console.log("copy-ffmpeg-core: copied " + f + " -> public/ffmpeg/" + f + " (" + bytes.toLocaleString("en-US") + " bytes)");
}

console.log("copy-ffmpeg-core: done.");
