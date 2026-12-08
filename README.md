# Quay 1 Commercial

Commercial map and stock platform for Quay 1 International Realty. Stack: Next.js, Supabase, Vercel. Quay 1 Commercial only.

This repo is mid-migration from a static demo (kept in `legacy/`) to Next.js plus Supabase. The migration foundation runs locally on fictional data with no database.

## Run it locally

```
npm install
npm run dev
```

Open http://localhost:3000 and sign in with any of the fictional broker accounts (restricted to @quay1.co.za).

No Supabase, no keys and no network database are needed for local work, because `DATA_MODE=fictional` serves a local fictional seed.

## Guard flags (resting values)

Read these at a glance before any run. They live in `config/flags.ts` and are read from the environment, so they are armed only in a deployed environment, never committed armed. Full names are in `.env.example`.

```
DATA_MODE=fictional          serve the local fictional seed, never touch Supabase
DRIVE_WRITE_ENABLED=0        no Google Drive folders or files are created
EMAIL_SEND_ENABLED=0         automated emails go to the dry-run outbox, nothing sends
AUTOMATIONS_ENABLED=0        scheduled jobs write a dry-run log only
MAP_PROVIDER=osm             keyless OpenStreetMap plus keyless Esri satellite, R0
```

Inert by default. No deploys, no migrations applied, no keys created, no Google Cloud or Drive changes are done from this repo. Pagan does all of those. See the aiOS Arming Procedure.

## Data

`DATA_MODE=fictional` is the resting state. The seed in `lib/data/seed.fictional.ts` is entirely invented: no real names, numbers, IDs or addresses. Suburb names are real geographic areas only. Real stock (Century City, Tyger Valley and the rest) is captured by hand later, under `DATA_MODE=live`.

## Supabase

The schema is authored in `supabase/migrations/0001_init.sql` and is not applied from here. Pagan applies it to the Supabase project. The live data provider (`DATA_MODE=live`) is scaffolded and fails loud until wired.

## Map, satellite and Street View

`MAP_PROVIDER=osm` uses keyless OpenStreetMap tiles with a keyless Esri satellite layer, and Street View uses Google's keyless public embed. Current running cost: R0. Setting `MAP_PROVIDER=google` would need a Google Maps Platform key and carries a ZAR cost, so do not set it without one.

## Layout

```
app/              Next.js App Router pages (today, map, pipeline, tasks, reports) and login
components/       shared UI, providers, map
lib/              types, data access, Supabase clients
config/flags.ts   guard flags, read at a glance
supabase/         migrations (authored, not applied)
scripts/          check-dashes.mjs and helpers
docs/             OPEN-QUESTIONS, ROADMAP, demo script, reference screenshots
legacy/           the previous static demo, frozen for reference
```

## Commercial video brander

An in-browser tool that adds a Quay 1 Commercial intro, an outro, and a small corner logo (watermark, bottom right) to a listing walkthrough video. Brokers reach it at `/brand-video`, from the "Brand video" nav item, or from a "Brand a walkthrough video" button on each building and unit in the Map and stock pop-out.

It runs entirely client side using ffmpeg.wasm. The video never leaves the broker's browser: no upload, no sign in, no YouTube API, no server, no cost. Because it touches no live system and sends nothing, it has no guard flag. Portrait phone footage is fitted onto a 16:9 Quay 1 Navy background (never stretched), and a "Keep original audio" toggle (default on) lets brokers drop the sound when they filmed muted. Output is named `Q1-Commercial-<property or listing name>-branded.mp4`. The broker uploads it to YouTube themselves and pastes the 11 character video ID into the listing (into PropData, and into the new YouTube video ID field on the building or unit in this app).

Files involved, at a high level:

```
app/(app)/brand-video    the page
components/video          the UI
lib/video                 the ffmpeg.wasm branding logic
config/video.ts           VIDEO settings (dimensions, watermark size, and so on)
public/brand-assets       intro.mp4, outro.mp4, watermark.png
public/ffmpeg             the ffmpeg core, restored by a postinstall step
```

### Run it locally

```
npm install    # a postinstall copies the ffmpeg core into public/ffmpeg
npm run dev
```

Then open http://localhost:3000/brand-video.

### Brand assets

The repo ships palette placeholders in `public/brand-assets/`: coloured cards with text, no logo. Any missing asset is simply skipped. To swap in the real approved brand:

- On the Gmail thread "Flow - Listing Video" (from Siya, marketing) there are two attachments. Save "quay 1 tag.png" as `public/brand-assets/watermark.png`, and "blue end screen.png" as `public/brand-assets/outro.mp4` (it is a still, so turn it into a short clip).
- The full Quay 1 logo files are in the shared Drive "Brand assets" folder.
- Helper: `npm run make:video-assets -- --logo <logo.png>` rebuilds the intro and outro from a logo PNG. Running `npm run make:video-assets` with no logo regenerates the placeholders. `npm run make:samples` regenerates test clips into `samples/`.
- Marthinus asked for the tag to be "a bit smaller", which is why the watermark width is set conservatively. Adjust it at `VIDEO.WATERMARK_WIDTH_PCT` in `config/video.ts`.

### Migration

A draft migration, `supabase/migrations/0002_video_youtube_id.sql`, adds a `youtube_video_id` column to buildings and units. It is authored, not applied. Pagan applies it herself.

### Deploy

Pagan deploys to Vercel herself. The ffmpeg core is self hosted and restored by the postinstall step at build time, so no special headers (no COOP or COEP) are needed, and the map and Street View are unaffected.

## House rules

- No em dashes or en dashes anywhere. Run `npm run check:dashes` before committing.
- Costs in ZAR.
- Feature branches, draft PRs, complete files, never merge without Pagan.
