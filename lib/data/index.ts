/**
 * Data access. One entry point for every screen.
 *
 * DATA_MODE=fictional (the resting state) returns the local fictional seed and
 * never touches Supabase, so the app runs locally with one command and no DB.
 * DATA_MODE=live reads from Supabase. The live path is scaffolded but intentionally
 * not wired to a project here: Pagan applies the migrations and sets the env.
 */
import { IS_FICTIONAL } from "@/config/flags";
import type { Dataset } from "@/lib/types";
import { fictionalData } from "@/lib/data/seed.fictional";

export async function getDataset(): Promise<Dataset> {
  if (IS_FICTIONAL) return fictionalData;

  // DATA_MODE=live: read from Supabase. The project, schema and env are set up
  // by Pagan (see README and .env.example). Imported lazily so the fictional
  // path never loads the Supabase client.
  const { getSupabaseDataset } = await import("@/lib/data/supabase-provider");
  return getSupabaseDataset();
}

// convenience lookups used across screens
export function indexById<T extends { id: string }>(rows: T[]): Record<string, T> {
  const out: Record<string, T> = {};
  for (const r of rows) out[r.id] = r;
  return out;
}
