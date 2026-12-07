# Product Studio OS — Verified Technical Integration Map

> **Updated:** `2026-12-07` · **Architecture:** Single Canonical Catalog (`agentic-ops`) -> Shared Cloudflare Worker Hub (`starlight-commerce-ops`) -> Web Observatory + Rust Desktop HUD + Operations Cockpit + Notion & Google Drive Sync + SIS Governance & Visual QA.

---

## 1. End-to-End Topology Diagram

```text
  [agentic-ops]  studios/product-studio-os.catalog.yaml + .json  (8 studios, 34 products)
        │
        ├──> [Cloudflare Worker Hub]  starlight-commerce-ops.frankxai.workers.dev
        │       ├── GET  /studio-os & /              (HTML5 Hub UI — Chrome CDP 30/30 PASS)
        │       ├── GET  /v1/studio-os/{health,schema,studios,products,contributions,sync-status,notion-export,gdrive-manifest}
        │       └── POST /v1/studio-os/{contributions,sync-status}  (Bearer COMMERCE_TOKEN, fail-closed 401)
        │
        ├──> [Web Observatory]        starlight-command-center/apps/observatory/src/app/product-studio/
        ├──> [Rust Desktop HUD]       starlight-hud/src-tauri/src/studio_os.rs  (SQLite cache + reqwest sync)
        ├──> [Operations Cockpit]     starlight-command/data/product-studio-summary.json  ("Product Studios" view)
        └──> [SIS Tooling & Gates]    Starlight-Intelligence-System/tools/product-studio/
                ├── notion-product-studio-sync.mjs   -> docs/ops/notion-sync/*
                ├── gdrive-product-studio-sync.mjs   -> docs/ops/gdrive-sync/* + rclone gdrive:
                ├── visual-qa-loop.mjs               -> docs/ops/visual-qa/* (CDP 30-pt rubric)
                └── resolve-prs-and-worktrees.mjs    -> docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.*
```

---

## 2. Repository, Worktree & Artifact Inventory (Empirically Verified)

| Component | Repository / Worktree Path | Active Branch (`2026-12-07`) | Verified Key Files & Symbols |
|---|---|---|---|
| **M1: Catalog & Offers SSOT** | `C:\Users\frank\starlight\worktrees\agentic-ops-product-studio-os` (`agentic-ops`) | `agent/antigravity/product-studio-os-catalog` (`12e8b19f`) | `schemas/product-studio-os.schema.json`, `studios/product-studio-os.catalog.{yaml,json}`, `studios/offers/{FUNNEL-AND-CLTV-ARCHITECTURE.md,WHOP-SHOP-UPLEVEL-PACK.{json,md}}`, `scripts/validate_product_studio_os.py`, `scripts/tests/test_product_studio_os.py` |
| **M2: Cloudflare Worker Hub** | `C:\Users\frank\starlight\worktrees\sca-product-studio-os\commerce` (`starlight-cloud-agents`) | `agent/antigravity/product-studio-os-hub` (`e3ec386`) | `src/studio-os.ts`, `src/studio-os-data.ts`, `src/index.ts`, `wrangler.jsonc`, `deploy/bindings.json`, `migrations/0001_studio_os.sql`, `dist/index.js`, `test/studio-os.test.mjs` |
| **M3: Observatory Console** | `C:\Users\frank\starlight\worktrees\scc-product-studio-os\apps\observatory` (`starlight-command-center`) | `agent/antigravity/product-studio-os-observatory` (`85424a5`) | `src/lib/product-studio.ts`, `src/app/api/product-studio/route.ts`, `src/components/ProductStudioConsole.{tsx,module.css}`, `src/app/product-studio/page.tsx`, `src/components/CommandNav.tsx`, `test/product-studio.test.ts` |
| **M4a: Rust Command HUD** | `C:\Users\frank\starlight\worktrees\starlight-hud-product-studio` (`starlight-hud`) | `agent/antigravity/product-studio-os-hud` (`5e6be6c`) | `src-tauri/Cargo.toml` (`reqwest` 0.12 rustls), `src-tauri/src/{studio_os.rs,db.rs,config.rs,commands.rs,main.rs}` (`get_studio_os_catalog`, `sync_studio_os_hub`, `submit_studio_os_contribution`, `list_studio_os_contributions`), `src/components/ProductStudioView.tsx`, `src/App.tsx` |
| **M4b: Operations Cockpit** | `C:\Users\frank\starlight\worktrees\starlight-command-product-studio` (`starlight-command`) | `agent/antigravity/product-studio-os-cockpit` (`9bc12dd` + staged files) | `scripts/sync-product-studio-projection.mjs`, `data/product-studio-summary.json`, `command-center.html`, `command-center-live.html`, `test/product-studio-cockpit.test.mjs` |
| **M5/M6: SIS Sync, QA & Fleet** | `C:\Users\frank\starlight\worktrees\sis-product-studio-os` (`Starlight-Intelligence-System`) | `agent/antigravity/product-studio-os` (`2a5b3102` + M6) | `tools/product-studio/*.mjs`, `docs/ops/{notion-sync,gdrive-sync,visual-qa}/*`, `docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.{md,json}`, `agents/executive/*.md`, `agents/starlight-{chief-designer,principal-engineer,ai-engineer,whop-commerce}.md`, `docs/product-studio/kb/*.md` |
| **Read-Only Desktop Boundary** | `C:\Users\frank\starlight\repos\starlightintelligence.ai\apps\desktop\src-tauri` | `codex/nexus-integration-20261031` | `src/nexus.rs` (`MAX_REPOSITORIES = 256` — intentionally read-only inventory; no mutations or credentials) |

---

## 3. Live vs Staged Integration Endpoints

### 3.1 Cloudflare Worker Hub (`starlight-commerce-ops`)
- **Staging Endpoint:** `https://starlight-commerce-ops.frankxai.workers.dev` (production `starlight-cloud-worker` untouched).
- **Public Read-Only Endpoints:**
  - `GET /studio-os` (and `GET /`) — Self-contained HTML5 Product Studio OS Hub (verified `30/30 PASS` on Chrome CDP).
  - `GET /v1/studio-os/health` — Service health, studio/product counts, KV/D1 binding status.
  - `GET /v1/studio-os/schema` — Discovery schema & endpoint manifest for `starlight-hud`, `starlight-command`, Observatory, and MCP clients.
  - `GET /v1/studio-os/studios` & `GET /v1/studio-os/products?studio=&stage=&priority=&brand=&q=`
  - `GET /v1/studio-os/contributions`, `GET /v1/studio-os/sync-status`, `GET /v1/studio-os/notion-export[?format=csv]`, `GET /v1/studio-os/gdrive-manifest`
- **Authenticated Write Endpoints (Fail-Closed `401` without Bearer `COMMERCE_TOKEN`):**
  - `POST /v1/studio-os/contributions` (`<= 32 KiB`, accepts canonical `kind` values `spec_update`, `deliverable_artifact`, `funnel_improvement`, `visual_qa_finding`, `whop_offer_proposal`, `sync_note`; returns signed receipt with `requiresHumanApproval: true`, `autonomousMoneyMutation: false`)
  - `POST /v1/studio-os/sync-status` (records Notion / Google Drive / Worker catalog parity receipts)

### 3.2 Notion Sync (`tools/product-studio/notion-product-studio-sync.mjs`)
- **Schema:** `tools/product-studio/notion-product-studio-schema.json` (`18` database columns matching catalog + agent layers).
- **Credential-Absent Mode (Current):** `NOTION_API_KEY` & `NOTION_PRODUCT_STUDIO_DB_ID` absent -> emits deterministic `docs/ops/notion-sync/product-studio-os.notion-payload.json`, `product-studio-os.database.csv` (`34` rows x `18` cols), `product-studio-os.page.md` (`6` sections, `59` blocks), and `sync-receipt.json` (`mode: "STAGED_CREDENTIALS_ABSENT"`, `verifiedParity: true`).
- **Live Mode:** Export `NOTION_API_KEY` and `NOTION_PRODUCT_STUDIO_DB_ID`, then re-run `node tools/product-studio/notion-product-studio-sync.mjs` for idempotent upsert + read-back parity verification.

### 3.3 Google Drive Sync (`tools/product-studio/gdrive-product-studio-sync.mjs`)
- **Remote Target:** `gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)/_Product_Studio_OS_Manifest` + `01_Digital_Products_Studio` .. `08_Sanctuaries_and_Human_State_Studio`.
- **Safety Flags:** Additive-only (`rclone mkdir` + `rclone copyto`, never `--delete`/`purge`) with mandatory `--contimeout 5s --timeout 10s --retries 1` and `15000ms` process timeout.
- **Clean Fallback:** When `rclone` times out or auth needs refresh (`STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK`), local manifest `docs/ops/gdrive-sync/product-studio-os.gdrive-manifest.json` and `DRIVE-SYNC-RUNBOOK.md` remain intact without blocking execution.

### 3.4 PR & Worktree Resolution (`tools/product-studio/resolve-prs-and-worktrees.mjs`)
- **Latest Snapshot (`2026-12-07T16:45:34.503Z`):** Scanned `15` target repos (`90` worktrees, `137` open PRs across API limits).
- **Safe Applied Operations:** Executed `git worktree prune` across all `15` repos while preserving `40` dirty worktrees, `42` active clean worktrees, and `8` primary checkouts; guarded `gh_pr_update_branch` when active local worktrees existed (`#688`, `#687`).
- **Frank Merge & Rebase Handoffs:** Staged exact `pr-gate.mjs verify` commands and isolated `starlight-hud#3` rebase commands in `docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.md`.

---

**Built on SIP** — Starlight Intelligence Protocol · Operational Knowledgebase 03
