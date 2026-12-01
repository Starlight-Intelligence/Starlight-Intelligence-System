#!/usr/bin/env node
// Model Intelligence Observatory: ingestion run.
//
//   node tools/model-intel/ingest.mjs                 daily snapshot (yesterday's window for datasets)
//   node tools/model-intel/ingest.mjs --backfill      rankings from 2025-01-01 to yesterday
//   node tools/model-intel/ingest.mjs --r2 <bucket>   also copy raw evidence to R2
//
// Exit 0: every source fetched. Exit 2: at least one source blocked or failed
// (the manifest says which). A partial run never reports green.
import { copyFileSync, existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  OPENROUTER, SOURCES, DATASET_START, addDays, appendJsonl, dateWindows, diffPrices, isoDate,
  normalizeClassifications, normalizeModels, normalizeRankings, readJsonl, sha256, storeDir, writeFile, writeJsonl,
} from '../../src/model-intel.ts';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);

const now = new Date();
const runDate = isoDate(now);
const yesterday = addDays(runDate, -1);
const dir = storeDir();
const rawDir = join(dir, 'raw', runDate);
const norm = (f) => join(dir, 'normalized', f);
const key = process.env.OPENROUTER_API_KEY?.startsWith('sk-or-') ? process.env.OPENROUTER_API_KEY : null;
const manifest = { run_id: `${runDate}T${now.toISOString().slice(11, 19).replace(/:/g, '')}Z`, started_at: now.toISOString(), mode: flag('--backfill') ? 'backfill' : 'daily', entries: [] };

let lastCall = 0;
async function fetchSource(source, params = {}, label = source) {
  const spec = SOURCES[source];
  const url = new URL(spec.path, OPENROUTER);
  for (const [k, v] of Object.entries(params)) url.searchParams.set(k, v);
  const entry = {
    source, label, url: url.toString(), auth_required: spec.auth, license: spec.license,
    methodology: spec.methodology, status: 'pending',
  };
  manifest.entries.push(entry);
  if (spec.auth && !key) {
    entry.status = 'blocked';
    entry.reason = 'OPENROUTER_API_KEY is unset or not an sk-or- key';
    return null;
  }
  // Data API allows 30 requests/minute per key: stay under it.
  const wait = lastCall + 2100 - Date.now();
  if (spec.auth && wait > 0) await new Promise((r) => setTimeout(r, wait));
  lastCall = Date.now();
  try {
    const res = await fetch(url, {
      headers: spec.auth ? { Authorization: `Bearer ${key}` } : {},
      signal: AbortSignal.timeout(60_000),
    });
    const body = Buffer.from(await res.arrayBuffer());
    entry.http_status = res.status;
    entry.fetched_at = new Date().toISOString();
    entry.bytes = body.length;
    entry.sha256 = sha256(body);
    if (!res.ok) {
      entry.status = 'failed';
      entry.reason = body.toString('utf8').slice(0, 300);
      return null;
    }
    entry.file = `raw/${runDate}/${label}.json`;
    writeFile(join(rawDir, `${label}.json`), body);
    const json = JSON.parse(body.toString('utf8'));
    const meta = json.meta ?? {};
    entry.source_as_of = meta.as_of ?? json.data?.as_of ?? entry.fetched_at;
    entry.source_version = meta.version ?? null;
    entry.citation = spec.citation
      .replace('{as_of}', entry.source_as_of)
      .replace('{meta_citation}', meta.citation ?? 'See meta.citation in the raw response.');
    entry.rows = Array.isArray(json.data) ? json.data.length : null;
    entry.status = 'ok';
    return json;
  } catch (err) {
    entry.status = 'failed';
    entry.reason = String(err?.message ?? err).slice(0, 300);
    return null;
  }
}

// 1. Catalogue: identity and list prices (public).
const models = await fetchSource('models');
if (models) {
  const rows = normalizeModels(models, runDate, manifest.entries.at(-1).fetched_at);
  const previous = readJsonl(norm('models.jsonl'));
  // First run has nothing to compare against: record the baseline, not 600 "listed" events.
  const events = previous.length ? diffPrices(previous, rows, runDate) : [];
  appendJsonl(norm('price_events.jsonl'), events);
  writeJsonl(norm('models.jsonl'), rows);
  writeJsonl(norm(`snapshots/models-${runDate}.jsonl`), rows);
  manifest.models = { count: rows.length, price_events: events.length, baseline: previous.length === 0 };
}

// 2. Daily token rankings.
const rankingStart = flag('--backfill') ? DATASET_START : opt('--since') ?? addDays(yesterday, -6);
const rankingRows = [];
for (const w of dateWindows(rankingStart, yesterday)) {
  const json = await fetchSource('rankings-daily', { start_date: w.start, end_date: w.end }, `rankings-daily--${w.start}--${w.end}`);
  if (json) rankingRows.push(...normalizeRankings(json));
}
if (rankingRows.length) {
  const path = norm('rankings_daily.jsonl');
  const merged = new Map(readJsonl(path).map((r) => [`${r.date}|${r.model_permaslug}`, r]));
  for (const r of rankingRows) merged.set(`${r.date}|${r.model_permaslug}`, r); // restated figures win
  writeJsonl(path, [...merged.values()].sort((a, b) => a.date.localeCompare(b.date)));
  manifest.rankings = { rows_fetched: rankingRows.length, rows_stored: merged.size, from: rankingStart, to: yesterday };
}

// 3. Apps (agent harness demand), session cost (harness economics), benchmarks, task mix.
for (const sort of ['popular', 'trending']) {
  const json = await fetchSource('app-rankings', { sort, category: 'coding', limit: '100' }, `app-rankings--coding--${sort}`);
  if (json) writeJsonl(norm(`app_rankings_coding_${sort}.jsonl`), json.data.map((r) => ({ ...r, as_of: json.meta?.as_of, window: `${json.meta?.start_date}..${json.meta?.end_date}` })));
}
const sessionCost = await fetchSource('session-cost');
if (sessionCost) writeFile(norm('session_cost.json'), JSON.stringify(sessionCost, null, 1));
for (const source of ['artificial-analysis', 'design-arena', 'openrouter']) {
  const json = await fetchSource('benchmarks', { source, max_results: '100' }, `benchmarks--${source}`);
  if (json) writeJsonl(norm(`benchmarks_${source}.jsonl`), json.data.map((r) => ({ ...r, as_of: json.meta?.as_of, citation: json.meta?.citation ?? null })));
}
const tasks = await fetchSource('task-classifications', { window: '7d' });
if (tasks) {
  const rows = normalizeClassifications(tasks);
  writeJsonl(norm('task_classifications.jsonl'), rows);
  appendJsonl(norm('task_classifications_history.jsonl'), rows);
}

// 4. Our own usage and cost, from Langfuse (private; never republished).
if (process.env.LANGFUSE_PUBLIC_KEY && process.env.LANGFUSE_SECRET_KEY) {
  const base = (process.env.LANGFUSE_BASE_URL || process.env.LANGFUSE_HOST || 'https://cloud.langfuse.com').replace(/\/$/, '');
  // v2 Metrics API: Langfuse Cloud removed /api/public/metrics/daily on 2026-11-16.
  const entry = { source: 'langfuse-usage', label: 'langfuse-usage-30d', url: `${base}/api/public/v2/metrics`, auth_required: true, license: 'Private estate telemetry. Not for republication.', methodology: 'Trailing 30 days of observation count, tokens and cost per model from our own Langfuse project.', status: 'pending' };
  manifest.entries.push(entry);
  try {
    const auth = Buffer.from(`${process.env.LANGFUSE_PUBLIC_KEY}:${process.env.LANGFUSE_SECRET_KEY}`).toString('base64');
    const query = {
      view: 'observations',
      metrics: [{ measure: 'totalCost', aggregation: 'sum' }, { measure: 'totalTokens', aggregation: 'sum' }, { measure: 'count', aggregation: 'count' }],
      dimensions: [{ field: 'providedModelName' }],
      filters: [],
      fromTimestamp: `${addDays(runDate, -30)}T00:00:00Z`,
      toTimestamp: now.toISOString(),
      orderBy: [{ field: 'sum_totalCost', direction: 'desc' }],
    };
    const url = `${entry.url}?query=${encodeURIComponent(JSON.stringify(query))}`;
    const res = await fetch(url, { headers: { Authorization: `Basic ${auth}` }, signal: AbortSignal.timeout(60_000) });
    const body = Buffer.from(await res.arrayBuffer());
    Object.assign(entry, { http_status: res.status, fetched_at: new Date().toISOString(), bytes: body.length, sha256: sha256(body), window: `${query.fromTimestamp}..${query.toTimestamp}` });
    if (!res.ok) throw new Error(body.toString('utf8').slice(0, 200));
    writeFile(join(rawDir, 'langfuse-usage-30d.json'), body);
    const json = JSON.parse(body.toString('utf8'));
    const rows = (json.data ?? []).map((u) => ({
      window: entry.window, model: u.providedModelName ?? null, observations: Number(u.count_count ?? 0),
      total_tokens: Number(u.sum_totalTokens ?? 0), cost_usd: Number(u.sum_totalCost ?? 0),
    }));
    writeJsonl(norm('langfuse_usage_30d.jsonl'), rows);
    Object.assign(entry, { status: 'ok', file: `raw/${runDate}/langfuse-usage-30d.json`, rows: rows.length, source_as_of: entry.fetched_at });
  } catch (err) {
    Object.assign(entry, { status: 'failed', reason: String(err?.message ?? err).slice(0, 300) });
  }
}

// 5. Raw evidence to R2 through the Cloudflare API (token from the environment, never from a file here).
const bucket = opt('--r2');
if (bucket) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
  manifest.r2 = { bucket, prefix: `model-intel/raw/${runDate}/`, uploaded: 0, failed: [] };
  if (!account || !token) manifest.r2.failed.push('CLOUDFLARE_ACCOUNT_ID or CLOUDFLARE_API_TOKEN unset');
  else {
    for (const e of manifest.entries.filter((x) => x.status === 'ok')) {
      const objectKey = `model-intel/${e.file}`;
      const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${bucket}/objects/${encodeURIComponent(objectKey)}`, {
        method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
        body: readFileSync(join(dir, e.file)), signal: AbortSignal.timeout(120_000),
      }).catch((err) => ({ ok: false, status: String(err?.message ?? err) }));
      if (res.ok) { e.r2_key = objectKey; manifest.r2.uploaded += 1; } else manifest.r2.failed.push(`${objectKey}: ${res.status}`);
    }
  }
}

// The watchlist travels with the store so the MCP tools work without this checkout.
copyFileSync(join(dirname(fileURLToPath(import.meta.url)), 'route-watchlist.json'), join(dir, 'route-watchlist.json'));
manifest.finished_at = new Date().toISOString();
const counts = manifest.entries.reduce((a, e) => ({ ...a, [e.status]: (a[e.status] ?? 0) + 1 }), {});
manifest.summary = counts;
writeFile(join(rawDir, `manifest-${manifest.run_id}.json`), JSON.stringify(manifest, null, 2));
writeFile(join(dir, 'latest-manifest.json'), JSON.stringify(manifest, null, 2));
if (bucket && manifest.r2.uploaded && existsSync(join(rawDir, `manifest-${manifest.run_id}.json`))) {
  const { CLOUDFLARE_ACCOUNT_ID: account, CLOUDFLARE_API_TOKEN: token } = process.env;
  const objectKey = `model-intel/raw/${runDate}/manifest-${manifest.run_id}.json`;
  await fetch(`https://api.cloudflare.com/client/v4/accounts/${account}/r2/buckets/${bucket}/objects/${encodeURIComponent(objectKey)}`, {
    method: 'PUT', headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: readFileSync(join(rawDir, `manifest-${manifest.run_id}.json`)),
  }).catch(() => null);
}

console.log(JSON.stringify({ run_id: manifest.run_id, store: dir, summary: counts, models: manifest.models, rankings: manifest.rankings, r2: manifest.r2 }, null, 2));
for (const e of manifest.entries.filter((x) => x.status !== 'ok')) console.log(`${e.status.toUpperCase()} ${e.label}: ${e.reason}`);
process.exit(counts.blocked || counts.failed ? 2 : 0);
