/**
 * GUARD FLAGS. Read this block at a glance before any run.
 *
 * Everything that could mutate live state, send a message, create a Drive
 * folder, or run an automation is inert unless its flag is explicitly armed.
 * Arming is a production change made by Pagan, on the day, for one run. See
 * aiOS: Automation Lab Resources/Arming Procedure.md.
 *
 * Resting values (the defaults below) are the safe state, not a debug mode
 * someone forgot to switch off. Flags are read from the environment so they
 * can be armed in Vercel or Supabase env vars, never committed armed.
 */

function env(name: string, fallback: string): string {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

// Fail-safe parse: only an exact "1", "true", "yes" or "on" arms a flag.
function armed(name: string, fallbackOff = true): boolean {
  const raw = env(name, fallbackOff ? "0" : "1").toLowerCase();
  return raw === "1" || raw === "true" || raw === "yes" || raw === "on";
}

export const FLAGS = {
  /** fictional: serve local fictional seed, never touch a live Supabase. */
  DATA_MODE: env("DATA_MODE", "fictional") as "fictional" | "live",

  /** 0: no Google Drive folders or files are created. Log what would happen. */
  DRIVE_WRITE_ENABLED: armed("DRIVE_WRITE_ENABLED"),

  /** 0: every automated email goes to the dry-run outbox and a preview page. */
  EMAIL_SEND_ENABLED: armed("EMAIL_SEND_ENABLED"),

  /** 0: scheduled jobs compute who they would contact and write the dry-run log only. */
  AUTOMATIONS_ENABLED: armed("AUTOMATIONS_ENABLED"),

  /**
   * Map tiles. "osm" is keyless OpenStreetMap plus keyless Esri satellite, at
   * R0. Street View uses Google's keyless public embed. "google" would need a
   * Google Maps Platform key and carries a ZAR cost: do not set it without one.
   */
  MAP_PROVIDER: env("MAP_PROVIDER", "osm") as "osm" | "google",
} as const;

export const IS_FICTIONAL = FLAGS.DATA_MODE === "fictional";

/** One-line summary for logs and the handover note. */
export function flagsSummary(): string {
  return [
    `DATA_MODE=${FLAGS.DATA_MODE}`,
    `DRIVE_WRITE_ENABLED=${FLAGS.DRIVE_WRITE_ENABLED ? 1 : 0}`,
    `EMAIL_SEND_ENABLED=${FLAGS.EMAIL_SEND_ENABLED ? 1 : 0}`,
    `AUTOMATIONS_ENABLED=${FLAGS.AUTOMATIONS_ENABLED ? 1 : 0}`,
    `MAP_PROVIDER=${FLAGS.MAP_PROVIDER}`,
  ].join("  ");
}
