/**
 * Brochure rendering helpers. Pure functions only: no JSX, no React, no DOM.
 *
 * The React components (Brochure.tsx, AddPhotos.tsx) assemble a plain
 * BrochureModel from the domain records (Building, Unit, Photo, User) and the
 * per-unit brochure field visibility, then hand it here. The SAME body HTML and
 * CSS feed both the live A4 preview (rendered inside the modal) and the print
 * window used for "Download / Print PDF". Keeping the markup here means the
 * preview and the printed PDF never drift apart.
 *
 * Brand rules baked in: Quay 1 Blue header band with the logo, a nautical
 * signal-flag strip (yellow, white, light-blue, red, blue), an UPPERCASE blue
 * title, light-blue fact tiles, a blue units table and a yellow-accented
 * footer. The font is a geometric stand-in because Gotham is licensed and
 * cannot be web-embedded. Money is ZAR. NO em or en dashes appear in any
 * output string (house style).
 */

/* -------------------------------------------------------------------------- */
/* Model: plain data the components build and pass in                          */
/* -------------------------------------------------------------------------- */

export interface BrochureFact {
  label: string;
  value: string;
}

export interface BrochurePhoto {
  url: string;
  name: string;
}

/** Signed-in broker block for the footer. The photo is ALWAYS a placeholder. */
export interface BrochureBrokerBlock {
  name: string;
  photoUrl: string; // absolute URL to the placeholder, never a real broker photo
  contact: string;
}

export interface BrochureUnitRow {
  unitNo: string;
  unitType: string;
  size: string; // preformatted, e.g. "1,200 m2"
  price: string; // preformatted ZAR, e.g. "R 95/m2" or "R 12,500,000"
  status: string;
}

/** One printed page: a building, or one unit in the combined mode. */
export interface BrochurePage {
  title: string;
  subtitle: string;
  statusLabel?: string | null;
  description?: string | null;
  facts: BrochureFact[];
  photos: BrochurePhoto[];
  units?: BrochureUnitRow[];
}

export interface BrochureModel {
  logoUrl: string; // absolute URL so it also resolves inside the print window
  pages: BrochurePage[];
  broker?: BrochureBrokerBlock | null;
  /** Set when a combined brochure was capped, e.g. "Showing the first 10 of 14 units". */
  truncatedNote?: string | null;
}

/* -------------------------------------------------------------------------- */
/* Small pure utilities                                                        */
/* -------------------------------------------------------------------------- */

/** Escape text for safe interpolation into the brochure HTML. */
function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/* The signal-flag strip, left to right. Yellow, white, light-blue, red, blue. */
const FLAG_COLORS = ["#FDC503", "#FFFFFF", "#98C5ED", "#D20A03", "#3D5BA6"];

/* -------------------------------------------------------------------------- */
/* CSS: one brand-styled stylesheet, shared by preview and print               */
/* -------------------------------------------------------------------------- */

export function brochureCss(): string {
  // No Tailwind in the print window, so every rule is spelled out here with the
  // brand hex values. The geometric stack stands in for licensed Gotham.
  return `
.br-sheet {
  font-family: "Avenir Next", "Century Gothic", Futura, system-ui, "Segoe UI", Roboto, Arial, sans-serif;
  color: #172033;
}
.br-page {
  width: 210mm;
  min-height: 297mm;
  background: #ffffff;
  margin: 0 auto;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}
.br-page + .br-page { margin-top: 10mm; }

/* Header band */
.br-header {
  background: #3D5BA6;
  color: #ffffff;
  padding: 12mm 14mm 9mm;
}
.br-brandrow {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10mm;
}
.br-logo { height: 15mm; width: auto; display: block; }
.br-kicker {
  font-size: 9pt;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: #98C5ED;
  font-weight: 700;
  text-align: right;
}
.br-status {
  display: inline-block;
  margin-top: 2mm;
  padding: 1.5mm 4mm;
  border-radius: 999px;
  background: #FDC503;
  color: #1B2A4A;
  font-size: 8pt;
  font-weight: 800;
  letter-spacing: 0.08em;
  text-transform: uppercase;
}

/* Flag strip */
.br-flags { display: flex; height: 3mm; width: 100%; }
.br-flags span { flex: 1 1 0; }

/* Body */
.br-body { padding: 10mm 14mm 0; flex: 1 1 auto; }
.br-title {
  color: #3D5BA6;
  text-transform: uppercase;
  font-weight: 800;
  font-size: 22pt;
  line-height: 1.05;
  margin: 0 0 1.5mm;
  letter-spacing: -0.01em;
}
.br-subtitle { color: #6B7589; font-size: 11pt; margin: 0 0 6mm; }

.br-section-label {
  color: #3D5BA6;
  text-transform: uppercase;
  font-weight: 800;
  font-size: 9pt;
  letter-spacing: 0.12em;
  margin: 0 0 3mm;
}

/* Light-blue fact tiles */
.br-facts {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 3mm;
  margin-bottom: 7mm;
}
.br-fact {
  background: #DCEBFA;
  border-top: 2mm solid #98C5ED;
  border-radius: 3mm;
  padding: 3.5mm 4mm;
}
.br-fact-label {
  color: #3D5BA6;
  text-transform: uppercase;
  font-size: 7.5pt;
  letter-spacing: 0.08em;
  font-weight: 700;
  margin-bottom: 1mm;
}
.br-fact-value { color: #172033; font-size: 12pt; font-weight: 700; }

.br-desc { font-size: 10.5pt; line-height: 1.5; color: #172033; margin-bottom: 7mm; white-space: pre-wrap; }

/* Photos, layout adapts to the count */
.br-photos { display: grid; gap: 3mm; margin-bottom: 7mm; }
.br-photos.count-1 { grid-template-columns: 1fr; }
.br-photos.count-2 { grid-template-columns: 1fr 1fr; }
.br-photos.count-3 { grid-template-columns: 1fr 1fr 1fr; }
.br-photos.count-grid { grid-template-columns: 1fr 1fr 1fr; }
.br-photo {
  position: relative;
  width: 100%;
  padding-top: 66%;
  border-radius: 3mm;
  overflow: hidden;
  background: #F6F7FB;
  border: 0.3mm solid #D8E0EC;
}
.br-photos.count-1 .br-photo { padding-top: 52%; }
.br-photo img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }

/* Units table */
.br-units { width: 100%; border-collapse: collapse; margin-bottom: 7mm; font-size: 9.5pt; }
.br-units thead th {
  background: #3D5BA6;
  color: #ffffff;
  text-align: left;
  text-transform: uppercase;
  font-size: 7.5pt;
  letter-spacing: 0.06em;
  padding: 2.5mm 3mm;
}
.br-units thead th:first-child { border-top-left-radius: 2mm; }
.br-units thead th:last-child { border-top-right-radius: 2mm; }
.br-units tbody td { padding: 2.5mm 3mm; border-bottom: 0.3mm solid #D8E0EC; }
.br-units tbody tr:nth-child(even) td { background: #F6F7FB; }

/* Footer with the yellow accent and optional broker block */
.br-footer {
  margin-top: auto;
  border-top: 2mm solid #FDC503;
  padding: 6mm 14mm 9mm;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6mm;
}
.br-broker { display: flex; align-items: center; gap: 4mm; }
.br-broker img {
  width: 16mm; height: 16mm; border-radius: 50%; object-fit: cover;
  border: 0.5mm solid #98C5ED; background: #E6ECF6;
}
.br-broker-name { font-weight: 800; color: #1B2A4A; font-size: 11pt; }
.br-broker-contact { color: #6B7589; font-size: 9.5pt; }
.br-footer-brand {
  text-align: right;
  color: #3D5BA6;
  font-weight: 800;
  text-transform: uppercase;
  font-size: 8.5pt;
  letter-spacing: 0.1em;
}
.br-truncated {
  text-align: center;
  color: #6B7589;
  font-size: 9pt;
  margin: 4mm auto 0;
}
`.trim();
}

/* -------------------------------------------------------------------------- */
/* HTML body (shared) and full print document                                 */
/* -------------------------------------------------------------------------- */

function photosCountClass(n: number): string {
  if (n <= 1) return "count-1";
  if (n === 2) return "count-2";
  if (n === 3) return "count-3";
  return "count-grid"; // 4 to 6 (and any overflow) fall into the grid
}

function renderFacts(facts: BrochureFact[]): string {
  if (facts.length === 0) return "";
  const tiles = facts
    .map(
      (f) =>
        `<div class="br-fact"><div class="br-fact-label">${esc(f.label)}</div>` +
        `<div class="br-fact-value">${esc(f.value)}</div></div>`,
    )
    .join("");
  return `<div class="br-section-label">Key facts</div><div class="br-facts">${tiles}</div>`;
}

function renderPhotos(photos: BrochurePhoto[]): string {
  if (photos.length === 0) return "";
  const cells = photos
    .map((p) => `<div class="br-photo"><img src="${esc(p.url)}" alt="${esc(p.name)}" /></div>`)
    .join("");
  return `<div class="br-photos ${photosCountClass(photos.length)}">${cells}</div>`;
}

function renderUnits(units: BrochureUnitRow[]): string {
  if (units.length === 0) return "";
  const rows = units
    .map(
      (u) =>
        `<tr><td>${esc(u.unitNo)}</td><td>${esc(u.unitType)}</td><td>${esc(u.size)}</td>` +
        `<td>${esc(u.price)}</td><td>${esc(u.status)}</td></tr>`,
    )
    .join("");
  return (
    `<div class="br-section-label">Units</div>` +
    `<table class="br-units"><thead><tr>` +
    `<th>Unit</th><th>Type</th><th>Size</th><th>Price</th><th>Status</th>` +
    `</tr></thead><tbody>${rows}</tbody></table>`
  );
}

function renderFooter(broker: BrochureBrokerBlock | null | undefined): string {
  const block = broker
    ? `<div class="br-broker">` +
      `<img src="${esc(broker.photoUrl)}" alt="Broker photo placeholder" />` +
      `<div><div class="br-broker-name">${esc(broker.name)}</div>` +
      `<div class="br-broker-contact">${esc(broker.contact)}</div></div></div>`
    : `<div></div>`;
  return (
    `<div class="br-footer">${block}` +
    `<div class="br-footer-brand">Quay 1 Commercial</div></div>`
  );
}

function renderPage(page: BrochurePage, logoUrl: string, broker: BrochureBrokerBlock | null | undefined): string {
  const flags = FLAG_COLORS.map((c) => `<span style="background:${c}"></span>`).join("");
  const status = page.statusLabel
    ? `<span class="br-status">${esc(page.statusLabel)}</span>`
    : "";
  const desc = page.description
    ? `<div class="br-section-label">Description</div><div class="br-desc">${esc(page.description)}</div>`
    : "";

  return (
    `<div class="br-page">` +
    `<div class="br-header"><div class="br-brandrow">` +
    `<img class="br-logo" src="${esc(logoUrl)}" alt="Quay 1" />` +
    `<div class="br-kicker">Commercial Property</div></div></div>` +
    `<div class="br-flags">${flags}</div>` +
    `<div class="br-body">` +
    `<h1 class="br-title">${esc(page.title)}</h1>` +
    `<p class="br-subtitle">${esc(page.subtitle)}</p>` +
    status +
    renderFacts(page.facts) +
    desc +
    renderPhotos(page.photos) +
    (page.units ? renderUnits(page.units) : "") +
    `</div>` +
    renderFooter(broker) +
    `</div>`
  );
}

/**
 * Inner brochure HTML (the .br-sheet with every page). Used directly in the
 * live preview via dangerouslySetInnerHTML and embedded in the print document.
 */
export function renderBrochureBody(model: BrochureModel): string {
  const pages = model.pages.map((p) => renderPage(p, model.logoUrl, model.broker)).join("");
  const truncated = model.truncatedNote
    ? `<p class="br-truncated">${esc(model.truncatedNote)}</p>`
    : "";
  return `<div class="br-sheet">${pages}${truncated}</div>`;
}

/**
 * Full standalone HTML document for the print window. A4 page size, each
 * .br-page breaks onto its own sheet, and it prints itself once loaded (so the
 * broker just confirms the print or saves to PDF). Entirely client-side, no key.
 */
export function renderBrochureDocument(model: BrochureModel, title: string): string {
  return (
    `<!doctype html><html lang="en"><head><meta charset="utf-8" />` +
    `<meta name="viewport" content="width=device-width, initial-scale=1" />` +
    `<title>${esc(title)}</title><style>` +
    `@page { size: A4; margin: 0; }` +
    `html, body { margin: 0; padding: 0; background: #ffffff; }` +
    `.br-page { page-break-after: always; }` +
    `.br-page:last-child { page-break-after: auto; }` +
    `.br-page + .br-page { margin-top: 0; }` +
    `@media screen { body { background: #e9edf3; padding: 8mm 0; } }` +
    brochureCss() +
    `</style></head><body>` +
    renderBrochureBody(model) +
    `<script>window.addEventListener("load",function(){setTimeout(function(){window.print();},350);});</script>` +
    `</body></html>`
  );
}

/* -------------------------------------------------------------------------- */
/* Pre-filled share messages (WhatsApp and email). Nothing sends here.         */
/* -------------------------------------------------------------------------- */

/** Plain-text summary of the brochure, used as the body of both share paths. */
function summaryLines(model: BrochureModel): string[] {
  const lines: string[] = ["Quay 1 Commercial"];
  const first = model.pages[0];
  if (first) {
    lines.push("");
    lines.push(first.title);
    if (first.subtitle) lines.push(first.subtitle);
    for (const f of first.facts) lines.push(`${f.label}: ${f.value}`);
    if (first.description) {
      lines.push("");
      lines.push(first.description);
    }
  }
  if (model.pages.length > 1) {
    lines.push("");
    lines.push(`This brochure covers ${model.pages.length} units.`);
  }
  lines.push("");
  lines.push("Brochure attached as a PDF.");
  if (model.broker) {
    lines.push(`Contact ${model.broker.name}, ${model.broker.contact}`);
  }
  return lines;
}

export function buildWhatsappMessage(model: BrochureModel): string {
  return summaryLines(model).join("\n");
}

/** wa.me with a pre-filled, fully editable message. The broker picks the number
 *  and presses send inside WhatsApp. Nothing sends automatically. */
export function whatsappUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}

export function buildEmailDraft(model: BrochureModel): { subject: string; body: string } {
  const title = model.pages[0]?.title ?? "Commercial property";
  return {
    subject: `Quay 1 Commercial: ${title}`,
    body: summaryLines(model).join("\n"),
  };
}

/** mailto that opens a draft in the broker's own mail client. No server sends. */
export function mailtoUrl(draft: { subject: string; body: string }): string {
  return `mailto:?subject=${encodeURIComponent(draft.subject)}&body=${encodeURIComponent(draft.body)}`;
}
