// Renders a report as text, markdown or a single self-contained HTML file.
// Quoted site text is untrusted, so every renderer escapes it.

import { readFileSync } from "node:fs";
import { CHECKS, MIN_COVERAGE, PILLARS, clean } from "./score.mjs";

const MARK = { pass: "Pass", partial: "Partly", fail: "Missing", "n/a": "Not applicable", unknown: "Could not check" };
const day = (iso) => iso.slice(0, 10);
const emergingShare = () => {
  let share = 0;
  for (const [id, p] of Object.entries(PILLARS)) {
    const own = CHECKS.filter((c) => c.pillar === id);
    share += (p.weight * own.filter((c) => c.basis === "emerging").reduce((a, c) => a + c.weight, 0)) / own.reduce((a, c) => a + c.weight, 0);
  }
  return Math.round(share);
};

export const NOTES = [
  "The audit reads public pages with plain GET requests. It does not run scripts, sign in, submit forms or test an agent's answers.",
  `Each check earns full, half or no credit. Checks that do not apply, or could not be answered, leave the arithmetic. A score needs answers for at least ${MIN_COVERAGE}% of the check weight.`,
  `Emerging conventions, such as llms.txt, brand files and agent catalogs, hold ${emergingShare()} of the 100 points when every check applies. Few sites use them yet.`,
  "Starlight Intelligence maintains one of the brand file formats counted in T6. The other formats earn the same credit.",
  "The score is a starting point for a conversation, not a certification.",
];

const preview = (r) => (r.via ? `Pre-launch build served from ${r.via}, not the live site.` : "");
const headline = (r) => (r.conclusive ? `${r.score}/100, ${r.level.name}` : "No score");

export function toText(r) {
  const out = [`${r.brandName || r.origin}  ${headline(r)}`, `${r.origin}  audited ${day(r.auditedAt)}  coverage ${r.coverage}%`];
  if (r.via) out.push(preview(r));
  if (!r.conclusive) out.push(r.reason);
  else out.push(r.level.meaning);
  for (const [id, p] of Object.entries(PILLARS)) {
    const checks = r.checks.filter((c) => c.pillar === id);
    if (!checks.length) continue;
    out.push("", `${p.title} ${r.pillars[id] ?? "-"}/100  ${p.question}`);
    for (const c of checks) out.push(`  ${MARK[c.status].padEnd(16)} ${c.id.padEnd(4)} ${c.title}: ${c.summary}`);
  }
  if (r.fixes.length) out.push("", "Fix first");
  for (const f of r.fixes.slice(0, 5)) out.push(`  +${f.gain.toFixed(1)}  ${f.id}  ${f.fix}`);
  if (r.claims.total) out.push("", `Statements with no link beside them (${r.claims.total}, not scored)`);
  for (const c of r.claims.shown) out.push(`  "${c}"`);
  return out.join("\n") + "\n";
}

const md = (s) => clean(s, 400).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/:\/\//g, "&#58;//").replace(/[\\`*_[\]>|~!]/g, "\\$&");

export function toMarkdown(r) {
  const out = [`# Agent-ready audit: ${md(r.brandName || r.origin)}`, "", `**${headline(r)}** for ${md(r.origin)} on ${day(r.auditedAt)}. ${r.conclusive ? r.level.meaning : md(r.reason)}`, ""];
  if (r.via) out.push(md(preview(r)), "");
  if (r.checks.length) {
    out.push("| Question | Score |", "|---|---|");
    for (const [id, p] of Object.entries(PILLARS)) out.push(`| **${p.title}.** ${p.question} | ${r.pillars[id] ?? "n/a"} |`);
    out.push("", `Coverage: ${r.coverage}% of the check weight could be answered.`, "");
  }
  if (r.fixes.length) {
    out.push("## Fix first", "", "| Points | Check | What to do |", "|---|---|---|");
    for (const f of r.fixes) out.push(`| +${f.gain.toFixed(1)} | ${f.id} ${f.title}${f.basis === "emerging" ? " (emerging)" : ""} | ${f.fix} |`);
    out.push("", "Points are what each fix adds by itself.", "");
  }
  for (const [id, p] of Object.entries(PILLARS)) {
    const checks = r.checks.filter((c) => c.pillar === id);
    if (!checks.length) continue;
    out.push(`## ${p.title}`, "");
    for (const c of checks) {
      out.push(`- **${MARK[c.status]}** ${c.id} ${c.title}. ${md(c.summary)}`);
      for (const e of c.evidence) out.push(`  - ${md(e.url)}${e.quote ? ` “${md(e.quote)}”` : ""}`);
    }
    out.push("");
  }
  if (r.claims.total) {
    out.push("## Statements an agent may repeat", "", `${r.claims.total} strong statement${r.claims.total > 1 ? "s" : ""} on the homepage ${r.claims.total > 1 ? "have" : "has"} no link in the same block. A word list found them, so read each one. They do not change the score.`, "");
    for (const c of r.claims.shown) out.push(`- “${md(c)}”`);
    out.push("");
  }
  out.push("## How to read this", "", ...NOTES.map((n) => `- ${n}`), "");
  return out.join("\n");
}

const h = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const link = (u) => (/^https?:\/\//i.test(u) ? `<a href="${h(u)}" rel="nofollow noopener noreferrer">${h(clean(u, 110))}</a>` : h(clean(u, 110)));
let tokens;
const css = () => (tokens ??= readFileSync(new URL("../../design/tokens.css", import.meta.url), "utf8"));

export function toHtml(r) {
  const pillars = Object.entries(PILLARS).map(([id, p]) => {
    const v = r.pillars[id];
    return `<li><div class="row"><strong>${p.title}</strong><span class="num">${v ?? "n/a"}</span></div><div class="bar" aria-hidden="true"><i style="width:${v ?? 0}%"></i></div><p>${p.question}</p></li>`;
  }).join("");
  const sections = Object.entries(PILLARS).map(([id, p]) => `<section><h2>${p.title}</h2>${r.checks.filter((c) => c.pillar === id).map((c) => `
<article><div class="status s-${c.status.replace("/", "")}">${MARK[c.status]}</div><div><h3>${h(c.title)} <span class="id">${c.id}${c.basis === "emerging" ? ", emerging" : ""}</span></h3><p>${h(c.summary)}</p>${c.evidence.length ? `<ul class="ev">${c.evidence.map((e) => `<li>${link(e.url)}${e.quote ? `<q>${h(e.quote)}</q>` : ""}</li>`).join("")}</ul>` : ""}</div></article>`).join("")}</section>`).join("");
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Agent-ready audit: ${h(r.brandName || r.origin)}</title>
<style>
${css()}
*{box-sizing:border-box}body{margin:0;background:var(--color-paper);color:var(--color-ink);font:var(--size-body)/1.55 var(--font-sans)}
main{max-width:860px;margin:0 auto;padding:56px 24px 80px}h1,h2,.score{font-family:var(--font-display);font-weight:500;line-height:1.1;margin:0}
h1{font-size:clamp(34px,6vw,54px);overflow-wrap:anywhere}h2{font-size:32px;margin:56px 0 12px}h3{font-size:17px;margin:0}p{margin:4px 0}
.meta,.id,.ev{font-size:14px;color:var(--color-muted-on-paper)}.id{font-weight:400}.top{display:flex;gap:32px;align-items:baseline;flex-wrap:wrap;margin:28px 0 8px}
.score{font-size:88px}.score small{font-size:26px}.level{font-size:var(--size-lead);max-width:30em}
.pillars{list-style:none;padding:0;margin:28px 0 0;display:grid;gap:24px;grid-template-columns:repeat(auto-fit,minmax(210px,1fr))}
.row{display:flex;justify-content:space-between}.num,td:first-child{font-variant-numeric:tabular-nums}.bar{height:6px;background:#d5dcE8;margin:6px 0}.bar i{display:block;height:100%;background:var(--color-ink)}
.wrap{overflow-x:auto}table{border-collapse:collapse;width:100%}th,td{text-align:left;vertical-align:top;padding:10px 16px 10px 0;border-top:1px solid #c6cfdd}
article{display:grid;grid-template-columns:132px 1fr;gap:16px;padding:16px 0;border-top:1px solid #c6cfdd;break-inside:avoid}article>div{min-width:0}
.status{font-weight:600}.s-pass{color:#1f5f3f}.s-partial{color:#7a4f00}.s-fail{color:#9b2c1f}.s-na,.s-unknown{color:var(--color-muted-on-paper);font-weight:400}
.ev{padding-left:18px;margin:6px 0 0;overflow-wrap:anywhere}q{display:block}a{color:inherit}
@media(max-width:560px){article{grid-template-columns:1fr;gap:4px}}@media print{body{background:#fff}main{padding:0}}
</style></head><body><main>
<header><h1>${h(r.brandName || r.origin)}</h1><p class="meta">Agent-ready audit of ${h(r.origin)}, ${day(r.auditedAt)}. Coverage ${r.coverage}%.${r.via ? ` ${h(preview(r))}` : ""}</p>
<div class="top"><div class="score">${r.conclusive ? `${r.score}<small>/100</small>` : "No score"}</div><p class="level">${r.conclusive ? `<strong>${r.level.name}.</strong> ${r.level.meaning}` : h(r.reason)}</p></div>
${r.checks.length ? `<ul class="pillars">${pillars}</ul>` : ""}</header>
${r.fixes.length ? `<section><h2>Fix first</h2><div class="wrap"><table><thead><tr><th>Points</th><th>What to do</th></tr></thead><tbody>${r.fixes.map((f) => `<tr><td>+${f.gain.toFixed(1)}</td><td>${h(f.fix)} <span class="id">${f.id}${f.basis === "emerging" ? ", emerging" : ""}</span></td></tr>`).join("")}</tbody></table></div><p class="meta">Points are what each fix adds by itself.</p></section>` : ""}
${r.checks.length ? sections : ""}
${r.claims.total ? `<section><h2>Statements an agent may repeat</h2><p>${r.claims.total} strong statement${r.claims.total > 1 ? "s" : ""} on the homepage ${r.claims.total > 1 ? "have" : "has"} no link in the same block. A word list found them, so read each one. They do not change the score.</p><ul>${r.claims.shown.map((c) => `<li><q>${h(c)}</q></li>`).join("")}</ul></section>` : ""}
<section><h2>How to read this</h2><ul>${NOTES.map((n) => `<li>${h(n)}</li>`).join("")}</ul></section>
</main></body></html>
`;
}

export function render(r, format) {
  if (format === "json") return JSON.stringify(r, null, 2) + "\n";
  if (format === "md") return toMarkdown(r);
  if (format === "html") return toHtml(r);
  if (format === "text") return toText(r);
  throw new Error(`unknown format "${format}"; use text, md, html or json`);
}
