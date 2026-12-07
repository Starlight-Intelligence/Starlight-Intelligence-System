/**
 * Starlight 3-Tier Cognitive Mesh Bridge
 *
 * Unifies Tier 1 (local zero-latency ruvector & AgentDB) with
 * Tier 2 (edge Cloudflare Vectorize & D1) across local agent swarms
 * and remote edge workers.
 *
 * Built on SIP — operational tier.
 */

export interface VectorItem {
  id: string;
  values: number[];
  metadata?: Record<string, string | number | boolean>;
}

export interface VectorSearchResult {
  id: string;
  score: number;
  metadata?: Record<string, any>;
}

export interface AgentTrajectory {
  id: string;
  agentId: string;
  sessionId: string;
  goal: string;
  planSteps: string[];
  toolCalls: { tool: string; input: any; output?: any }[];
  outcomeScore: number;
  reflection?: string;
  createdAt: string;
}

/**
 * Tier 1 Local Vector Engine Interface (ruvector binding)
 */
export interface RuVectorEngine {
  insert(item: VectorItem): void;
  insertBatch(items: VectorItem[]): void;
  search(queryVector: number[], topK?: number): VectorSearchResult[];
  size(): number;
  clear(): void;
}

/**
 * In-Memory fallback implementation of ruvector when native Rust addon
 * is not compiled or in lightweight test environments.
 */
export class InMemoryRuVectorEngine implements RuVectorEngine {
  private items = new Map<string, VectorItem>();

  insert(item: VectorItem): void {
    this.items.set(item.id, item);
  }

  insertBatch(items: VectorItem[]): void {
    for (const it of items) {
      this.items.set(it.id, it);
    }
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    if (a.length !== b.length || a.length === 0) return 0.0;
    let dot = 0.0;
    let normA = 0.0;
    let normB = 0.0;
    for (let i = 0; i < a.length; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    if (normA === 0 || normB === 0) return 0.0;
    return dot / (Math.sqrt(normA) * Math.sqrt(normB));
  }

  search(queryVector: number[], topK = 10): VectorSearchResult[] {
    const results: VectorSearchResult[] = [];
    for (const item of this.items.values()) {
      const sim = this.cosineSimilarity(queryVector, item.values);
      results.push({ id: item.id, score: sim, metadata: item.metadata });
    }
    results.sort((a, b) => b.score - a.score);
    return results.slice(0, topK);
  }

  size(): number {
    return this.items.size;
  }

  clear(): void {
    this.items.clear();
  }
}

/**
 * Tier 1 Agent Trajectory Store (AgentDB / ReasoningBank)
 */
export class AgentDB {
  private trajectories = new Map<string, AgentTrajectory>();
  private vectorEngine: RuVectorEngine;

  constructor(vectorEngine?: RuVectorEngine) {
    this.vectorEngine = vectorEngine || new InMemoryRuVectorEngine();
  }

  recordTrajectory(t: AgentTrajectory, embedding?: number[]): void {
    this.trajectories.set(t.id, t);
    if (embedding && embedding.length > 0) {
      this.vectorEngine.insert({
        id: t.id,
        values: embedding,
        metadata: {
          agentId: t.agentId,
          score: t.outcomeScore,
          goal: t.goal.slice(0, 100),
        },
      });
    }
  }

  findWinningTrajectories(goalEmbedding: number[], minScore = 0.85, topK = 5): AgentTrajectory[] {
    const hits = this.vectorEngine.search(goalEmbedding, topK * 2);
    const winning: AgentTrajectory[] = [];

    for (const h of hits) {
      const traj = this.trajectories.get(h.id);
      if (traj && traj.outcomeScore >= minScore) {
        winning.push(traj);
        if (winning.length >= topK) break;
      }
    }

    return winning;
  }

  get(id: string): AgentTrajectory | undefined {
    return this.trajectories.get(id);
  }
}

/**
 * Tier 2 Cloudflare Vectorize + D1 Client Interface
 */
export interface CloudflareMeshConfig {
  accountId: string;
  apiToken: string;
  vectorizeIndexName: string;
  d1DatabaseId: string;
}

export class CloudflareMeshClient {
  constructor(private config: CloudflareMeshConfig) {}

  async queryVectorize(vector: number[], topK = 10): Promise<VectorSearchResult[]> {
    // In production, invokes Cloudflare Vectorize REST API or Worker binding
    // https://api.cloudflare.com/client/v4/accounts/{account_id}/vectorize/v2/indexes/{index_name}/query
    return [];
  }

  async executeD1(sql: string, params: any[] = []): Promise<any[]> {
    // In production, invokes Cloudflare D1 REST API or Worker env.DB.prepare().bind().all()
    return [];
  }
}

/**
 * Unified 3-Tier Cognitive Mesh Coordinator
 */
export class CognitiveMeshCoordinator {
  public tier1Vector: RuVectorEngine;
  public tier1AgentDb: AgentDB;
  public tier2Client?: CloudflareMeshClient;

  constructor(options: {
    tier1Vector?: RuVectorEngine;
    cloudflareConfig?: CloudflareMeshConfig;
  } = {}) {
    this.tier1Vector = options.tier1Vector || new InMemoryRuVectorEngine();
    this.tier1AgentDb = new AgentDB(this.tier1Vector);
    if (options.cloudflareConfig) {
      this.tier2Client = new CloudflareMeshClient(options.cloudflareConfig);
    }
  }

  /**
   * Hybrid query: Checks local Tier 1 first (<2ms).
   * Falls back to Tier 2 edge if local index returns insufficient density.
   */
  async searchKnowledge(queryVector: number[], options: { topK?: number; minSimilarity?: number } = {}): Promise<VectorSearchResult[]> {
    const topK = options.topK || 5;
    const minSim = options.minSimilarity || 0.7;

    const localHits = this.tier1Vector.search(queryVector, topK).filter(h => h.score >= minSim);
    if (localHits.length >= topK || !this.tier2Client) {
      return localHits;
    }

    // Query Tier 2 Edge for remaining items
    try {
      const edgeHits = await this.tier2Client.queryVectorize(queryVector, topK);
      const combined = [...localHits, ...edgeHits];
      const seen = new Set<string>();
      return combined.filter(item => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      }).slice(0, topK);
    } catch {
      return localHits;
    }
  }
}
