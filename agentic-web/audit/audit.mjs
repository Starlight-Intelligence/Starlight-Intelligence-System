#!/usr/bin/env node
// Agent-ready brand audit. Zero dependencies, Node 20+.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

import { starterManifest } from "../bcm/lib/bcm.mjs";
import { collect } from "./lib/collect.mjs";
import { render, toText } from "./lib/report.mjs";
import { score } from "./lib/score.mjs";

const USAGE = `Agent-ready brand audit

  node audit.mjs <url> [<url> ...]     audit live sites
  node audit.mjs --from evidence.json  score saved evidence again, offline

  --format text|md|html|json   what to print (default text)
  --out <dir>                  write report.html, report.md, report.json and evidence.json per site,
                               plus a draft Brand Context Manifest when the site has no brand file
  --via <url>                  audit a build before launch: requests for the site go to this address,
                               for example https://example.com --via http://localhost:3000
  --delay <ms>                 pause between requests, at least 250 (default 1000)
  --contact <url or email>     added to the user agent, so site owners can reach you
  --min <score>                exit 1 when a site scores lower

Exit 0 done, 1 below --min, 2 usage or read error, 3 no score could be given.
Behind an HTTPS proxy, run with NODE_USE_ENV_PROXY=1 (Node 22.21+).`;

function writeAll(dir, evidence, report) {
  const folder = join(resolve(dir), new URL(report.origin).hostname);
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, "evidence.json"), JSON.stringify(evidence, null, 1) + "\n");
  for (const f of ["html", "md", "json"]) writeFileSync(join(folder, `report.${f}`), render(report, f));
  if (report.checks.find((c) => c.id === "T6")?.status === "fail") {
    const draft = starterManifest({ name: report.brandName, domain: new URL(report.origin).hostname, now: new Date(report.auditedAt) });
    writeFileSync(join(folder, "brand-context.draft.json"), JSON.stringify(draft, null, 2) + "\n");
  }
  return folder;
}

async function main() {
  let args;
  try {
    args = parseArgs({ allowPositionals: true, options: { format: { type: "string", default: "text" }, out: { type: "string" }, from: { type: "string" }, via: { type: "string" }, delay: { type: "string", default: "1000" }, contact: { type: "string" }, min: { type: "string" }, help: { type: "boolean" } } });
  } catch (e) { console.error(`audit: ${e.message}\n\n${USAGE}`); return 2; }
  const { values: v, positionals } = args;
  if (v.help) { console.log(USAGE); return 0; }
  const delay = Number(v.delay);
  const min = v.min === undefined ? null : Number(v.min);
  if ((!positionals.length && !v.from) || !["text", "md", "html", "json"].includes(v.format) || !(delay >= 250) || Number.isNaN(min)) { console.error(USAGE); return 2; }

  let code = 0;
  const worst = (n) => { code = Math.max(code, n); };
  for (const target of v.from ? [null] : positionals) {
    try {
      const evidence = v.from
        ? JSON.parse(readFileSync(resolve(v.from), "utf8"))
        : await collect(target, { delay, contact: v.contact, via: v.via, onRequest: (u) => process.stderr.isTTY && process.stderr.write(`  GET ${u}\n`) });
      const report = score(evidence);
      if (v.out) console.log(`${toText(report).split("\n")[0]}  → ${writeAll(v.out, evidence, report)}`);
      else process.stdout.write(render(report, v.format));
      if (!report.conclusive) worst(3);
      else if (min !== null && report.score < min) worst(1);
    } catch (e) {
      console.error(`audit: ${target ?? v.from}: ${e.message}`);
      worst(2);
    }
  }
  return code;
}

process.exitCode = await main();
