---
name: cto-engineering-workflow
description: Daily AI engineering and PR-gate operating workflow across active Starlight and FrankX repositories. Enforces lane claims, isolated worktrees, exact-SHA cross-harness verification via pr-gate.mjs, build and test gates, and FRANK_PATHS escalation. Use when triaging PRs, auditing worktrees, or verifying release readiness.
domain: orchestration
version: 2026-12-07
status: stable
activation_rule_id: orchestration-cto-engineering-workflow
---
# CTO Daily Engineering & PR-Gate Workflow

> "One agent per lane, exact-SHA verification, zero force-merges, zero leaked secrets."

**Built on SIP** — Starlight Intelligence Protocol v1.1.1.

## When This Skill Activates

- **Keywords / phrases:** pr triage, pr gate, worktree hygiene, cto workflow, build check, frank paths, enforce admins, exact sha review, verify lane.
- **Agents:** `starlight-cto`, `starlight-architect`, `starlight-sentinel`, `starlight-steward`.
- **Intents:** engineering-ops, pr-verification, worktree-hygiene, release-gating.

## Procedure

### 1. Lane & Worktree Hygiene
1. Run `node C:/Users/frank/starlight/tools/lane.mjs list` and `git worktree list` across active repos (`product-plans`, `agenticincome`, `agentic-ops`, `frankx.ai-vercel-website`, `Starlight-Intelligence-System`, `agentic-commerce-template`, `agentic-ops-hub`).
2. Before writing in any checkout, run `node C:/Users/frank/starlight/tools/verify-lane.mjs <path>` and claim a scoped lane via `node C:/Users/frank/starlight/tools/lane.mjs claim`.
3. Never touch, revert, or sweep another harness's leased dirty checkout. Never push directly to `main` or into another harness's branch.

### 2. PR Triage & Exact-SHA Verification
1. Refresh open PRs (`gh pr list --state open --json number,headRefName,headRefOid,isDraft,mergeStateStatus`).
2. Classify each PR:
   - **Clean non-`FRANK_PATHS` ready PR** (`maker != checker`, `enforce_admins: false`, green CI): read full changed files at exact `headRefOid`, run repo build/tests, sign off via `node C:/Users/frank/starlight/tools/pr-gate.mjs signoff`, verify with `pr-gate.mjs verify`, and merge via `pr-gate.mjs merge`.
   - **`FRANK_PATHS`, `enforce_admins: true`, or same-harness PR**: never self-signoff, never impersonate another harness, and never force-merge (`--admin`). Request cross-harness review and emit an exact-SHA 1-click merge command in the Founder Execution Packet.
   - **Superseded / stale draft**: document close/harvest recommendation without deleting unmerged PR branches.

### 3. Repo Gate & Secret Verification
- Run each repo's canonical lint, type-check, unit/integration test, and build commands (for SIS: `npm run lint`, `npm run agents:harness-check`, `npm run upstreams:check`, `npm run mesh:check`, `validate-agentskills.mjs`, `validate-agents.mjs`, `npm run build`).
- Confirm zero secrets, `.env` payloads, or raw keys appear in staged diffs or reports.

### 4. Close & Record
- Release claimed lanes (`node C:/Users/frank/starlight/tools/lane.mjs release <id>`).
- Record verified SHAs, CI unblocks, and structural fixes in `memory/vaults/technical-vault.md`.

## Boundaries

- Never auto-merge `.github/workflows/*`, `package.json`/lockfiles, auth, billing/checkout/pricing, DNS, or legal surfaces.
- Never bypass failing required checks or run `git push --force` on shared branches.

## Done Condition

All touched branches pass repo lint/test/build gates, `pr-gate.mjs verify` status is recorded at the exact head SHA, active lanes are released cleanly, and `technical-vault.md` captures any new CI or architectural invariant.
