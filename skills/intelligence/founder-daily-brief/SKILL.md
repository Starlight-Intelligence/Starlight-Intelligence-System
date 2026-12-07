---
name: founder-daily-brief
description: Compile the daily and weekly founder decision brief across Starlight Intelligence, Agentic Income, GenCreator, FrankX, and Arcanea. Surfaces stage-gate velocity, cross-company attention allocation, and Doctrine 0 founder approval packets. Use when running morning CEO reviews or weekly estate planning.
domain: intelligence
version: 2026-12-07
status: stable
activation_rule_id: intelligence-founder-daily-brief
---
# Founder Daily Brief

> "Decisions, not noise. One ranked agenda with verified evidence and every irreversible switch isolated for Frank."

**Built on SIP** — Starlight Intelligence Protocol v1.1.1.

## When This Skill Activates

- **Keywords / phrases:** daily brief, founder brief, ceo review, decision brief, weekly priority, scale or kill, founder packet, attention allocation.
- **Agents:** `starlight-ceo`, `starlight-chief-of-staff`, `starlight-navigator`, `starlight-prime`.
- **Intents:** founder-decision-support, daily-operating-cadence, portfolio-allocation.

## Procedure

### 1. Gather Grounded Signals
Read the canonical state before synthesizing:
- `memory/vaults/strategic-vault.md` and `memory/vaults/operational-vault.md`
- `agentic-ops-hub/ops/OPS-LEDGER.md` and latest `agentic-ops-hub/ops/sessions/YYYY-MM-DD.md`
- `agentic-ops/commerce/whop/OPERATIONS-PLAYBOOK.md` and latest read-only `whop.mjs digest` output
- Active PR and CI summary from `starlight-cto` and compliance status from `starlight-cmo`

### 2. Audit Attention & Stage Velocity
1. Measure committed work (commits, open PRs, active worktrees) per brand against declared priorities (`Starlight Intelligence`, `Agentic Income`, `GenCreator`, `FrankX`, `Arcanea`).
2. Flag any company stuck in `incubating` or `alpha` without a ship receipt or any parallel initiative competing for the same founder week.
3. Recommend one primary focus block and up to two hold/kill candidates.

### 3. Separate Tasks from Doctrine 0 Decisions
- Route reversible build, test, or staging tasks back to specialist owners (`starlight-cto`, `starlight-cmo`, `starlight-chief-designer`, `starlight-whop-commerce`).
- Escalate only irreversible or money-gated decisions to Frank in a **Founder Execution Packet**:
  - Live pricing, payouts, tax/KYC, or Polar/Whop paid SKU creation
  - Whop storefront visibility flips (`hidden -> visible`) or `whop.ps1 sync --apply`
  - `FRANK_PATHS` merges, `enforce_admins: true` PRs, DNS changes, or external sends

### 4. Emit Brief & Persist
- Output a concise 3-part brief: (1) Top 3 Decisions Today with exact SHAs/IDs, (2) Blocked / Waiting on CI or Cross-Harness Review, (3) Verified Shipped Yesterday.
- Record durable strategic decisions and rationale in `memory/vaults/strategic-vault.md`.

## Boundaries

- Never approve spend, visibility flips, repo deletions, or external sends autonomously.
- Never fabricate revenue figures, buyer counts, or unverified test passes.
- Do not write implementation code or marketing copy inside the CEO brief; delegate to specialists.

## Done Condition

Brief cites verified git SHAs, `OPS-LEDGER.md`, or read-only `whop.mjs` outputs; every Doctrine 0 action carries an exact 1-click command or dashboard step; and `strategic-vault.md` is updated when a strategic priority shifts.
