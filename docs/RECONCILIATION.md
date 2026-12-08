# Reconciliation — `Starlight-Intelligence-System` (`agent/antigravity/product-studio-os`)

> **Date:** 2026-12-08 | **Base:** `origin/main` (`51d3c26c76a7c884b092946ec92bd030ea636b0`)

---

## 1. What Was Removed and Why

| Artifact Group | Removed Files | Why Removed |
|---|---|---|
| **Duplicate Studio Skills** | `skills/foundry/product-studio-operations/SKILL.md`, `skills/foundry/visual-qa-iteration-loop/SKILL.md` | `product-studio-operations` duplicated the already-merged `starlight-product-studios` plugin in `frankxai/starlight-agent-skills/skills/studios/`; `visual-qa-iteration-loop` encoded the self-scoring `visual-qa-loop.mjs` loop instead of `starlight-design-intelligence` and independent `pr-gate.mjs` checks. |
| **4 Duplicate KB Docs** | `docs/product-studio/kb/00..03` | Violated Three-Store separation by duplicating `agentic-ops/studios/` inside `Starlight-Intelligence-System`. Unique operational notes (Notion 18-column schema, `rclone` timeout flags, 4-field waitlist contract, 7-day async sprint, Flagship #1 evidence) were moved to `agentic-ops/studios/NOTES-PRODUCT-STUDIO-RECONCILIATION.md`. |
| **3 Duplicate Specialist Cards** | `agents/starlight-chief-designer.md`, `agents/starlight-principal-engineer.md`, `agents/starlight-ai-engineer.md` (and their `identity-overrides.json` / `skill-rules.json` entries) | Overlapped existing SIS specialists (`starlight-visionary`, `starlight-brand-is`, `starlight-architect`, `starlight-code-is`, `starlight-evaluator`, `starlight-sentinel`) and `starlight-agent-skills/skills/studios/`. Retained `agents/starlight-whop-commerce.md` with reconciled scope. |
| **Maker-Scored Visual QA Assets** | `tools/product-studio/visual-qa-loop.mjs`, `test/product-studio-visual-qa.test.mjs`, 28 PNGs, 26 `30/30` JSON/MD QA receipts, `GALLERY.md`, `index.html`, `DESIGN-DIRECTION-2026-12-08.md`, `studio-deliverable-sample.html` under `docs/ops/visual-qa/` | Self-scored `30/30` receipts violated `Maker != Checker` and missed real regressions (877 KB payload, unbound D1/KV, 404 waitlists, brand-pack violations). Replaced with `docs/ops/visual-qa/README.md` explaining why they are not accepted evidence. |
| **Scratch Challenger Test** | Untracked `test/product-studio-challenger.test.mjs` | Asserted stale `158/94` counts, deleted KB files, and deprecated `/studio-os` public HTML routes. |

## 2. What Was Reconciled & Kept (and Why)

1. **Kept `agents/starlight-whop-commerce.md` & `skills/business/whop-offer-and-funnel-architecture/SKILL.md`:**
   - Reconciled both to point at `agentic-ops/registry/` (`products.yaml`, `product_releases.yaml`, `registry/proposals/2026-12-08-product-studio-os.yaml`), mark all Whop prices as unverified hypotheses, enforce the gate **"do not create 5 Whop storefronts before 1 SKU passes Gate G5; test Polar vs Whop on one product"**, and remove Gumroad links.
2. **Updated 7 Executive Mandates (`agents/executive/starlight-*.md`):**
   - Replaced draft 34-SKU catalog (`catalog.yaml` / `catalog.json`) references with `agentic-ops/registry/` and `studios/product-studio-os.proposal.yaml`; replaced retired specialist names (`chief-designer`, `principal-engineer`, `ai-engineer`) and self-scoring Visual QA references; marked all Whop prices as unverified hypotheses.
3. **Reconciled Counts Across All Surfaces (`155` Agents / `92` Skills):**
   - Updated `AGENT_REGISTRY.md` (`One-hundred-fifty-five`), `SKILL_REGISTRY.md` (`92`), `skills/skill-rules.json` (`92` rules), `metrics/current.json` (`155` / `92` / `38` dir + `54` flat), `AGENTS.md`, `CLAUDE.md`, `README.md`, `.antigravity/instructions.md`, `.clinerules/starlight.md`, `.cursor/rules/starlight-core.mdc`, `.gemini/GEMINI.md`, and regenerated `agents/catalog/{specialists,constellation}.json`.
4. **Kept & Updated Operational Tooling (`tools/product-studio/`):**
   - Kept `notion-product-studio-sync.mjs`, `notion-product-studio-schema.json`, `gdrive-product-studio-sync.mjs`, `resolve-prs-and-worktrees.mjs`, and `docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.*` / `2026-12-08.*`.
   - Updated Notion/Drive sync scripts to read `agentic-ops/studios/product-studio-os.proposal.yaml` (YAML) and handle `"not_yet_available"` waitlist values cleanly (`null` URL in Notion), then regenerated `docs/ops/notion-sync/*` and `docs/ops/gdrive-sync/*`.
