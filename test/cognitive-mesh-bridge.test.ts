import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  InMemoryRuVectorEngine,
  AgentDB,
  CognitiveMeshCoordinator,
} from '../tools/mesh/cognitive-mesh-bridge.js';

describe('3-Tier Cognitive Mesh Bridge', () => {
  test('InMemoryRuVectorEngine computes cosine similarity accurately', () => {
    const engine = new InMemoryRuVectorEngine();
    engine.insert({ id: 'v1', values: [1, 0, 0] });
    engine.insert({ id: 'v2', values: [0, 1, 0] });
    engine.insert({ id: 'v3', values: [0.7071, 0.7071, 0] });

    const results = engine.search([1, 0, 0], 2);
    assert.equal(results.length, 2);
    assert.equal(results[0].id, 'v1');
    assert.ok(Math.abs(results[0].score - 1.0) < 0.001);
    assert.equal(results[1].id, 'v3');
    assert.ok(Math.abs(results[1].score - 0.7071) < 0.01);
  });

  test('AgentDB indexes and recalls winning trajectories above threshold', () => {
    const engine = new InMemoryRuVectorEngine();
    const agentDb = new AgentDB(engine);

    agentDb.recordTrajectory({
      id: 'traj-1',
      agentId: 'architect',
      sessionId: 'sess-001',
      goal: 'Refactor database schema for D1',
      planSteps: ['Inspect D1 docs', 'Generate DDL', 'Run migration test'],
      toolCalls: [{ tool: 'run_command', input: 'npx wrangler d1 migrations apply' }],
      outcomeScore: 0.98,
      reflection: 'Schema migration cleanly applied with zero data loss.',
      createdAt: new Date().toISOString(),
    }, [0.9, 0.1, 0.0]);

    agentDb.recordTrajectory({
      id: 'traj-2',
      agentId: 'coder',
      sessionId: 'sess-002',
      goal: 'Attempt broken build fix',
      planSteps: ['Try blind fix'],
      toolCalls: [],
      outcomeScore: 0.40,
      reflection: 'Failed due to missing typings.',
      createdAt: new Date().toISOString(),
    }, [0.85, 0.15, 0.0]);

    const winning = agentDb.findWinningTrajectories([1.0, 0.0, 0.0], 0.85);
    assert.equal(winning.length, 1);
    assert.equal(winning[0].id, 'traj-1');
    assert.equal(winning[0].outcomeScore, 0.98);
  });

  test('CognitiveMeshCoordinator coordinates local Tier 1 search', async () => {
    const coordinator = new CognitiveMeshCoordinator();
    coordinator.tier1Vector.insert({
      id: 'atom-001',
      values: [0.5, 0.5, 0.5],
      metadata: { vault: 'technical' },
    });

    const results = await coordinator.searchKnowledge([0.5, 0.5, 0.5], { topK: 1 });
    assert.equal(results.length, 1);
    assert.equal(results[0].id, 'atom-001');
    assert.ok(results[0].score >= 0.99);
  });
});
