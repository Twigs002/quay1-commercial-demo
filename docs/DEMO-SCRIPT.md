# Demo script

A short walk-through for showing the Commercial team. Fictional data throughout.

1. **Open the app.** `npm run dev`, then http://localhost:3000. The split-screen sign-in shows the Quay 1 Commercial workspace. Pick a broker to continue. Only @quay1.co.za accounts are allowed.
2. **Today.** The dashboard opens with the morning summary: what signed, what is in offer, the weighted pipeline, and rent expiring within twelve months. The three columns are lease-expiry opportunities, live tenant briefs with how many units fit, and owner call-backs.
3. **Map and stock.** The map shows every building as a colour-coded pin: blue available, red let, yellow for sale. On the left, Brief filters stock to a tenant's requirement and ranks the units that fit. Owners lists every landlord and how many buildings they hold. Stock lists every unit on the book. Toggle Satellite to show which building is which. Click a pin to open the full property file.
4. **Pipeline.** Deals by stage, weighted, filtered by broker, with one click to advance a deal.
5. **Tasks.** Lease expiries grouped by urgency, and owner call-backs to work through.
6. **Reports.** Closed value by month against target, and the broker leaderboard.

7. **Open a property.** Click a pin to open the two-column file: landlord and owner on the left, tenants on the right, with the notes trail. Edit a size or add a unit, the notes stay append only. Street View opens on the building. Add photos, then build an on-brand brochure, tick the photos to include, and download or share it by WhatsApp or email. Nothing sends automatically, the broker presses send.
8. **A multi-owner building.** Clicking a sectional title building with several owners opens the full-screen view, every unit with its owner and tenant.
9. **Offer to lease.** On a property, Offer to lease fills a Word document from the record by merge fields, for the broker to edit before sending. It is a placeholder template until the real ones are loaded.
10. **Automations.** The Automations page shows, for a chosen date, exactly who would get a lease check-in, an expiry callout, or a seasonal email, with the marketing and consent flags. Nothing sends: it is a dry run.
11. **On a phone.** The app installs to the home screen. Quick add lets a broker, while cold-walking, drop a building at their GPS position, take photos, add a contact and a note, and search stock against a brief.

What to say about the stack: this runs on fictional data with every live action switched off. No emails send, no Drive folders are created, no database is touched. Real stock and the live switches come later, once the Supabase project is set up.
