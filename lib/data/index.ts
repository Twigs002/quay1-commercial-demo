/**
 * Data access. One entry point for every screen.
 *
 * DATA_MODE=fictional (the resting state) returns the local fictional seed and
 * never touches Supabase, so the app runs locally with one command and no DB.
 * DATA_MODE=live reads from Supabase. The live path is scaffolded but intentionally
 * not wired to a project here: Pagan applies the migrations and sets the env.
 */
import { FLAGS, IS_FICTIONAL } from "@/config/flags";
import type { Dataset } from "@/lib/types";
import { fictionalData } from "@/lib/data/seed.fictional";

export async function getDataset(): Promise<Dataset> {
  if (IS_FICTIONAL) return fictionalData;

  // DATA_MODE=live. Wired by Pagan once the Supabase project exists and the
  // migrations in supabase/migrations are applied. Until then, fail loud
  // rather than silently serving an empty screen.
  throw new Error(
    `DATA_MODE=${FLAGS.DATA_MODE} but the Supabase data provider is not wired yet. ` +
      `Set DATA_MODE=fictional for local work, or complete lib/data/supabase-provider.ts.`,
  );
}

// convenience lookups used across screens
export function indexById<T extends { id: string }>(rows: T[]): Record<string, T> {
  const out: Record<string, T> = {};
  for (const r of rows) out[r.id] = r;
  return out;
}
