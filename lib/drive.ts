/**
 * Google Drive integration, built INERT behind DRIVE_WRITE_ENABLED.
 *
 * When a property is added, the app would create one folder per property in a
 * Commercial shared drive, and "Add documents" would upload into it. With
 * DRIVE_WRITE_ENABLED=0 (the resting state) nothing is created: we compute and
 * log what WOULD happen and return it to the caller for a preview.
 *
 * No Google Cloud project, OAuth client or shared drive is created from here.
 * Pagan does that herself. The setup she must do is listed at the bottom.
 */
import { FLAGS } from "@/config/flags";
import type { Building } from "@/lib/types";

export interface DrivePlan {
  wouldCreate: boolean; // false while DRIVE_WRITE_ENABLED=0
  action: string; // human-readable description of what would happen
  folderPath: string; // the folder that would hold this property
}

/** The folder a property would get, for example "Properties / 18 Mercer Road (Erf 44015)". */
export function propertyFolderName(b: Building): string {
  const erf = b.erfNo ? ` (Erf ${b.erfNo})` : "";
  return `${b.name}${erf}`;
}

export function planPropertyFolder(b: Building): DrivePlan {
  const folderPath = `Commercial shared drive / Properties / ${propertyFolderName(b)}`;
  if (!FLAGS.DRIVE_WRITE_ENABLED) {
    const plan: DrivePlan = {
      wouldCreate: false,
      action: `DRY RUN: would create the folder "${folderPath}" in the Commercial shared drive.`,
      folderPath,
    };
    logDriveDryRun(plan.action);
    return plan;
  }
  // Live path (only when DRIVE_WRITE_ENABLED=1): wired by Pagan with the Drive API.
  return { wouldCreate: true, action: `Creating folder "${folderPath}".`, folderPath };
}

export function planUpload(b: Building, fileName: string, docType: string): DrivePlan {
  const folderPath = `Commercial shared drive / Properties / ${propertyFolderName(b)}`;
  const action = FLAGS.DRIVE_WRITE_ENABLED
    ? `Uploading "${fileName}" (${docType}) into "${folderPath}".`
    : `DRY RUN: would upload "${fileName}" (type: ${docType}) into "${folderPath}".`;
  if (!FLAGS.DRIVE_WRITE_ENABLED) logDriveDryRun(action);
  return { wouldCreate: FLAGS.DRIVE_WRITE_ENABLED, action, folderPath };
}

function logDriveDryRun(message: string): void {
  if (typeof console !== "undefined") console.info("[drive dry-run]", message);
}

/** Document types a broker can tag an upload with. */
export const DOCUMENT_TYPES = [
  "Landlord ID",
  "FICA",
  "Mandate",
  "Offer to lease",
  "Lease agreement",
  "Title deed",
  "Other",
] as const;

/**
 * Setup Pagan must do herself before DRIVE_WRITE_ENABLED=1 can work. Shown on
 * the Documents panel so the steps are visible, not buried in a README.
 */
export const DRIVE_SETUP_STEPS = [
  "Create a Google Cloud project and enable the Google Drive API.",
  "Create an OAuth client (or a service account with domain-wide delegation for the Commercial shared drive).",
  "Create the Commercial shared drive and note its ID into GOOGLE_DRIVE_COMMERCIAL_DRIVE_ID.",
  "Grant these OAuth scopes: https://www.googleapis.com/auth/drive.file (per-file access the app creates) and, only if the app must list or manage the whole shared drive, https://www.googleapis.com/auth/drive.",
  "Put the client credentials in Vercel or Supabase environment variables, never in the repo.",
  "Then set DRIVE_WRITE_ENABLED=1 for the run, and return it to 0 afterwards.",
] as const;
