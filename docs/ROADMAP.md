# Roadmap

Written up, not built. Each item lists what it needs, the risks, and costs in ZAR. Quay 1 Commercial only.

## Private listing pages for unique stock

A one-off private link per property, Property24 style with the video, that a broker shares with their network. Not publicly listed, not indexed.

- Needs: a per-property page behind a signed, expiring link (not a public bucket URL), `noindex` headers, a `robots.txt` disallow, and a way to revoke a link. Video stays on YouTube unlisted with the ID stored on the record.
- Risks: a shared link leaks beyond the intended network, so it must expire and be revocable, and carry no owner contact details. PPA Code 34.3.4 still governs the copy. POPIA s18 privacy notice applies if an enquiry form is on the page.
- Cost: R0 on the current stack (Vercel plus Supabase signed URLs). Planned for next year.

## Company finder

For example "companies in Century City" exported to a spreadsheet for prospecting.

- Needs: Google Places API, a defined search radius, and a store for business results. No scraping of any site.
- Risks and law: Places API billing and terms of service (caching and storage limits). POPIA still applies to a named individual at a business, though business contact data is lower risk. Marketing to anything found is a separate s69 gate, opt-in for electronic channels.
- Cost: Google Places API is roughly USD 17 to 32 per 1000 requests depending on the SKU, about R320 to R600 per 1000 at R18.5 to the dollar, within a monthly free allowance for low volume. Confirm the exact SKU before enabling.

## CMA links to units

Linking CMA ownership records to units.

- Needs: a link table from a unit or building to a CMA record, holding owner names, IDs and properties only. Never contact details, and never pulled into outbound calling. (The Arming Procedure and POPIA both forbid pulling contact details from a tracing tool.)
- Risks: scope creep into contact data, and POPIA s11 minimality. Keep it to ownership facts.
- Cost: R0 in app terms. Any CMA access cost sits outside this repo.

## AI assistant

An assistant the brokers can ask questions of. The brokers use no AI today.

- Needs: a retrieval layer over the fictional-then-real stock, grounded in listing data only, that always routes to a human and never gives a valuation.
- Risks and law: POPIA s71 limits solely automated decisions with substantial effect, and PPA Code 34.3.4.5.1 makes a wrong property fact or a valuation a disciplinary matter. So the assistant must be grounded, must never value a property, and must always offer a person.
- Cost: model usage billed per token, small for internal Q and A. Estimate once a model and volume are chosen. Budget line to be set.
