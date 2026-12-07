# Product Studio OS — Funnels, Whop, Polar & CLTV Architecture

> **Canonical Specs:** `C:\Users\frank\starlight\repos\agentic-ops\studios\offers\FUNNEL-AND-CLTV-ARCHITECTURE.md` · `WHOP-SHOP-UPLEVEL-PACK.json` · `WHOP-SHOP-UPLEVEL-PACK.md`
> **Legal Entity:** **Starlight Intelligence** (single Dutch `eenmanszaak`, KvK registered — **no BV exists**).
> **Commerce State:** **Fail-closed staged** (`fail_closed_staged` / Polar `503 checkout_unconfigured`) until Human Gate **G5** passes.

---

## 1. The 5-Rung Value & CLTV Ladder

| Rung | Tier | Price Posture | What Buyers Receive | Marginal Compute / Support Cost |
|---|---|---|---|---|
| **Rung 0** | **Free OSS Kernel & Proof** | `€0` (`free_oss`) | `Starlight Kernel`, `ACOS` hooks, `Starlight Atlas` (`/atlas`), `Library of Arcanea`, Chapter 1 EPUBs, 5-track audio samplers, preflight checklists | `€0` (GitHub / static / R2) |
| **Rung 1** | **Demand Capture Waitlist** | `waitlist_price_discovery` | Role-tailored waitlist confirmation + free starter packet using the 4-field contract (`email`, `priceBand`, `role`, `reason`) | `€0` |
| **Rung 2** | **DIY Kits, Books & Mini-Courses** | `€19 – €199` hypothesis (`staged_offer`) | Single-studio kits (`€27–€99`: Field Guide, Launch OS, Sanctum, Vibe OS, World Seed, 4-Book Anthology) & flagship playbooks (`€149–€199`: Multi-Agent Ops, GenCreator OS, AI Architect Academy) | `€0` compute (BYOK); ~5.3–6.5% processor fee |
| **Rung 3** | **All-Access Operator Pass** | `€349` hypothesis (`staged_offer`) | Cross-studio unlock across Digital Products, Publishing House, Mini-Courses, InfoGenius Style Packs, and Starlight HUD Pro | `€0` compute (BYOK) |
| **Rung 4** | **Done-For-You Isolated Tenant** | `application_only` | Managed agent teams on customer-funded isolated Cloudflare Workers for Platforms tenant with hard spend caps + Kernel receipts (plus max 3 Founder Collaborator Circle seats) | Tenant-paid compute + hard spend cap |

---

## 2. Waitlist Price-Band Discovery & Claim Discipline

- Every pre-launch SKU (`stage: concept | building | packaging | gated` without Gate G5 PASS) routes traffic to its `waitlist_url` capturing strictly:
  1. `email`
  2. `priceBand` (willingness-to-pay signal before pricing locks)
  3. `role` (persona segmentation for onboarding & upsell routing)
  4. `reason` (job-to-be-done language fed back into copy and deliverables)
- **Zero fabricated metrics (`TRUTH.md` / `METRICS_TRUTH.md`):** Never display invented waitlist totals, fake scarcity timers, or placeholder purchase counters.
- **Excluded / Gated Boundaries:**
  - `product_cecilia` (`cecilia.chat`) is third-party hosted for Ana Cecilia Cancino and excluded from Starlight commercial upsell funnels.
  - `product_ocean_intelligence` (`frozen_cluster`), `product_anime_legends` (`expansion_lane_rights_gated`), and `product_unique_collector_artifact` (`rights_and_legal_hold`) remain waitlist/charter-only with zero checkout or upsell pushes.

---

## 3. Whop Storefronts, Order Bumps & Polar Parity

**Polar** (`POLAR_ACCESS_TOKEN`, `POLAR_SUCCESS_URL`, `POLAR_PRODUCT_ID_<PRODUCT>`, `CHECKOUT_RELEASE == POLAR_SERVER`) is the primary owned-store digital-goods checkout rail and stays **fail-closed (`503 checkout_unconfigured`)** until Gate G5. **Stripe remains frozen** pending subscription bundle readiness.

**Whop** (`WHOP-SHOP-UPLEVEL-PACK.json`) stages **5 multi-studio storefronts** (`checkout_state: "fail_closed_staged"`) mapped 1:1 to canonical catalog SKU IDs:

1. **Digital Products (`whop-digital-products` — `gencreator.ai`):**
   - `Creator Launch OS Pro Pass` (`€49` + `+€29` Prompt Pack bump -> `GenCreator OS €149`)
   - `Agentic Income Builder Pass` (`€67` + `+€29` Workflow Scripts bump -> `Multi-Agent Ops €199`)
   - `GenCreator OS Pass` (`€149` + `+€39` Storefront Bundle bump -> `All-Access €349`)
2. **Mini-Courses & Courses (`whop-mini-courses-and-courses` — `aiarchitectacademy.com`):**
   - `7-Day AI Momentum Pass` (`€27` + `+€29` Starter Checklist bump -> `AI Architect Academy €199`)
   - `AI Music Academy Studio Pass` (`€79` + `+€29` Vibe OS Signature Pack bump -> `Music Producer OS €69`)
   - `AI Architect Academy Pro Cohort Pass` (`€199` + `+€49` Field Guide Pro bump -> `All-Access €349`)
3. **Publishing House (`whop-publishing-house` — `frankx.ai`):**
   - `FrankX 4-Book Anthology + Audio Companion` (`€49` + `+€49` AuthorOS Pipeline bump -> `AuthorOS €99`)
   - `Agentic Architecture Pro Pack` (`€79` + `+€49` Multi-Agent Ops Templates bump -> `AI Architect Academy €199`)
   - `AuthorOS Publisher Pass` (`€99` + `+€29` 4-Book Anthology bump -> `All-Access €349`)
4. **Arcanea Records (`whop-arcanea-records` — `arcanea.ai` / `vibeclubs.ai`):**
   - `Arcanea Records Collector & Creator Vault` (`€29` + `+€29` AI Music Academy Playbook bump -> `Music Producer OS €69`)
   - `VibeClubs Member Pass` (`€29/mo` + `+€19` Vibe OS Signature Journal bump -> `Collector Vault €79`)
   - `Music Producer OS Studio Pass` (`€69` + `+€29` Vibe Sound Kit bump -> `AI Music Academy €79`)
5. **Software & Agent Platforms (`whop-software-and-agent-platforms` — `starlightintelligence.ai`):**
   - `Second Brain OS + Starlight HUD Pro Pass` (`€49` + `+€29` Library OS Indexer bump -> `Multi-Agent Ops €199`)
   - `Multi-Agent Ops & SIS Operator Pass` (`€199` + `+€150` All-Access upgrade bump -> `All-Access €349`)
   - `Starlight All-Access Operator Pass` (`€349` -> Application-only `Done-For-You Isolated Tenant`)

---

## 4. BYOK Self-Service, Async Adoption & 30-Day Refund Guardrail

- **BYOK Local Runtime:** Software and AI packs run on the buyer's machine (Claude Code, Codex, Cursor, Gemini CLI, OpenCode) using the buyer's own API keys.
- **Zero 1:1 Support Queue:** All passes ship with:
  1. Checksummed deliverable download + 1-page `START-HERE.md` quickstart (`< 15 minutes` to first run).
  2. Embedded Whop Onboarding Mini-Course (3–6 short async modules, `< 7 minutes` each).
  3. **Async 7-Day Arrival Sprint** inside studio community spaces (`gencreator.community`, `aiarchitect.community`, `vibeclubs.ai`, `arcanean.org`, `starlightintelligence.org`) + **bi-weekly recorded office-hours teardowns** that feed UX fixes back into docs.
- **Automatic 30-Day Refund Guarantee:** Every storefront and Whop pass states an automatic **30-day no-questions refund + automatic duplicate-charge reversal**.

---

## 5. Gate G5 Activation Checklist (Mandatory Before Live Flip)

1. Recorded `priceBand`, `role`, and `reason` waitlist demand signal for the SKU.
2. Independent Visual QA receipt `>= 26/30` (`PASS`, zero blockers) on storefront and offer pages.
3. `WHOP_API_KEY` / `POLAR_ACCESS_TOKEN` and webhook secrets provisioned strictly via environment secrets (never committed).
4. Sandbox end-to-end receipt proving `checkout -> webhook -> entitlement -> artifact delivery -> 30-day refund revocation`.
5. Explicit written approval from Frank Riemer (`Starlight Intelligence`, eenmanszaak).

---

**Built on SIP** — Starlight Intelligence Protocol · Operational Knowledgebase 02
