import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const SITE_ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

test('site/public exposes llms.txt, agents.md, and valid .well-known/agent.json', () => {
  const llmsPath = join(SITE_ROOT, 'public', 'llms.txt');
  const agentsPath = join(SITE_ROOT, 'public', 'agents.md');
  const cardPath = join(SITE_ROOT, 'public', '.well-known', 'agent.json');

  assert.ok(existsSync(llmsPath), 'site/public/llms.txt must exist');
  assert.ok(existsSync(agentsPath), 'site/public/agents.md must exist');
  assert.ok(existsSync(cardPath), 'site/public/.well-known/agent.json must exist');

  const raw = readFileSync(cardPath, 'utf8');
  assert.ok(!/(sk-[A-Za-z0-9]{12,}|ghp_[A-Za-z0-9]{12,}|Bearer\s+[A-Za-z0-9._-]{16,})/i.test(raw));
  assert.ok(!raw.includes('/cockpit'), 'must not expose operator /cockpit route');
  assert.ok(!raw.includes('/api/vaults/'), 'must not advertise personal /api/vaults/<slug> endpoint');
  assert.ok(!raw.includes('/api/desk'), 'must not expose /api/desk endpoints');
  assert.ok(!raw.includes('/api/teammates'), 'must not expose /api/teammates endpoints');
  const card = JSON.parse(raw);
  assert.equal(card.schema, 'starlight.agent_discovery.v1');
  assert.equal(card.url, 'https://starlightintelligence.org');
  assert.equal(card.repository, 'https://github.com/Starlight-Intelligence/Starlight-Intelligence-System');
  assert.equal(card.discovery.llmsTxt, 'https://starlightintelligence.org/llms.txt');
  assert.equal(card.discovery.protocolMarkdown, 'https://starlightintelligence.org/sip.md');
  assert.equal(card.discovery.vaultSummaryApi, undefined);
  assert.equal(card.security?.readOnlyPublicDiscovery, true);
  assert.equal(card.security?.privateEndpointsExcluded, true);
  assert.equal(card.security?.noExecutionAuthority, true);
  assert.ok(Array.isArray(card.routes) && card.routes.length === 5);
});
