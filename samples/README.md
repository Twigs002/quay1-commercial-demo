# Video brander test samples

Short test clips for the in-browser video brander, and a branded output produced
by the tool itself. Real broker footage is 2 to 5 minutes, so these are trimmed
to 30 seconds to keep the repo light. The full length clips are regenerated with
`npm run make:samples` (they are gitignored, see below).

## Committed here

| File | What it is |
| ---- | ---------- |
| `portrait-sample-30s.mp4` | A true portrait clip (1080 x 1920), the hard case. Stands in for phone footage held upright. |
| `portrait-sample-30s-branded.mp4` | The same clip after the tool branded it: Quay 1 intro, outro and corner logo, letterboxed to 1920 x 1080 on the brand Navy background, audio kept. Produced by the browser tool, not by a script. |

The branded output runs 36.1 seconds: a 3 second intro, the 30 second clip, and a
3 second outro. It is 1920 x 1080 at 30 fps with a stereo 44100 audio track.

## Measured processing time (the feasibility number)

Run in the browser (the real path, ffmpeg.wasm single thread core, x264 ultrafast),
on this machine. Both the short clips above and the full 2.5 minute clips below
were branded end to end in the browser, not by a script:

| Input | Length | File size | Processing time | Per minute of video |
| ----- | ------ | --------- | --------------- | ------------------- |
| Portrait 1080 x 1920 | 30 s | 9 MB | about 28 s | about 56 s |
| Landscape 1920 x 1080 | 30 s | 24 MB | about 25 s | about 50 s |
| Portrait 1080 x 1920 | 2 min 30 s | 44 MB | about 146 s | about 58 s |
| Landscape 1920 x 1080 | 2 min 30 s | 117 MB | about 130 s | about 52 s |

So branding runs at roughly 0.85 to 1 times real time in the browser, and the per
minute figure holds steady from 30 seconds up to 2.5 minutes. A 5 minute clip
takes about 4 to 5 minutes. The full length runs completed with no out of memory
even on the 117 MB landscape file, so the browser handles typical phone clips and
no server side fallback is needed. Very large 4K files (over about 500 MB) are
warned about before loading, since the whole file is held in browser memory: see
config/video.ts MAX_INPUT_MB.

The full length branded outputs are large (the 2.5 minute portrait output is about
56 MB, the landscape output about 263 MB because the synthetic testsrc pattern
compresses poorly), so they are not committed. Regenerate them by running the
tool on samples/portrait-sample.mp4 and samples/landscape-sample.mp4. The 30
second portrait output IS committed here as a viewable example.

## Regenerate

- Full length samples (2.5 minutes, gitignored because they are large):
  `npm run make:samples`
- The 30 second clips here were trimmed from those with:
  `ffmpeg -t 30 -i samples/portrait-sample.mp4 -c copy samples/portrait-sample-30s.mp4`

## Gitignored (too large for the repo, regenerate as above)

- `samples/portrait-sample.mp4` (full 2.5 minute portrait)
- `samples/landscape-sample.mp4` (full 2.5 minute landscape)
- `samples/landscape-sample-30s.mp4` (30 second landscape, testsrc compresses poorly)
