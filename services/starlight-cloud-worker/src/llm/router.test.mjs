// Run: node --test src/llm/router.test.mjs   (Node 22.6+ strips the .ts types)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { UnifiedAiGateway, ROUTES, ROUTED_MODEL, listModels, __resetGatewayCache } from './ai-gateway.ts';
import { classifyTask, planRoute, estimateCostUsd, parsePriceTable, TIERS, TIER_ROUTES, RouteHintError } from './router.ts';

const user = (content) => [{ role: 'user', content }];
const GLM = ROUTES['edge-glm'].defaultModel;
const DEEPSEEK = ROUTES['edge-deepseek'].defaultModel;
const FAST = ROUTES['edge-fast'].defaultModel;
const REASON = ROUTES['edge-reason'].defaultModel;

function fakeAi(outputs) {
  const calls = [];
  return {
    calls,
    run: async (model, input, options) => {
      calls.push({ model, input, options });
      const out = outputs[model];
      if (out instanceof Error) throw out;
      if (out === undefined) throw new Error(`no scripted output for ${model}`);
      return out;
    },
  };
}
function fakeFetch(reply) {
  const calls = [];
  const impl = async (url, init) => {
    calls.push({ url: String(url), headers: init.headers, body: JSON.parse(init.body) });
    const { status = 200, json } = reply(calls.at(-1));
    return new Response(JSON.stringify(json ?? {}), { status, headers: { 'Content-Type': 'application/json' } });
  };
  impl.calls = calls;
  return impl;
}
const answer = (text) => ({ response: text, usage: { prompt_tokens: 1000, completion_tokens: 500, total_tokens: 1500 } });
const tierOf = (route) => TIERS.findIndex(t => TIER_ROUTES[t].includes(route) || (route === 'edge-code' && t === 'edge-large'));

beforeEach(() => __resetGatewayCache());

test('the ids the two edge routes resolve to are the ones the catalog run probed', () => {
  assert.equal(GLM, '@cf/zai-org/glm-5.3');
  assert.equal(DEEPSEEK, '@cf/deepseek-ai/deepseek-v4.1-flash-1017');
});

test('classification reads the last user message and prefers a format constraint over the topic', () => {
  const cases = [
    ['Classify this ticket as billing, bug or other: "card declined"', 'bulk-classification'],
    ['Summarise the release notes below.\n...', 'grounding-extraction'],
    ['Return JSON with fields city and temp_c for Lisbon.', 'constrained-output'],
    ['Write a function that reverses a linked list.', 'codegen'],
    ['Summarise this stack trace and return JSON.', 'constrained-output'],
    ['Compare the options and explain the trade-offs of each architecture.', 'deep-reasoning'],
    ['What is the capital of Portugal?', 'general'],
  ];
  for (const [text, expected] of cases) {
    assert.equal(classifyTask(user(text)).taskClass, expected, text);
  }
  assert.equal(classifyTask(user('hello'), true).taskClass, 'constrained-output', 'json mode is a format constraint');
  assert.equal(classifyTask([{ role: 'system', content: 'You write python code.' }, ...user('hi')]).taskClass, 'general', 'system prompts are not read');
  assert.equal(classifyTask(user('x'.repeat(30_000))).taskClass, 'grounding-extraction', 'long context');
});

test('a ladder starts at the class tier and never steps down', () => {
  for (const task of ['bulk-classification', 'grounding-extraction', 'codegen', 'interactive-agentic', 'deep-reasoning', 'general']) {
    const plan = planRoute(user('x'), { task });
    assert.equal(plan.source, 'explicit');
    const tiers = plan.ladder.map(tierOf);
    assert.ok(tiers.every(t => t >= 0), `${task}: every route belongs to a tier`);
    assert.deepEqual(tiers, [...tiers].sort((a, b) => a - b), `${task}: tiers are non-decreasing`);
    assert.equal(new Set(plan.ladder).size, plan.ladder.length, `${task}: no route twice`);
    for (const route of plan.ladder) assert.ok(ROUTES[route], `${task}: ${route} is a real route`);
  }
  assert.equal(planRoute(user('x'), { task: 'bulk-classification' }).ladder[0], 'edge-fast');
  assert.deepEqual(planRoute(user('x'), { task: 'codegen' }).ladder.slice(0, 3), ['edge-code', 'edge-deepseek', 'edge-glm']);
  assert.equal(planRoute(user('x'), { task: 'deep-reasoning' }).ladder[0], 'frontier-balanced');
});

test('irreversible stakes and a minimum tier both remove the cheaper routes', () => {
  const irreversible = planRoute(user('x'), { task: 'bulk-classification', stakes: 'irreversible' });
  assert.deepEqual(irreversible.ladder, ['frontier-balanced', 'frontier-heavy']);
  const floored = planRoute(user('x'), { task: 'bulk-classification', minTier: 'frontier-fast' });
  assert.equal(floored.ladder[0], 'frontier-fast');
  assert.ok(!floored.ladder.some(r => r.startsWith('edge-')));
  // A floor never lowers the class's own starting tier.
  assert.equal(planRoute(user('x'), { task: 'deep-reasoning', minTier: 'edge-small' }).ladder[0], 'frontier-balanced');
});

test('a hint that is present but unknown is an error, not a silent default', () => {
  assert.throws(() => planRoute(user('x'), { task: 'poetry' }), RouteHintError);
  assert.throws(() => planRoute(user('x'), { stakes: 'high' }), RouteHintError);
  assert.throws(() => planRoute(user('x'), { minTier: 'cheap' }), RouteHintError);
});

test('starlight-route answers from the cheapest configured route and reports how it chose', async () => {
  const AI = fakeAi({ [FAST]: answer('billing') });
  const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, messages: user('Classify this ticket as billing or bug: "card declined"') }, { AI }, { tenantId: 't1' });
  assert.equal(r.status, 200);
  assert.deepEqual(AI.calls.map(c => c.model), [FAST], 'one call, to the first rung');
  assert.equal(r.body.starlight_route, 'edge-fast');
  assert.equal(r.body.starlight_routing.task, 'bulk-classification');
  assert.equal(r.body.starlight_routing.source, 'heuristic');
  assert.equal(r.body.starlight_routing.start_tier, 'edge-small');
  assert.deepEqual(r.body.starlight_routing.failed, []);
  assert.ok(r.body.starlight_routing.not_configured.includes('frontier-balanced'), 'routes without a key are named, not hidden');
});

test('a rate-limited DeepSeek falls through to GLM and the failure is on the receipt', async () => {
  const AI = fakeAi({ [DEEPSEEK]: new Error('rate limiting: inference request per min rate reached'), [GLM]: answer('{"city":"Lisbon"}') });
  const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, starlight_task: 'constrained-output', messages: user('city?') }, { AI }, { tenantId: 't1' });
  assert.equal(r.status, 200);
  assert.deepEqual(AI.calls.map(c => c.model), [DEEPSEEK, GLM]);
  assert.equal(r.body.starlight_route, 'edge-glm');
  assert.equal(r.body.model, GLM);
  assert.deepEqual(r.body.starlight_routing.failed, [{ route: 'edge-deepseek', status: 'error' }]);
  assert.ok(!JSON.stringify(r.body).includes('rate limiting'), 'upstream error text is not exposed');
});

test('irreversible work is refused rather than routed down when no frontier route is configured', async () => {
  const AI = fakeAi({ [FAST]: answer('x'), [DEEPSEEK]: answer('x'), [GLM]: answer('x'), [REASON]: answer('x') });
  const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, starlight_stakes: 'irreversible', messages: user('Classify: refund or not?') }, { AI }, { tenantId: 't1' });
  assert.equal(r.status, 503);
  assert.equal(r.body.error.code, 'no_provider_configured');
  assert.equal(AI.calls.length, 0, 'no edge model was asked');
});

test('frontier routes go to one OpenAI-compatible gateway with one server-side key', async () => {
  const fetchImpl = fakeFetch(() => ({ json: { id: 'chatcmpl-abc', model: 'some-alias', choices: [{ message: { content: 'reasoned' }, finish_reason: 'stop' }], usage: { prompt_tokens: 10, completion_tokens: 20, total_tokens: 30 } } }));
  const env = { AI_GATEWAY_API_KEY: 'gw-secret-key' };
  const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, starlight_task: 'deep-reasoning', messages: user('why?') }, env, { tenantId: 't1', fetchImpl });
  assert.equal(r.status, 200);
  assert.equal(fetchImpl.calls.length, 1);
  assert.equal(fetchImpl.calls[0].url, 'https://ai-gateway.vercel.sh/v1/chat/completions');
  assert.equal(fetchImpl.calls[0].headers.Authorization, 'Bearer gw-secret-key');
  assert.equal(fetchImpl.calls[0].body.model, 'anthropic/claude-sonnet-5.5');
  assert.equal(fetchImpl.calls[0].body.stream, false);
  assert.equal(r.body.starlight_route, 'frontier-balanced');
  assert.equal(r.body.model, 'anthropic/claude-sonnet-5.5', 'the requested id is reported, not the upstream alias');
  assert.ok(!JSON.stringify(r.body).includes('gw-secret-key'));
});

test('AI_GATEWAY_BASE_URL points the same routes at another compatible gateway', async () => {
  const fetchImpl = fakeFetch(() => ({ json: { choices: [{ message: { content: 'ok' } }] } }));
  const env = { AI_GATEWAY_API_KEY: 'k', AI_GATEWAY_BASE_URL: 'https://api.cloudflare.com/client/v4/accounts/acc/ai/v1/' };
  const r = await UnifiedAiGateway.complete({ model: 'starlight-google', messages: user('hi') }, env, { fetchImpl });
  assert.equal(r.status, 200);
  assert.equal(fetchImpl.calls[0].url, 'https://api.cloudflare.com/client/v4/accounts/acc/ai/v1/chat/completions');
  assert.equal(fetchImpl.calls[0].body.model, ROUTES.google.defaultModel);
});

test('a gateway failure escalates to the next tier', async () => {
  let n = 0;
  const fetchImpl = fakeFetch(() => (++n === 1 ? { status: 429 } : { json: { choices: [{ message: { content: 'heavy answer' } }] } }));
  const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, starlight_task: 'deep-reasoning', messages: user('why?') }, { AI_GATEWAY_API_KEY: 'k' }, { fetchImpl });
  assert.equal(r.status, 200);
  assert.deepEqual(fetchImpl.calls.map(c => c.body.model), [ROUTES['frontier-balanced'].defaultModel, ROUTES['frontier-heavy'].defaultModel]);
  assert.equal(r.body.starlight_route, 'frontier-heavy');
  assert.deepEqual(r.body.starlight_routing.failed, [{ route: 'frontier-balanced', status: 429 }]);
});

test('any Workers AI id or gateway id can be requested directly; anything else is a 400', async () => {
  const AI = fakeAi({ '@cf/qwen/qwen3.8-27b': answer('direct edge') });
  const edge = await UnifiedAiGateway.complete({ model: '@cf/qwen/qwen3.8-27b', messages: user('hi') }, { AI });
  assert.equal(edge.status, 200);
  assert.equal(edge.body.starlight_route, 'direct');
  assert.equal(edge.body.starlight_routing, undefined, 'no routing block when the caller chose the model');

  const fetchImpl = fakeFetch(() => ({ json: { choices: [{ message: { content: 'direct frontier' } }] } }));
  const frontier = await UnifiedAiGateway.complete({ model: 'spacexai/grok-4.7', messages: user('hi') }, { AI_GATEWAY_API_KEY: 'k' }, { fetchImpl });
  assert.equal(frontier.status, 200);
  assert.equal(fetchImpl.calls[0].body.model, 'spacexai/grok-4.7');

  for (const model of ['gpt-4', '../etc/passwd', 'https://evil.example/x', '@cf/only-one-part', 'a/b/c']) {
    const bad = await UnifiedAiGateway.complete({ model, messages: user('hi') }, { AI, AI_GATEWAY_API_KEY: 'k' }, { fetchImpl });
    assert.equal(bad.status, 400, model);
    assert.equal(bad.body.error.code, 'model_not_found');
  }
});

test('an unknown hint is a 400 before any provider is called', async () => {
  const AI = fakeAi({});
  const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, starlight_task: 'poetry', messages: user('hi') }, { AI });
  assert.equal(r.status, 400);
  assert.equal(r.body.error.code, 'invalid_route_hint');
  assert.equal(AI.calls.length, 0);
});

test('hints may arrive as headers', async () => {
  const AI = fakeAi({ [FAST]: answer('x') });
  const headers = new Headers({ 'X-Starlight-Task': 'bulk-classification' });
  const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, messages: user('Explain the trade-offs.') }, { AI }, { headers });
  assert.equal(r.body.starlight_routing.task, 'bulk-classification');
  assert.equal(r.body.starlight_routing.source, 'explicit');
});

test('cost is computed from configured prices and reported usage, and is null otherwise', async () => {
  const AI = fakeAi({ [FAST]: answer('x') });
  const req = { model: ROUTED_MODEL, starlight_task: 'bulk-classification', messages: user('x') };
  const unpriced = await UnifiedAiGateway.complete(req, { AI });
  assert.equal(unpriced.body.estimated_cost_usd, null, 'no price table, no number');
  const priced = await UnifiedAiGateway.complete(req, { AI, STARLIGHT_PRICES_JSON: JSON.stringify({ [FAST]: { input: 0.2, output: 0.4 } }) });
  // 1000 input at $0.20/M + 500 output at $0.40/M
  assert.equal(priced.body.estimated_cost_usd, 0.0004);
  assert.equal(estimateCostUsd(FAST, null, { [FAST]: { input: 1, output: 1 } }), null, 'no usage, no number');
  assert.deepEqual(parsePriceTable('not json'), {});
  assert.deepEqual(parsePriceTable(JSON.stringify({ a: { input: -1, output: 1 }, b: { input: 1, output: 2 } })), { b: { input: 1, output: 2 } });
});

test('the model list says which names can answer with the keys present', () => {
  const none = listModels({});
  assert.ok(none.data.every(m => m.available === false));
  const edgeOnly = listModels({ AI: { run: async () => ({}) } });
  const byId = Object.fromEntries(edgeOnly.data.map(m => [m.id, m]));
  assert.equal(byId[ROUTED_MODEL].available, true);
  assert.equal(byId['starlight-glm'].available, true);
  assert.equal(byId['starlight-deepseek'].available, true);
  assert.equal(byId['starlight-frontier-heavy'].available, false);
  assert.equal(listModels({ AI_GATEWAY_API_KEY: 'k' }).data.find(m => m.id === 'starlight-google').available, true);
});

test('starlight-route is listed as available only when a ladder route can answer', async () => {
  // A direct vendor key serves starlight-anthropic and starlight-openai, but no ladder uses it.
  for (const env of [{ ANTHROPIC_API_KEY: 'a' }, { OPENAI_API_KEY: 'o' }]) {
    const byId = Object.fromEntries(listModels(env).data.map(m => [m.id, m]));
    assert.equal(byId[ROUTED_MODEL].available, false);
    const r = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, messages: user('hi') }, env);
    assert.equal(r.status, 503, 'the list and the endpoint agree');
  }
  const routable = listModels({}).data.find(m => m.id === ROUTED_MODEL).routes;
  for (const task of ['bulk-classification', 'codegen', 'deep-reasoning']) {
    for (const route of planRoute(user('x'), { task }).ladder) assert.ok(routable.includes(route), `${route} is listed`);
  }
  assert.ok(!routable.includes('anthropic') && !routable.includes('openai'));
});

test('a cached answer is never returned with another request\'s routing receipt', async () => {
  const AI = fakeAi({ [DEEPSEEK]: answer('same text') });
  const base = { model: ROUTED_MODEL, messages: user('What is the capital of Portugal?') };
  const first = await UnifiedAiGateway.complete({ ...base, starlight_task: 'general' }, { AI }, { tenantId: 't1' });
  const second = await UnifiedAiGateway.complete({ ...base, starlight_task: 'grounding-extraction' }, { AI }, { tenantId: 't1' });
  assert.equal(first.body.starlight_routing.task, 'general');
  assert.equal(second.body.starlight_routing.task, 'grounding-extraction');
  assert.equal(second.body.cached, false);
  assert.equal(AI.calls.length, 2);
  // Identical routing still shares the cache, and inferred is not the same receipt as stated.
  const again = await UnifiedAiGateway.complete({ ...base, starlight_task: 'general' }, { AI }, { tenantId: 't1' });
  assert.equal(AI.calls.length, 2, 'same hints reuse the answer');
  assert.equal(again.body.starlight_routing.task, 'general');
  const inferred = await UnifiedAiGateway.complete(base, { AI }, { tenantId: 't1' });
  assert.equal(inferred.body.starlight_routing.source, 'default');
  assert.equal(AI.calls.length, 3);
});

test('a JSON response format is forwarded to a route that enforces it, and never dropped', async () => {
  const schema = { type: 'json_schema', json_schema: { name: 'city', schema: { type: 'object', properties: { city: { type: 'string' } } } } };
  const AI = fakeAi({ [DEEPSEEK]: answer('prose'), [GLM]: answer('prose'), [REASON]: answer('prose') });
  const fetchImpl = fakeFetch(() => ({ json: { choices: [{ message: { content: '{"city":"Lisbon"}' } }] } }));
  const routed = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, response_format: schema, messages: user('city?') }, { AI, AI_GATEWAY_API_KEY: 'k' }, { fetchImpl });
  assert.equal(routed.status, 200);
  assert.equal(AI.calls.length, 0, 'edge routes are not asked for a format they are not known to enforce');
  assert.equal(routed.body.starlight_route, 'frontier-fast');
  assert.equal(routed.body.starlight_routing.task, 'constrained-output');
  assert.deepEqual(fetchImpl.calls[0].body.response_format, schema, 'the whole format reaches the provider');

  // An edge-only deployment says so instead of returning prose with a 200.
  const edgeOnly = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, response_format: { type: 'json_object' }, messages: user('city?') }, { AI });
  assert.equal(edgeOnly.status, 503);
  assert.equal(AI.calls.length, 0);
  const named = await UnifiedAiGateway.complete({ model: 'starlight-glm', response_format: { type: 'json_object' }, messages: user('city?') }, { AI });
  assert.equal(named.status, 400);
  assert.equal(named.body.error.code, 'response_format_unsupported');
  const bad = await UnifiedAiGateway.complete({ model: ROUTED_MODEL, response_format: { type: 'xml' }, messages: user('city?') }, { AI });
  assert.equal(bad.body.error.code, 'invalid_response_format');

  // `text` is the default and changes nothing.
  const text = await UnifiedAiGateway.complete({ model: 'starlight-glm', response_format: { type: 'text' }, messages: user('hi') }, { AI });
  assert.equal(text.status, 200);
  // The format is part of the cache identity.
  __resetGatewayCache();
  const a = await UnifiedAiGateway.complete({ model: 'starlight-google', messages: user('q') }, { AI_GATEWAY_API_KEY: 'k' }, { fetchImpl, tenantId: 't1' });
  const b = await UnifiedAiGateway.complete({ model: 'starlight-google', response_format: { type: 'json_object' }, messages: user('q') }, { AI_GATEWAY_API_KEY: 'k' }, { fetchImpl, tenantId: 't1' });
  assert.equal(a.body.cached, false);
  assert.equal(b.body.cached, false, 'a text answer is not served to a JSON request');
});
