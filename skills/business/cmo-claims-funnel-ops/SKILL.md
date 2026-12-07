---
name: cmo-claims-funnel-ops
description: Daily CMO workflow for EU Digital Fairness Act compliance, entity and career truth checks, Metrics Truth Rule enforcement, anti-slop audits, and GitHub-to-Whop front-door funnel routing. Use when auditing product copy, landing pages, README funnels, or public claims.
domain: business
version: 2026-12-07
status: stable
activation_rule_id: business-cmo-claims-funnel-ops
---
# CMO Claims Guard & Funnel Operations

> "Proof before persuasion. Zero fake anchors, zero invented numbers, clean routes from open skills into the free front door."

**Built on SIP** — Starlight Intelligence Protocol v1.1.1.

## When This Skill Activates

- **Keywords / phrases:** claims guard, eu dfa, digital fairness act, strikethrough anchor, metrics truth, funnel routing, skills add, copy audit, brand register.
- **Agents:** `starlight-cmo`, `starlight-social-strategist`, `starlight-social-sentinel`, `starlight-social-factcheck`, `starlight-whop-commerce`.
- **Intents:** compliance-audit, copy-review, funnel-routing, claims-verification.

## Procedure

### 1. EU Digital Fairness Act & FTC 16 CFR Part 255 Audit
Inspect all modified storefront copy, `catalog.json`, `copy/*.md`, and web offer pages:
- **Reject** fake strikethrough price anchors (e.g., `$97` / `$121.25 Save 20%`).
- **Reject** evergreen or resetting countdown timers.
- **Reject** fabricated buyer counts, unverified testimonials, or income guarantees.
- **Allow** dated founding windows (explicit ISO end dates) and factual refund terms (e.g., 30-day refund on one-time digital editions via MoR).

### 2. Entity & Career Truth Check (`TRUTH.md`)
- Public operator name is **Starlight Intelligence** (single Dutch *eenmanszaak* with trade names *Starlight Intelligence*, *Arcanea*, *FrankX*, *GenCreator*, *Arcanea Records*, *VibeClubs*). Reject any "BV" claim (*Starlight Holding BV*, *Arcanea BV*, *FrankX Operations BV*).
- Frank left Oracle in June 2026. Reject any current-role "Oracle AI CoE Architect" or "at Oracle" claim.

### 3. Metrics Truth & Brand Register Check
1. Cross-check every quantitative claim against `metrics/current.json` and `metrics/METRICS_TRUTH.md` (dated verification + explicit ownership verb).
2. Keep Starlight (`sis`), FrankX, GenCreator, and Arcanea registers separate. Keep public labels in sentence case with zero generated-prestige filler.

### 4. GitHub-to-Whop Front-Door Funnel Check
- Verify `claude-skills-library` and `awesome-motion-design-agent-skills` route `npx skills add` / `skills.sh` discovery users cleanly to the free Whop Starlight Intelligence front door (`AI Builder Atlas & Eval Starter`, `prod_p0tpZdYKv8vDq`).
- Confirm `frankx.ai` `/products`, `/shop`, and waitlist intents align with staged Whop/Polar SKUs.

## Boundaries

- Never publish social posts, send emails, flip Whop/site visibility, or rename live URLs autonomously.
- Never soften a compliance failure to meet a launch window; fail closed and log the exact offending string and file path.

## Done Condition

Repo claims/compliance checks (`commerce/whop/lib.test.mjs`, `claims:audit:strict`, `ai-slop:audit:strict` where present) exit 0 with zero EU DFA, BV, current-Oracle, or unsourced metric violations.
