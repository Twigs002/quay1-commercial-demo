# Q1 Commercial Platform — Demo Build Contract

Single-page vanilla-JS app. No framework, no build step, no API keys. Map = Leaflet + OpenStreetMap (free).
All modules attach to the global `window.Q1` namespace. Script load order (set in index.html):
`vendor/leaflet.js → js/data.js → js/map.js → js/filters.js → js/extras.js → js/auth.js → js/app.js`

`js/app.js` is the orchestrator (owned by lead). Each module file below implements ONLY the functions listed and touches ONLY its own file.

---

## DATA SCHEMA — `window.Q1.data` (set by js/data.js)

```js
window.Q1 = window.Q1 || {};
window.Q1.data = {
  buildings: [{
    id: "b1",
    name: "31 Boundary Road",
    address: "31 Boundary Road",
    suburb: "Century City",
    city: "Cape Town",
    lat: -33.892237, lng: 18.517434,
    erfNo: "5029",
    erfSize: 4071,          // m²
    gla: 3234,              // m²
    zoning: "GB3",
    propertyType: "Freehold",   // "Freehold" | "Sectional Title"
    status: "let",          // "available" | "let" | "for_sale"  -> pin colour
    ownerIds: ["o1"],       // array (sectional title may have many)
    photos: [],             // leave [] — UI shows a styled placeholder
    notes: [{ broker: "Matt", date: "2026-11-18", text: "Cold-called owner, not in market, revisit Q2." }],
    units: [{
      unitNo: "A",
      sizeSqm: 3234,
      amps: 400,
      unitType: "Office",   // "Industrial" | "Office" | "Warehouse" | "Retail"
      status: "let",        // "available" | "let" | "for_sale" | "owner_occupied"
      grossRentalPerSqm: 85,  // R/m²/month (null if n/a)
      salePrice: null,        // R (null if n/a)
      parkingBays: 20,
      tenantId: "t1",         // or null
      lease: { start: "2024-03-01", expiry: "2027-02-28" }  // or null
    }]
  }],
  owners: [{ id:"o1", companyName:"Lococo4 Pty Ltd", entityName:"Lococo4 Pty Ltd", contact:"Leo Chetty", tel:"", cell:"083 231 6055", email:"" }],
  tenants: [{ id:"t1", name:"Intec", contact:"", cell:"", email:"" }],
  deals: [{ id:"d1", broker:"Matt", buildingId:"b1", type:"lease", value:250000, date:"2026-10-05", stage:"signed" }]
    // stage: "lead" | "viewing" | "offer" | "signed"
};
```

Status → pin colour: `available`=green `#1f8a4c`, `let`=red `#c0392b`, `for_sale`=amber `#d9922b`.

---

## MODULE CONTRACTS

### js/map.js  → `Q1.Map` + `Q1.Detail`
- `Q1.Map.init("map")` — init Leaflet in element id `map`, centred on Cape Town northern suburbs (~ -33.86, 18.52, zoom 12). Add a **base-layer toggle** with two free layers (no API key): **"Map"** = OpenStreetMap tiles `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`, and **"Satellite"** = Esri World Imagery `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}` (free, legit, gives the satellite look they know from QGIS/Google). Use `L.control.layers`.
- `Q1.Map.render(buildings)` — clear & draw colour-coded `L.circleMarker` pins (available=green, let=red, for_sale=yellow) for the given buildings. Marker popup shows name + status + a "Street View" button and an "Open" button. Clicking a marker calls the selection callback.
- `Q1.Map.focus(buildingId)` — pan/zoom to that building, open its popup, and fire selection.
- `Q1.Map.onSelect(fn)` — register callback `fn(building)` fired on marker click/focus.
- `Q1.Map.streetView(building)` — open the **Google Street View overlay** (see below) for that building.
- **Google Street View overlay (the "walk the roads" view):** a full-screen modal over the app containing an embedded Google Street View iframe — NO API KEY using the public embed URL:
  `https://www.google.com/maps?q=&layer=c&cbll=LAT,LNG&cbp=11,0,0,0,0&output=svembed` (set width/height 100%). Modal has a close button and the building name/address in a header bar styled in brand royal. Build this modal markup yourself inside map.js (append to body) — id `streetview-overlay`.
- `Q1.Detail.render(building, containerEl)` — render the full property card into `containerEl` (id `detail-panel`): photo placeholder (brand-styled), address block, property facts (erf/GLA/zoning/type/status), owners, units table (size/amps/type/status/rental/tenant/lease-expiry), tenants, notes trail with an "add note" box (local only), and a prominent **"Street View" button** that calls `Q1.Map.streetView(building)`. Empty state when `building` is null.

### js/filters.js → `Q1.Filters`
- `Q1.Filters.init(onChange)` — build the filter controls inside id `filter-bar`, and the owner search inside id `owner-search`, and an enquiry/requirement matcher inside id `enquiry-panel`. Call `onChange(filteredBuildings)` whenever controls change.
- Filters: suburb (dropdown from data), status (available/let/for_sale), unit size min–max (m²), min amps, zoning. Owner search: text → buildings whose owner companyName/contact matches. Requirement matcher: inputs sizeMin, sizeMax, min amps, suburb, → renders a ranked list of matching available units (building + unit), each clickable to `Q1.Map.focus(buildingId)`.
- Default `onChange(Q1.data.buildings)` on init.

### js/extras.js → `Q1.Reports`, `Q1.Pipeline`, `Q1.Tasks`
- `Q1.Reports.render(containerEl)` — dashboard into id `view-reports`: KPI tiles (total buildings, total GLA, # available / let / for_sale, total deal value this year), deals-by-broker and buildings-by-suburb mini bar lists. Use brand colours.
- `Q1.Pipeline.render(containerEl)` — kanban of `Q1.data.deals` by stage (lead/viewing/offer/signed) into id `view-pipeline`, each card: building name, broker, value, type.
- `Q1.Tasks.render(containerEl)` — into id `view-tasks`: lease-expiry reminders derived from unit leases, sorted by soonest expiry, flag anything expiring within 6 months; plus notes marked as follow-ups. Each row clickable to `Q1.Map.focus(buildingId)`.

### tools/video-brander/ (standalone)
Separate mini-page + a real working `brand.sh` ffmpeg script. Independent of the main app.

---

## DOM ANCHORS (exist in index.html — do not recreate)
`#login-screen` `#app` `#map` `#detail-panel` `#filter-bar` `#owner-search` `#enquiry-panel`
`#view-map` `#view-reports` `#view-pipeline` `#view-tasks` and nav buttons `button[data-view="map|pipeline|reports|tasks"]`.

## BRAND — Quay 1 International Realty (MATCH THIS)
Real brand palette (already in css/tokens.css — use the CSS vars, never hard-code):
`--royal #3d5ba6` (primary surface / topbar / primary buttons), `--navy #1a2746` (deep / headings),
`--yellow #fdc503` (accent / highlights / "for sale"), `--red #d20a03` ("let"/taken / alerts),
`--green #2f8f63` ("available"), `--ink #172033`, `--muted #6b7589`, `--line #d8e0ec`, `--bg #f6f7fb`.
Logo image: `assets/quay1-logo.png` and `assets/quay1-logo-crop.png` (white "QUAY 1 INTERNATIONAL REALTY" on royal blue with nautical signal flags). Headings = Georgia serif; UI = system sans. Clean, professional, brand-consistent — royal blue + yellow accents, not generic. Shared helpers available: `.q-card .q-btn .q-btn.gold .q-pill.<status> .q-dot.<status>`.
