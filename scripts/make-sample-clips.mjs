// Generates test input clips into samples/ using ffmpeg. These stand in for a broker's phone footage
// so the in-browser video brander can be exercised end to end without a real upload.
// Run: node scripts/make-sample-clips.mjs
//
// Note: this ffmpeg build has no drawtext filter (compiled without libfreetype), so the on-clip
// label is rendered to PNG by Pillow (see scripts/brand-text.mjs) and composited with overlay.
import { mkdirSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { spawnSync } from "node:child_process";
import { findFont, assertPillow, renderTextPng } from "./brand-text.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const repoRoot = join(here, "..");
const outDir = join(repoRoot, "samples");

const font = findFont();
assertPillow("make-sample-clips");

mkdirSync(outDir, { recursive: true });

const DURATION = 150; // seconds (2.5 minutes)
const WHITE = [255, 255, 255, 255];

function run(label, args) {
  const res = spawnSync("ffmpeg", args, { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
  if (res.status !== 0) {
    console.error("make-sample-clips: ffmpeg failed for " + label);
    console.error("command: ffmpeg " + args.join(" "));
    console.error(res.stderr || res.error || "(no stderr)");
    process.exit(1);
  }
}

function report(label, file) {
  const mb = statSync(file).size / (1024 * 1024);
  console.log("make-sample-clips: wrote " + label + " -> " + file + " (" + mb.toFixed(2) + " MB)");
}

// testsrc2 video plus a quiet sine tone, a translucent pad and a top-left label PNG overlaid.
function makeClip(name, size, scaleCropVf, labelText, tmp) {
  const out = join(outDir, name);
  const labelPng = join(tmp, name + "-label.png");
  renderTextPng({ text: labelText, fontPath: font, fontSize: 34, color: WHITE, outPath: labelPng });

  const parts = [];
  // Optional scale/crop to force the target aspect (used for the portrait clip).
  const chain = scaleCropVf ? scaleCropVf + "," : "";
  parts.push("[0:v]" + chain + "drawbox=x=0:y=0:w=iw:h=68:color=black@0.5:t=fill[bg]");
  parts.push("[bg][2:v]overlay=18:14,format=yuv420p[v]");
  const fc = parts.join(";");

  run(name, [
    "-y",
    "-f", "lavfi",
    "-i", "testsrc2=s=1920x1080:r=30:d=" + DURATION,
    "-f", "lavfi",
    "-i", "sine=frequency=220:sample_rate=44100:d=" + DURATION,
    "-i", labelPng,
    "-filter_complex", fc,
    "-map", "[v]",
    "-map", "1:a",
    "-c:v", "libx264",
    "-pix_fmt", "yuv420p",
    "-r", "30",
    "-c:a", "aac",
    "-ac", "2",
    "-shortest",
    "-movflags", "+faststart",
    out,
  ]);
  report(name, out);
}

const tmp = mkdtempSync(join(tmpdir(), "sample-clips-"));
try {
  // Landscape 1080p: testsrc2 is already 1920x1080, no scale/crop needed.
  makeClip("landscape-sample.mp4", "1920x1080", null, "LANDSCAPE SAMPLE 1080p", tmp);
  // Portrait 1080x1920: scale the 1920x1080 source up then crop to a true portrait frame.
  makeClip(
    "portrait-sample.mp4",
    "1080x1920",
    "scale=1080:1920:force_original_aspect_ratio=increase,crop=1080:1920",
    "PORTRAIT SAMPLE 1080x1920",
    tmp
  );
} finally {
  rmSync(tmp, { recursive: true, force: true });
}

console.log("make-sample-clips: done.");
