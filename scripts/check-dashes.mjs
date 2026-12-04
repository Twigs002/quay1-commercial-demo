// Fails if an em dash or en dash appears anywhere in tracked source.
// House rule: no em or en dashes in UI copy, PDFs, comments, README or commits.
// Use a spaced hyphen, a comma or a colon. Run before every commit.
import { execSync } from "node:child_process";
import { readFileSync } from "node:fs";

const EM = String.fromCharCode(8212); // em dash, built from code so this file does not flag itself
const EN = String.fromCharCode(8211); // en dash
// HTML entities that render as em or en dashes, so they do not slip past the literal
// check. Built from fragments so this file does not flag itself.
const amp = "&";
const ENTITIES = ["mdash;", "ndash;", "#8212;", "#8211;", "#x2014;", "#x2013;"].map((s) => amp + s);

const files = execSync("git ls-files", { encoding: "utf8" })
  .split("\n")
  .filter(Boolean)
  .filter((f) => !f.startsWith("legacy/")) // the old static demo is frozen, not edited
  .filter((f) => /\.(ts|tsx|js|jsx|mjs|css|md|sql|json|txt|html)$/.test(f));

let bad = 0;
for (const f of files) {
  let text;
  try { text = readFileSync(f, "utf8"); } catch { continue; }
  const lines = text.split("\n");
  lines.forEach((line, i) => {
    const hasEntity = ENTITIES.some((e) => line.includes(e));
    if (line.includes(EM) || line.includes(EN) || hasEntity) {
      console.log(`${f}:${i + 1}  ${line.trim().slice(0, 100)}`);
      bad++;
    }
  });
}

if (bad) {
  console.error(`\nFound ${bad} em or en dash(es). Replace with a spaced hyphen, comma or colon.`);
  process.exit(1);
}
console.log("No em or en dashes found.");
