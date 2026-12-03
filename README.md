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

## House rules

- No em dashes or en dashes anywhere. Run `npm run check:dashes` before committing.
- Costs in ZAR.
- Feature branches, draft PRs, complete files, never merge without Pagan.
