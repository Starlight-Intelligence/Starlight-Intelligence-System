#!/usr/bin/env node
// Assembles the agent-ready reference site into one static folder, ready for any static host.
//   node agentic-web/site/build.mjs <out-dir>
// Layout: / (landing), /tokens.css, /brand/tokens.dtcg.json, /validate/, /llms.txt, /robots.txt, /.well-known/*.
// vercel.json serves the well-known files as JSON with open CORS, so browser agents can read them.

import { cpSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const kit = join(here, "..");
const out = process.argv[2];
if (!out) { console.error("usage: build.mjs <out-dir>"); process.exit(2); }

mkdirSync(join(out, "validate"), { recursive: true });
cpSync(join(kit, "web-kit", ".well-known"), join(out, ".well-known"), { recursive: true });
for (const f of ["llms.txt", "robots.txt"]) cpSync(join(kit, "web-kit", f), join(out, f));
cpSync(join(kit, "design", "tokens.css"), join(out, "tokens.css"));
// The manifest advertises design.tokens.href = /brand/tokens.dtcg.json; serve it there.
mkdirSync(join(out, "brand"), { recursive: true });
cpSync(join(kit, "design", "tokens.dtcg.json"), join(out, "brand", "tokens.dtcg.json"));
cpSync(join(kit, "validator", "index.html"), join(out, "validate", "index.html"));
const landing = readFileSync(join(kit, "design", "templates", "landing.html"), "utf8").replace('href="../tokens.css"', 'href="/tokens.css"');
writeFileSync(join(out, "index.html"), landing);
cpSync(join(here, "vercel.json"), join(out, "vercel.json"));
console.log(`site written to ${out}`);
