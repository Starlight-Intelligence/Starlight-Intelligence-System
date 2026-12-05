# Upstream Skill Absorption & Estate Integration Map (2026-12-04)

> **Principle:** *Port the pattern, not the prose.* Watching lives in [`context/empire/upstreams.json`](../../context/empire/upstreams.json). License-cleared absorption lives in `frankxai/claude-skills-library/absorbed/` via its 4-gate `absorb.mjs` verifier.

---

## 1. Upstream Intake Audit (2026-12-04)

| Repository | SPDX License | Pinned Commit SHA | Decision | Reason |
|---|---|---|---|---|
| `ComposioHQ/agent-orchestrator` | `Apache-2.0` | `94437220ea1ac27a4d9163da99ee8d00a4d8b624` | **Absorbed (2 skills + runtime)** | Per-task worktrees, single-root state containment, lane board, CI/review reaction loop |
| `omnigent-ai/omnigent` | `Apache-2.0` | `4614ea9c54cd3ad80642c8437ad4272455077616` | **Absorbed (2 skills)** | Harness-agnostic meta-policy, capability catalog, blast-radius-proportional verification |
| `obra/superpowers` | `MIT` | `22f0b463e7a5e579904dd6211a520321035526f7` | **Absorbed (4 skills + runtime)** | Two-stage spec-then-quality review, 4-phase root-cause debugging, anti-sycophancy review reception, branch landing protocol |
| `pbakaus/impeccable` | `Apache-2.0` | `63469aab280ac4e0829ef97f85f7a224c85569ca` | **Absorbed (2 skills)** | Design steering moves (`critique`/`audit`/`polish`/`harden`), brief-wins rule, P0–P3 AI-slop checklist |
| `YeQing17-2026/OmniAgent` | `NOASSERTION` | `12b98c520959eff88a6cfa3dd233497084360ab0` | **Refused (Gate 1)** | Unverified / `NOASSERTION` license; refused for absorption under `ABSORPTION.md` |
| `anthropics/skills` | `NONE` (repo root) | `6e83444ffacecd38b93d1be8381967de84a427f6` | **Refused (Gate 1)** | No permissive repo-level SPDX license; individual licensed items already carry dedicated notices |
| `vercel-labs/agent-skills` | `NONE` (repo root) | `5a37a6329fbad3666c3207392a6a7c0110e92efb` | **Refused (Gate 1)** | No repo-level SPDX license detected via GitHub API |

---

## 2. Where & How Each Layer Lands Across Our Repos

| Estate Layer | Target Repository / Path | What Lands There | Governance Boundary |
|---|---|---|---|
| **Canonical Absorbed Skills** | `frankxai/claude-skills-library/absorbed/` (`harness/*`, `design/*`) | 10 re-expressed `SKILL.md` skills + `PROVENANCE.json` + `ABSORBED.md` + `THIRD_PARTY_NOTICES.md` | Enforced by `scripts/absorb.mjs` (License, Provenance, <85% Jaccard Distinctness, SIP + `validate_skills.py`) |
| **Upstream Watch Registry** | `Starlight-Intelligence-System/context/empire/upstreams.json` | Updated `omnigent` + added `agent-orchestrator`, `superpowers`, `impeccable` as `reference_harness` (`lab`) | Validated by `node scripts/validate-upstreams.mjs` |
| **Executable Overnight Runtime** | `~/.agent-harness/scripts/opencode-overnight-orchestrator.mjs` | Bounded CI/gate retry reaction loop (cap 2), two-stage spec+quality verifier prompt, and 4-lane session status board | Respects `capacity.mjs` (`HOLD` < 4 GiB, `BOUNDED` = 1, `ALLOW` <= 2) & `agent/*` branch lock |
| **Zero-Bloat Harness Routers** | `~/.claude/skills/absorbed-powerhouse-skills/SKILL.md` & `agentic-creator-os/.claude/skills/absorbed-powerhouse-skills/SKILL.md` | Thin on-demand index to all 18 absorbed skills without inflating Turn-0 token budgets or duplicating into `~/.config/opencode/skills/` | Checked by `skill-estate.ps1 -Mode scan` (`runtimeDupes = 0`) |
| **Executable Design Gate** | `starlight-design-intelligence/scripts/validate-commercial-readiness.mjs` | Deterministic P0–P3 product-surface & AI-slop enforcement paired with `design/ui-slop-audit` | Run via `npm run validate:commercial` |

---

## 3. One-Chair Governance Guardrail

Per `harness/agent-harness-construction`, external orchestrators (`ComposioHQ/agent-orchestrator`, `omnigent-ai/omnigent`, `ruvnet/ruflo`, `OpenClaw`) are **never** installed as competing coordinators over Starlight. Their distinguishing operational mechanics are distilled into portable skills and executed inside Starlight's own capacity-gated, draft-PR-only runtime.

---

*Built on the sovereign substrate of the Starlight Intelligence Protocol (SIP v1.1.1)*
