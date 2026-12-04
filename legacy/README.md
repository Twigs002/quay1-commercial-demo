# Quay 1 Commercial — Property Platform (demo)

A map-first commercial-property platform for **Quay 1 International Realty** — the proprietary
"Stealth"-style tool: every building a pin, every pin a live book of owners, tenants, leases,
units (with amps) and call notes. Plus the Property24 video brander.

**100% free to run. No API keys. No accounts.** Map is Leaflet + OpenStreetMap (no Google billing).
Street View uses Google's keyless public embed. Auth is a demo Google gate restricted to `@quay1.co.za`.

## Run it

```bash
cd quay1-commercial-demo
python3 -m http.server 8787
# open http://localhost:8787  → "Sign in with Google" → pick a @quay1.co.za account
```

## What's in the demo

| Area | Feature |
|---|---|
| **Login** | Google-styled account chooser, hard-locked to `@quay1.co.za` (blocks personal Gmail/other domains) |
| **Map** | Leaflet map, colour-coded pins (🟢 available / 🔴 let / 🟡 for sale), Map ↔ Satellite toggle |
| **Property card** | Erf/GLA/zoning/type, owners, units table (size · amps · rental · tenant · lease expiry), notes trail with add-note |
| **Street View** | Keyless embedded Google Street View overlay — "walk the road" |
| **Owner search** | Type an owner → all their buildings (e.g. Growthpoint → 3) |
| **Enquiry matcher** | Tenant brief (size/amps/suburb) → ranked matching units |
| **Pipeline** | Deal kanban: lead → viewing → offer → signed |
| **Tasks** | Lease-expiry follow-up engine (flags ≤6 months) |
| **Reports** | KPIs, deals-by-broker, buildings-by-suburb |
| **Video Brander** | `tools/video-brander/` — ffmpeg script that burns Quay 1 intro/outro/watermark into a listing clip |

Seed data includes the 6 real properties from the brief plus ~12 plausible ones (18 buildings, 14 owners, 12 tenants, 10 deals).

## Architecture

Vanilla JS, no build step. `window.Q1` namespace. See `CONTRACT.md` for the data schema and module contracts.
`index.html` → `tokens.css`/`app.css`/`auth.css` + `js/{data,map,filters,extras,auth,app}.js`.

## Production path (when ready, still cheap)

- Swap the demo auth for real Google sign-in (Google Identity Services / Supabase Auth, `hd=quay1.co.za`) — ~15 min with a free GCP OAuth client.
- Move seed data from `js/data.js` to Supabase (Postgres + Auth + photo storage), ~R465/mo Pro tier.
- Host on Cloudflare Pages (free, commercial-OK).
- Optional: swap Leaflet → Google Maps if you want Street View embedded *inside* the card rather than an overlay (adds Maps billing).
