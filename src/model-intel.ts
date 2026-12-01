/**
 * Model Intelligence Observatory: one implementation of model identity, price
 * tracking, workload cost and routing-drift checks.
 *
 * Used by the ingestion and report scripts in tools/model-intel/ (run with plain
 * `node`, which strips these types) and by the sis_model_* MCP tools. Node
 * built-ins only, erasable syntax only.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

export const OPENROUTER = 'https://openrouter.ai';
/** Documented floor of the OpenRouter rankings datasets. */
export const DATASET_START = '2025-01-01';
/** Documented maximum window per Data API request. */
export const MAX_SPAN_DAYS = 366;

const CC_BY = 'CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/)';
const RANKINGS_CITE = 'Source: OpenRouter (openrouter.ai/rankings), as of {as_of}. Licensed under CC BY 4.0.';
const DATA_API_CITE =
  'Source: OpenRouter Data API (openrouter.ai/docs/cookbook/administration/data-api), as of {as_of}. Licensed under CC BY 4.0.';

export interface SourceSpec { path: string; auth: boolean; license: string; citation: string; methodology: string }

/**
 * Every upstream this observatory reads. `auth` sources need OPENROUTER_API_KEY;
 * the Data API allows 30 requests/minute per key and 500/day per account.
 */
export const SOURCES: Record<string, SourceSpec> = {
  models: {
    path: '/api/v1/models', auth: false,
    license: 'OpenRouter public API; no dataset licence stated. Attribute OpenRouter and link the model page.',
    citation: 'Source: OpenRouter models API (openrouter.ai/api/v1/models), fetched {as_of}.',
    methodology: 'List prices per token as published by OpenRouter for its default route to each model.',
  },
  'rankings-daily': {
    path: '/api/v1/datasets/rankings-daily', auth: true, license: CC_BY, citation: RANKINGS_CITE,
    methodology: 'Top 50 public models per UTC day by prompt+completion tokens, plus one aggregated "other" row. Token counts come from each provider\'s own tokenizer, so rows from different providers are not directly comparable. Public traffic only.',
  },
  'app-rankings': {
    path: '/api/v1/datasets/app-rankings', auth: true, license: CC_BY, citation: RANKINGS_CITE,
    methodology: 'Top public apps by token volume ("popular") or excess growth over the three prior equal windows ("trending").',
  },
  'session-cost': {
    path: '/api/v1/datasets/session-cost', auth: true, license: CC_BY, citation: DATA_API_CITE,
    methodology: 'Cost per session by harness and model as published by OpenRouter.',
  },
  benchmarks: {
    path: '/api/v1/benchmarks', auth: true,
    license: 'Third-party scores republished by OpenRouter; carry meta.citation from each response.',
    citation: '{meta_citation}',
    methodology: 'Artificial Analysis indexes (0-100), Design Arena ELO, and OpenRouter search benchmarks. Each score is the best across evaluated configurations.',
  },
  'task-classifications': {
    path: '/api/v1/classifications/task', auth: true, license: CC_BY, citation: RANKINGS_CITE,
    methodology: 'Sampled share of classified traffic by task over a trailing 7 days. Shares only; absolute volumes are not published.',
  },
};

export function storeDir(): string {
  return process.env.STARLIGHT_MODEL_INTEL_DIR || join(homedir(), '.starlight', 'model-intel');
}

export const sha256 = (buf: Uint8Array | string): string => createHash('sha256').update(buf).digest('hex');
export const isoDate = (d: Date | string | number): string => new Date(d).toISOString().slice(0, 10);

export function addDays(date: string, n: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return isoDate(d);
}

/** Split an inclusive [start, end] range into windows the Data API accepts. */
export function dateWindows(start: string, end: string, span: number = MAX_SPAN_DAYS): Array<{ start: string; end: string }> {
  if (start < DATASET_START) start = DATASET_START;
  const out: Array<{ start: string; end: string }> = [];
  for (let s = start; s <= end; s = addDays(s, span)) {
    const e = addDays(s, span - 1);
    out.push({ start: s, end: e < end ? e : end });
  }
  return out;
}

export function writeFile(path: string, data: string | Uint8Array): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, data);
}

export function readJsonl<T>(path: string): T[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l) as T);
}

export function writeJsonl(path: string, rows: unknown[]): void {
  writeFile(path, rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : ''));
}

export function appendJsonl(path: string, rows: unknown[]): void {
  if (!rows.length) return;
  mkdirSync(dirname(path), { recursive: true });
  appendFileSync(path, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
}

// ── Model identity ────────────────────────────────────────────

// The same lab is spelled differently by OpenRouter, Vercel AI Gateway and OpenCode.
const VENDOR_ALIASES: Record<string, string | null> = {
  'meta-llama': 'meta', 'x-ai': 'xai', mistralai: 'mistral', 'z-ai': 'zai', zhipuai: 'zai',
  'google-vertex': 'google', 'amazon-bedrock': 'amazon', moonshot: 'moonshotai', 'deepseek-ai': 'deepseek',
  'opencode-go': null, opencode: null, // resellers: the lab is not in the prefix
};

const SNAPSHOT = /[-_](\d{4}-\d{2}-\d{2}|20\d{6}|\d{4}|\d{2}-\d{2})$/;

export interface ModelIdentity { id: string; vendor: string | null; model: string; variant: string | null; snapshot: string | null; family_key: string }

/**
 * Break a gateway model id into stable parts. `family_key` ignores dated
 * snapshots and route variants, so "openai/gpt-4o-2024-05-13:free" and
 * "openai/gpt-4o" land on the same family.
 */
export function canonicalize(id: string): ModelIdentity {
  const raw = String(id).trim().toLowerCase().replace(/^~/, ''); // "~lab/model-latest" is a moving alias
  const [head, variant = null] = raw.split(':');
  const slash = head.indexOf('/');
  const prefix = slash === -1 ? '' : head.slice(0, slash);
  let model = slash === -1 ? head : head.slice(slash + 1);
  const vendor = prefix in VENDOR_ALIASES ? VENDOR_ALIASES[prefix] : prefix || null;
  let snapshot: string | null = null;
  const m = model.match(SNAPSHOT);
  // A bare 4-digit tail is only a snapshot when it reads as MMDD; "gpt-4000" must survive.
  if (m && m.index !== undefined && (m[1].length !== 4 || (+m[1].slice(0, 2) >= 1 && +m[1].slice(0, 2) <= 12 && +m[1].slice(2) >= 1 && +m[1].slice(2) <= 31))) {
    snapshot = m[1];
    model = model.slice(0, m.index);
  }
  return { id: raw, vendor, model, variant, snapshot, family_key: `${vendor ?? '?'}/${model}` };
}

export interface ModelRow {
  snapshot_date: string; fetched_at: string; source: string; model_id: string; canonical_slug: string | null;
  family_key: string; vendor: string | null; variant: string | null; snapshot: string | null; name: string | null;
  released_at: string | null; context_length: number | null; max_completion_tokens: number | null;
  input_usd_per_mtok: number | null; output_usd_per_mtok: number | null; cache_read_usd_per_mtok: number | null;
  input_modalities: string[]; output_modalities: string[]; supports_tools: boolean; supports_reasoning: boolean; is_free: boolean;
}

const perMTok = (v: unknown): number | null => {
  const n = Number(v);
  return v !== undefined && v !== null && Number.isFinite(n) && n >= 0 ? +(n * 1e6).toFixed(6) : null;
};

type Json = Record<string, any>; // upstream payloads: validated field by field below

/** One row per model from the OpenRouter models payload. */
export function normalizeModels(payload: Json, snapshotDate: string, fetchedAt: string): ModelRow[] {
  return ((payload.data ?? []) as Json[]).map((m) => {
    const own = canonicalize(m.id);
    const slug = canonicalize(m.canonical_slug || m.id);
    const p: Json = m.pricing ?? {};
    const params: string[] = m.supported_parameters ?? [];
    return {
      snapshot_date: snapshotDate, fetched_at: fetchedAt, source: 'openrouter', model_id: m.id,
      canonical_slug: m.canonical_slug ?? null, family_key: own.family_key, vendor: own.vendor, variant: own.variant,
      snapshot: slug.snapshot, name: m.name ?? null,
      released_at: m.created ? new Date(m.created * 1000).toISOString() : null,
      context_length: m.context_length ?? null, max_completion_tokens: m.top_provider?.max_completion_tokens ?? null,
      input_usd_per_mtok: perMTok(p.prompt), output_usd_per_mtok: perMTok(p.completion),
      cache_read_usd_per_mtok: perMTok(p.input_cache_read),
      input_modalities: m.architecture?.input_modalities ?? [], output_modalities: m.architecture?.output_modalities ?? [],
      supports_tools: params.includes('tools'), supports_reasoning: params.includes('reasoning'),
      is_free: Number(p.prompt) === 0 && Number(p.completion) === 0,
    };
  });
}

const PRICE_FIELDS = ['input_usd_per_mtok', 'output_usd_per_mtok', 'cache_read_usd_per_mtok', 'context_length'] as const;
type PriceState = Record<(typeof PRICE_FIELDS)[number], number | null>;
const pick = (r: ModelRow): PriceState => ({
  input_usd_per_mtok: r.input_usd_per_mtok, output_usd_per_mtok: r.output_usd_per_mtok,
  cache_read_usd_per_mtok: r.cache_read_usd_per_mtok, context_length: r.context_length,
});

export interface PriceEvent extends Partial<PriceState> {
  date: string; model_id: string; family_key: string; event: 'listed' | 'changed' | 'delisted'; changed?: string[]; before?: PriceState;
}

/**
 * Price tracking: compare today's catalogue with the last known state and
 * return only what changed (new model, removed model, or a changed field).
 */
export function diffPrices(previous: ModelRow[], current: ModelRow[], date: string): PriceEvent[] {
  const before = new Map(previous.map((r) => [r.model_id, r]));
  const events: PriceEvent[] = [];
  for (const row of current) {
    const old = before.get(row.model_id);
    if (!old) {
      events.push({ date, model_id: row.model_id, family_key: row.family_key, event: 'listed', ...pick(row) });
      continue;
    }
    before.delete(row.model_id);
    const changed = PRICE_FIELDS.filter((f) => old[f] !== row[f]);
    if (changed.length) events.push({ date, model_id: row.model_id, family_key: row.family_key, event: 'changed', changed, before: pick(old), ...pick(row) });
  }
  for (const old of before.values()) events.push({ date, model_id: old.model_id, family_key: old.family_key, event: 'delisted', before: pick(old) });
  return events;
}

export interface RankingRow { date: string; model_permaslug: string; family_key: string; total_tokens: string; as_of: string | null }

export function normalizeRankings(payload: Json): RankingRow[] {
  const asOf: string | null = payload.meta?.as_of ?? null;
  return ((payload.data ?? []) as Json[]).map((r) => ({
    date: r.date, model_permaslug: r.model_permaslug,
    family_key: r.model_permaslug === 'other' ? 'other' : canonicalize(r.model_permaslug).family_key,
    total_tokens: String(r.total_tokens), // string upstream: 64-bit safe
    as_of: asOf,
  }));
}

export function normalizeClassifications(payload: Json): Json[] {
  const d: Json = payload.data ?? {};
  return ((d.classifications ?? []) as Json[]).map((c) => ({
    as_of: d.as_of, window_days: d.window_days, tag: c.tag, display_name: c.display_name,
    macro_category: c.macro_category, usage_share: c.usage_share, token_share: c.token_share,
    top_models: ((c.models ?? []) as Json[]).map((m) => ({ id: m.id, usage_share: m.tag_usage_share, token_share: m.tag_token_share })),
  }));
}

export interface WorkloadShape { label: string; input_mtok: number; output_mtok: number; cached_share: number }

/** Blended cost of a workload shape, in USD, from per-MTok list prices. */
export function workloadCost(row: Pick<ModelRow, 'input_usd_per_mtok' | 'output_usd_per_mtok' | 'cache_read_usd_per_mtok'>, shape: WorkloadShape): number | null {
  if (row.input_usd_per_mtok === null || row.output_usd_per_mtok === null) return null;
  const cacheRate = row.cache_read_usd_per_mtok ?? row.input_usd_per_mtok;
  const input = shape.input_mtok * ((1 - shape.cached_share) * row.input_usd_per_mtok + shape.cached_share * cacheRate);
  return +(input + shape.output_mtok * row.output_usd_per_mtok).toFixed(4);
}

// ── Read layer ────────────────────────────────────────────────

export interface Route {
  row: string; role: 'primary' | 'pool' | 'avoid'; model_id: string;
  quoted_input: number | null; quoted_output: number | null; quoted_cache_read: number | null; note?: string; workloads: string[];
}
export interface Watchlist { matrix_read_on: string; matrix_last_edited: string; workload_shapes: Record<string, WorkloadShape>; routes: Route[] }
export interface LangfuseRow { window: string; model: string | null; observations: number; total_tokens: number; cost_usd: number }
export interface Store {
  dir: string; manifest: Json | null; watchlist: Watchlist | null; models: ModelRow[]; priceEvents: PriceEvent[];
  rankings: RankingRow[]; tasks: Json[]; langfuse: LangfuseRow[];
}

const readJson = <T>(path: string): T | null => (existsSync(path) ? (JSON.parse(readFileSync(path, 'utf8')) as T) : null);

/** The watchlist travels with the store so the MCP tools work without a source checkout. */
export function loadStore(dir: string = storeDir()): Store {
  const n = (f: string): string => join(dir, 'normalized', f);
  return {
    dir, manifest: readJson<Json>(join(dir, 'latest-manifest.json')), watchlist: readJson<Watchlist>(join(dir, 'route-watchlist.json')),
    models: readJsonl<ModelRow>(n('models.jsonl')), priceEvents: readJsonl<PriceEvent>(n('price_events.jsonl')),
    rankings: readJsonl<RankingRow>(n('rankings_daily.jsonl')), tasks: readJsonl<Json>(n('task_classifications.jsonl')),
    langfuse: readJsonl<LangfuseRow>(n('langfuse_usage_30d.jsonl')),
  };
}

export interface Coverage {
  run_id: string | null;
  ok: Array<{ source: string; rows: number | null; as_of: string | null; citation: string | null; sha256: string }>;
  missing: Array<{ source: string; status: string; reason: string }>;
}

/** Which sources produced data in the latest run, and which did not and why. */
export function coverage(store: Store): Coverage {
  const entries: Json[] = store.manifest?.entries ?? [];
  return {
    run_id: store.manifest?.run_id ?? null,
    ok: entries.filter((e) => e.status === 'ok').map((e) => ({ source: e.label, rows: e.rows ?? null, as_of: e.source_as_of ?? null, citation: e.citation ?? null, sha256: e.sha256 })),
    missing: entries.filter((e) => e.status !== 'ok').map((e) => ({ source: e.label, status: e.status, reason: e.reason })),
  };
}

export function findModel(store: Store, query: string): ModelRow[] {
  const q = String(query).trim().toLowerCase();
  const exact = store.models.find((m) => m.model_id === q);
  if (exact) return [exact];
  const family = canonicalize(q).family_key;
  const byFamily = store.models.filter((m) => m.family_key === family);
  if (byFamily.length) return byFamily;
  const words = q.split(/[^a-z0-9.]+/).filter(Boolean);
  return store.models.filter((m) => words.every((w) => `${m.model_id} ${m.name ?? ''}`.toLowerCase().includes(w))).slice(0, 20);
}

export interface DriftField { field: string; quoted: number; live: number; change_pct: number }
export interface DriftRow extends Route {
  status: 'not_listed' | 'listed_but_on_avoid_list' | 'price_drift' | 'matches' | 'unpriced_in_matrix';
  live_input?: number | null; live_output?: number | null; live_cache_read?: number | null;
  context_length?: number | null; released_at?: string | null; drift: DriftField[];
}

/** Compare every price the routing matrix quotes with today's list price. */
export function matrixDrift(store: Store, watchlist: Watchlist): DriftRow[] {
  const byId = new Map(store.models.map((m) => [m.model_id, m]));
  return watchlist.routes.map((route): DriftRow => {
    const live = byId.get(route.model_id);
    if (!live) return { ...route, status: 'not_listed', drift: [] };
    const fields: Array<[string, number | null, number | null]> = [
      ['input', route.quoted_input, live.input_usd_per_mtok],
      ['output', route.quoted_output, live.output_usd_per_mtok],
      ['cache_read', route.quoted_cache_read, live.cache_read_usd_per_mtok],
    ];
    const drift: DriftField[] = [];
    for (const [field, quoted, liveValue] of fields) {
      if (quoted !== null && liveValue !== null && quoted !== liveValue) drift.push({ field, quoted, live: liveValue, change_pct: +(((liveValue - quoted) / quoted) * 100).toFixed(1) });
    }
    const quotedAny = fields.some(([, q]) => q !== null);
    return {
      ...route, live_input: live.input_usd_per_mtok, live_output: live.output_usd_per_mtok, live_cache_read: live.cache_read_usd_per_mtok,
      context_length: live.context_length, released_at: live.released_at, drift,
      status: route.role === 'avoid' ? 'listed_but_on_avoid_list' : drift.length ? 'price_drift' : quotedAny ? 'matches' : 'unpriced_in_matrix',
    };
  });
}

/** "~lab/model-latest" ids are moving pointers to another row, not models of their own. */
const isAlias = (m: ModelRow): boolean => m.model_id.startsWith('~');

/** Same-lab models released since `sinceIso` that the matrix does not name. */
export function unroutedSiblings(store: Store, watchlist: Watchlist, sinceIso: string): ModelRow[] {
  const routed = new Set(watchlist.routes.map((r) => r.model_id));
  const labs = new Set(watchlist.routes.map((r) => canonicalize(r.model_id).vendor));
  return store.models
    .filter((m) => !routed.has(m.model_id) && !isAlias(m) && !m.variant && !m.is_free && labs.has(m.vendor) && m.released_at !== null && m.released_at >= sinceIso && (m.output_usd_per_mtok ?? 0) > 0)
    .sort((a, b) => (b.released_at ?? '').localeCompare(a.released_at ?? ''));
}

export interface CostRow { model_id: string; cost_usd: number; input: number | null; output: number | null; cache_read: number | null; context_length: number | null }

/** Rank candidate models for a workload shape by blended list cost. */
export function costRanking(store: Store, watchlist: Watchlist, workload: string, opts: { minContext?: number; modelIds?: string[] } = {}): CostRow[] {
  const shape = watchlist.workload_shapes[workload];
  if (!shape) throw new Error(`Unknown workload "${workload}". Known: ${Object.keys(watchlist.workload_shapes).join(', ')}`);
  const ids = opts.modelIds;
  const pool = ids ? store.models.filter((m) => ids.includes(m.model_id)) : store.models.filter((m) => !m.variant && !m.is_free && !isAlias(m));
  const rows: CostRow[] = [];
  for (const m of pool) {
    if ((m.context_length ?? 0) < (opts.minContext ?? 0)) continue;
    const cost = workloadCost(m, shape);
    if (cost !== null && cost > 0) rows.push({ model_id: m.model_id, cost_usd: cost, input: m.input_usd_per_mtok, output: m.output_usd_per_mtok, cache_read: m.cache_read_usd_per_mtok, context_length: m.context_length });
  }
  return rows.sort((a, b) => a.cost_usd - b.cost_usd);
}

export interface Recommendation { kind: 'reprice_up' | 'reprice_down' | 'stale_avoid_entry' | 'missing_route' | 'candidate'; model_id: string; row: string | null; summary: string; evidence: string; gate: string }

const GATE = 'Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.';
const SNAPSHOT_EVIDENCE = 'OpenRouter models snapshot';

/**
 * Policy changes the data supports. Each one is a proposal: `evidence` says
 * what was measured and `gate` says what must happen before production routing moves.
 */
export function recommendations(store: Store, watchlist: Watchlist): Recommendation[] {
  const out: Recommendation[] = [];
  const byId = new Map(store.models.map((m) => [m.model_id, m]));
  for (const d of matrixDrift(store, watchlist)) {
    if (d.status === 'price_drift') {
      const worst = d.drift.reduce((a, b) => (Math.abs(b.change_pct) > Math.abs(a.change_pct) ? b : a));
      out.push({
        kind: worst.change_pct > 0 ? 'reprice_up' : 'reprice_down', model_id: d.model_id, row: d.row,
        summary: `${d.model_id}: matrix quotes ${d.drift.map((x) => `${x.field} $${x.quoted}`).join(', ')}; live list is ${d.drift.map((x) => `${x.field} $${x.live} (${x.change_pct > 0 ? '+' : ''}${x.change_pct}%)`).join(', ')}.`,
        evidence: SNAPSHOT_EVIDENCE, gate: 'A matrix price edit, which Frank ratifies. It implies no routing change by itself.',
      });
    } else if (d.status === 'listed_but_on_avoid_list') {
      out.push({ kind: 'stale_avoid_entry', model_id: d.model_id, row: d.row, summary: `${d.model_id} is listed at $${d.live_input} / $${d.live_output} (released ${d.released_at?.slice(0, 10)}); the matrix still calls it a rumour.`, evidence: SNAPSHOT_EVIDENCE, gate: GATE });
    } else if (d.status === 'not_listed') {
      out.push({ kind: 'missing_route', model_id: d.model_id, row: d.row, summary: `${d.model_id} is not in the OpenRouter catalogue today. Check the id before the next dispatch.`, evidence: SNAPSHOT_EVIDENCE, gate: GATE });
    }
  }
  for (const sib of unroutedSiblings(store, watchlist, `${watchlist.matrix_last_edited}T00:00:00.000Z`)) {
    const beaten = watchlist.routes
      .filter((r) => r.role !== 'avoid' && canonicalize(r.model_id).vendor === sib.vendor)
      .map((r) => byId.get(r.model_id))
      .filter((r): r is ModelRow => r !== undefined && (r.output_usd_per_mtok ?? 0) > (sib.output_usd_per_mtok ?? 0) && (r.input_usd_per_mtok ?? 0) >= (sib.input_usd_per_mtok ?? 0));
    out.push({
      kind: 'candidate', model_id: sib.model_id, row: null,
      summary: `${sib.model_id} (released ${(sib.released_at ?? '').slice(0, 10)}, $${sib.input_usd_per_mtok} / $${sib.output_usd_per_mtok}, ${sib.context_length} ctx) is newer than the matrix${beaten.length ? ` and lists below ${beaten.map((b) => b.model_id).join(', ')}` : ''}.`,
      evidence: `${SNAPSHOT_EVIDENCE}; price only, no quality evidence yet`, gate: GATE,
    });
  }
  return out;
}
