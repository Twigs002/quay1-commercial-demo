/**
 * Video brander settings. Read this block at a glance before changing the look
 * of a branded clip.
 *
 * The branding runs entirely in the broker's browser with ffmpeg.wasm. Nothing
 * is uploaded and no server or key is involved, so there is no guard flag here:
 * the tool touches no live system and sends nothing. See docs/BROKER-GUIDE.md.
 *
 * Colours are transcribed from the Quay 1 brand guidelines. Blue #3D5BA6,
 * Yellow #FDC503, Light Blue #98C5ED, Red #D20A03, Navy #1B2A4A.
 */

export const VIDEO = {
  /** Every segment is normalised to this frame so the joins are clean. */
  WIDTH: 1920,
  HEIGHT: 1080,
  FPS: 30,

  /**
   * Letterbox colour for portrait or odd-ratio phone footage. The clip is
   * fitted inside 16:9 and never stretched: the bars are filled with this
   * brand colour. Quay 1 Navy reads best behind video. Hex for ffmpeg pad.
   */
  PAD_COLOUR: "0x1B2A4A",

  /**
   * Watermark width as a fraction of the frame width, so it scales with any
   * resolution. Marthinus asked for the tag "a bit smaller", so 0.14 (about
   * 269px on 1920) rather than the chunkier first cut.
   */
  WATERMARK_WIDTH_PCT: 0.14,

  /** Watermark padding from the frame edge, as a fraction of frame width. */
  WATERMARK_PAD_PCT: 0.025,

  /**
   * x264 preset for the in-browser encode. ffmpeg.wasm is far slower than a
   * native ffmpeg, so we trade a little file size for speed. "ultrafast" keeps
   * a 2 to 5 minute clip workable in the browser.
   */
  X264_PRESET: "ultrafast",
  X264_CRF: 23,

  /**
   * Soft ceiling on the input file size, in megabytes. Over this we warn the
   * broker before loading the whole file into browser memory. This is the
   * measured safe limit, not a hard block: see docs/BROKER-GUIDE.md for the
   * numbers behind it.
   */
  MAX_INPUT_MB: 500,

  /** Where the brand assets are served from (public/brand-assets). */
  ASSET_BASE: "/brand-assets",

  /** Where the self-hosted ffmpeg.wasm core is served from (public/ffmpeg). */
  CORE_BASE: "/ffmpeg",
} as const;

/** Default output stem when the tool is opened without a property. */
export const DEFAULT_OUTPUT_STEM = "Q1-Commercial-listing-branded";

/** Build the output filename from a property or listing name. */
export function brandedFilename(rawName: string | null | undefined): string {
  const cleaned = (rawName ?? "")
    .trim()
    .replace(/\.[a-z0-9]+$/i, "") // drop any extension the caller passed
    .replace(/[^a-z0-9]+/gi, "-") // spaces and punctuation to hyphens
    .replace(/^-+|-+$/g, "");
  if (!cleaned) return `${DEFAULT_OUTPUT_STEM}.mp4`;
  // Avoid doubling the prefix if the caller already passed a full stem.
  const stem = /^q1-commercial-/i.test(cleaned)
    ? cleaned
    : `Q1-Commercial-${cleaned}`;
  const withSuffix = /-branded$/i.test(stem) ? stem : `${stem}-branded`;
  return `${withSuffix}.mp4`;
}
