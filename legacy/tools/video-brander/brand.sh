#!/usr/bin/env bash
#
# Property24 Video Brander  -  Quay 1 International Realty
# ---------------------------------------------------------------------------
# WHY THIS EXISTS
#   Agents film listing walk-throughs on their phones. Property24 rejects raw,
#   un-branded agent footage, so every clip has to carry the Quay 1 ("Key One")
#   identity before it goes live. The accepted workflow is:
#
#       1. Film the listing on a phone.
#       2. Run this script to burn in a Quay 1 intro, outro and corner logo.
#       3. Upload the branded MP4 to YouTube (unlisted is fine).
#       4. Copy the YouTube video ID and paste it into the Property24 listing.
#
#   This script does step 2. It takes a raw clip and produces a polished,
#   on-brand MP4 ready for YouTube.
#
# USAGE
#       ./brand.sh input.mp4 [output.mp4]
#
#   If no output name is given, the result is written next to the input as
#   "<input>-quay1.mp4".
#
# ASSETS (optional - dropped into ./assets/, see assets/README.txt)
#       assets/intro.mp4      played before the clip
#       assets/outro.mp4      played after the clip
#       assets/watermark.png  logo overlaid bottom-right throughout the clip
#
#   Any missing asset is simply skipped - the script still produces output.
# ---------------------------------------------------------------------------

set -euo pipefail

# --- 0. Locate ourselves & our assets ---------------------------------------
# Resolve the directory this script lives in so assets/ is found no matter
# where the user runs it from.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ASSETS_DIR="$SCRIPT_DIR/assets"

INTRO="$ASSETS_DIR/intro.mp4"
OUTRO="$ASSETS_DIR/outro.mp4"
WATERMARK="$ASSETS_DIR/watermark.png"

# Normalisation target - every segment is forced to this so concat is clean.
WIDTH=1920
HEIGHT=1080
FPS=30

# --- 1. Preflight: is ffmpeg available? -------------------------------------
if ! command -v ffmpeg >/dev/null 2>&1; then
  echo "ERROR: ffmpeg is not installed or not on your PATH." >&2
  echo "       Install it with:  brew install ffmpeg" >&2
  echo "       (On Debian/Ubuntu:  sudo apt-get install ffmpeg)" >&2
  exit 1
fi

# --- 2. Validate arguments --------------------------------------------------
if [[ $# -lt 1 || $# -gt 2 ]]; then
  echo "Usage: $(basename "$0") input.mp4 [output.mp4]" >&2
  echo "       Brands a listing clip with the Quay 1 intro, outro and logo." >&2
  exit 1
fi

INPUT="$1"
if [[ ! -f "$INPUT" ]]; then
  echo "ERROR: input file not found: $INPUT" >&2
  exit 1
fi

# Default output name: <input-without-extension>-quay1.mp4
if [[ $# -eq 2 ]]; then
  OUTPUT="$2"
else
  INPUT_DIR="$(cd "$(dirname "$INPUT")" && pwd)"
  INPUT_BASE="$(basename "$INPUT")"
  INPUT_STEM="${INPUT_BASE%.*}"
  OUTPUT="$INPUT_DIR/${INPUT_STEM}-quay1.mp4"
fi

# --- 3. Report what we found ------------------------------------------------
echo "Quay 1 Video Brander"
echo "  input      : $INPUT"
echo "  output     : $OUTPUT"
echo "  normalising: ${WIDTH}x${HEIGHT} @ ${FPS}fps"
[[ -f "$INTRO"     ]] && echo "  intro      : $INTRO"     || echo "  intro      : (none - skipping)"
[[ -f "$OUTRO"     ]] && echo "  outro      : $OUTRO"     || echo "  outro      : (none - skipping)"
[[ -f "$WATERMARK" ]] && echo "  watermark  : $WATERMARK" || echo "  watermark  : (none - skipping)"
echo

# ---------------------------------------------------------------------------
# 4. Build the ffmpeg command.
#
#    The job has two independent concerns that we handle in one filtergraph:
#
#    A) WATERMARK the main clip.
#       The raw clip is scaled/padded to 1920x1080 @ 30fps, then the logo PNG
#       is overlaid in the bottom-right corner with ~24px padding. This gives
#       us a single branded "middle" segment.
#
#    B) CONCAT intro + branded-middle + outro.
#       The intro and outro may be any size/codec/fps, so we normalise each to
#       exactly the same resolution, fps and audio layout as the middle before
#       concatenating. The concat filter requires every input to match, which
#       is why we re-encode rather than stream-copy.
#
#    We assemble the input list and the filtergraph dynamically so that a
#    missing intro/outro/watermark just drops out of the graph cleanly.
# ---------------------------------------------------------------------------

# INPUTS[] collects "-i <file>" pairs; the Nth video input is referenced as
# [N:v] and its audio as [N:a] inside the filtergraph.
INPUTS=()
FILTER=""        # the growing filtergraph string
CONCAT_REFS=""   # list of normalised segments, e.g. "[v0][a0][v1][a1]"
SEG_COUNT=0      # how many segments we will concat together

# Shared scale+pad+fps recipe applied to every VIDEO stream so each segment is
# letterboxed (never stretched) to 1920x1080 and runs at a constant 30fps:
#   scale=...force_original_aspect_ratio=decrease  -> fit inside the frame
#   pad=...:(ow-iw)/2:(oh-ih)/2                     -> centre on black bars
#   setsar=1                                        -> square pixels
#   fps=30                                          -> constant frame rate
VSCALE="scale=${WIDTH}:${HEIGHT}:force_original_aspect_ratio=decrease,pad=${WIDTH}:${HEIGHT}:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=${FPS}"

# Shared audio recipe so every segment has a compatible stereo 44.1kHz track
# even if a source clip was silent (aresample keeps A/V in sync on concat).
ASCALE="aformat=sample_fmts=fltp:sample_rates=44100:channel_layouts=stereo,aresample=async=1"

# --- 4a. INTRO (optional) ---------------------------------------------------
if [[ -f "$INTRO" ]]; then
  INPUTS+=( -i "$INTRO" )
  IDX=$(( ${#INPUTS[@]} / 2 - 1 ))   # input index of the file just added
  # Normalise intro video+audio into labelled segment streams.
  FILTER+="[${IDX}:v]${VSCALE}[v${SEG_COUNT}];"
  FILTER+="[${IDX}:a]${ASCALE}[a${SEG_COUNT}];"
  CONCAT_REFS+="[v${SEG_COUNT}][a${SEG_COUNT}]"
  SEG_COUNT=$(( SEG_COUNT + 1 ))
fi

# --- 4b. MAIN CLIP (always) + optional watermark overlay --------------------
INPUTS+=( -i "$INPUT" )
MAIN_IDX=$(( ${#INPUTS[@]} / 2 - 1 ))

if [[ -f "$WATERMARK" ]]; then
  # The watermark PNG is loaded as its own input and reused for the whole clip.
  INPUTS+=( -i "$WATERMARK" )
  WM_IDX=$(( ${#INPUTS[@]} / 2 - 1 ))
  # 1) normalise the main clip video            -> [mainv]
  # 2) overlay the logo bottom-right, 24px pad   -> [v<seg>]
  #    overlay x = main_width  - logo_width  - 24
  #    overlay y = main_height - logo_height - 24
  FILTER+="[${MAIN_IDX}:v]${VSCALE}[mainv];"
  FILTER+="[mainv][${WM_IDX}:v]overlay=W-w-24:H-h-24[v${SEG_COUNT}];"
else
  # No watermark: just normalise the main clip video.
  FILTER+="[${MAIN_IDX}:v]${VSCALE}[v${SEG_COUNT}];"
fi
# Normalise the main clip audio regardless of watermark.
FILTER+="[${MAIN_IDX}:a]${ASCALE}[a${SEG_COUNT}];"
CONCAT_REFS+="[v${SEG_COUNT}][a${SEG_COUNT}]"
SEG_COUNT=$(( SEG_COUNT + 1 ))

# --- 4c. OUTRO (optional) ---------------------------------------------------
if [[ -f "$OUTRO" ]]; then
  INPUTS+=( -i "$OUTRO" )
  IDX=$(( ${#INPUTS[@]} / 2 - 1 ))
  FILTER+="[${IDX}:v]${VSCALE}[v${SEG_COUNT}];"
  FILTER+="[${IDX}:a]${ASCALE}[a${SEG_COUNT}];"
  CONCAT_REFS+="[v${SEG_COUNT}][a${SEG_COUNT}]"
  SEG_COUNT=$(( SEG_COUNT + 1 ))
fi

# --- 4d. CONCAT all segments ------------------------------------------------
# concat=n=<segments>:v=1:a=1 stitches the labelled [v][a] pairs into one
# continuous video [outv] + audio [outa]. If there is only one segment (just
# the main clip, no intro/outro) concat with n=1 is a harmless pass-through.
FILTER+="${CONCAT_REFS}concat=n=${SEG_COUNT}:v=1:a=1[outv][outa]"

# --- 5. Encode --------------------------------------------------------------
echo "Branding... (this re-encodes, so it may take a little while)"
ffmpeg -y -hide_banner -loglevel warning -stats \
  "${INPUTS[@]}" \
  -filter_complex "$FILTER" \
  -map "[outv]" -map "[outa]" \
  -c:v libx264 -preset medium -crf 20 -pix_fmt yuv420p \
  -c:a aac -b:a 192k \
  -movflags +faststart \
  "$OUTPUT"

echo
echo "Done -> $OUTPUT"
echo "Next: upload this file to YouTube, then paste the YouTube video ID into"
echo "      the Property24 listing."
