/**
 * Model Intelligence Observatory: identity, price tracking, drift and the
 * sis_model_* MCP tools over a fixture store. No network.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  canonicalize, costRanking, coverage, dateWindows, diffPrices, findModel, loadStore, matrixDrift,
  normalizeModels, normalizeRankings, recommendations, workloadCost, type Watchlist,
} from '../src/model-intel.js';

const payload = {
  data: [
    { id: 'lab/alpha', canonical_slug: 'lab/alpha-20261101', name: 'Lab: Alpha', created: 1793491200, context_length: 1000000, pricing: { prompt: '0.000004', completion: '0.00002', input_cache_read: '0.0000002' }, supported_parameters: ['tools'], architecture: { input_modalities: ['text'], output_modalities: ['text'] } },
    { id: 'lab/alpha:batch', canonical_slug: 'lab/alpha-20261101', name: 'Lab: Alpha (batch)', created: 1793491200, context_length: 1000000, pricing: { prompt: '0.000002', completion: '0.00001' } },
    { id: 'lab/beta', canonical_slug: 'lab/beta', name: 'Lab: Beta', created: 1795478400, context_length: 500000, pricing: { prompt: '0.000001', completion: '0.000005' } },
    { id: 'x-ai/gamma', name: 'xAI: Gamma', created: 1790000000, context_length: 200000, pricing: { prompt: '0.000002', completion: '0.000006' } },
    { id: 'lab/free:free', name: 'Free', created: 1795478400, context_length: 8000, pricing: { prompt: '0', completion: '0' } },
    { id: 'openrouter/auto', name: 'Router', pricing: { prompt: '-1', completion: '-1' } },
    // A moving alias: newer and cheaper on paper, but it is a pointer, never a candidate.
    { id: '~lab/beta-latest', name: 'Lab: Beta (latest)', created: 1796000000, context_length: 500000, pricing: { prompt: '0.000001', completion: '0.000005' } },
  ],
};

const watchlist: Watchlist = {
  matrix_read_on: '2026-12-01', matrix_last_edited: '2026-11-08',
  workload_shapes: { coding: { label: 'Build session', input_mtok: 4, output_mtok: 0.4, cached_share: 0.5 } },
  routes: [
    { row: 'Build', role: 'primary', model_id: 'lab/alpha', quoted_input: 2, quoted_output: 10, quoted_cache_read: 0.1, workloads: ['coding'] },
    { row: 'Radar', role: 'primary', model_id: 'x-ai/gamma', quoted_input: 2, quoted_output: 6, quoted_cache_read: null, workloads: [] },
    { row: 'Gone', role: 'pool', model_id: 'lab/retired', quoted_input: null, quoted_output: null, quoted_cache_read: null, workloads: [] },
  ],
};

function fixtureStore(): string {
  const dir = mkdtempSync(join(tmpdir(), 'sis-model-intel-'));
  mkdirSync(join(dir, 'normalized'), { recursive: true });
  const rows = normalizeModels(payload, '2026-12-01', '2026-12-01T00:00:00.000Z');
  writeFileSync(join(dir, 'normalized', 'models.jsonl'), rows.map(r => JSON.stringify(r)).join('\n') + '\n');
  writeFileSync(join(dir, 'route-watchlist.json'), JSON.stringify(watchlist));
  writeFileSync(join(dir, 'latest-manifest.json'), JSON.stringify({ run_id: 'fixture', entries: [
    { label: 'models', status: 'ok', rows: rows.length, source_as_of: '2026-12-01T00:00:00.000Z', sha256: 'a'.repeat(64) },
    { label: 'rankings-daily', status: 'blocked', reason: 'OPENROUTER_API_KEY is unset or not an sk-or- key' },
  ] }));
  return dir;
}

describe('model identity', () => {
  it('strips dated snapshots and variants into one family', () => {
    assert.equal(canonicalize('openai/gpt-4o-2024-05-13:free').family_key, 'openai/gpt-4o');
    assert.equal(canonicalize('OpenAI/GPT-4o').family_key, 'openai/gpt-4o');
    assert.deepEqual(canonicalize('deepseek/deepseek-v4-flash-0731'), { id: 'deepseek/deepseek-v4-flash-0731', vendor: 'deepseek', model: 'deepseek-v4-flash', variant: null, snapshot: '0731', family_key: 'deepseek/deepseek-v4-flash' });
    assert.equal(canonicalize('anthropic/claude-3.5-sonnet-20241022').snapshot, '20241022');
  });
  it('keeps version numbers that only look like dates', () => {
    assert.equal(canonicalize('lab/model-4000').family_key, 'lab/model-4000');
    assert.equal(canonicalize('mistralai/mistral-large-4-0').family_key, 'mistral/mistral-large-4-0');
  });
  it('maps lab aliases across gateways and drops reseller prefixes', () => {
    assert.equal(canonicalize('x-ai/grok-4.6').vendor, 'xai');
    assert.equal(canonicalize('meta-llama/llama-4').vendor, 'meta');
    assert.equal(canonicalize('opencode-go/glm-5.3').vendor, null);
    assert.equal(canonicalize('~deepseek/deepseek-v4-flash-latest').vendor, 'deepseek');
  });
});

describe('normalization and price tracking', () => {
  const rows = normalizeModels(payload, '2026-12-01', '2026-12-01T00:00:00.000Z');
  it('converts per-token prices to USD per million tokens', () => {
    const alpha = rows.find(r => r.model_id === 'lab/alpha')!;
    assert.deepEqual([alpha.input_usd_per_mtok, alpha.output_usd_per_mtok, alpha.cache_read_usd_per_mtok], [4, 20, 0.2]);
    assert.equal(alpha.snapshot, '20261101');
    assert.equal(alpha.supports_tools, true);
  });
  it('never invents a price: missing or negative values stay null', () => {
    assert.equal(rows.find(r => r.model_id === 'lab/beta')!.cache_read_usd_per_mtok, null);
    assert.equal(rows.find(r => r.model_id === 'openrouter/auto')!.output_usd_per_mtok, null);
    assert.equal(rows.find(r => r.model_id === 'lab/free:free')!.is_free, true);
  });
  it('reports only what changed between two snapshots', () => {
    const next = rows.filter(r => r.model_id !== 'x-ai/gamma').map(r => (r.model_id === 'lab/alpha' ? { ...r, output_usd_per_mtok: 25 } : r));
    next.push({ ...rows[2], model_id: 'lab/new', family_key: 'lab/new' });
    const events = diffPrices(rows, next, '2026-12-02');
    assert.deepEqual(events.map(e => `${e.event}:${e.model_id}`).sort(), ['changed:lab/alpha', 'delisted:x-ai/gamma', 'listed:lab/new']);
    const changed = events.find(e => e.event === 'changed')!;
    assert.deepEqual(changed.changed, ['output_usd_per_mtok']);
    assert.equal(changed.before!.output_usd_per_mtok, 20);
    assert.deepEqual(diffPrices(rows, rows, '2026-12-02'), []);
  });
  it('keeps ranking token totals as strings and tags the other bucket', () => {
    const out = normalizeRankings({ data: [{ date: '2026-11-30', model_permaslug: 'openai/gpt-4o-2024-05-13', total_tokens: '12345678901234567890' }, { date: '2026-11-30', model_permaslug: 'other', total_tokens: '5' }], meta: { as_of: '2026-12-01T02:00:00.000Z' } });
    assert.equal(out[0].total_tokens, '12345678901234567890');
    assert.equal(out[0].family_key, 'openai/gpt-4o');
    assert.equal(out[1].family_key, 'other');
  });
  it('splits a backfill into windows the Data API accepts', () => {
    const w = dateWindows('2024-06-01', '2026-11-30');
    assert.deepEqual(w, [{ start: '2025-01-01', end: '2026-01-01' }, { start: '2026-01-02', end: '2026-11-30' }]);
    assert.deepEqual(dateWindows('2026-12-02', '2026-12-01'), []);
  });
  it('prices a workload with the cache rate, falling back to input when none is published', () => {
    assert.equal(workloadCost({ input_usd_per_mtok: 4, output_usd_per_mtok: 20, cache_read_usd_per_mtok: 0.2 }, watchlist.workload_shapes.coding), 16.4);
    assert.equal(workloadCost({ input_usd_per_mtok: 1, output_usd_per_mtok: 5, cache_read_usd_per_mtok: null }, watchlist.workload_shapes.coding), 6);
    assert.equal(workloadCost({ input_usd_per_mtok: null, output_usd_per_mtok: 5, cache_read_usd_per_mtok: null }, watchlist.workload_shapes.coding), null);
  });
});

describe('routing drift and proposals', () => {
  const dir = fixtureStore();
  const store = loadStore(dir);
  it('loads the store and names what did not load', () => {
    assert.equal(store.models.length, 7);
    assert.deepEqual(coverage(store).missing.map(m => m.source), ['rankings-daily']);
  });
  it('flags drift, matches and missing ids against the matrix quotes', () => {
    const drift = matrixDrift(store, watchlist);
    assert.deepEqual(drift.map(d => d.status), ['price_drift', 'matches', 'not_listed']);
    assert.deepEqual(drift[0].drift.map(d => [d.field, d.change_pct]), [['input', 100], ['output', 100], ['cache_read', 100]]);
  });
  it('proposes changes with evidence and a gate, and never applies one', () => {
    const recs = recommendations(store, watchlist);
    assert.deepEqual(recs.map(r => `${r.kind}:${r.model_id}`), ['reprice_up:lab/alpha', 'missing_route:lab/retired', 'candidate:lab/beta']);
    assert.match(recs[2].summary, /lists below lab\/alpha/);
    for (const r of recs) assert.ok(r.evidence && r.gate.includes('Frank'), `${r.kind} carries evidence and a human gate`);
  });
  it('finds a model by id, family or words, and ranks cost', () => {
    assert.equal(findModel(store, 'lab/alpha')[0].model_id, 'lab/alpha');
    assert.deepEqual(findModel(store, 'lab/alpha-20261101').map(m => m.model_id), ['lab/alpha', 'lab/alpha:batch']);
    assert.deepEqual(findModel(store, 'xai gamma').map(m => m.model_id), ['x-ai/gamma']);
    assert.deepEqual(costRanking(store, watchlist, 'coding').map(r => r.model_id), ['lab/beta', 'x-ai/gamma', 'lab/alpha']);
    assert.throws(() => costRanking(store, watchlist, 'nope'), /Unknown workload/);
  });
  it('cleans up', () => rmSync(dir, { recursive: true, force: true }));
});

describe('sis_model_* MCP tools', () => {
  // The built server when it exists (CI builds first), the source otherwise.
  const built = fileURLToPath(new URL('../dist/mcp-server.js', import.meta.url));
  const server = existsSync(built) ? built : fileURLToPath(new URL('../src/mcp-server.ts', import.meta.url));
  function call(storePath: string, requests: object[]): Promise<Map<number, any>> {
    const vault = mkdtempSync(join(tmpdir(), 'sis-model-intel-vault-'));
    return new Promise((resolvePromise, reject) => {
      // Reuse the loader this test file runs under (tsx in CI), so the server starts the same way.
      const child = spawn(process.execPath, [...process.execArgv, server, '--vault-dir', vault, '--no-seed'], { env: { ...process.env, STARLIGHT_MODEL_INTEL_DIR: storePath }, stdio: ['pipe', 'pipe', 'ignore'] });
      const responses = new Map<number, any>();
      let buffer = '';
      const done = (fn: () => void): void => { clearTimeout(timer); child.kill(); rmSync(vault, { recursive: true, force: true }); fn(); };
      const timer = setTimeout(() => done(() => reject(new Error(`timed out with ${responses.size}/${requests.length}`))), 30000);
      child.stdout.on('data', (chunk: Buffer) => {
        buffer += chunk.toString();
        for (let nl = buffer.indexOf('\n'); nl !== -1; nl = buffer.indexOf('\n')) {
          const line = buffer.slice(0, nl).trim();
          buffer = buffer.slice(nl + 1);
          if (!line) continue;
          const msg = JSON.parse(line);
          if (typeof msg.id === 'number') responses.set(msg.id, msg);
          if (responses.size === requests.length) done(() => resolvePromise(responses));
        }
      });
      child.on('error', (err) => done(() => reject(err)));
      for (const r of requests) child.stdin.write(JSON.stringify(r) + '\n');
    });
  }
  const tool = (id: number, name: string, args: object = {}) => ({ jsonrpc: '2.0', id, method: 'tools/call', params: { name, arguments: args } });

  it('answers lookups, drift, cost and proposals from the store', async () => {
    const dir = fixtureStore();
    try {
      const res = await call(dir, [
        tool(1, 'sis_model_lookup', { query: 'lab/alpha' }),
        tool(2, 'sis_model_price_drift'),
        tool(3, 'sis_model_cost', { workload: 'coding' }),
        tool(4, 'sis_model_route_proposals'),
        tool(5, 'sis_model_cost', { workload: 'payroll' }),
      ]);
      const body = (id: number): any => res.get(id).result.structuredContent ?? JSON.parse(res.get(id).result.content[0].text);
      assert.equal(body(1).models[0].output_usd_per_mtok, 20);
      assert.deepEqual(body(1).snapshot.missing_sources, ['rankings-daily']);
      assert.deepEqual(body(2).routes.map((r: any) => r.status), ['price_drift', 'matches', 'not_listed']);
      assert.deepEqual(body(3).ranking.map((r: any) => r.model_id), ['x-ai/gamma', 'lab/alpha']);
      assert.equal(body(4).proposals.length, 3);
      assert.ok(res.get(5).error || res.get(5).result.isError, 'an unknown workload is rejected by the declared enum');
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
  it('says how to fix an empty store instead of returning nothing', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'sis-model-intel-empty-'));
    try {
      const res = await call(dir, [tool(1, 'sis_model_price_drift')]);
      assert.match(JSON.stringify(res.get(1)), /ingest\.mjs/);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  });
});
