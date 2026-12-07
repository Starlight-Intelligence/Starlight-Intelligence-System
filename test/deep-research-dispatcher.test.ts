import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { DeepResearchDispatcher, ResearchPacketInput } from '../tools/research/deep-research-dispatcher.js';
import { readFileSync, unlinkSync, existsSync } from 'node:fs';

describe('DeepResearchDispatcher', () => {
  test('generates valid atom ID with EPI_ prefix', () => {
    const dispatcher = new DeepResearchDispatcher();
    const id = dispatcher.generateAtomId();
    assert.match(id, /^EPI_\d{8}_\d{3}$/);
  });

  test('formats markdown entry adhering to Starlight standards', () => {
    const dispatcher = new DeepResearchDispatcher();
    const packet: ResearchPacketInput = {
      title: 'Vector Database Benchmarking 2026',
      topic: 'Vector DBs',
      sourceEngine: 'gemini-carbon',
      confidence: 0.96,
      tags: ['vector', 'benchmark'],
      executiveSummary: 'Sub-millisecond retrieval is essential for in-turn swarm loops.',
      keyFindings: [
        'Ruvector provides <2ms latency locally.',
        'Cloudflare Vectorize scales to millions of embeddings with 0 cold start.',
      ],
      architecturalImplications: 'Adopt 3-tier mesh rather than monolithic cloud vector db.',
    };

    const md = dispatcher.formatMarkdownEntry('EPI_20261111_999', packet, '2026-11-11');
    assert.ok(md.includes('### [2026-11-11] Vector Database Benchmarking 2026'));
    assert.ok(md.includes('**Confidence:** 0.96'));
    assert.ok(md.includes('Ruvector provides <2ms latency locally.'));
  });

  test('successfully ingests research packet into epistemic memory', () => {
    const dispatcher = new DeepResearchDispatcher();
    const packet: ResearchPacketInput = {
      title: 'Autonomous Swarm Consensus Dynamics',
      topic: 'Multi-Agent Systems',
      sourceEngine: 'multi-engine-consensus',
      confidence: 0.97,
      tags: ['consensus', 'multi-agent', 'epistemic'],
      executiveSummary: 'Triangular verification between Gemini, Perplexity, and local code test-sandboxes prevents epistemic drift.',
      keyFindings: [
        'Single-model swarms degrade in accuracy beyond 40 conversation turns.',
        'Independent verifier subagents executing in fresh contexts achieve 99.1% error detection.',
      ],
      architecturalImplications: 'Maintain strict Maker != Checker separation with dedicated verification gates.',
    };

    const receipt = dispatcher.ingest(packet);
    assert.equal(receipt.vault, 'epistemic');
    assert.ok(receipt.persistedJsonl);
    assert.ok(receipt.persistedMarkdown);
  });
});
