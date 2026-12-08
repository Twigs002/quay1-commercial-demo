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
on this machine:

| Input | Length | Processing time | Per minute of video |
| ----- | ------ | --------------- | ------------------- |
| Portrait 1080 x 1920 | 30 s | about 28 s | about 56 s |
| Landscape 1920 x 1080 | 30 s | about 25 s | about 50 s |

So branding runs at roughly 0.85 times real time in the browser. A 2 minute clip
takes about 2 minutes, a 5 minute clip about 4 to 5 minutes. This is well within
reach for a broker, so no server side fallback is needed for typical phone clips.
Very large 4K files (over about 500 MB) are warned about before loading, since the
whole file is held in browser memory: see config/video.ts MAX_INPUT_MB.

## Regenerate

- Full length samples (2.5 minutes, gitignored because they are large):
  `npm run make:samples`
- The 30 second clips here were trimmed from those with:
  `ffmpeg -t 30 -i samples/portrait-sample.mp4 -c copy samples/portrait-sample-30s.mp4`

## Gitignored (too large for the repo, regenerate as above)

- `samples/portrait-sample.mp4` (full 2.5 minute portrait)
- `samples/landscape-sample.mp4` (full 2.5 minute landscape)
- `samples/landscape-sample-30s.mp4` (30 second landscape, testsrc compresses poorly)
