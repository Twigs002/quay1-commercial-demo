// Shared text rasteriser for the brand asset scripts.
// The ffmpeg build on this machine was compiled without libfreetype, so the drawtext
// filter is not available. We render text to transparent PNGs with Python Pillow (which is
// installed and uses the real macOS font), then the asset scripts composite those PNGs with
// ffmpeg's overlay filter. This keeps ffmpeg as the video engine and only borrows Pillow for text.
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

// Pick the first font that exists on this macOS machine.
const FONT_CANDIDATES = [
  "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
  "/System/Library/Fonts/Supplemental/Arial.ttf",
  "/Library/Fonts/Arial.ttf",
  "/System/Library/Fonts/Helvetica.ttc",
];

export function findFont() {
  const font = FONT_CANDIDATES.find((f) => existsSync(f));
  if (!font) {
    throw new Error("no usable font found. Tried:\n  " + FONT_CANDIDATES.join("\n  "));
  }
  return font;
}

// Verify Python and Pillow are present, so callers can fail with a clear message.
export function assertPillow(scriptName) {
  const res = spawnSync("python3", ["-c", "import PIL"], { stdio: "ignore" });
  if (res.status !== 0) {
    console.error(
      scriptName +
        ": needs Python Pillow to render text (this ffmpeg lacks the drawtext filter).\n" +
        "Install it with:  python3 -m pip install Pillow"
    );
    process.exit(1);
  }
}

function runPython(py, args, label) {
  const res = spawnSync("python3", ["-c", py, ...args], { stdio: ["ignore", "pipe", "pipe"], encoding: "utf8" });
  if (res.status !== 0) {
    throw new Error("Pillow render failed for " + label + "\n" + (res.stderr || res.error || "(no stderr)"));
  }
  return res.stdout.trim();
}

const TEXT_PY = `
import sys
from PIL import Image, ImageDraw, ImageFont
text, font_path, size, color, out = sys.argv[1:6]
size = int(size)
r, g, b, a = [int(x) for x in color.split(",")]
font = ImageFont.truetype(font_path, size)
probe = ImageDraw.Draw(Image.new("RGBA", (1, 1)))
bb = probe.textbbox((0, 0), text, font=font)
w, h = bb[2] - bb[0], bb[3] - bb[1]
pad = max(6, size // 6)
img = Image.new("RGBA", (w + 2 * pad, h + 2 * pad), (0, 0, 0, 0))
ImageDraw.Draw(img).text((pad - bb[0], pad - bb[1]), text, font=font, fill=(r, g, b, a))
img.save(out)
print(str(img.width) + " " + str(img.height))
`;

// Render one line of text to a transparent PNG sized tightly to the glyphs.
// color is [r, g, b, a]. Returns { width, height }.
export function renderTextPng({ text, fontPath, fontSize, color, outPath }) {
  const out = runPython(
    TEXT_PY,
    [text, fontPath, String(fontSize), color.join(","), outPath],
    "text '" + text + "'"
  );
  const [width, height] = out.split(/\s+/).map(Number);
  return { width, height };
}

const WATERMARK_PY = `
import sys
from PIL import Image, ImageDraw, ImageFont
font_path, out = sys.argv[1:3]
W, H = 360, 120
# Brand palette: Quay 1 Blue tag, Yellow and white text. No logo artwork, text only.
BLUE = (61, 91, 166, 255)
YELLOW = (253, 197, 3, 255)
WHITE = (255, 255, 255, 255)
img = Image.new("RGBA", (W, H), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
d.rounded_rectangle([4, 4, W - 5, H - 5], radius=18, fill=BLUE)
big = ImageFont.truetype(font_path, 46)
small = ImageFont.truetype(font_path, 22)
def centred(text, font, y, fill):
    bb = d.textbbox((0, 0), text, font=font)
    x = (W - (bb[2] - bb[0])) / 2 - bb[0]
    d.text((x, y), text, font=font, fill=fill)
centred("QUAY 1", big, 22, YELLOW)
centred("COMMERCIAL", small, 78, WHITE)
img.save(out)
print(str(W) + " " + str(H))
`;

// Build the full watermark tag directly in Pillow (rounded blue tag plus two text lines).
export function renderWatermark({ fontPath, outPath }) {
  runPython(WATERMARK_PY, [fontPath, outPath], "watermark");
}
