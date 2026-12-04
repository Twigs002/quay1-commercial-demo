# Open questions

Decisions needed from Pagan or the brokers. Each item says what is assumed in code today so nothing is blocked while we wait.

## From the migration and Priority 1

1. **Default map view.** Assumed: satellite is the default on the building view, because the broker was happy that satellite shows which building is which. Marked "assumed, confirm". Confirm, or set it back to the street map.
2. **Brochure page count preference.** One page per unit, or a combined multi-unit brochure, or both. Assumed: single-unit brochure by default, combined brochure from a brief's matching units, capped at 10 pages. Confirm.
3. **Which fields are internal only.** Assumed internal and off the brochure by default: amps, yard size, roller shutters, security. Amps is removed from the brochure now. Confirm the full internal list, since brokers want internal fields to hold as much matching detail as they like.
4. **Who sends the automated emails.** Assumed: from the broker's own inbox, so replies come back to the broker. Confirm the sending identity and whether a central address ever sends.
5. **The 9-month lease check-in timing.** The month count is a config value, set to 9. Confirm 9, or change it.
6. **Which landlords' offer to lease templates to load first.** The brokers upload landlord-specific templates. Until they arrive, only one obviously fake placeholder template exists. Confirm the first landlords to prioritise.

## Brand and compliance

7. **Gotham web fallback.** Gotham is a licensed foundry font with no free web equivalent, and the brand PDF names no approved digital fallback. The app and brochure currently use a geometric stand-in (Avenir Next, Century Gothic, Futura). Confirm the sanctioned fallback with marketing, or provide the Gotham web licence files from Brand assets so it can be embedded.
8. **Which automated messages count as direct marketing (POPIA s69).** Working assumption: the 9-month check-in and the expiry callout are relationship or service messages, the birthday and New Year messages are marketing and need the existing-customer basis or opt-in plus a working opt-out and sender identity in every message. Confirm, and confirm every template's copy (all ship marked "COPY TO BE APPROVED").
9. **Broker screenshots of the previous system.** The two-column details pop-out and the multi-unit brochure were to be matched from the broker's screenshots. Drop them in `docs/reference/`. If they are missing, say so and the current layout stands.

## Stack

10. **Supabase project and auth.** The schema is authored but not applied. Confirm when the Supabase project exists so the live data provider and Google Workspace auth (hd=quay1.co.za) can be wired. Until then the app runs on the fictional seed.
