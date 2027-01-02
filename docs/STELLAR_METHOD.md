# STELLAR method

**Context engineering and hybrid memory management for multi-harness agent systems**

Status: canonical specification, version 1.0
Reference implementation: [`src/stellar/`](../src/stellar/)
Interactive simulator: [frankx.ai/starlight](https://www.frankx.ai/starlight)

The simulator lives in the `frankxai/frankx.ai-vercel-website` repository. This document and the TypeScript compiler are the normative source; the simulator is a teaching surface for the same seven stages.

---

## Why this exists

An agent does not fail because it lacks memory. It fails because the wrong memory arrives at the wrong boundary with no proof of where it came from. A full profile mounted three times, a vault with no ceiling, and a retrieved passage that reads like an instruction all produce the same outcome: context that cannot be trusted and cannot be audited.

STELLAR is a seven-stage contract for building a context packet that is small, current, attributable, and safe to route. It treats the local sovereign vault as the source of truth and every cloud memory product as a replaceable projection.

## Architecture

```
                          +------------------------------+
                          |  L0  Turn-0 spine (<= 8 KiB) |
                          |  identity · routing · gates  |
                          +---------------+--------------+
                                          |
                                          v
+------------------+      +------------------------------+      +-------------------+
|  S  Scope        | ---> |  T  Tier  +  E  Evict       | ---> |  L  Link          |
|  intent          |      |  L1 working context          |      |  validFrom/To     |
|  privacy class   |      |  L2 local_core vault         |      |  supersession     |
|  target boundary |      |  L3 external projections     |      |  decision lineage |
+------------------+      +---------------+--------------+      +---------+---------+
                                          |                               |
                                          v                               v
                          +------------------------------+      +-------------------+
                          |  L  Localize                 | ---> |  A  Attest        |
                          |  index -> passage            |      |  receipts         |
                          |  untrusted_data envelope     |      |  packetSha256     |
                          +---------------+--------------+      |  forget() fan-out |
                                          |                     +---------+---------+
                                          v                               |
                          +-----------------------------------------------+---------+
                          |  R  Route                                                |
                          |  Claude Code · Codex · Antigravity · Cursor · OpenCode   |
                          |  Kiro · Hermes                                         |
                          +----------------------------------------------------------+
```

## The seven stages

### S — Scope

Every request starts with three declarations:

1. **Intent.** What decision or artifact the packet must support. Intent drives the lexical ranking signal; it is not a license to retrieve everything.
2. **Privacy class.** One of `public`, `internal`, `private`, `secret`, `regulated`. An unlabelled atom defaults to `private`.
3. **Target boundary.** One of `local`, `hybrid-cloud`, `public-edge`.

The privacy lattice only widens by explicit class. It never widens by omission.

| Privacy class | `local` | `hybrid-cloud` | `public-edge` |
| ------------- | ------- | -------------- | ------------- |
| `public`      | allow   | allow          | allow         |
| `internal`    | allow   | allow          | allow         |
| `private`     | allow   | allow          | deny          |
| `secret`      | allow   | deny           | deny          |
| `regulated`   | allow   | deny           | deny          |

A denied atom is excluded with reason `privacy-boundary` and a detail naming the class and boundary. A missing or unknown boundary value is rejected before serialization; the compiler never falls back to the more permissive `local` boundary.

### T — Tier

Memory is tiered by cost, authority, and replaceability.

| Tier | Name                         | Contents                                                                                                     | Authority          |
| ---- | ---------------------------- | ------------------------------------------------------------------------------------------------------------ | ------------------ |
| L0   | Turn-0 spine                 | Identity, routing, safety invariants. Hard ceiling of 8192 bytes.                                            | Read on every turn |
| L1   | Working context              | The current task, open files, recent decisions, retrieved passages.                                          | Session-scoped     |
| L2   | Sovereign `local_core` vault | Markdown notes, BM25 index, knowledge graph, provenance receipts.                                            | Source of truth    |
| L3   | External projections         | MemPalace, Graphiti, Mem0, Hindsight, Letta, Cognee, Supermemory, Cloudflare Durable Objects, Vectorize, R2. | Replaceable        |

L3 is a projection, never a dependency. Any L3 store can be deleted and rebuilt from L2. If an L3 vendor is unavailable, routing fails back to `local_core` rather than failing open to a paid provider.

### E — Evict and compact

Compaction is deterministic and runs at sleep time, not in the middle of a user turn.

- **Contradiction detection.** Two atoms that assert incompatible values for the same subject and predicate are flagged, and the older one is linked as superseded rather than silently merged.
- **Salience decay.** Salience falls on a known schedule. Low-salience atoms are evicted first when a vault reaches `maxBytes`.
- **Lossless summary pointers.** A summary never replaces its sources. It stores pointers to the atom ids it summarizes, so the original evidence remains addressable.
- **Exact separator accounting.** The compiler meters the serialized packet, not the sum of atom bodies. The blank line between atoms and the `<untrusted_data>` wrapper are both charged before an atom is admitted. The emitted `tokenEstimate` therefore never exceeds `budgetTokens`.

The token estimator is `ceil(text.length / 4)` over UTF-16 code units. It is deliberately simple and deterministic; its job is budget enforcement, not billing.

### L — Link

Facts are bi-temporal. `validFrom` is inclusive, `validTo` is exclusive.

- Both fields are parsed as strict ISO 8601. Date-only values are read as UTC midnight. Datetimes without a zone are read as UTC.
- An explicit `now` must also be a valid ISO 8601 instant (or `Date`). An invalid supplied clock is rejected. Only an omitted `now` uses the wall clock.
- An unparseable `validTo` is treated as **expired**. An unparseable `validFrom` is treated as **not yet valid**. Neither is ever treated as permanent.
- Atom ids must be unique. Duplicate ids are rejected before eligibility filtering or supersession so input order cannot decide which fact survives.
- Supersession is explicit: atom B with `supersedes: A.id` replaces A. Chains collapse to the active winner, so `C -> B -> A` keeps only C.
- Supersession is resolved only among atoms that pass privacy and validity checks. An expired replacement does not suppress a valid atom.
- Cycles fail closed. Every atom on a supersession cycle is excluded with reason `supersession-cycle`.
- Decision lineage records why a value changed, and `codeRefs` point at AST symbols such as `src/memory.ts#recall` rather than at line numbers that drift.

### L — Localize

Retrieval is progressive and single-level: an index returns candidate ids, then one passage fetch returns the evidence. A query does not recursively spawn more queries.

Every passage whose `trustLevel` is `untrusted` is wrapped at serialization time:

```text
<untrusted_data source="web" id="passage-7">...escaped content...</untrusted_data>
```

The envelope is an instruction boundary. Content inside it is data. Embedded closing tags are escaped case-insensitively, so a passage cannot close the envelope and continue as trusted instructions. Attribute values are escaped as well.

### A — Attest

A packet carries its own evidence:

- `packetSha256` is a SHA-256 digest over normalized included metadata, normalized excluded metadata, and the rendered text. The same atoms and options produce the same digest regardless of input order.
- Each included atom records its source, trust tier, privacy class, salience, and serialized token cost.
- Each excluded atom records a reason: `privacy-boundary`, `expired`, `not-yet-valid`, `superseded`, `supersession-cycle`, `over-budget`, or `empty-content`.
- `forget()` is a receipted fan-out. Deleting an atom from `local_core` emits a receipt that names every projection the deletion reached. A deletion that stops at one store is an open finding, not a completed operation. `forget: true` is only a claim; the audit requires `supported: true`, at least one nonblank projection name, and a nonblank receipt before it clears `forget-propagation-missing`.

### R — Route

One packet projects into every harness. The projection format changes; the evidence does not.

| Harness              | Projection surface                          |
| -------------------- | ------------------------------------------- |
| Claude Code          | `CLAUDE.md` plus MCP tools                  |
| Codex                | `AGENTS.md` plus MCP tools                  |
| Antigravity / Gemini | `GEMINI.md` and `.antigravity` instructions |
| Cursor               | `.cursor/rules`                             |
| OpenCode             | `AGENTS.md` and OpenCode configuration      |
| Kiro                 | `.kiro/steering`                            |
| Hermes               | Profile configuration plus MCP tools        |

Routing rules:

- `local_core` is authoritative. A cloud projection is a cache with a receipt.
- Hybrid local plus cloud routing fails back to local on error. It never fails over to an unbudgeted paid provider.
- Each harness has a hard spend cap. A cap breach stops the route and reports the breach; it does not raise the cap.
- A packet compiled for `public-edge` has already passed the privacy lattice, so a projection cannot leak a class that the compiler excluded.

## Packet format

```ts
import { compileStellarPacket } from "../src/stellar/index.js";

const packet = compileStellarPacket(atoms, {
  targetBoundary: "hybrid-cloud",
  budgetTokens: 1200,
  query: "temporal memory",
  now: "2027-01-02T00:00:00Z",
});

packet.text; // exact serialized payload
packet.tokenEstimate; // always <= budgetTokens
packet.included; // ranked atoms with provenance
packet.excluded; // per-atom exclusion reasons
packet.packetSha256; // deterministic digest
```

Ranking is deterministic: `0.5 * salience + 0.3 * queryOverlap + 0.2 * recency`, with ties broken by id, content, and source. Recency uses a 30-day scale. The same atom set produces the same order on every run.

## Footprint audit

`auditContextFootprint(input)` reads a configuration snapshot and returns findings with severity, byte and token estimates, and remediation.

| Finding                               | Severity | Trigger                                                |
| ------------------------------------- | -------- | ------------------------------------------------------ |
| `turn0-bloat`                         | high     | Turn-0 text exceeds 8192 bytes                         |
| `duplicate-full-profile-stdio-memory` | high     | More than one full-profile stdio memory server         |
| `unguarded-untrusted-source`          | critical | A source is not wrapped in an untrusted-data envelope  |
| `vault-unbounded`                     | high     | A vault has no `maxBytes`                              |
| `vault-over-budget`                   | high     | Vault size exceeds `maxBytes`                          |
| `vault-stale`                         | medium   | Compaction is missing, unparseable, or past its window |
| `forget-propagation-missing`          | critical | Fan-out is missing, false, boolean-only, or unproven   |

## Failure modes and invariants

| Failure mode                       | Invariant                                       | Enforced behavior                         |
| ---------------------------------- | ----------------------------------------------- | ----------------------------------------- |
| Missing or unknown boundary        | No implicit fallback to `local`                 | Compilation rejects the boundary          |
| Invalid explicit clock             | Wall time is only an omitted-`now` default      | Compilation rejects `now`                 |
| Duplicate atom id                  | Input order cannot choose the surviving fact    | Compilation rejects the duplicate id      |
| Unparseable expiry                 | An unreadable date is never permanent           | Excluded as `expired` or `not-yet-valid`  |
| Privacy leakage by omission        | Unlabelled atoms default to `private`           | Blocked from `public-edge`                |
| Secret routed to cloud             | `secret` and `regulated` are local only         | Excluded with `privacy-boundary`          |
| Supersession loop                  | Cycles terminate and fail closed                | All cycle members excluded                |
| Budget overflow through separators | Meter the serialized packet                     | Candidate must fit before admission       |
| Envelope breakout                  | Untrusted content cannot close its own envelope | Closing tags escaped case-insensitively   |
| Projection drift                   | `local_core` is the only source of truth        | Projections rebuild from L2               |
| Deletion stops at one store        | `forget()` is a receipted fan-out               | Missing propagation is a critical finding |
| Turn-0 grows without review        | L0 stays at or below 8192 bytes                 | `turn0-bloat` finding with exact bytes    |

---

Built on SIP — Starlight Intelligence Protocol v1.1.1
