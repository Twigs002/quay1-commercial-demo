// Generates an OBVIOUSLY FAKE placeholder offer-to-lease .docx with merge fields.
// Real templates come from the brokers and landlords and replace this file.
// Run: node scripts/make-placeholder-docx.mjs
// It writes templates/offer-to-lease-placeholder.docx (a valid Word file).
import PizZip from "pizzip";
import { writeFileSync, mkdirSync } from "node:fs";

function para(text, opts = {}) {
  const b = opts.bold ? "<w:b/>" : "";
  const sz = opts.size ? `<w:sz w:val="${opts.size}"/>` : "";
  const safe = String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  return `<w:p><w:pPr><w:rPr>${b}${sz}</w:rPr></w:pPr><w:r><w:rPr>${b}${sz}</w:rPr><w:t xml:space="preserve">${safe}</w:t></w:r></w:p>`;
}

const body = [
  para("PLACEHOLDER OFFER TO LEASE, NOT A LEGAL DOCUMENT", { bold: true, size: 28 }),
  para("This is a fake placeholder template used only to prove the merge-field mechanism. It carries no legal wording. The real Quay 1 standard template and the landlord-specific templates are supplied by the brokers and replace this file. Brokers edit the offer before sending.", {}),
  para(""),
  para("Property: {property_name}, {property_address}, {property_suburb}"),
  para("Erf: {erf_no}    Zoning: {zoning}    GLA: {gla} m2    Land: {erf_size} m2"),
  para("Unit: {unit_no} ({unit_type}), {unit_size} m2"),
  para(""),
  para("Landlord: {landlord_company}    Contact: {landlord_contact}"),
  para("Tenant: {tenant_name}"),
  para("Offer rental: R {offer_rental} per m2 per month"),
  para("Lease term: {lease_term_months} months, commencing {lease_start}"),
  para("Escalation: {escalation_pct} percent per year"),
  para("Deposit: {deposit}"),
  para("Special conditions: {special_conditions}"),
  para(""),
  para("Marketed by {broker_name}, Quay 1 International Realty, Commercial Division"),
  para("Prepared {prepared_date}"),
  para(""),
  para("Signatures. Tenant: ____________________   Landlord: ____________________", {}),
  para("Fields in curly braces are merge fields filled from the record. Replace this whole file with the approved template.", {}),
].join("");

const documentXml =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">` +
  `<w:body>${body}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/>` +
  `<w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="709" w:footer="709" w:gutter="0"/>` +
  `</w:sectPr></w:body></w:document>`;

const contentTypes =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">` +
  `<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>` +
  `<Default Extension="xml" ContentType="application/xml"/>` +
  `<Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/>` +
  `</Types>`;

const rels =
  `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>` +
  `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">` +
  `<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/>` +
  `</Relationships>`;

const zip = new PizZip();
zip.file("[Content_Types].xml", contentTypes);
zip.folder("_rels").file(".rels", rels);
zip.folder("word").file("document.xml", documentXml);

const out = zip.generate({ type: "nodebuffer", compression: "DEFLATE" });
mkdirSync("templates", { recursive: true });
writeFileSync("templates/offer-to-lease-placeholder.docx", out);
console.log("Wrote templates/offer-to-lease-placeholder.docx (" + out.length + " bytes)");
