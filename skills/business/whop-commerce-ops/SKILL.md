---
name: whop-commerce-ops
description: Daily Whop and Polar commerce operations workflow connecting Starlight-Intelligence-System to agentic-ops/commerce/whop/OPERATIONS-PLAYBOOK.md. Covers read-only whop.mjs check, status, and digest runs, stagedOffers partitioning, EU DFA compliance, 5-layer package checks, and Doctrine 0 founder packets. Use when operating Whop listings or staging commerce updates.
domain: business
version: 2026-12-07
status: stable
activation_rule_id: business-whop-commerce-ops
---
# Whop & Polar Commerce Operations

> "Read-only telemetry first, clean catalog parity second, Doctrine 0 founder gates always."

**Built on SIP** — Starlight Intelligence Protocol v1.1.1.

## When This Skill Activates

- **Keywords / phrases:** whop ops, whop catalog, whop digest, whop status, whop sync, polar checklist, staged offers, founder execution packet, biz_z6Vu6Low2CeQNE, biz_zBJW7XZcqYTJzU, biz_vskEhHpTJjvSnL.
- **Agents:** `starlight-whop-commerce`, `starlight-ceo`, `starlight-cmo`, `starlight-cfo`.
- **Intents:** whop-operations, catalog-parity, waitlist-digest, doctrine-0-commerce-gate.

## Canonical Playbook & Tooling

- **Playbook SSOT:** `frankxai/agentic-ops/commerce/whop/OPERATIONS-PLAYBOOK.md`
- **Catalog & Copy:** `agentic-ops/commerce/whop/catalog.json`, `agentic-ops/commerce/whop/copy/*.md`
- **CLI & Tests:** `agentic-ops/commerce/whop/whop.mjs`, `whop.ps1`, `lib.mjs`, `lib.test.mjs`
- **Credential Path:** Windows DPAPI-protected `~/.starlight/whop-api.key` (scoped to `biz_z6Vu6Low2CeQNE` only; never read raw key bytes or print `$env:WHOP_API_KEY`).

## Procedure

### 1. Offline Schema & Compliance Check
Run in `agentic-ops`:
```powershell
node commerce/whop/whop.mjs check
node --test commerce/whop/lib.test.mjs
python registry/scripts/validate_registry.py
```
Verify:
- `offers[]` carry valid `biz_*`, `prod_*`, unique `plan_*`, `title <= 80`, `headline <= 80`, `description <= 1500`, zero em dashes (`—`) or double hyphens (`--`).
- Unminted offers (such as `$67 Agentic Income Operating Desk v4.2` awaiting a live Whop `prod_*`) live in `stagedOffers[]` so live API calls never crash on missing IDs.
- Zero fake strikethrough price anchors, zero evergreen timers, zero BV claims, and zero current-Oracle claims.

### 2. Read-Only Live Status & Waitlist Digest
When DPAPI key is present on Windows:
```powershell
pwsh commerce/whop/whop.ps1 status
pwsh commerce/whop/whop.ps1 digest --json
```
- Record drifting fields (`exit 3` on `status`) and unmapped `plan_*` variants (`exit 3` on `digest`) without mutating live listings.

### 3. Storefront Ladder & Polar Parity
- **Starlight Intelligence (`biz_z6Vu6Low2CeQNE`):** Maintain 5-offer ladder (`prod_p0tpZdYKv8vDq` free front door -> `prod_4ss52kS9Mk1CC` $49 founding -> `prod_Xzg5IvOAju1yj` €149 -> `prod_kjgVYils6QRCX` €349 -> `prod_CT1PWxHaPPtCN` Managed Team), relocating `prod_9sNmgyizULCjX` out to `biz_zBJW7XZcqYTJzU`.
- **Agentic Income (`biz_zBJW7XZcqYTJzU`):** Stage `$67` v4.2 Operating Desk replacing the `$97 / $121.25 Save 20%` placeholder.
- **GenCreator (`biz_vskEhHpTJjvSnL`):** Stage clean copy (no Oracle claims) and duplicate `prod_h6wjSPHmVzlwd` cleanup for Frank's Whop MCP/dashboard execution (`whop-api.key` returns `403 access_pass:update` on this account).
- **Polar & Tab Hygiene:** Keep Polar launch checklist synced and stage disabling empty Chat/Forums/Livestreaming tabs until 25+ buyers.

### 4. Emit Founder Gate Packet & Log Vault
Write pending live actions (visibility flips, `sync --apply`, pricing, Polar SKUs, tax/payout verification) into the Founder Execution Packet and log daily status in `memory/vaults/operational-vault.md`.

## Boundaries

- Never execute `whop.ps1 sync --apply`, flip `hidden -> visible`, modify live pricing/plans, or touch payouts/tax settings without explicit human execution.
- Never expose or log `~/.starlight/whop-api.key`.

## Done Condition

`whop.mjs check`, `lib.test.mjs`, and `validate_registry.py` pass exit 0; read-only `status`/`digest` findings and pending founder gates are logged with exact product/plan IDs in `operational-vault.md` and the Founder Execution Packet.
