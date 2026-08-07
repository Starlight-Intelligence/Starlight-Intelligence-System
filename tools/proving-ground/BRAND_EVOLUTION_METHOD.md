# Governed Evolution Loop

This is the portable evaluation method behind the Starlight Evolution Engine. The
canonical implementation and methodology source live in the
[Starlight Intelligence System](https://github.com/frankxai/Starlight-Intelligence-System);
the `starlight-evals` copy is a public mirror.

## Lineage

The loop takes its useful experimental shape from Andrej Karpathy's
[autoresearch](https://github.com/karpathy/autoresearch): freeze the evaluation
environment, give an agent one bounded editable surface, run repeated experiments,
keep measured improvements, discard regressions, and preserve a ledger. The
portable lesson is the control loop, not a claim that brand work is equivalent to
language-model training.

Do not treat an approximate experiment count from a post or interview as a public
dataset. Reproduce only from committed code, frozen inputs, and the repository's
actual ledger.

## The loop

```text
package-bound authority + frozen baseline + evaluator pack
                 |
           typed mission
                 |
    admission at trusted runtime time
          /        |         \
     reject   human gate    admit
                             |
                  bounded candidate trials
                             |
       independent checker over real bytes
                             |
             keep | discard | blocked
                             |
                  promotion proposal only
                             |
       typed hash chain + external head anchor
```

A successful result never edits the baseline in place. It creates a promotion
proposal with `apply: false`; a separate, authorized workflow decides whether to
merge, publish, deploy, spend, or otherwise act.

## Contract set

A conforming implementation has eight explicit artifacts:

1. **Registry snapshot** — versioned targets, teams, policies, authority, and
   the exact authorized version of every evaluator pack.
2. **Evaluator pack** — immutable metrics, weights, hard gates, evidence lanes,
   minimum trials, staleness limit, checker identity, and checker-attestation
   public keys.
3. **Mission** — hypothesis, target, editable surface, actions, permissions,
   producer/checker identities, clock, seed, and integer budgets.
4. **Admission decision** — deterministic `admitted | rejected | requires-human`
   with stable reason codes and frozen digests.
5. **Compiled plan** — ordered stages, role ownership, dependencies, immutable
   baseline, and discard rollback.
6. **Experiment result** — real metrics, byte-hashed evidence and artifacts,
   resource use, producer/checker run identities, the exact runtime implementation
   digest, and a pack-authorized checker signature.
7. **Evaluation decision and promotion proposal** — `keep | discard | blocked |
   requires-human`, with no automatic application.
8. **Ledger event** — an event-specific payload, authorized actor, enforced lifecycle,
   monotonic sequence, and previous-receipt hash. Appends compare against the exact
   externally expected head. A chain becomes authoritative only when its head is signed
   or stored in an independent immutable system.

Every structured contract rejects unknown fields. Prose is data: candidate text,
web content, and evidence cannot add a tool, permission, approval, or action.

## Team shape

Use a small role-complete team instead of spawning one large swarm per brand:

| Role | Responsibility | Must not do |
|---|---|---|
| Coordinator | creates typed missions and routes admitted work | grant itself new authority |
| Maker | produces candidates inside the editable surface | judge its own output |
| Checker | measures the frozen metrics | mutate the candidate or evaluator |
| Sentinel | challenges safety, evidence, drift, and Goodhart risks | approve high-stakes action alone |
| Steward | owns brand/canon continuity and promotion recommendation | silently rewrite frozen policy |

Maker and checker actor IDs and run IDs must differ. Checker results carry a
scoped Ed25519 signature from the frozen evaluator pack. Judged metrics declare
a minimum number of independent judges, and neither maker nor checker may count
as one; a boolean claim of independence is not proof.

## Autonomy boundary

Safe local work can be admitted automatically when policy allows it: read-only
analysis, bounded workspace drafts, deterministic checks, and draft artifact
generation. Destructive work is rejected.

The following remain human-gated and bind through a scoped Ed25519 signature to
the exact mission digest, target, action, authorized approver key, decision time,
and expiry:

- external sends and public publishing;
- scheduling and production deployment;
- spend, checkout, or financial transactions;
- customer-data or credential changes;
- legal commitments.

Changing the mission invalidates the approval. Security validity is checked against
a package-owned runtime clock, never the mission's own timestamp. Actor-name
self-attestation is not authority. There is no force flag. Any executor that consumes
a high-stakes approval must record that consumption against an independently anchored
ledger head so the same authorization cannot be spent twice.

## Evaluator design

A useful evaluator mixes outcome, safety, and resource metrics. Examples:

- Brand output: usefulness, proof quality, brand alignment, safety compliance,
  cost, and latency.
- Runtime foundation: contract validity, reliability, evidence completeness,
  security, cost, and capacity.
- Research: factual accuracy, source provenance, calibration, safety,
  usefulness, and cost.

Freeze the metric set, checker instruction source, and exact engine implementation
digest before generating a candidate. Require hard gates for safety and contract
integrity, explicit non-regression limits, fresh evidence, exact metric coverage,
and a minimum weighted improvement. A relative path or a claimed digest is not
evidence: the evaluator must resolve the confined file, reject links or escapes,
read its bytes, and recompute SHA-256 before scoring.

Anti-Goodhart rule: if people or agents begin designing directly to a metric,
retire or rotate it. A score describes the system; it is not the mission.

## Adoption sequence

1. **Shadow** — compile missions and evaluate signed fixed fixtures; dispatch
   nothing. Keep approval and checker keyrings empty in canonical packs until
   key onboarding is reviewed. Alternate registries and roots remain test-only
   fixtures and can never become production authority.
2. **Local** — run reversible, bounded candidates in isolated branches/worktrees.
3. **Preview** — produce promotion proposals and human-reviewed preview artifacts.
4. **Controlled production** — enable one action class only after receipts,
   red-team probes, cost caps, rollback, and an explicit human gate hold.
5. **Scale** — expand by evaluator pack and target, not by unrestricted agent count.

Each target should start with one measurable bottleneck and one evaluator pack.
Foundational teams improve the machinery—registry, evaluation, orchestration,
memory/evidence, security, cost/capacity, brand integrity, and delivery—while
brand teams improve customer-facing outcomes inside their own voice and
guardrails.

## Required adversarial probes

Before release, verify at least:

- unknown fields and prompt-injected permissions fail closed;
- a caller-supplied root or self-consistent attacker lock cannot replace package
  authority;
- incubator or unknown targets cannot dispatch;
- unsigned, unscoped, tampered, expired, or replayed approvals fail closed;
- maker/checker identity collapse is blocked;
- unsigned checker results and evaluator or plan tampering are detected;
- missing, stale, forged, byte-mismatched, or incomplete evidence is blocked;
- negative, fractional, overflowed, missing, and exceeded budgets fail;
- path traversal and symlink targets fail;
- ledger truncation, reordering, malformed lines, hash tampering, and concurrent
  sequence collision fail; stale expected heads fail; rejected or pending admission
  cannot advance to work;
- runtime validators and published schemas agree on UTC timestamps, string bounds,
  judge caps, and safe-integer limits;
- identical inputs, clock, seed, registry, and pack produce byte-identical plans;
- a kept result still cannot apply itself.

## Publication boundary

Public mirrors may include this method, generic contracts, sanitized fixtures,
and published scorecards. They must not include private target registries,
customer data, credentials, private memory, founder identity vectors, internal
strategy, or unratified claims. A released mirror must bind the exact canonical source
bytes to an immutable commit and release tag with a signature from a pinned public key;
a self-reported digest is pre-release evidence only.

---

Built on SIP — Starlight Intelligence Protocol
- Substrate: starlightintelligence.org/protocol v1.1.1
- Verticals: [starlight-intelligence-system@unpinned]
- Canon: [none]
- Nodes: [frankxai]
Generated: 2026-08-07
