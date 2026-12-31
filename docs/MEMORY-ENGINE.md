# How the memory engine works

For setup, see the [setup guide](guides/MCP-SETUP-GUIDE.md). This page covers what happens underneath.

```mermaid
flowchart LR
  Tools["Your AI tools"] <--> MCP["MCP server over stdio"]
  MCP <--> Vaults["JSONL vaults in ~/.starlight/vaults"]
  Vaults --> Index["SQLite FTS5 index, built when you search"]
  Index --> MCP
```

The JSONL files are the only source of truth. `sis_search` rebuilds its index from them each time, so you can edit a vault by hand and search it straight away.

The repository also holds two sets of files that look like vaults. `public-vault/*.jsonl` is the starter content that `starlight init --vaults` copies. `memory/vaults/*.md` holds notes for people working on this repository, and the MCP server does not read it.

## Parts

| Part | Source | What it does |
|---|---|---|
| Retrieval | `src/retrieval.ts` | FTS5 index with bm25 ranking. Run `npm run eval:retrieval` to measure recall. Embeddings are [planned](bring-your-own-model.md), not built in |
| Time | `src/temporal.ts` | Validity windows, and confidence that halves every 90 days without confirmation |
| Contradictions | `src/contradiction.ts` | Finds entries that disagree by comparing word trigrams and opposing signals |
| Dreaming | `src/dreaming.ts` | Extracts memories from session transcripts |
| MCP server | `src/mcp-server.ts` | The `sis_*` tools, over JSON-RPC 2.0 |

[BENCHMARKS.md](../BENCHMARKS.md) has the measured results.

## Use it as a library

```bash
npm install @arcanea/starlight-intelligence-system
```

```ts
import { StarlightIntelligence } from "@arcanea/starlight-intelligence-system";
import { createAdapter } from "@arcanea/starlight-intelligence-system/adapters";

const sis = new StarlightIntelligence();
sis.initialize();

sis.remember({
  content: "Read a file before editing it",
  category: "pattern",
  tags: ["workflow"],
  confidence: 0.95,
});

const [memory] = sis.searchMemories({ query: "editing" });

const context = createAdapter("claude-code").formatContext([
  { ...memory, vault: "technical" },
]);
console.log(context.content);
```

The library keeps its memories in `.starlight/` in the current folder. That is separate from the vaults the MCP server uses.

`createAdapter` accepts `claude-code`, `cursor`, `codex`, `gemini-cli`, `opencode`, `antigravity`, `grok` and `hermes`.

## Runtime bridge and context continuity

The `@arcanea/starlight-intelligence-system/runtime-bridge` export provides `ContextBridge` and `ReviewQueue` for bounded context capture and revision-bound handoffs. The host owns scheduling, provider admission and verification of the receiving checkout.

- Journal writes retain prior events and replace the JSONL file atomically under an owned lock. UUID scratch-file cleanup runs under that same lock; constructing a reader cannot delete a pending writer's file.
- Handoffs select the latest checkpoint for the requested repository and revision. Captured records remain untrusted data; they do not authenticate a repository or establish the receiving checkout's state.
- Cooperative local locks retain a random ownership token, host and PID. Recovery requires the inspected token and an exited local owner. Live, remote and unverifiable owners remain protected; age is never takeover authority.
- Review requests bind the repository, revision, policy and distinct maker/checker providers. Receipts record reported commands, findings and limitations. They are not cryptographically signed or independent proof that those commands ran.
- Jev requests (`src/runtime-bridge/jev-router.ts`) require a host-approved public classification and current model pool. Returned metadata is an untrusted provider report. Policy preparation alone does not prove data classification, routing or billed cost, and post-response checks cannot undo transmission.

The source recovery changes require a subsequent root release. Published root `8.5.1` is immutable; merging source does not update its registry archive.

## Local persistence and recovery limits

Memory saves replay the committed JSONL log under its advisory lock before
compaction, preserving other writers' records. Save replacements are written to
exclusive sibling files, flushed and renamed. The legacy JSON snapshot is a
derivative and is migrated only when no JSONL log exists, so an older snapshot
cannot resurrect deleted entries. A malformed log stops save without overwriting
its bytes. These are local cooperative filesystem safeguards, not distributed
transaction or whole-filesystem power-loss guarantees.

Administrative stale-lock recovery is serialized by a sibling `.recovery` guard.
An interrupted recoverer leaves its guard and metadata for explicit inspection;
a competing or unverified guard is preserved. Age never permits deletion. PID
reuse, hostile filesystem mutation and other implementations ignoring the guard
remain outside this cooperative protocol. The separate JSONL append lock also
remains intact after an interrupted writer; automatic orphan-lock cleanup is not
implemented here. Exact-revision review and hosted recovery checks remain required.
