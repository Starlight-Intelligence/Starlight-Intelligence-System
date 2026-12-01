#!/usr/bin/env node
// Model Intelligence Observatory: weekly report.
//
//   node tools/model-intel/report.mjs [--out docs/model-intel/reports] [--author Claude]
//
// Deterministic for a given store: the same snapshot always renders the same
// report, so a number in it can be traced to a raw file by its sha256.
import { readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { costRanking, coverage, loadStore, matrixDrift, recommendations, writeFile } from '../../src/model-intel.ts';

const args = process.argv.slice(2);
const opt = (name, fallback) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const author = opt('--author', 'Claude');
const outDir = resolve(opt('--out', 'docs/model-intel/reports'));

const store = loadStore();
if (!store.models.length) {
  console.error('No model snapshot in the store. Run ingest.mjs first.');
  process.exit(1);
}
const watch = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'route-watchlist.json'), 'utf8'));
const cov = coverage(store);
const snapshotDate = store.models[0].snapshot_date;
const week = isoWeek(snapshotDate);
const drift = matrixDrift(store, watch);
const recs = recommendations(store, watch);
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const usd = (n) => (n === null || n === undefined ? 'n/a' : `$${n >= 100 ? n.toFixed(0) : n >= 1 ? n.toFixed(2) : n.toFixed(3)}`);
const modelsEntry = cov.ok.find((e) => e.source === 'models');
const sourceLine = `Source: OpenRouter models API (openrouter.ai/api/v1/models), fetched ${modelsEntry?.as_of?.slice(0, 16).replace('T', ' ')} UTC. List prices, USD per million tokens.`;

function isoWeek(date) {
  const d = new Date(`${date}T00:00:00Z`);
  const day = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - day + 3);
  const first = new Date(Date.UTC(d.getUTCFullYear(), 0, 4));
  const n = 1 + Math.round(((d - first) / 86400000 - 3 + ((first.getUTCDay() + 6) % 7)) / 7);
  return `${d.getUTCFullYear()}-W${String(n).padStart(2, '0')}`;
}

// ── Charts: hand-built SVG, no chart library ──────────────────
const INK = '#14161a', MUTED = '#6b7280', RULE = '#e5e7eb', QUOTED = '#b45309', LIVE = '#0f766e', BG = '#fbfaf7';
const FONT = "font-family=\"Georgia, 'Times New Roman', serif\"";
const SANS = "font-family=\"'Helvetica Neue', Arial, sans-serif\"";

function frame(width, height, title, deck, body) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="${esc(title)}">
<rect width="${width}" height="${height}" fill="${BG}"/>
<text x="40" y="48" ${FONT} font-size="24" fill="${INK}">${esc(title)}</text>
<text x="40" y="74" ${SANS} font-size="13.5" fill="${MUTED}">${esc(deck)}</text>
${body}
<text x="40" y="${height - 18}" ${SANS} font-size="11" fill="${MUTED}">${esc(sourceLine)}</text>
</svg>\n`;
}

function driftChart() {
  const rows = drift.filter((d) => d.quoted_output !== null && d.live_output !== null).sort((a, b) => b.live_output - a.live_output);
  const W = 960, top = 118, rowH = 40, left = 290, right = 70;
  const H = top + rows.length * rowH + 64;
  const max = Math.max(...rows.flatMap((r) => [r.quoted_output, r.live_output]));
  const min = Math.min(...rows.flatMap((r) => [r.quoted_output, r.live_output]));
  const lo = Math.log10(min / 1.6), hi = Math.log10(max * 1.6);
  const x = (v) => left + ((Math.log10(v) - lo) / (hi - lo)) * (W - left - right);
  let body = '';
  for (const t of [1, 2, 5, 10, 20, 50]) {
    if (Math.log10(t) < lo || Math.log10(t) > hi) continue;
    body += `<line x1="${x(t)}" y1="${top - 14}" x2="${x(t)}" y2="${H - 50}" stroke="${RULE}"/><text x="${x(t)}" y="${top - 20}" ${SANS} font-size="11" fill="${MUTED}" text-anchor="middle">$${t}</text>`;
  }
  rows.forEach((r, i) => {
    const y = top + i * rowH + 14;
    const moved = r.quoted_output !== r.live_output;
    body += `<text x="${left - 18}" y="${y + 4}" ${SANS} font-size="13" fill="${INK}" text-anchor="end">${esc(r.model_id)}</text>`;
    if (moved) body += `<line x1="${x(r.quoted_output)}" y1="${y}" x2="${x(r.live_output)}" y2="${y}" stroke="${INK}" stroke-width="1.5"/>`;
    body += `<circle cx="${x(r.quoted_output)}" cy="${y}" r="6" fill="${BG}" stroke="${QUOTED}" stroke-width="2"/><circle cx="${x(r.live_output)}" cy="${y}" r="6" fill="${LIVE}"/>`;
    const label = moved ? `${usd(r.quoted_output)} → ${usd(r.live_output)}` : `${usd(r.live_output)} (unchanged)`;
    body += `<text x="${Math.max(x(r.quoted_output), x(r.live_output)) + 14}" y="${y + 4}" ${SANS} font-size="12" fill="${moved ? INK : MUTED}">${label}</text>`;
  });
  body += `<circle cx="${W - 300}" cy="44" r="6" fill="${BG}" stroke="${QUOTED}" stroke-width="2"/><text x="${W - 288}" y="48" ${SANS} font-size="12" fill="${INK}">Routing matrix quote</text><circle cx="${W - 140}" cy="44" r="6" fill="${LIVE}"/><text x="${W - 128}" y="48" ${SANS} font-size="12" fill="${INK}">Live list price</text>`;
  return frame(W, H, 'What the routing matrix says a model costs, and what it lists for today', `Output price per million tokens, log scale. Matrix last edited ${watch.matrix_last_edited}; snapshot ${snapshotDate}.`, body);
}

function costChart(workload) {
  const shape = watch.workload_shapes[workload];
  const ids = watch.routes.filter((r) => r.role !== 'avoid').map((r) => r.model_id);
  const rows = costRanking(store, watch, workload, { modelIds: ids });
  const W = 960, top = 118, rowH = 30, left = 290, right = 110;
  const H = top + rows.length * rowH + 60;
  const max = rows.at(-1).cost_usd;
  const routed = new Set(watch.routes.filter((r) => r.workloads.includes(workload)).map((r) => r.model_id));
  let body = '';
  rows.forEach((r, i) => {
    const y = top + i * rowH;
    const w = Math.max(2, (r.cost_usd / max) * (W - left - right));
    const on = routed.has(r.model_id);
    body += `<text x="${left - 18}" y="${y + 15}" ${SANS} font-size="13" fill="${INK}" text-anchor="end">${esc(r.model_id)}</text><rect x="${left}" y="${y + 3}" width="${w}" height="17" fill="${on ? LIVE : '#cbd5d3'}"/><text x="${left + w + 10}" y="${y + 16}" ${SANS} font-size="12" fill="${INK}">${usd(r.cost_usd)}</text>`;
  });
  body += `<rect x="${W - 330}" y="37" width="14" height="12" fill="${LIVE}"/><text x="${W - 310}" y="48" ${SANS} font-size="12" fill="${INK}">Routed to this workload today</text>`;
  return frame(W, H, `What one ${shape.label.toLowerCase()} costs on each routed model`, `${shape.input_mtok}M input tokens (${Math.round(shape.cached_share * 100)}% read from cache) and ${shape.output_mtok}M output tokens, at list price.`, body);
}

const charts = { 'matrix-price-drift': driftChart(), 'coding-session-cost': costChart('coding'), 'autonomous-loop-cost': costChart('autonomous') };
for (const [name, svg] of Object.entries(charts)) writeFile(join(outDir, 'charts', `${week}-${name}.svg`), svg);

// ── Report body ───────────────────────────────────────────────
const drifted = drift.filter((d) => d.status === 'price_drift');
const lines = [];
const push = (...l) => lines.push(...l);
push(`# Model intelligence weekly, ${week}`, '',
  `Author: ${author} (Claude Code). Created ${snapshotDate}. Revision 1. Review state: not independently reviewed.`,
  `Run ${cov.run_id}. Reproduce with \`node tools/model-intel/ingest.mjs && node tools/model-intel/report.mjs\`.`, '',
  '## The finding', '');
if (drifted.length) {
  const up = drifted.filter((d) => d.drift.some((x) => x.change_pct > 0)).length;
  push(`${drifted.length} of the ${drift.filter((d) => d.quoted_input !== null || d.quoted_output !== null || d.quoted_cache_read !== null).length} prices the routing matrix quotes no longer match the live list price (${up} moved up). The matrix was last edited ${watch.matrix_last_edited}.`, '');
} else push('Every price the routing matrix quotes matches the live list price.', '');
push(`![Matrix quote against live list price](charts/${week}-matrix-price-drift.svg)`, '',
  '| Model | Matrix row | Matrix quote (in / out / cache) | Live list (in / out / cache) | Status |', '|---|---|---|---|---|');
for (const d of drift) {
  const q = [d.quoted_input, d.quoted_output, d.quoted_cache_read].map((v) => (v === null ? 'none' : usd(v))).join(' / ');
  const l = d.status === 'not_listed' ? 'not listed' : [d.live_input, d.live_output, d.live_cache_read].map(usd).join(' / ');
  push(`| \`${d.model_id}\` | ${d.row} | ${q} | ${l} | ${d.status.replace(/_/g, ' ')} |`);
}
push('', 'These are OpenRouter list prices for its default route. A lab\'s own API, a subscription CLI or a Go Plus plan can price differently, so a mismatch means "check the matrix line", and does not by itself prove the matrix wrong for the lane it describes.', '');

push('## What our workloads cost at list price', '');
push(`![Cost of one build session](charts/${week}-coding-session-cost.svg)`, '', `![Cost of one unattended loop](charts/${week}-autonomous-loop-cost.svg)`, '');
push('| Workload | Shape (input / output MTok, cached share) | Cheapest routed model | Dearest routed model |', '|---|---|---|---|');
const routedIds = watch.routes.filter((r) => r.role !== 'avoid').map((r) => r.model_id);
for (const [k, s] of Object.entries(watch.workload_shapes)) {
  const r = costRanking(store, watch, k, { modelIds: routedIds });
  push(`| ${s.label} | ${s.input_mtok} / ${s.output_mtok}, ${Math.round(s.cached_share * 100)}% | \`${r[0].model_id}\` ${usd(r[0].cost_usd)} | \`${r.at(-1).model_id}\` ${usd(r.at(-1).cost_usd)} |`);
}
push('', 'Workload shapes are assumptions in `tools/model-intel/route-watchlist.json`, not measurements. Langfuse should supply the real token mix; see the telemetry section for why it cannot yet.', '');

push('## Route recommendations and proposed policy changes', '', 'Every item is a proposal. None changes production routing until its gate is met.', '');
const kinds = { reprice_up: 'Reprice (up)', reprice_down: 'Reprice (down)', stale_avoid_entry: 'Stale avoid entry', missing_route: 'Missing id', candidate: 'Candidate to evaluate' };
for (const r of recs) push(`- **${kinds[r.kind]}.** ${r.summary} Evidence: ${r.evidence}. Gate: ${r.gate}`);
if (!recs.length) push('- None this week.');

push('', '## Our own telemetry (Langfuse)', '');
if (store.langfuse.length) {
  const total = store.langfuse.reduce((a, r) => a + r.observations, 0);
  const named = store.langfuse.filter((r) => r.model);
  const namedObs = named.reduce((a, r) => a + r.observations, 0);
  const cost = store.langfuse.reduce((a, r) => a + r.cost_usd, 0);
  push(`Trailing 30 days: ${total.toLocaleString('en-US')} observations. ${namedObs.toLocaleString('en-US')} of them name a model (${(100 * namedObs / total).toFixed(3)}%). Recorded cost: ${usd(cost)}.`, '');
  push('| Model field | Observations | Tokens | Cost |', '|---|---|---|---|');
  for (const r of store.langfuse) push(`| ${r.model ?? '(empty)'} | ${r.observations.toLocaleString('en-US')} | ${r.total_tokens.toLocaleString('en-US')} | ${usd(r.cost_usd)} |`);
  if (namedObs / total < 0.5) push('', 'Harness economics cannot be computed from this. Almost every observation arrives without a model name, token counts or cost, so Langfuse holds activity but no spend. Until the harness exporters send `model`, `usage` and `cost`, cost per session stays a list-price estimate.');
} else push('No Langfuse data in this run.');

push('', '## Coverage of this run', '', '| Source | Status | Rows | As of | sha256 (raw) |', '|---|---|---|---|---|');
for (const e of cov.ok) push(`| ${e.source} | ok | ${e.rows ?? ''} | ${e.as_of ?? ''} | \`${e.sha256.slice(0, 16)}\` |`);
for (const e of cov.missing) push(`| ${e.source} | **${e.status}** | | | ${e.reason} |`);
if (cov.missing.length) push('', `${cov.missing.length} source(s) did not load, so this report has no token-share, task-mix, app, session-cost or benchmark section. Those sections render on the first run that has the data.`);

push('', '## Method, licence and attribution', '',
  '- Prices: OpenRouter list price for the default route to each model id, converted from USD per token to USD per million tokens. Batch, free and other variants are separate ids and are excluded from rankings here.',
  '- Identity: `canonicalize()` in `tools/model-intel/lib.mjs` strips dated snapshots and route variants to a `family_key` and maps lab aliases across gateways.',
  '- Raw responses are stored byte-for-byte with their sha256, fetch time and the upstream `meta.as_of`, locally and in R2 under `model-intel/raw/<date>/`.',
  `- ${sourceLine}`,
  '- OpenRouter Data API datasets (rankings, apps, session cost, task classifications) are CC BY 4.0 and, when present, are cited as "Source: OpenRouter (openrouter.ai/rankings), as of <meta.as_of>. Licensed under CC BY 4.0." Benchmark scores carry the citation in each response\'s `meta.citation`.',
  '- Langfuse figures are private estate telemetry and are not for republication.', '');

const reportPath = join(outDir, `Model-intelligence-weekly-${author}-${week}.md`);
writeFile(reportPath, lines.join('\n'));
console.log(JSON.stringify({ report: reportPath, charts: Object.keys(charts).length, week, drifted: drifted.length, recommendations: recs.length, missing_sources: cov.missing.length }, null, 2));
