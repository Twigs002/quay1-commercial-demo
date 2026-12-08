/**
 * In-browser video branding with ffmpeg.wasm.
 *
 * The broker's file is read into browser memory, branded, and handed back as a
 * Blob for download. It never leaves the machine: no upload, no server, no key.
 * The ffmpeg core is self hosted from /public/ffmpeg (copied there by
 * scripts/copy-ffmpeg-core.mjs on install), so nothing is fetched from a CDN
 * and the tool works offline once loaded.
 *
 * This module is browser only. Import it from client components.
 */

import { FFmpeg } from "@ffmpeg/ffmpeg";
import { fetchFile, toBlobURL } from "@ffmpeg/util";
import { VIDEO } from "@/config/video";
import { buildBrandArgs } from "@/lib/video/ffmpeg-args";

export interface BrandOptions {
  /** The broker's raw clip. */
  file: File;
  /** Keep the clip's original sound. Default true. */
  keepAudio: boolean;
  /** 0..1 progress for the encode step. */
  onProgress?: (fraction: number) => void;
  /** Human readable step, for the status line. */
  onStage?: (stage: string) => void;
  /** Raw ffmpeg log lines, for debugging. */
  onLog?: (line: string) => void;
}

export interface BrandResult {
  blob: Blob;
  /** Which optional assets were found and used. */
  used: { intro: boolean; outro: boolean; watermark: boolean };
  /** Wall clock milliseconds for the ffmpeg encode step. */
  encodeMs: number;
}

let ffmpegSingleton: FFmpeg | null = null;

/** True when the browser can run ffmpeg.wasm at all (needs WebAssembly). */
export function browserSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof WebAssembly === "object" &&
    typeof WebAssembly.instantiate === "function"
  );
}

/** Load (once) and return the shared ffmpeg instance. */
export async function getFFmpeg(
  onLog?: (line: string) => void,
): Promise<FFmpeg> {
  if (ffmpegSingleton && ffmpegSingleton.loaded) return ffmpegSingleton;

  const ffmpeg = ffmpegSingleton ?? new FFmpeg();
  ffmpegSingleton = ffmpeg;

  if (onLog) ffmpeg.on("log", ({ message }) => onLog(message));

  // Self hosted single thread core. toBlobURL keeps the worker same origin.
  const base = VIDEO.CORE_BASE;
  await ffmpeg.load({
    coreURL: await toBlobURL(`${base}/ffmpeg-core.js`, "text/javascript"),
    wasmURL: await toBlobURL(`${base}/ffmpeg-core.wasm`, "application/wasm"),
  });
  return ffmpeg;
}

/**
 * Try to load an optional brand asset (intro, outro, watermark) into the
 * ffmpeg filesystem. Returns true if the asset exists and was written, false
 * if it is absent (a missing asset is simply skipped, same as brand.sh).
 */
async function loadOptionalAsset(
  ffmpeg: FFmpeg,
  url: string,
  fsName: string,
): Promise<boolean> {
  try {
    const res = await fetch(url, { cache: "force-cache" });
    if (!res.ok) return false;
    const buf = new Uint8Array(await res.arrayBuffer());
    // A placeholder route can return an HTML 404 with status 200; guard on size.
    if (buf.byteLength < 100) return false;
    await ffmpeg.writeFile(fsName, buf);
    return true;
  } catch {
    return false;
  }
}

const IN_NAME = "input";
const OUT_NAME = "output.mp4";
const INTRO_NAME = "intro.mp4";
const OUTRO_NAME = "outro.mp4";
const WM_NAME = "watermark.png";

/**
 * Brand a single clip. Resolves with a downloadable MP4 Blob.
 * Throws with a readable message on an unsupported browser or an ffmpeg error.
 */
export async function brandVideo(opts: BrandOptions): Promise<BrandResult> {
  if (!browserSupported()) {
    throw new Error(
      "This browser cannot run the brander. Use a recent Chrome, Edge, Firefox or Safari on a laptop or desktop.",
    );
  }

  const { file, keepAudio, onProgress, onStage, onLog } = opts;

  onStage?.("Loading the brander");
  const ffmpeg = await getFFmpeg(onLog);

  if (onProgress) {
    ffmpeg.on("progress", ({ progress }) => {
      if (Number.isFinite(progress)) {
        onProgress(Math.max(0, Math.min(1, progress)));
      }
    });
  }

  // Keep the input extension so ffmpeg picks the right demuxer.
  const ext = (file.name.match(/\.([a-z0-9]+)$/i)?.[1] ?? "mp4").toLowerCase();
  const inName = `${IN_NAME}.${ext}`;

  onStage?.("Reading your clip");
  await ffmpeg.writeFile(inName, await fetchFile(file));

  onStage?.("Adding the Quay 1 branding");
  const used = {
    intro: await loadOptionalAsset(
      ffmpeg,
      `${VIDEO.ASSET_BASE}/intro.mp4`,
      INTRO_NAME,
    ),
    outro: await loadOptionalAsset(
      ffmpeg,
      `${VIDEO.ASSET_BASE}/outro.mp4`,
      OUTRO_NAME,
    ),
    watermark: await loadOptionalAsset(
      ffmpeg,
      `${VIDEO.ASSET_BASE}/watermark.png`,
      WM_NAME,
    ),
  };

  const args = buildBrandArgs({
    mainName: inName,
    introName: used.intro ? INTRO_NAME : null,
    outroName: used.outro ? OUTRO_NAME : null,
    watermarkName: used.watermark ? WM_NAME : null,
    outName: OUT_NAME,
    keepAudio,
  });

  const started = performance.now();
  let code: number;
  try {
    code = await ffmpeg.exec(args);
  } catch (err) {
    throw new Error(
      `The brander could not process this clip. ${
        keepAudio
          ? "If it has no sound track, try turning off Keep original audio. "
          : ""
      }Technical detail: ${err instanceof Error ? err.message : String(err)}`,
    );
  }
  const encodeMs = performance.now() - started;

  if (code !== 0) {
    throw new Error(
      "The brander finished with an error. Try a shorter clip, or turn off Keep original audio.",
    );
  }

  onStage?.("Packaging the download");
  const data = (await ffmpeg.readFile(OUT_NAME)) as Uint8Array;

  // Clean up the virtual filesystem so repeat runs start fresh.
  await safeDelete(ffmpeg, [inName, OUT_NAME, INTRO_NAME, OUTRO_NAME, WM_NAME]);

  const blob = new Blob([data.slice().buffer], { type: "video/mp4" });
  return { blob, used, encodeMs };
}

async function safeDelete(ffmpeg: FFmpeg, names: string[]): Promise<void> {
  for (const n of names) {
    try {
      await ffmpeg.deleteFile(n);
    } catch {
      // not all names exist on every run; ignore
    }
  }
}

/** Quick client side size check against the configured soft ceiling. */
export function sizeWarning(file: File): string | null {
  const mb = file.size / (1024 * 1024);
  if (mb > VIDEO.MAX_INPUT_MB) {
    return `This file is ${mb.toFixed(
      0,
    )} MB. The in-browser brander is reliable up to about ${
      VIDEO.MAX_INPUT_MB
    } MB. Larger files may run out of memory. Try a shorter clip or lower the phone's recording resolution.`;
  }
  return null;
}
