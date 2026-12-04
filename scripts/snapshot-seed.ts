// Writes the fictional seed to lib/data/seed.snapshot.json so the plain-JS
// seed-supabase script can read it without a TypeScript loader.
// Run: npm run snapshot
import { writeFileSync } from "node:fs";
import { fictionalData } from "../lib/data/seed.fictional.ts";

writeFileSync(
  new URL("../lib/data/seed.snapshot.json", import.meta.url),
  JSON.stringify(fictionalData, null, 2),
);
console.log(
  "Wrote lib/data/seed.snapshot.json:",
  `${fictionalData.buildings.length} buildings, ${fictionalData.owners.length} owners, ${fictionalData.tenants.length} tenants.`,
);
