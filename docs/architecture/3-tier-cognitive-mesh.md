# 3-Tier Cognitive Mesh Architecture
**Starlight Intelligence System (SIS) • Built on SIP**
*Author: Gemini Carbon, Deep Knowledge Architect*
*Date: 2026-11-11 • Attestation: Sovereign Substrate Tier*

---

## 1. Architectural Overview & Design Thesis

The **Starlight 3-Tier Cognitive Mesh** decouples knowledge into three distinct operational tiers to resolve the classic trilemma of persistent AI memory: **Sovereignty**, **Zero-Latency Local Execution**, and **Global Distributed Scalability**.

```mermaid
flowchart TD
    subgraph Tier0["Tier 0: Sovereign Ground Truth (Git / File System)"]
        MD["Markdown Files (memory/vaults/*.md)"]
        JSONL["Append-only JSONL Event Logs (operational.jsonl)"]
        Directives["Bitemporal Directive Ledger (ops/DIRECTIVE_LEDGER.jsonl)"]
        Git["Git Revisioning & Attestation (`Built on SIP`)"]
    end

    subgraph Tier1["Tier 1: Local High-Velocity Swarm (In-Process / Zero Latency)"]
        FTS["SQLite FTS5 Full-Text Search (< 5ms)"]
        RuV["ruvector: Dense Vector Engine (< 2ms, Rust/napi-rs)"]
        ADB["AgentDB / ReasoningBank (Trajectory & RL Memory)"]
    end

    subgraph Tier2["Tier 2: Global Distributed Edge (Cloudflare Edge Network)"]
        CFV["Cloudflare Vectorize (1024-dim Cosine Vector Index)"]
        D1["Cloudflare D1 (Edge SQLite Relational Store)"]
        WAI["Workers AI (@cf/baai/bge-large-en-v1.5)"]
    end

    Tier0 -->|Hydrate / Ingest| Tier1
    Tier1 -->|Outbox Replication / Batch Sync| Tier2
    AgentLocal["Local Swarm Agents (Claude, Grok, Gemini, Codex)"] -->|Query Tier 1 (<2ms)| Tier1
    AgentCloud["Cloud Workers / Remote Edge Agents"] -->|Query Tier 2 (15-35ms)| CFV
    Tier2 -.->|Downstream Sync / Edge Fallback| Tier1
```

### The Three Tiers Defined

| Tier | Role | Storage Substrate | Query Latency | Embedding / Index Type | Mutability Model |
|---|---|---|---|---|---|
| **Tier 0** | **Sovereign Source of Truth (SSOT)** | Git repository, Markdown vaults, JSONL logs | N/A (Disk I/O) | Plaintext + Frontmatter + Bitemporal Metadata | Append-only event stream + audited vault edits |
| **Tier 1** | **Local High-Velocity Swarm Memory** | In-process memory + Local SQLite (`.starlight/cache.db`) | $<2$ ms (Vector), $<5$ ms (FTS) | `ruvector` (Rust HNSW/Flat cosine index) + SQLite FTS5 BM25 | Ephemeral rebuilt from Tier 0, active local read/write |
| **Tier 2** | **Global Edge Distributed Mesh** | Cloudflare Vectorize + Cloudflare D1 | $15–35$ ms globally | Vectorize 1024-dim (`bge-large-en-v1.5`) + D1 Relational | Edge synchronized, read-heavy, worker-accessible |

---

## 2. Tier 0: Sovereign Ground Truth

Tier 0 is the permanent, un-corruptible baseline. It exists independent of any database vendor, cloud subscription, or proprietary binary index:
1. **Human-Readable Vaults (`memory/vaults/*.md`)**:
   - `strategic-vault.md`: Brand architecture, monetization tiers, alliance treaties, roadmap governance.
   - `technical-vault.md`: Reusable patterns, system benchmarks, API signatures, infrastructure schemas.
   - `creative-vault.md`: Aesthetic tokens, voice rules, generative prompts, cinematic guidelines.
   - `operational-vault.md`: Rolling 90-day task states, session receipts, run logs.
   - `wisdom-vault.md`: First principles, mental models, life philosophy, sovereign ethics.
   - `horizon-vault.md`: 10-year moonshots, research horizons, quantum and frontier visions.
2. **Deterministic Append-Only Event Logs (`*.jsonl`)**:
   - Every mutation is an immutable event with cryptographic attestation ("Built on SIP").
3. **Bitemporal Directive Ledger**:
   - Tracks `valid_from`, `recorded_at`, and supersession hierarchies so past system states can be deterministically reproduced.

---

## 3. Tier 1: Local High-Velocity Swarm (ruvector + AgentDB + FTS5)

For local agent swarms (`arcanea-flow`, `starlight-queen`, Cursor, Claude Code, Gemini CLI), making network roundtrips to remote cloud databases on every reasoning step introduces prohibitive latency ($50-300\text{ ms}$).

Tier 1 runs directly in the host agent runtime:

### 3.1 `ruvector` (Rust-Accelerated In-Memory Vector Engine)
- Implemented in Rust with Node-API (`napi-rs`) bindings or compiled to WebAssembly with SIMD.
- Performs exact or HNSW approximate nearest-neighbor search over 384-dim (e.g. `all-MiniLM-L6-v2`) or 768/1024-dim dense vectors in $<2\text{ ms}$.
- Zero native system dependencies beyond the node runtime.

### 3.2 `AgentDB` (ReasoningBank Trajectory Store)
- Captures agent trajectory steps: `(Goal, Plan, ToolCalls, Observations, OutcomeScore, Reflection)`.
- Trajectories scoring $\ge 0.95$ are indexed into an experience graph to guide future multi-step planning loops.
- Provides episodic reinforcement learning memory locally.

### 3.3 Hybrid Search Fusion (Reciprocal Rank Fusion)
Queries fuse BM25 full-text rank from SQLite FTS5 and vector similarity from `ruvector` using standard RRF:

$$RRF(d) = \sum_{m \in M} \frac{w_m}{k + r_m(d)}$$

Where $k=60$, $w_{\text{vector}} = 0.7$, and $w_{\text{BM25}} = 0.3$.

---

## 4. Tier 2: Global Distributed Edge (Cloudflare Vectorize + D1)

Tier 2 exposes the second brain to edge workers, mobile clients, and distributed cloud agents without running heavy server hardware.

### 4.1 Cloudflare Vectorize Configuration
- **Index Name**: `starlight-vault-vectors`
- **Dimensions**: `1024` (or `768`)
- **Metric**: `cosine`
- **Embedding Model**: Cloudflare Workers AI `@cf/baai/bge-large-en-v1.5`
- **Metadata Fields**: `vault`, `category`, `source`, `created_at`, `confidence`

### 4.2 Cloudflare D1 Relational Engine
D1 stores full text, metadata, wikilinks, and agent trajectory logs at the edge:
- Replicated globally across Cloudflare's edge POPs.
- Automatic point-in-time recovery and SQLite compatibility.

---

## 5. Synchronization & Cache Invalidation Protocol

```mermaid
sequenceDiagram
    autonumber
    participant Agent as Agent / Operator
    participant T0 as Tier 0 (Git / Markdown / JSONL)
    participant T1 as Tier 1 (ruvector + SQLite FTS5)
    participant Sync as Mesh Outbox Daemon
    participant T2 as Tier 2 (CF Vectorize + D1)

    Agent->>T0: Append Entry to Vault / JSONL
    T0->>T1: Immediate Local Hydrate (<5ms)
    T1-->>Agent: Confirm Local Write & Query Ready
    T1->>Sync: Queue Sync Item in Outbox Table
    Sync->>T2: Batch Upsert (D1 SQL + Vectorize Upsert)
    T2-->>Sync: Acknowledge Edge Synced
    Sync->>T1: Mark Outbox Item Replicated
```

### Invalidation & Conflict Resolution Invariants:
1. **Doctrine 0 Invariant**: Private financial statements, client secrets, and unscrubbed chat archives are rejected by The Veil and never replicate to Tier 2.
2. **Git-Wins Authority**: If a conflict occurs between Tier 2 edge state and Tier 0 Git commits, Tier 0 unconditionally supersedes edge records.
3. **Bitemporal Validity**: Every edge record carries `valid_from` and `valid_until`. Replaced entries are marked soft-superseded, never hard-deleted.

---

**Built on SIP** — Starlight Intelligence Protocol v1.1.0 • Tier 3 Cognitive Mesh Specification.
