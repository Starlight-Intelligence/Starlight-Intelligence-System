#!/usr/bin/env node
// Builds validator/index.html: a single self-contained page that runs the same
// schema validator, semantic rules (S1–S11), conformance levels and copy gate (C0–C9)
// as the `bcm` CLI. The code is copied from the library at build time, never retyped,
// so CI can diff the output and the browser can't drift from the CLI.
//
//   node agentic-web/validator/build.mjs            write validator/index.html
//   node agentic-web/validator/build.mjs --stdout   print instead (CI diff)
//
// Signature verification (L3) stays in the CLI: it needs a trusted key, not a paste box.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..");
const read = (p) => readFileSync(join(root, p), "utf8");

const stripExports = (src) => src.replace(/^export\s+/gm, "");

function slice(src, startMarker, endMarker) {
  const a = src.indexOf(startMarker);
  const b = src.indexOf(endMarker, a);
  if (a === -1 || b === -1) throw new Error(`markers not found: ${startMarker} … ${endMarker}`);
  return src.slice(a, b);
}

const jsonschema = stripExports(read("protocol/lib/jsonschema.mjs").replace(/^import .*$/gm, ""));
const bcm = read("agentic-web/bcm/lib/bcm.mjs");
const rules = stripExports(slice(bcm, "const VERIFIED", "/** Canonical bytes"));
const levels = stripExports(slice(bcm, "export const LEVELS", "\n")) + "\n";
const schema = read("agentic-web/bcm/brand-context.v0.1.schema.json");

const examples = {
  "Starlight (L2)": read("agentic-web/bcm/examples/starlight.brand-context.json"),
  "Minimal (L1)": read("agentic-web/bcm/examples/minimal.brand-context.json"),
  "Broken: unevidenced claim": read("agentic-web/bcm/fixtures/invalid-unevidenced-claim.json"),
  "Broken: transact without escalation": read("agentic-web/bcm/fixtures/invalid-transact-without-escalation.json"),
  "Broken: unknown field": read("agentic-web/bcm/fixtures/invalid-unknown-field.json"),
};

// Also inlined by site/build.mjs, so the site runs the same rules as the CLI.
export const lib = `
${jsonschema}
${levels}
const SCHEMA = ${schema.trim()};
assertStrict(SCHEMA);
function loadSchema() { return SCHEMA; }
${rules}
`;

export function buildValidator() {
  const template = readFileSync(join(here, "template.html"), "utf8");
  return template
    .replace("/*__BCM_LIB__*/", () => lib.replace(/<\/script/gi, "<\\/script"))
    .replace("/*__EXAMPLES__*/{}", () => JSON.stringify(examples).replace(/<\/script/gi, "<\\/script"))
    .replace("/*__TOKENS_CSS__*/", () => read("agentic-web/design/tokens.css"));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (process.argv.includes("--stdout")) process.stdout.write(buildValidator());
  else writeFileSync(join(here, "index.html"), buildValidator());
}
