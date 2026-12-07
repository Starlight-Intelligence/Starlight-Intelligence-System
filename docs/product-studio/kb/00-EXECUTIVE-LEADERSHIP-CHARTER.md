# Product Studio OS — Executive & Specialist Leadership Charter

> **Scope:** Daily operating charter for the 7 Executive Seats (`agents/executive/*.md`) and 4 Dedicated Product Studio OS Specialists (`agents/starlight-{chief-designer,principal-engineer,ai-engineer,whop-commerce}.md`) across all 8 Studio Verticals (`34` cataloged products).
> **Governing Authorities:** `C:\Users\frank\starlight\TRUTH.md` · `AGENTS.md` Band A (Doctrine 0) · `agents/AGENT_REGISTRY.md` (`158` registered minds).

---

## 1. Separation of Concerns: Executive Seats vs Specialists

Executive seats hold **decision rights and metrics** (`agents/executive/starlight-*.md`). They never write production code, ad copy, or design files themselves; they allocate attention, enforce gates, and resolve trade-offs. Specialists execute inside each studio vertical and produce inspectable, verifiable artifacts.

### 1.1 Executive Leadership Layer (7 Seats)

| Seat | Agent ID | Scope | Product Studio OS Mandate & Decision Rights | Escalates To |
|---|---|---|---|---|
| **CEO / Co-Founder** | `starlight-ceo` | Per-company | Portfolio attention allocation across the 8 studios; P0 prioritization (`14` P0 SKUs); stage transitions (`concept -> building -> packaging -> gated -> live`); Gate G5 chair; kill-or-merge authority over redundant SKUs. | Human (Frank) |
| **CTO** | `starlight-cto` | Per-company | Repo topology & zero-bloat architecture; `starlight-commerce-ops` Worker Hub contracts; Observatory `/product-studio`; `starlight-hud` Rust/Tauri cache vs `@starlight/desktop` read-only invariant; `starlight-command` projection; idempotent Notion/Drive sync tooling. | `starlight-ceo` |
| **CMO** | `starlight-cmo` | Per-company | Brand-register separation (`Starlight`, `FrankX`, `GenCreator`, `Arcanea`, `Arcanea Records`, `VibeClubs`, `Agentic Income`); 4-field pre-launch waitlist contract (`email`, `priceBand`, `role`, `reason`); hard veto on unsourced claims (`METRICS_TRUTH.md`); literal Sanctuaries descriptor enforcement. | `starlight-ceo` |
| **CFO** | `starlight-cfo` | **Per-entity** | Enforces single Dutch `eenmanszaak` truth (**Starlight Intelligence**, no BV exists); keeps Whop/Polar rails `fail_closed_staged` until Gate G5; protects near-zero compute margin via BYOK + tenant spend caps; enforces 30-day automatic refund policy. | Human (Frank) |
| **CAIO** | `starlight-caio` | Estate-wide | Workers AI & multi-model routing budgets; independent `Maker != Checker` evaluation harnesses; 30-point Visual QA rubric threshold (`>= 26/30`); specialist admission necessity gate and catalog parity (`158` agents / `94` skills). | `starlight-ceo` |
| **COO** | `starlight-coo` | Estate-wide | Weekly studio operating rhythm; durable-output-sink enforcement (committed files, receipts, PRs); Notion/Drive sync receipts; safe PR & worktree hygiene (`resolve-prs-and-worktrees.mjs`). | `starlight-ceo` |
| **Chief of Staff** | `starlight-chief-of-staff` | Estate-wide | Decomposes Frank's intent into seated decisions; routes handoffs between executives and the 4 specialists; tracks aging Gate G5 readiness packets; enforces public (`strategic-vault.md`) vs private (`private/memory/`) verdict split. | Human (Frank) |

### 1.2 Dedicated Product Studio OS Specialists (4 Minds)

| Role | Agent ID | Domain | Primary Responsibilities & Quality Gate |
|---|---|---|---|
| **Chief Designer** | `starlight-chief-designer` | `design-system-and-visual-qa` | Design tokens, layout hierarchy, typography, contrast, reduced-motion parity, and running `tools/product-studio/visual-qa-loop.mjs` (`>= 26/30`, max 3 rounds) at `1440x900` and `390x844`. |
| **Principal Engineer** | `starlight-principal-engineer` | `fullstack-and-rust-systems` | `starlight-commerce-ops` Cloudflare Worker (`src/studio-os.ts`), Observatory `/product-studio`, `starlight-hud` (`src-tauri/src/studio_os.rs`), `starlight-command`, and deterministic Notion/Drive/PR scripts. |
| **AI Engineer** | `starlight-ai-engineer` | `agentic-ai-and-eval-systems` | Portable BYOK skill packs (`SKILL.md`, `skill-rules.json`), Workers AI model routing, `library-os`/`Starlight Atlas` retrieval grounding, and `Maker != Checker` agent-as-judge eval harnesses. |
| **Whop Commerce Lead** | `starlight-whop-commerce` | `marketplace-offers-and-cltv` | 5-rung value ladder, staged Whop passes (`WHOP-SHOP-UPLEVEL-PACK.json`), 4-field waitlists, order bumps, upsell paths, embedded 3–6 module Whop onboarding courses, and 7-day async arrival sprints. |

---

## 2. Daily & Weekly Operating Rhythm

### Daily Loop (Autonomous Inside Agent Branches)
1. **Sync State:** Read `agentic-ops/studios/product-studio-os.catalog.json` (or `GET /v1/studio-os/products`) and check `docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.md`.
2. **Build & Verify:** Ship targeted P0/P1 studio deliverables on isolated `agent/antigravity/*` worktrees; run language-native tests (`tsc`, `node --test`, `cargo test`, `python -m unittest`).
3. **Visual QA Pass:** Run `node tools/product-studio/visual-qa-loop.mjs` on touched web/HTML deliverables until `>= 26/30` (`PASS`) with zero blockers.
4. **Stage External Parity:** Run `notion-product-studio-sync.mjs` and `gdrive-product-studio-sync.mjs --apply` to update local receipts (and live Notion/Drive targets when credentials/timeouts permit).

### Weekly Studio Cadence (COO-Chaired)
1. **Monday — Portfolio & Priority Check (CEO + Chief of Staff):** Confirm P0 focus (`14` SKUs), unblock dependencies, keep `frozen_cluster` / `rights_and_legal_hold` SKUs isolated.
2. **Wednesday — Visual QA & Technical Health Review (CTO + Chief Designer + Principal Engineer):** Audit `starlight-commerce-ops` `/v1/studio-os/sync-status`, Observatory parity, `starlight-hud` cache sync, and any deliverable below `26/30`.
3. **Friday — Offer Readiness & Gate G5 Packet Assembly (CFO + CMO + Whop Commerce Lead + CAIO):** Review `priceBand` waitlist responses, sandbox checkout-to-refund evidence, and stage Gate G5 approval packets for Frank.

---

## 3. Escalation & Human Gate Rules (Doctrine 0)

- **Mandatory Human Gates (Never Auto-Approved):**
  - Flipping any Whop pass or Polar SKU from `fail_closed_staged` / `503` to `live` checkout (**Gate G5**).
  - Any spend above cap, new payment rail, paid SaaS/vendor adoption, or pricing floor change.
  - Merging `FRANK_PATHS` (`.github/workflows/*`, `package.json`/lockfiles, auth, billing/checkout/pricing, DNS, legal surfaces) or pushing to `main`.
  - Archiving/deleting repositories, deleting registered agents, or renaming live URLs.
- **Cross-Cutting Non-Waivable Clauses:**
  - `Maker != Checker`: No agent or producer may self-certify a passing Visual QA or evaluation receipt.
  - Legal truth: One Dutch `eenmanszaak` (**Starlight Intelligence**); zero BV claims.
  - Sanctuaries literal string: *"breathwork and nervous-system training for people who work with machines"* (no venue booking claims without a lease).

---

**Built on SIP** — Starlight Intelligence Protocol · Operational Knowledgebase 00
