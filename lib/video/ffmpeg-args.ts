/**
 * Builds the ffmpeg argument list for branding a clip. This is a pure function
 * with no browser or ffmpeg.wasm dependency, so the filtergraph logic can be
 * read and reasoned about on its own. It mirrors the proven filtergraph from
 * the original command line brander (legacy/tools/video-brander/brand.sh):
 *
 *   A) Normalise every segment to WIDTHxHEIGHT at FPS. Portrait or odd ratio
 *      footage is fitted inside the frame (never stretched) and the bars are
 *      padded with the brand colour.
 *   B) Overlay the watermark on the main clip, sized as a fraction of the frame
 *      width so it works at any resolution, bottom right.
 *   C) Concat intro + branded main + outro into one clean file.
 *
 * Audio:
 *   keepAudio true  -> each segment's audio is normalised and concatenated.
 *   keepAudio false -> video only concat, output muted (-an). Brokers often
 *                      film with the sound off, so this is a real option.
 */

import { VIDEO } from "@/config/video";

export interface BrandArgsInput {
  /** Names of files already written into the ffmpeg.wasm filesystem. */
  mainName: string;
  introName?: string | null;
  outroName?: string | null;
  watermarkName?: string | null;
  outName: string;
  keepAudio: boolean;
}

export function buildBrandArgs(input: BrandArgsInput): string[] {
  const { mainName, introName, outroName, watermarkName, outName, keepAudio } =
    input;

  const W = VIDEO.WIDTH;
  const H = VIDEO.HEIGHT;
  const FPS = VIDEO.FPS;

  // Shared scale + pad + fps recipe: fit inside the frame, centre on brand
  // colour bars, square pixels, constant frame rate. Never stretches.
  const vscale =
    `scale=${W}:${H}:force_original_aspect_ratio=decrease,` +
    `pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=${VIDEO.PAD_COLOUR},` +
    `setsar=1,fps=${FPS}`;

  // Shared audio recipe so every kept segment has a compatible stereo track.
  const ascale =
    "aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo," +
    "aresample=async=1";

  // Assemble inputs in order: [intro?] main [watermark?] [outro?].
  const inputs: string[] = [];
  const pushInput = (name: string) => {
    inputs.push("-i", name);
    return inputs.length / 2 - 1; // ffmpeg input index of the file just added
  };

  let filter = "";
  const concatRefs: string[] = [];
  let seg = 0;

  // --- intro (optional) ---
  if (introName) {
    const idx = pushInput(introName);
    filter += `[${idx}:v]${vscale}[v${seg}];`;
    if (keepAudio) filter += `[${idx}:a]${ascale}[a${seg}];`;
    concatRefs.push(keepAudio ? `[v${seg}][a${seg}]` : `[v${seg}]`);
    seg += 1;
  }

  // --- main clip (always) + optional watermark ---
  const mainIdx = pushInput(mainName);
  if (watermarkName) {
    const wmIdx = pushInput(watermarkName);
    const wmW = Math.round(W * VIDEO.WATERMARK_WIDTH_PCT);
    const pad = Math.round(W * VIDEO.WATERMARK_PAD_PCT);
    // normalise main video, scale the logo to a fraction of the width, overlay
    filter += `[${mainIdx}:v]${vscale}[mainv];`;
    filter += `[${wmIdx}:v]scale=${wmW}:-1[wm];`;
    filter += `[mainv][wm]overlay=W-w-${pad}:H-h-${pad}[v${seg}];`;
  } else {
    filter += `[${mainIdx}:v]${vscale}[v${seg}];`;
  }
  if (keepAudio) filter += `[${mainIdx}:a]${ascale}[a${seg}];`;
  concatRefs.push(keepAudio ? `[v${seg}][a${seg}]` : `[v${seg}]`);
  seg += 1;

  // --- outro (optional) ---
  if (outroName) {
    const idx = pushInput(outroName);
    filter += `[${idx}:v]${vscale}[v${seg}];`;
    if (keepAudio) filter += `[${idx}:a]${ascale}[a${seg}];`;
    concatRefs.push(keepAudio ? `[v${seg}][a${seg}]` : `[v${seg}]`);
    seg += 1;
  }

  // --- concat all segments ---
  // n=1 (main only, no intro/outro) is a harmless pass through.
  if (keepAudio) {
    filter += `${concatRefs.join("")}concat=n=${seg}:v=1:a=1[outv][outa]`;
  } else {
    filter += `${concatRefs.join("")}concat=n=${seg}:v=1:a=0[outv]`;
  }

  const args: string[] = [...inputs, "-filter_complex", filter, "-map", "[outv]"];
  if (keepAudio) {
    args.push("-map", "[outa]", "-c:a", "aac", "-b:a", "192k");
  } else {
    args.push("-an");
  }
  args.push(
    "-c:v",
    "libx264",
    "-preset",
    VIDEO.X264_PRESET,
    "-crf",
    String(VIDEO.X264_CRF),
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    outName,
  );

  return args;
}
