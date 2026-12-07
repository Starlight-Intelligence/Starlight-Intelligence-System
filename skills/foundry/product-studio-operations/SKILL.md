---
name: product-studio-operations
description: Coordinate the 8-vertical Product Studio OS across canonical catalog contracts, Cloudflare Worker hub APIs, Observatory, starlight-hud, starlight-command, Notion, and Google Drive with Doctrine 0 fail-closed gates.
---

# Product Studio Operations

## Outcome

Keep every studio vertical (`digital-products`, `mini-courses-and-courses`, `publishing-house`, `arcanea-records`, `software-and-agent-platforms`, `world-and-experience-studio`, `visual-and-media-lab`, `sanctuaries-and-human-state`) aligned on one canonical catalog, deterministic external projections, and verified build/test receipts.

## Use this skill when

- Updating, inspecting, or contributing to any SKU in `agentic-ops/studios/product-studio-os.catalog.yaml`.
- Syncing catalog projections to `starlight-commerce-ops` Worker Hub, Observatory `/product-studio`, `starlight-hud`, `starlight-command`, Notion, or Google Drive.
- Running weekly studio cadence reviews, stage transitions, or PR/worktree hygiene sweeps.

## Authority & Grounding

- **Catalog SSOT:** `C:\Users\frank\starlight\repos\agentic-ops\studios\product-studio-os.catalog.yaml` (validated by `scripts/validate_product_studio_os.py`).
- **Truth Authority:** `C:\Users\frank\starlight\TRUTH.md` (single `eenmanszaak`, fail-closed Polar/Whop until Gate G5, literal Sanctuaries descriptor).
- **Hub API:** `starlight-commerce-ops` (`/studio-os`, `/v1/studio-os/{health,schema,studios,products,contributions,sync-status,notion-export,gdrive-manifest}`).

## Procedure

1. **Validate Catalog Parity First:**
   - Run `python scripts/validate_product_studio_os.py --check-json` in `agentic-ops` alongside `validate_registry.py`, `validate_portfolio_governance.py`, and `validate_product_studios.py`.
2. **Enforce Stage & Gate Rules:**
   - Track product stages honestly: `concept -> building -> packaging -> gated -> live`.
   - Never promote `checkout_state` to `live` or bypass `401` Bearer auth on mutation endpoints (`POST /v1/studio-os/contributions`, `POST /v1/studio-os/sync-status`).
3. **Sync Projections Safely:**
   - **Notion:** Run `node tools/product-studio/notion-product-studio-sync.mjs` (emits verified `STAGED_CREDENTIALS_ABSENT` CSV/JSON/MD when `NOTION_API_KEY` is absent; runs idempotent upsert + read-back when present).
   - **Google Drive:** Run `node tools/product-studio/gdrive-product-studio-sync.mjs --apply` using additive `rclone mkdir`/`copyto` with `--contimeout 5s --timeout 10s --retries 1` and `15000ms` timeout.
   - **Cockpit & HUD:** Refresh `starlight-command` via `scripts/sync-product-studio-projection.mjs` and sync `starlight-hud` via `sync_studio_os_hub`.
4. **Maintain Hygiene & Receipts:**
   - Run `node tools/product-studio/resolve-prs-and-worktrees.mjs --write-plan --apply-safe` to prune stale metadata without touching dirty worktrees or `FRANK_PATHS`.

## Evidence Rules

- Every sync or studio review must emit an on-disk receipt (`sync-receipt.json`, `product-studio-os.gdrive-manifest.json`, or committed test output).
- Report credential-absent runs honestly as staged dry-runs; never claim live external mutations without read-back confirmation.
