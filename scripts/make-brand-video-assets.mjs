// Generates palette placeholder brand assets into public/brand-assets/ using ffmpeg.
// These are what the in-browser video brander overlays: a watermark PNG, an intro clip and an outro clip.
// They carry TEXT only, no Quay 1 logo artwork. Replace them with the real brand assets when ready.
// Run: node scripts/make-brand-video-assets.mjs
// Real logo mode: node scripts/make-brand-video-assets.mjs --logo /path/to/logo.png
//   builds intro.mp4 and outro.mp4 as that logo centred on the brand Navy background,
//   and copies the logo PNG to public/brand-assets/watermark.png.
//
// Note: this ffmpeg build has no drawtext filter (compiled without libfreetype), so text is
// rendered to PNG by Pillow (see scripts/brand-text.mjs) and composited with ffmpeg overlay.
import { mkdirSync, mkdtempSync, rmSync, statSync, copyFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { findFont, assertPillow, renderTextPng, renderWatermark } from "./brand-text.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..");
const outDir = join(repoRoot, "public", "brand-assets");

// Brand colours (exact, transcribed from the Quay 1 Commercial brand).
const NAVY = "0x1B2A4A";
const YELLOW = [253, 197, 3, 255];
const WHITE = [255, 255, 255, 255];

const font = findFont();

// Parse an optional --logo argument.
let logoPath = null;
const logoFlag = process.argv.indexOf("--logo");
if (logoFlag !== -1) {
  logoPath = process.argv[logoFlag + 1];
  if (!logoPath || !existsSync(logoPath)) {
    console.error("make-brand-video-assets: --logo given but file not found: " + String(logoPath));
    process.exit(1);
  }
}

mkdirSync(outDir, { recursive: true });

function run(label, args) {
  const res = spawnSync("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
  if (res.status !== 0) {
    console.error("make-brand-video-assets: ffmpeg failed for " + label);
    console.error("command: ffmpeg " + args.join(" "));
    console.error(res.stderr || res.error || "(no stderr)");
    process.exit(1);
  }
}

function report(label, file) {
  const bytes = statSync(file).size;
  console.log("make-brand-video-assets: wrote " + label + " -> " + file + " (" + bytes.toLocaleString("en-US") + " bytes)");
}

// A text placeholder clip: Navy background, a Yellow title and a white subtitle, silent stereo audio.
// The two text PNGs are overlaid centred, the title above centre and the subtitle below.
function makeTextClip(name, subtitle, tmp) {
  const out = join(outDir, name);
  const titlePng = join(tmp, name + "-title.png");
  const subPng = join(tmp, name + "-sub.png");
  renderTextPng({ text: "QUAY 1 COMMERCIAL", fontPath: font, fontSize: 120, color: YELLOW, outPath: titlePng });
  renderTextPng({ text: subtitle, fontPath: font, fontSize: 44, color: WHITE, outPath: subPng });

  const fc =
    "[0:v][2:v]overlay=(W-w)/2:(H-h)/2-80[t];" +
    "[t][3:v]overlay=(W-w)/2:(H-h)/2+120,format=yuv420p[v]";
  run(name, [
    "-y",
    "-f", "lavfi",
    "-i", "color=c=" + NAVY + ":s=1920x1080:r=30:d=3",
    "-f", "lavfi",
    "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
    "-i", titlePng,
    "-i", subPng,
    "-filter_complex", fc,
    "-map", "[v]",
    "-map", "1:a",
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-r", "30",
    "-c:a", "aac",
    "-shortest",
    "-movflags", "+faststart",
    out,
  ]);
  report(name, out);
}

// A logo placeholder clip: Navy background, the real logo centred, silent stereo audio.
function makeLogoClip(name, logo) {
  const out = join(outDir, name);
  const fc =
    "[2:v]scale=900:-1[lg];" +
    "[0:v][lg]overlay=(W-w)/2:(H-h)/2,format=yuv420p[v]";
  run(name, [
    "-y",
    "-f", "lavfi",
    "-i", "color=c=" + NAVY + ":s=1920x1080:r=30:d=3",
    "-f", "lavfi",
    "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
    "-i", logo,
    "-filter_complex", fc,
    "-map", "[v]",
    "-map", "1:a",
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-r", "30",
    "-c:a", "aac",
    "-shortest",
    "-movflags", "+faststart",
    out,
  ]);
  report(name, out);
}

if (logoPath) {
  console.log("make-brand-video-assets: logo mode, using " + logoPath);
  makeLogoClip("intro.mp4", logoPath);
  makeLogoClip("outro.mp4", logoPath);
  const wm = join(outDir, "watermark.png");
  copyFileSync(logoPath, wm);
  report("watermark.png (copied from logo)", wm);
} else {
  assertPillow("make-brand-video-assets");
  console.log("make-brand-video-assets: placeholder mode (text only, no logo). Using font " + font);
  const wm = join(outDir, "watermark.png");
  renderWatermark({ fontPath: font, outPath: wm });
  report("watermark.png", wm);

  const tmp = mkdtempSync(join(tmpdir(), "brand-assets-"));
  try {
    makeTextClip("intro.mp4", "INTRO PLACEHOLDER - replace in public/brand-assets", tmp);
    makeTextClip("outro.mp4", "OUTRO PLACEHOLDER - replace in public/brand-assets", tmp);
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}

console.log("make-brand-video-assets: done.");
