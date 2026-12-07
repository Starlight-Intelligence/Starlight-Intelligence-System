import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { validateWorkflow } from '../scripts/validate-n8n-workflows.mjs'

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const workflowsDir = path.join(rootDir, 'workflows', 'n8n')

test('all 4 Frontier Intelligence n8n workflow blueprints pass validation cleanly', () => {
  const files = fs.readdirSync(workflowsDir).filter((f) => f.endsWith('.json')).sort()
  assert.equal(files.length, 4)

  for (const file of files) {
    const wf = JSON.parse(fs.readFileSync(path.join(workflowsDir, file), 'utf8'))
    const errors = validateWorkflow(wf, file)
    assert.deepEqual(errors, [], `${file} should have zero validation errors`)
  }
})

test('webhook guard flags real endpoints but not documentation mentions', () => {
  const base = {
    name: 'Webhook guard fixture',
    active: false,
    meta: { doctrine0Gate: true, deliveryMode: 'read-only' },
    nodes: [{ name: 'Docs Note', type: 'n8n-nodes-base.set', parameters: {} }],
    connections: {},
  }
  const benign = {
    ...base,
    nodes: [
      {
        name: 'Docs Note',
        type: 'n8n-nodes-base.set',
        parameters: {
          notes: 'See https://docs.n8n.io/integrations/webhooks/overview for path parameters',
        },
      },
    ],
  }
  assert.deepEqual(validateWorkflow(benign, 'benign.json'), [])

  for (const url of [
    'https://n8n.example.com/webhook/abc123',
    'https://hooks.slack.com/services/T000/B000/XXXX',
    'https://discord.com/api/webhooks/123/abc',
  ]) {
    const unsafe = { ...base, nodes: [{ name: 'Bad HTTP Node', type: 'n8n-nodes-base.httpRequest', parameters: { url } }] }
    assert.ok(
      validateWorkflow(unsafe, 'unsafe.json').some((e) => /executable webhook URL/.test(e)),
      `${url} should be flagged`,
    )
  }
})

test('rejects active=true, unauthenticated webhooks, secrets, and dangling edges', () => {
  const invalid = {
    name: 'Unsafe test workflow',
    active: true,
    meta: { doctrine0Gate: false, deliveryMode: 'auto-send' },
    nodes: [
      {
        name: 'Open Webhook',
        type: 'n8n-nodes-base.webhook',
        parameters: { authentication: 'none', path: 'open' },
      },
      {
        name: 'Bad HTTP Node',
        type: 'n8n-nodes-base.httpRequest',
        parameters: { url: 'https://n8n.example.com/webhook/abc123', token: 'sk-1234567890abcdefghij' },
      },
    ],
    connections: {
      'Open Webhook': { main: [[{ node: 'MissingNode', type: 'main', index: 0 }]] },
    },
  }

  const errors = validateWorkflow(invalid, 'unsafe.json')
  assert.ok(errors.some((e) => /active === false/.test(e)))
  assert.ok(errors.some((e) => /doctrine0Gate/.test(e)))
  assert.ok(errors.some((e) => /deliveryMode/.test(e)))
  assert.ok(errors.some((e) => /authentication/.test(e)))
  assert.ok(errors.some((e) => /credential/.test(e)))
  assert.ok(errors.some((e) => /hardcoded credential/.test(e)))
  assert.ok(errors.some((e) => /executable webhook URL/.test(e)))
  assert.ok(errors.some((e) => /MissingNode/.test(e)))
})
