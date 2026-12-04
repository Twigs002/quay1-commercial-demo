/**
 * Browser Supabase client. Only used when DATA_MODE=live.
 * Reads public env vars. No service role key is ever exposed to the browser.
 */
import { createBrowserClient } from "@supabase/ssr";

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) {
    throw new Error("Supabase env not set. This path only runs when DATA_MODE=live.");
  }
  return createBrowserClient(url, anon);
}
