/**
 * Offer to lease: merge-field mapping and .docx fill (item 20).
 *
 * This NEVER generates legal wording. It fills facts (property and unit) and the
 * deal fields the broker typed into a Word template, then returns a .docx Blob
 * the broker downloads and edits in Word before sending. Offers are negotiated
 * documents, so the output is .docx, not PDF.
 *
 * The template served at /templates/offer-to-lease-placeholder.docx is a
 * PLACEHOLDER. The real Quay 1 and landlord-specific templates replace that one
 * file, with the same {merge_field} names, and nothing here changes. docxtemplater
 * and pizzip are CommonJS and browser-only: they are imported as default imports
 * and only ever touched inside generateOfferDocx, never at module load or in SSR.
 */
import type { Building, Owner, User } from "@/lib/types";

/** The deal fields the broker fills in. Facts come from the property record. */
export interface OfferFields {
  unitId: string; // which unit the offer is for
  tenantName: string;
  offerRentalPerSqm: string; // ZAR per m2, broker-entered
  leaseTermMonths: string;
  leaseStart: string; // ISO date (yyyy-mm-dd)
  escalationPct: string;
  deposit: string; // ZAR amount
  specialConditions: string; // free text, the broker edits wording in Word after
}

/** Flat object keyed by the template's merge-field names (all strings). */
export type OfferMergeData = Record<string, string>;

const zar = new Intl.NumberFormat("en-ZA", { maximumFractionDigits: 0 });

/** Money as ZAR, for example "R 85 000". Blank stays blank. */
function money(v: string): string {
  const n = parseFloat(v.replace(/[, ]/g, ""));
  return Number.isFinite(n) ? "R " + zar.format(n) : v.trim();
}

/** Square metres, for example "1 250 m2". Blank stays blank. */
function sqm(n?: number | null): string {
  return n != null ? `${zar.format(n)} m2` : "";
}

/**
 * Build the flat merge object. Property and unit facts come from the record, the
 * landlord from the first owner, the broker name from the signed-in user, and the
 * deal fields from what the broker typed. prepared_date is passed in by the caller
 * (new Date().toISOString().slice(0,10) in the browser). No legal text is created.
 */
export function buildMergeData(
  building: Building,
  fields: OfferFields,
  owners: Owner[],
  user: User | null,
  preparedDate: string,
): OfferMergeData {
  const unit = building.units.find((u) => u.id === fields.unitId) ?? null;

  // Landlord is the first owner on record (sectional title can have many).
  const landlord = building.ownerIds
    .map((id) => owners.find((o) => o.id === id))
    .find((o): o is Owner => Boolean(o));

  return {
    // property facts
    property_name: building.name,
    property_address: building.address,
    property_suburb: building.suburb,
    erf_no: building.erfNo ?? "",
    zoning: building.zoning ?? "",
    gla: sqm(building.gla),
    erf_size: sqm(building.erfSize),
    // unit facts
    unit_no: unit?.unitNo ?? "",
    unit_type: unit?.unitType ?? "",
    unit_size: sqm(unit?.sizeSqm),
    // landlord
    landlord_company: landlord?.companyName ?? "",
    landlord_contact: landlord?.contact ?? "",
    // deal fields entered by the broker
    tenant_name: fields.tenantName.trim(),
    offer_rental: fields.offerRentalPerSqm.trim() ? `${money(fields.offerRentalPerSqm)}/m2` : "",
    lease_term_months: fields.leaseTermMonths.trim(),
    lease_start: fields.leaseStart.trim(),
    escalation_pct: fields.escalationPct.trim() ? `${fields.escalationPct.trim()}%` : "",
    deposit: fields.deposit.trim() ? money(fields.deposit) : "",
    special_conditions: fields.specialConditions.trim(),
    // prepared by
    broker_name: user?.name ?? "",
    prepared_date: preparedDate,
  };
}

/**
 * Fetch the placeholder template, fill the merge fields, return a .docx Blob.
 * Browser-only: the CommonJS libraries are imported at call time so nothing runs
 * during SSR or at module load. The fill is merge-field only, never generated
 * legal text; swapping the template file is all that changes for the real one.
 */
export async function generateOfferDocx(mergeData: OfferMergeData): Promise<Blob> {
  const [{ default: PizZip }, { default: Docxtemplater }] = await Promise.all([
    import("pizzip"),
    import("docxtemplater"),
  ]);

  const res = await fetch("/templates/offer-to-lease-placeholder.docx");
  if (!res.ok) throw new Error(`Could not load the offer template (${res.status}).`);
  const content = await res.arrayBuffer();

  const zip = new PizZip(content);
  const doc = new Docxtemplater(zip, { paragraphLoop: true, linebreaks: true });
  doc.render(mergeData);

  return doc.getZip().generate({
    type: "blob",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  });
}
