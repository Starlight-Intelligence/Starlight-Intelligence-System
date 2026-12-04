# Estate-Wide 100x Product Engineering, Commercialization & New Goals Roadmap (2026-12-04)

> **Scope:** Cross-product engineering, revenue readiness, CI unblocking, automated quality gates, and 30/60/90-day executable goals across the FrankX / Starlight / GenCreator / Arcanea / VibeClubs / Library OS estate.
> **Constraint context:** Authored and verified under `c940` RAM `HOLD` (~1.28–1.83 GiB free / 15.8 GiB total), using isolated git worktrees, lightweight Node unit/contract gates, and GitHub Actions + Vercel Preview for full builds.

---

## 1. Executive Architecture & Monetization Thesis

Every flagship product in the estate already has working local tooling or strong conceptual positioning. The primary gap across the estate is **conversion plumbing + first-impression clarity**: turning impressive demos into repeatable, honestly-priced, machine-discoverable, CI-green products.

### The 4-Rung Commercial Ladder (Subtraction-Governed)

| Rung | Price Band | Customer Job | Estate Exemplars | Gate |
|---|---|---|---|---|
| **0 — Free Local Proof** | `$0` | Try the workflow in-browser or locally with zero signup | `vibeclubs.ai` 6s timer + `.ics`/runsheet export; `library-os` `/library` + `/api/library/export` | Zero fake claims; works without accounts |
| **1 — Operator Pack / Blueprint** | `$29–$67` | Skip setup; download an audited kit, system pack, or codebase template | `agenticincome.ai` `$67` Blueprint (Polar rail); `frankx.ai` toolkits; `realityarchitect.ai` assessment pack | Explicit terms, refund policy, working delivery route (`frankx.ai#1075`) |
| **2 — Hosted Execution Tier** | `$19–$49/mo` | Run recurring workflows with budgets, receipts, and shared history | `starlightintelligence.ai` hosted runs (`SIS #632` ledger); `vibeclubs.ai` hosted schedule tier | Fail-closed auth, budgets + receipts visible |
| **3 — Founding Studio / Enablement** | `$97–$997` | Guided creative/engineering production & cohort enablement | `gencreator.ai` Founding Studio; Golden Age Operators / Enablement Ladder (`$97/$297/$997`) | Full council pass + rendered QA + Frank human button |

**Subtraction Rule:** Focus revenue activation strictly on ① `agenticincome.ai` (`$67` Polar checkout) → ② `gencreator.ai` (Founding Studio story + CI green) → ③ `starlightintelligence.ai` (hosted execution with budgets & receipts) before opening any new product line.

---

## 2. All-Layers Audit & Live Product Convergence

| Product / Repo | Current Role | Verified Defect / Gap | Concrete Action & Exact Next Move |
|---|---|---|---|
| **agenticincome.ai** | Trust-engineering showcase & first revenue rail | Checkout gated on Polar go-live + `#201`/`#202` `surface-approved` label | Frank toggles Polar checkout live + applies `surface-approved` label |
| **library-os** (`frankxai/library-os`) | Open-source MIT knowledge capture & publishing system | `app/page.tsx` was a fresh-install developer stub hiding `/library` | **Shipped tonight (`PR #12`, draft):** product front door, `/api/library/export` (JSON/Markdown), `/llms.txt`, 11/11 Node tests passing |
| **vibeclubs.ai** (`frankxai/vibeclubs`) | Crew focus ritual & host pack generator | Hosts needed calendar invite + standalone runsheet exports | **Shipped tonight (`PR #64`, draft):** RFC 5545 `.ics` invite + timed Markdown runsheet exports, 39/39 Vitest + voice/club audits passing |
| **arcanea-ai-app** (`Arcanea-Labs/arcanea-ai-app`) | Creative multiverse & world-graph platform | Witness P1: `V3BelowFold` had `ssr: false` + `<Suspense fallback={<HomeLoading />}>` hiding homepage from crawlers | **Shipped tonight (`PR #806`, draft):** `ssr: true` + direct async Server Component homepage; plus Wave-2 advisory bump (`ws >=8.23.0`, `cross-spawn >=7.1.0`) to unblock `#805` Lint |
| **starlight-design-intelligence** (`Starlight-Intelligence/starlight-design-intelligence`) | Canonical estate brand, tokens & design QA gatekeeper | Commercial/surface checks lived in prose docs rather than an automated cross-repo gate | **Shipped tonight (`PR #157`, draft):** `npm run validate:commercial` zero-dep gate + unit tests; verified against `vibeclubs` (6/6 PASS) & `arcanea-ai-app` (6/6 PASS) |
| **frankx.ai-vercel-website** | Flagship studio, music, library & product gateway | `#1403`/`#1401` blocked by `pnpm audit --audit-level high` (`ws`, `dompurify`, `cross-spawn`); homepage Mind Palace/newsletter duplication check needed | Wave-2 DeepSeek slice: bump advisory floors in `package.json`/`pnpm.overrides` (`#1396` pattern) + deduplicate repeated blocks |
| **gencreator.ai** | Creative Director (`Gen-Ω`) + Founding Studio | `#411` `CI Status` failing because `lint-typecheck`/`unit`/`build`/`e2e` skipped; thin narrative around `DirectorStudio` | Wave-2 DeepSeek slice: add concise studio narrative/proof band below `DirectorStudio` + verify clean CI trigger |
| **starlightintelligence.ai** | Agent crew, Run Theater, Observatory & hosted runtime | 15 open PRs (at cap); repeated PREVIEW/IN DEVELOPMENT disclaimer 8+ times across home page | Drain existing PR queue first (`#481`–`#470`), then consolidate single page-level status legend in Wave-2 |
| **Starlight-Intelligence-System** | Sovereign substrate, 6 vaults, Foundry & Dreaming | 15 open PRs (over/at cap); `#632` money plumbing & `#639` SDK upgrade parked in draft | Security-first steward merge batch (`#626` → `#430` → `#587` → `#632` human review) |

---

## 3. Verified Deliverables Shipped in This Run (2026-12-04)

| Repo | Draft PR | Commit SHA | Verified Proof (Rung 4) | Stated Gap |
|---|---|---|---|---|
| `frankxai/library-os` | `#12` | `9421a69` | `node --test --experimental-strip-types data/book-reviews.test.ts lib/library-export.test.ts`: **11/11 pass** | Full `tsc` & `next build` delegated to GitHub Actions CI (no local `node_modules` / RAM HOLD) |
| `frankxai/vibeclubs` | `#64` | `e3835f4` | `voice-audit.mjs` (0 violations), `validate-clubs.mjs` (5/5 valid), Vitest (`build-pack.test.ts` + `production-truth-contract.test.ts`): **39/39 pass** | Full `pnpm build`, `audit:built-truth`, and E2E delegated to GitHub Actions CI |
| `Arcanea-Labs/arcanea-ai-app` | `#806` | `f9d7f191` | `node --test apps/web/app/homepage-ssr-contract.test.mjs`: **2/2 pass**; all 14 below-fold children checked for sync `window`/`document` | Live SSR curl / `next build` delegated to GitHub Actions CI + Vercel Preview |
| `Starlight-Intelligence/starlight-design-intelligence` | `#157` | `1cc9e5c` | `node --test tests/commercial-readiness.test.mjs`: **2/2 pass**; `validate-experience.mjs`: **exit 0**; tested live on 3 worktrees | Full Playwright visual suite delegated to CI |
| OpenCode DeepSeek Harness | Local `~/.config/opencode` + `~/.agent-harness` | N/A (local config) | 6 core OpenCode agents wired with Skill Spine (`runtimeDupes = 0` in `skill-estate.ps1 -Mode scan`); overnight orchestrator `5/5` unit tests + `-DryRun` pass | Live DeepSeek runs queued behind `HOLD` (`1.28–1.83 GiB` < `4 GiB` floor) |

---

## 4. New 30 / 60 / 90-Day Goals & Executable Outside Judges

Every goal below has one concrete judge command or measurement and an explicit human gate.

### Horizon A — Next 14–30 Days (Revenue Unlock & CI Green)
1. **First Live Estate Checkout (`M2`):** Ship `agenticincome.ai` `$67` Polar checkout + `frankx.ai#1075` delivery repair.
   - **Outside Judge:** Live test purchase on Polar sandbox/prod receipt + `npm run test:paid-delivery` green in `frankx.ai-vercel-website`.
   - **Human Gate:** Frank authorizes Polar live keys and pricing.
2. **Zero-Red-Audit Baseline Across Flagships:** Clear the `ws` (`>=8.23.0`), `cross-spawn` (`>=7.1.0`), and `dompurify` (`>=3.5.0`) high-severity advisories blocking `frankx.ai#1403`/`#1401` and `arcanea-ai-app#805`.
   - **Outside Judge:** `pnpm audit --audit-level high` exits `0` on `frankx.ai-vercel-website` and `Arcanea-Labs/arcanea-ai-app`.
3. **All 8 Product Surfaces Pass `validate:commercial`:** Run `node scripts/validate-commercial-readiness.mjs` across every website worktree.
   - **Outside Judge:** `verdict === "PASS"` (`0` fails, `0` warns) on `library-os`, `vibeclubs`, `arcanea-ai-app`, `gencreator.ai`, `frankx.ai`, `starlightintelligence.ai`.
4. **Overnight DeepSeek Wave 1 + Wave 2 Drain:** Execute both queued manifests via `run-opencode-overnight.ps1 -WaitForRam`.
   - **Outside Judge:** `SUMMARY.md` reports `passed` or `noop_clean` with independent `--agent verifier` `PASS` receipts and draft PR URLs.

### Horizon B — Days 31–60 (Hosted Execution & Eval Moat)
5. **Starlight Hosted Execution (`M1` + `M2`):** Land `SIS #632` (credits ledger + webhook) and expose metered run receipts on `starlightintelligence.ai`.
   - **Outside Judge:** End-to-end metered run test records exact token/cost receipt against ledger balance and fails closed at zero balance.
6. **Public Eval Lane (`M5`):** Publish reproducible agent/skill eval receipts (`pass@k`, cost per outcome, latency) in `starlight-evals` and `frankx.ai`.
   - **Outside Judge:** CI-executed eval suite passes threshold with timestamped JSON receipt committed.
7. **GenCreator Founding Studio Opening (`M4`):** Complete full Design Council + rendered Playwright QA pass at `375/768/1440` on `gencreator.ai`.
   - **Outside Judge:** Visual QA report `PASS` across all 3 viewports + reduced-motion state + zero console errors.

### Horizon C — Days 61–90 (Compounding Format Products)
8. **Arena Annual + Library OS Pro Companion:** Package accumulated `model-arena` / `starlight-evals` receipts into the first paid annual format (`$39–$67` Polar SKU) and self-host/Pro sync kit for `library-os`.
   - **Outside Judge:** Real customer fulfillment test (`GET /api/download/purchased`) + public `llms.txt` / JSON-LD validation green.
9. **Hosted VibeClubs Tier:** Ship recurring crew schedules + shared session history on Railway/Containers pilot.
   - **Outside Judge:** `production-truth-contract.test.ts` + `audit:built-truth` + Playwright suite all green.

---

## 5. Frank's 5-Minute Unlock Batch (Layer 0 — Human Buttons Only)

1. **Free RAM above 4 GiB** (close Chrome/ChatGPT tabs when stepping away) and run:
   - Wave 1 (Skill Spine across 7 harness repos): `pwsh -NoProfile -File C:\Users\frank\.agent-harness\scripts\run-opencode-overnight.ps1 -WaitForRam`
   - Wave 2 (Product Uplevel + CI Unblock): `pwsh -NoProfile -File C:\Users\frank\.agent-harness\scripts\run-opencode-overnight.ps1 -Manifest C:\Users\frank\.agent-harness\plans\opencode-product-uplevel-wave2-2026-12-04.json -WaitForRam`
2. **Review & promote tonight's 5 draft PRs** once GitHub Actions CI + Vercel previews finish (`library-os#12`, `vibeclubs#64`, `arcanea-ai-app#806`, `starlight-design-intelligence#157`, plus this SIS roadmap PR).
3. **Clear PR cap blockers:** drain open queue on `starlightintelligence.ai` (15), `frankx.ai-vercel-website` (15), `arcanea-ai-app` (15), and `Starlight-Intelligence-System` (15) — prioritize `SIS #626` security patch and `#632` money-path review.
4. **Layer 0 funding & credentials:** confirm Cloudflare credit balance, OpenCode balance, and `agenticincome.ai` Polar live toggle.

---

*Built on the sovereign substrate of the Starlight Intelligence Protocol (SIP v1.1.1)*
