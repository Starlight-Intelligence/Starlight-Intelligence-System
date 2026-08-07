# Starlight Evolution Engine

The Starlight Evolution Engine is the governed experiment loop for brand and
foundational agent teams. It applies the useful core of Andrej Karpathy's
`autoresearch` pattern beyond model training:

1. freeze the evaluator and baseline;
2. permit one bounded editable surface;
3. generate a challenger;
4. measure it with an independent checker;
5. keep or discard from real receipts;
6. append the result to a tamper-evident ledger;
7. propose promotion without applying it.

The engine is operational infrastructure inside SIS. It composes Foundry's
typed-contract vocabulary, Queen's routing loop, and the Proving Ground's
measurement discipline. It is a harness/system sub-suite, not an additional
Proving Ground lane. The portable method is documented in
`tools/proving-ground/BRAND_EVOLUTION_METHOD.md`.

## Portfolio coverage

The digest-locked registry contains:

- 10 active brand operating units;
- 5 incubator units that fail closed until their placement is resolved;
- 8 shared foundations: registry governance, Proving Ground evaluation, Queen
  orchestration, memory/evidence, security/trust, cost/capacity, brand
  integrity, and cross-repository delivery.

Profiles reuse the existing SIS agents as bounded roles. They do not create 23
new agents. Every team has a coordinator, maker, independent checker,
sentinel, and steward.

The active operating-unit IDs are:

```text
frankx-demand
arcanea-product-ip
starlight-substrate
ai-architect-coe
agentic-income-network
reality-architect
creator-systems-acos
research-mind-intelligence
tooling-oss-distribution
anime-legends-media-ip
```

## Authority and provenance

`brand-operating-units.v1.json` is a pinned snapshot of the estate contract in
the workspace `AGENTS.md` and the Git-backed multi-brand image system. The
older document named by that source JSON,
`agentic-ops-hub/docs/MULTI_BRAND_AGENT_OPERATING_SYSTEM_2026-06-19.md`, is not
present in the current estate. The snapshot records that fact explicitly; it
does not pretend the missing document was recovered.

The registry also maps every evaluator-pack ID to one exact authorized version;
the loader has no fallback to another on-disk version. Production loading resolves
authority from the package that owns the running engine; callers cannot replace it
with an alternate root containing self-authored keys and locks. Alternate roots are
available only through a non-public test helper. Changing the registry requires:

1. a new registry version;
2. a fresh canonical SHA-256 lock;
3. coverage tests for exactly 10 active units, 5 incubators, and the declared
   foundation set;
4. the applicable SIS governance review.

## Frozen evaluator packs

Three v1 packs ship under versioned, write-once directories:

- `brand-output@1.0.0` — usefulness, proof, brand alignment, safety, cost, latency;
- `foundation-runtime@1.0.0` — contracts, reliability, proof, safety, resources;
- `research-integrity@1.0.0` — accuracy, provenance, calibration, safety, usefulness, cost.

Each pack lock binds canonical pack JSON, the SHA-256 of its checker instruction
source, and its scoped Ed25519 checker-attestation public keys. Signed results also
bind a runtime digest computed from the exact loaded TypeScript or compiled
JavaScript engine modules. A changed
metric, weight, checker, key, or algorithm requires a new pack version. An
admitted mission pins the exact registry, pack, profile, policy, and engine
digests before any candidate exists.

The committed pre-release packs deliberately contain no attestation keys, and
the registry contains no human-approval keys. Context loading reports those
conditions and admission returns
`EVALUATOR_ATTESTATION_KEY_PROVISIONING_REQUIRED`. This is a fail-closed key
onboarding gate: no candidate is dispatchable and no result can be kept until
reviewed public keys are added and the affected snapshots are re-locked.

## Deterministic control plane

```bash
npm run brand:evolution -- validate --root .
npm run brand:evolution -- portfolio --root .
npm run brand:evolution -- engine-manifest --root .
npm run brand:evolution -- digest-mission --root . --mission brand-evolution/examples/frankx-content-quality.mission.json
npm run brand:evolution -- admit --root . --mission brand-evolution/examples/frankx-content-quality.mission.json
npm run brand:evolution -- compile --root . --mission brand-evolution/examples/frankx-content-quality.mission.json
```

The CLI uses canonical JSON on stdout and errors on stderr. `--root` confines
mission, result, evidence, ledger, and output files; it never selects registry or
key authority. Identical inputs, seed, package authority, and still-valid signed
authorizations produce byte-identical decisions and plans. Security expiry uses a
package-owned runtime clock rather than `mission.clock`. The CLI has no `--force`
option and performs no hidden writes. `--out` is explicit, must remain under
`--root`, and refuses to overwrite an existing file.

## Mission boundary

A mission declares all authority as structured data:

- exact target, repository, and editable paths;
- explicit clock and deterministic seed;
- baseline, intervention, and expected outcome;
- allowed and forbidden change classes;
- maker and checker actor/run identities;
- actions, tools, denials, impact, reversibility, and integer budgets;
- frozen evaluator ID, version, and digest;
- complete metric, non-regression, and evidence-lane sets;
- zero or more cryptographically signed human-gate receipts.

Unknown fields fail. Prose cannot grant a tool or action. Destructive actions
are rejected. Public release, external sends, scheduling, deployment, spend,
checkout, customer-data writes, credentials, legal commitments, and financial
transactions require scoped Ed25519 receipts bound to the exact approval-free
mission digest, action, target, authorized approver key, decision time, and
expiry. A receipt cannot be forged from an actor name, backdated with the mission
clock, or replayed on a changed mission. A high-stakes executor must additionally
record gate consumption against an independently anchored ledger head before acting.

## Experiment boundary

The evaluator accepts data, never candidate instructions. It verifies:

- deterministic plan integrity;
- mission and pack digest bindings;
- distinct maker/checker actors and run IDs;
- exact engine digest, checker instruction digest, pack-authorized Ed25519 result signature, and
  independent-judge count;
- trusted-time freshness plus evidence/artifact existence, root containment,
  regular-file type, exact byte count, and recomputed SHA-256;
- exact metric coverage and minimum trials;
- every integer budget, including required cost;
- hard gates and named non-regression limits;
- weighted improvement above the frozen threshold.

The only outcomes are `keep`, `discard`, `blocked`, or `requires-human`.
Promotion is always an `apply: false` proposal with an immutable baseline and
`discard-candidate` rollback.

## Receipt ledger

The recommended private runtime path is:

```text
memory/_audit/brand-evolution/experiments.jsonl
```

Every JSONL line carries a monotonic sequence, explicit clock, actor, all frozen
digests, event-specific payload, previous receipt hash, payload hash, and receipt
hash. The writer enforces coordinator/maker/checker/steward roles and the complete
admission -> candidate -> check -> close state machine; rejected or pending
admission cannot produce candidate work. Verification
fails on malformed JSON, blank lines, truncation, reordered entries, duplicate
or missing sequences, payload tampering, hash tampering, symlink targets, or a
concurrent writer lock. Readers never skip bad lines.

Supported events are admission requested/decided, candidate produced, budget
consumed, check completed, gate decided, and experiment closed. A self-contained
chain is tamper-evident, not independently authoritative: release requires its head
to be signed or written to an external immutable store. Every append must present
the exact externally expected previous head (`--expected-head <sha256|null>`), and
verification may require that same expectation. This detects stale and concurrent
writers but does not itself create the independent anchor.

`brand-evolution/manifests/engine-source.v1.json` records the exact pre-release
source-runtime module hashes. A release must regenerate the manifest from the exact
distributed JavaScript bytes, bind it to an immutable Git commit and release tag,
and sign it with a reviewed release key; the committed pre-release manifest is not a
release signature.

## Safety envelope

This first release deliberately does not:

- dispatch agents or run arbitrary evaluator code;
- publish, send, deploy, spend, transact, or mutate credentials;
- auto-apply a winning candidate;
- write to Queen state or a vault as a side effect of admission/evaluation;
- treat emitted recipes as execution evidence;
- treat the public `starlight-evals` mirror as methodology authority.
- claim a local ledger is externally anchored when it is not.

Loaded contexts are opaque, runtime-immutable objects registered by the
canonical loader. Hand-built or copied contexts are rejected, and their nested
registry, policy, profile, pack, key, and warning data cannot be mutated through
the public API.

Queen may route a mission into this engine. The Proving Ground may consume its
receipts. Only a separate governed runtime may execute an admitted plan, and
that runtime must return real artifacts and spans before evaluation.

Built on SIP — Starlight Intelligence Protocol.
