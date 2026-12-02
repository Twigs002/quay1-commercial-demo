# Property24 Video Brander

A tiny command-line tool that burns the Quay 1 International Realty ("Key One")
intro, outro and corner logo into a listing video, so it is accepted by
Property24.

## Why

Property24 rejects raw, un-branded agent footage. Agents film listings on their
phones, so every clip needs the Quay 1 identity added before it goes live. The
workflow is:

1. Film the listing on a phone.
2. **Brand the clip with this tool.**
3. Upload the branded MP4 to YouTube (unlisted is fine).
4. Paste the YouTube video ID into the Property24 listing.

This tool handles step 2.

## Prerequisites

[ffmpeg](https://ffmpeg.org/) must be installed and on your `PATH`:

```sh
brew install ffmpeg
```

(The script checks for ffmpeg and prints this hint if it is missing.)

## Add your brand assets

Drop these three files into `assets/` (see `assets/README.txt` for specs):

| File                   | Purpose                                      |
| ---------------------- | -------------------------------------------- |
| `assets/intro.mp4`     | Quay 1 opening sting (before the clip)       |
| `assets/outro.mp4`     | Quay 1 closing card (after the clip)         |
| `assets/watermark.png` | Corner logo (bottom-right, throughout)       |

Any missing asset is skipped - the tool still produces a branded output with
whatever assets are present.

## Run

```sh
./brand.sh my-listing.mp4
```

This writes `my-listing-quay1.mp4` next to the input. To choose the output name:

```sh
./brand.sh my-listing.mp4 branded.mp4
```

The script normalises every segment to 1920x1080 @ 30fps, overlays the logo in
the bottom-right (~24px padding), and stitches intro + clip + outro into one
clean MP4 ready to upload to YouTube.

## Scaling up (out of scope for this demo)

In production this could be wrapped as a drag-and-drop web app backed by a small
server-side ffmpeg worker: the agent drops a clip in the browser, the worker
brands it with these same ffmpeg steps and returns the finished MP4 (or uploads
straight to YouTube and returns the video ID). `index.html` includes a mock of
that drag-and-drop experience; the actual branding in this free demo runs via
`brand.sh`.
