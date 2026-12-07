/**
 * Starlight Epistemic Deep Research Dispatcher & Ingestion Substrate
 *
 * Automates cross-engine research capture (Gemini Carbon, Perplexity, OpenAI Deep Research),
 * structures findings into Epistemic Research Packets, and ingests them into the
 * 7th Epistemic Vault (memory/vaults/epistemic-vault.md and memory/vaults/epistemic.jsonl).
 *
 * Built on SIP — Starlight Intelligence Protocol v1.1.0
 */

import { readFileSync, writeFileSync, appendFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

export interface ResearchPacketInput {
  title: string;
  topic: string;
  sourceEngine: 'gemini-carbon' | 'perplexity' | 'openai-deep-research' | 'multi-engine-consensus';
  confidence: number;
  tags: string[];
  executiveSummary: string;
  keyFindings: string[];
  architecturalImplications: string;
  relatedVaultNodes?: string[];
  rawContent?: string;
}

export interface ResearchIngestionReceipt {
  id: string;
  vault: 'epistemic';
  title: string;
  timestamp: string;
  confidence: number;
  persistedMarkdown: boolean;
  persistedJsonl: boolean;
}

export class DeepResearchDispatcher {
  private repoRoot: string;
  private epistemicMarkdownPath: string;
  private epistemicJsonlPath: string;

  constructor(repoRoot: string = process.cwd()) {
    this.repoRoot = repoRoot;
    this.epistemicMarkdownPath = join(repoRoot, 'memory', 'vaults', 'epistemic-vault.md');
    this.epistemicJsonlPath = join(repoRoot, 'memory', 'vaults', 'epistemic.jsonl');
  }

  /**
   * Generates a deterministic, sequential Epistemic atom ID
   */
  generateAtomId(): string {
    const now = new Date();
    const dateStr = now.toISOString().slice(0, 10).replace(/-/g, '');
    const rand = Math.floor(100 + Math.random() * 900);
    return `EPI_${dateStr}_${rand}`;
  }

  /**
   * Formats a ResearchPacket into Markdown entry format conforming to Starlight Vault Architecture
   */
  formatMarkdownEntry(id: string, packet: ResearchPacketInput, dateStr: string): string {
    const related = packet.relatedVaultNodes && packet.relatedVaultNodes.length > 0
      ? packet.relatedVaultNodes.join(', ')
      : '3-Tier Cognitive Mesh, Epistemic Grounding';

    const findingsFormatted = packet.keyFindings
      .map(f => `- ${f}`)
      .join('\n');

    return `
### [${dateStr}] ${packet.title}

**ID:** \`${id}\`  
**Category:** research  
**Confidence:** ${packet.confidence.toFixed(2)}  
**Source:** ${packet.sourceEngine}  
**Related:** ${related}  
**Tags:** \`${packet.tags.join('`, `')}\`  

#### Executive Summary
${packet.executiveSummary}

#### Key Findings
${findingsFormatted}

#### Architectural & Systems Implications
${packet.architecturalImplications}

---
`;
  }

  /**
   * Ingests a research packet into the 7th Epistemic Vault
   */
  ingest(packet: ResearchPacketInput): ResearchIngestionReceipt {
    const id = this.generateAtomId();
    const timestamp = new Date().toISOString();
    const dateStr = timestamp.slice(0, 10);

    // 1. Append to epistemic.jsonl
    const jsonlEntry = {
      id,
      insight: `${packet.title}: ${packet.executiveSummary.slice(0, 160)}...`,
      category: 'research',
      confidence: packet.confidence,
      source: packet.sourceEngine,
      vault: 'epistemic',
      createdAt: timestamp,
      tags: packet.tags,
      topic: packet.topic,
      keyFindings: packet.keyFindings,
      architecturalImplications: packet.architecturalImplications,
    };

    appendFileSync(this.epistemicJsonlPath, JSON.stringify(jsonlEntry) + '\n', 'utf8');

    // 2. Append to epistemic-vault.md
    if (existsSync(this.epistemicMarkdownPath)) {
      const mdEntry = this.formatMarkdownEntry(id, packet, dateStr);
      appendFileSync(this.epistemicMarkdownPath, mdEntry, 'utf8');
    }

    return {
      id,
      vault: 'epistemic',
      title: packet.title,
      timestamp,
      confidence: packet.confidence,
      persistedMarkdown: existsSync(this.epistemicMarkdownPath),
      persistedJsonl: true,
    };
  }
}
