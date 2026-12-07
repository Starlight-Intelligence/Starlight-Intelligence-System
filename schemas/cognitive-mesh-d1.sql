-- ========================================================================
-- Starlight 3-Tier Cognitive Mesh — Cloudflare D1 Production Schema
-- Engine: Cloudflare D1 (Serverless SQLite at the Edge)
-- Built on SIP — Starlight Intelligence Protocol v1.1.0
-- ========================================================================

-- 1. Vault Entries: Canonical storage of second-brain knowledge atoms
CREATE TABLE IF NOT EXISTS vault_entries (
    id TEXT PRIMARY KEY,                       -- e.g. "atom-20261111-001" or sha256 hash
    vault TEXT NOT NULL CHECK(vault IN ('strategic', 'technical', 'creative', 'operational', 'wisdom', 'horizon')),
    title TEXT NOT NULL,
    content TEXT NOT NULL,
    category TEXT,
    confidence REAL DEFAULT 1.0,
    tags TEXT,                                 -- JSON string array, e.g. '["architecture", "cloudflare"]'
    source TEXT,                               -- File path or external URI
    author TEXT DEFAULT 'Frank Riemer',
    attestation TEXT DEFAULT 'Built on SIP',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now')),
    valid_from TEXT NOT NULL DEFAULT (datetime('now')),
    valid_until TEXT,                          -- NULL = indefinitely valid
    superseded_by TEXT,                        -- Pointer to superseding entry id
    vector_id TEXT UNIQUE                      -- Reference to Cloudflare Vectorize vector ID
);

-- 2. Full-Text Search (FTS5) for lexical edge retrieval
CREATE VIRTUAL TABLE IF NOT EXISTS vault_entries_fts USING fts5(
    title,
    content,
    tags,
    category,
    content=vault_entries,
    content_rowid=rowid
);

-- Triggers to maintain FTS5 synchronization automatically
CREATE TRIGGER IF NOT EXISTS vault_entries_ai AFTER INSERT ON vault_entries BEGIN
    INSERT INTO vault_entries_fts(rowid, title, content, tags, category)
    VALUES (new.rowid, new.title, new.content, new.tags, new.category);
END;

CREATE TRIGGER IF NOT EXISTS vault_entries_ad AFTER DELETE ON vault_entries BEGIN
    INSERT INTO vault_entries_fts(vault_entries_fts, rowid, title, content, tags, category)
    VALUES ('delete', old.rowid, old.title, old.content, old.tags, old.category);
END;

CREATE TRIGGER IF NOT EXISTS vault_entries_au AFTER UPDATE ON vault_entries BEGIN
    INSERT INTO vault_entries_fts(vault_entries_fts, rowid, title, content, tags, category)
    VALUES ('delete', old.rowid, old.title, old.content, old.tags, old.category);
    INSERT INTO vault_entries_fts(rowid, title, content, tags, category)
    VALUES (new.rowid, new.title, new.content, new.tags, new.category);
END;

-- 3. Agent Reasoning Trajectories (AgentDB / ReasoningBank sync)
CREATE TABLE IF NOT EXISTS agent_trajectories (
    id TEXT PRIMARY KEY,
    agent_id TEXT NOT NULL,
    session_id TEXT NOT NULL,
    goal TEXT NOT NULL,
    plan_steps TEXT NOT NULL,                  -- JSON array of plan step objects
    tool_calls TEXT NOT NULL,                  -- JSON array of tool execution records
    observations TEXT,                         -- JSON array of tool outputs
    outcome_score REAL NOT NULL,               -- 0.0 to 1.0 evaluation score
    reflection TEXT,                           -- Agent retrospective / reinforcement notes
    promoted_pattern_id TEXT,                  -- Vault entry id if trajectory was promoted to skill/pattern
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    vector_id TEXT UNIQUE                      -- Reference to trajectory vector in Vectorize
);

-- 4. Bitemporal Directive Ledger (TRUTH.md / multi-plane federation)
CREATE TABLE IF NOT EXISTS directive_ledger (
    id TEXT PRIMARY KEY,                       -- e.g. "D-20261019-unified-truth"
    scope TEXT NOT NULL,                       -- e.g. "product:starlight" or "commercial:pricing"
    directive TEXT NOT NULL,
    plane TEXT NOT NULL CHECK(plane IN ('claude', 'codex', 'grok', 'gemini', 'registry', 'chatgpt')),
    valid_from TEXT NOT NULL,
    recorded_at TEXT NOT NULL DEFAULT (datetime('now')),
    supersedes TEXT,                           -- Previous directive ID
    status TEXT NOT NULL CHECK(status IN ('ACTIVE', 'SUPERSEDED', 'CONTRADICTED', 'OPEN')),
    evidence_ref TEXT                          -- Commit SHA, receipt URI, or PR URL
);

-- 5. Mesh Sync Ledger (Tracks Tier 0 -> Tier 1 -> Tier 2 replication status)
CREATE TABLE IF NOT EXISTS mesh_sync_ledger (
    entity_id TEXT PRIMARY KEY,
    entity_type TEXT NOT NULL CHECK(entity_type IN ('vault_entry', 'trajectory', 'directive')),
    tier0_hash TEXT NOT NULL,                  -- Git blob hash or SHA256 of source atom
    tier1_indexed_at TEXT,
    tier2_synced_at TEXT,
    vectorize_indexed_at TEXT,
    status TEXT NOT NULL CHECK(status IN ('PENDING', 'SYNCED', 'FAILED', 'STALE')),
    error_message TEXT
);

-- Indexes for ultra-fast query execution across edge workers
CREATE INDEX IF NOT EXISTS idx_vault_entries_vault ON vault_entries(vault);
CREATE INDEX IF NOT EXISTS idx_vault_entries_valid ON vault_entries(valid_from, valid_until);
CREATE INDEX IF NOT EXISTS idx_vault_entries_category ON vault_entries(category);
CREATE INDEX IF NOT EXISTS idx_agent_trajectories_score ON agent_trajectories(outcome_score);
CREATE INDEX IF NOT EXISTS idx_directive_scope_status ON directive_ledger(scope, status);
CREATE INDEX IF NOT EXISTS idx_mesh_sync_status ON mesh_sync_ledger(status);
