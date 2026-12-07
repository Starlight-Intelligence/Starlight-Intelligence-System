# Frontier Intelligence Operating System (4-Layer Architecture)

Status: Canonical operating architecture for Frank's editorial, newsletter, visual production, and n8n automation stack across `Starlight-Intelligence-System`, `frankx.ai`, `gencreator.ai`, `agenticincome.ai`, and `starlight-command-center`.

All external sends, social publishing, pricing changes, and production promotions remain human-gated under **Doctrine 0**.

---

## 1. Four-Layer Architecture

```mermaid
flowchart TD
  L1["Layer 1: Signal Intelligence (n8n #01 Harvester · Mon–Wed)"] -->|"Weekly Signal Brief JSON/MD"| L2["Layer 2: Visual Editorial Studios (frankx.ai /content-studio & /command-center)"]
  L2 -->|"Canonical 4-Beat MDX + 4-Gate Anti-Slop Check"| L3["Layer 3: Human-Gated n8n Composers (#02 Edition + #03 Anti-Slop Webhook + #04 Spoke Distributor)"]
  L3 -->|"Draft PR & Approval Packet"| Gate["Frank Human Review Gate (Doctrine 0)"]
  Gate -->|"Explicit Approval"| Dist["Layer 4: Resend Broadcast + 6-Spoke Archive + SIS Vault Receipt"]
```

### Layer 1 — Signal Intelligence (`01-frontier-signal-harvester.json`)
- **Inputs:** Official primary engineering feeds & release changelogs (Anthropic, OpenAI, Cloudflare Developers, Vercel, GitHub releases across `frankxai` / `Starlight-Intelligence`) plus live repo telemetry from `lib/plan/initiatives.ts` and `content/newsletters/issues/`.
- **Output:** One deduped **Weekly Signal Brief** ranked by builder impact (`What changed`, `Stack impact`, `Runnable artifact`). No invented statistics or scraped vanity counters.

### Layer 2 — Visual Editorial & Executive Studios (`frankx.ai`)
- **`/content-studio` (Frontier Editorial Workbench):** Obsidian atelier workspace (`#0a0a0b` canvas, `#ededed` ink, `#202020` hairlines, `#f34e3f` instrument accent) for composing the **4-Beat Friday Edition** (`01 The Horizon Cut`, `02 The Deep Idea`, `03 The Drop`, `04 Live Telemetry`), running the live **4-Gate Structural Anti-Slop Checker**, building **4-Tier Visual Briefs**, and previewing the **6-Spoke Distribution Map** — exporting canonical `.mdx` files matching `scripts/newsletter/lib.mjs`.
- **`/command-center` (FrankX Executive Desk):** Private (`noindex, nofollow`) single-pane view of real on-disk newsletter issues (`issue-1..9`), `planInitiatives` backlog health, staged n8n blueprint inventory (`active: false`), and local daily rituals — replacing static placeholder mocks with repo-grounded state.
- **Mission Control Edge (`starlight-command-center`):** Federated operational view linking directly to `/newsletter`, `/content-studio`, and `/command-center` alongside the 4 human-gated n8n blueprints and `AA-005` locked webhook registry.

### Layer 3 — Human-Gated n8n Automation (`workflows/n8n/01..04-*.json`)
1. `01-frontier-signal-harvester.json` — Manual/weekly signal harvest -> deduped Weekly Signal Brief `{ status: 'draft', deliveryMode: 'draft-only', requiresHumanReview: true, brief }` staged in the workflow output; no GitHub issue is created and nothing is sent (`draft-only`, `active: false`).
2. `02-frontier-friday-edition-composer.json` — Manual brief -> 4-Beat MDX -> 4-Gate Anti-Slop Code Gate -> Draft PR (`draft-only`, `active: false`).
3. `03-editorial-anti-slop-gate.json` — Header-auth webhook (`STARLIGHT_EDITORIAL_GATE_AUTH`) running deterministic 4-Gate Structural Anti-Slop checks (`gate-only`, `active: false`).
4. `04-cross-brand-spoke-distributor.json` — Fail-closed `gateStatus === 'pass' && humanApproved === true && (status === 'staged' || status === 'sent')` check -> 6-spoke + social draft bundle (`draft-only`, `active: false`).

### Layer 4 — Multi-Spoke Ecosystem & Visual Asset Hierarchy

| Property | Publication | Primary Job | Cadence |
|---|---|---|---|
| `frankx.ai/newsletter` | **Frontier Intelligence** | Weekly flagship dispatch & horizon synthesis | Friday 11:00 CET (Free) |
| `frankx.ai/inner-circle` | **Frontier Lab** | Private operating room, skills, benchmarks | Weekly (Interest List) |
| `starlightintelligence.ai` | **Starlight Horizon** | Agent OS research & architecture dispatches | Biweekly |
| `gencreator.ai/waitlist` | **Body of Work** | Early access & workspace launch updates | Launch updates |
| `arcanea.ai` | **The Living Atlas** | Worldbuilding craft, canon & creative tools | Monthly |
| `agenticincome.ai` | **Freedom Engine** | Tool margins & inspectable solo-operator systems | Biweekly |

---

## 2. Weekly Operating Rhythm

1. **Monday (Signal Harvest):** Run `01-frontier-signal-harvester` -> curate 3–5 verified horizon shifts into **Beat 01 (`The Horizon Cut`)**.
2. **Tuesday–Wednesday (Build & Measure):** Pull one live teardown (**Beat 02 `The Deep Idea`**), package one runnable skill/prompt (**Beat 03 `The Drop`**), and capture honest latency/cost notes (**Beat 04 `Live Telemetry`**).
3. **Thursday (Studio & Anti-Slop Gate):** Compose & validate in `/content-studio` (or `02-frontier-friday-edition-composer`), verify **Tier 1–4 visuals** (`/hf-plan` gate before any Higgsfield call), ensure `gateStatus: pass` and `<= 1` negation formula.
4. **Friday 11:00 CET (Human Approval & Dispatch):** Frank reviews rendered `.mdx` + draft PR -> explicit send approval -> Resend broadcast + `04-cross-brand-spoke-distributor` draft bundle.

---

## 3. Security & AA-005 Guardrails

- Every blueprint in `workflows/n8n/` ships with `"active": false` and `meta.doctrine0Gate: true`.
- Unauthenticated n8n webhooks are forbidden across the estate; webhook nodes MUST specify `authentication: "headerAuth"` (or stronger) and credential names only — never raw secrets or literal webhook IDs.
- All external sends, social posts, and checkouts require an explicit human-approved payload.
