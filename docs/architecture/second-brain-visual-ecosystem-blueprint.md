# Second Brain Visual Ecosystem Blueprint

**Status:** Canonical Architecture & Operator Runbook (Draft for Verifier & Board Review)  
**Date:** 2026-12-06  
**Scope:** Starlight Intelligence System (`sis`) + `frankx-palace` + Second Brain Vaults  
**Companion Skill:** [`skills/vision/second-brain-visualizations/SKILL.md`](../../skills/vision/second-brain-visualizations/SKILL.md)  
**Attestation:** Built on SIP — Architecture & Experience Tiers

---

## 1. Governing Principle

Markdown is the authority. Graphs, wikis, embeddings, and 3D scenes are rebuildable projections. Every visual surface operates behind a strict `--public-only` firewall so Frank's private Obsidian notes, `oracle-work/`, and local machine paths never cross into public deployments, while the same underlying `SecondBrainDataset` schema powers five genuinely distinct spatial metaphors.

---

## 2. Verified Ecosystem Audit (2026-12-06)

Every path, branch, count, and daemon status below was measured directly on the local workstation (`STARLIGHT`) on `2026-12-06`.

### 2.1 Installed Second Brain Connectors & Daemons

| Connector / Daemon | Configured Surface | Measured State (2026-12-06) | Role & Gap Assessment |
|---|---|---|---|
| Antigravity MCP Config | `C:\Users\frank\.gemini\antigravity\mcp_config.json` | **21 servers configured**: `starlight-memory`, `starlight-sis`, `starlight-tool-plane`, `starlight-research`, `starlight-observability`, `starlight-v0`, `starlight-gdrive`, `hyperagent`, `semrush`, `refero`, `filesystem`, `fetch`, `git`, `sequential-thinking`, `infogenius`, `cloudflare-docs`, `cloudflare-agents`, `context7`, `stripe`, `polar`, `whop`. | **`obsidian` MCP missing** from Antigravity `mcp_config.json`. |
| Claude Code MCP Config | `C:\Users\frank\.claude.json` | **7 servers configured**: `browseros-neo` (`http://127.0.0.1:9010/mcp`), `v0`, `suno`, `circle-mcp`, `kitesurf`, `corpus-query`, `starlight-memory`. | `starlight-memory` active; `obsidian` not registered globally here either. |
| Obsidian Local REST API MCP | `http://127.0.0.1:27123/mcp/` | **Timed out** (Obsidian desktop / Local REST API inactive during audit). | Must use HTTP (`27123`), never HTTPS (`27124`, self-signed cert breaks MCP clients); Path B direct filesystem fallback active. |
| `gbrain` Local Accelerator | `http://127.0.0.1:7318/health` | **Timed out** (stopped). | Optional single-writer PGLite accelerator (`embeddings off`). Keep disabled unless explicitly started for cited synthesis. |
| Derived Memory Graph | `C:\Users\frank\.starlight\memory-graph.json` | **Stale (`2026-10-26T01:40:33`)**: `7,500,006` bytes, schema `starlight.memory-graph.v1`, `3,540` nodes, `1,353` edges. | Needs rebuild; worktree `C:\Users\frank\starlight\worktrees\starlight-memory-graph-20260921` is missing on disk. |
| Public Memory Graph | `C:\Users\frank\.starlight\memory-graph.public.json` | **Stale (`2026-10-26T01:40:39`)**: `2,361` bytes, schema `starlight.memory-graph.v1`, `3` nodes, `0` edges. | Needs rebuild via `node bin/starlight-memory.mjs graph --public-only` after restoring the graph worktree. |
| Karpathy Wiki Index | `C:\Users\frank\starlight\wiki\INDEX.md` | **Present on disk** (204 lines; 10 hand-authored pages, 1 consolidation page, 99+ vault entries listed). | Recompile via `node C:\Users\frank\starlight\tools\build-starlight-wiki.mjs` once active branch state is clear. |
| Vault Sync Heartbeat | `C:\Users\frank\starlight\logs\heartbeats\heartbeat-memory-vault-sync.json` | **`status: "breach"`** (`2026-12-06T20:08:38Z`): `"sync failed: index already has staged files; leaving it untouched"`. | `starlight-memory-vault` is on `main` with partially staged `2026-11-27` files and two `.html` files blocking clean hook sync. |

### 2.2 Installed Second Brain Skills

| Skill | Canonical Location | Authority Scope |
|---|---|---|
| `second-brain-operating-system` | `C:\Users\frank\.agents\skills\second-brain-operating-system\SKILL.md` | Enforces Markdown-as-authority, rebuildable graph projections, `--public-only` web boundaries, `StarlightDreaming` paused ruling, and Karpathy capture/ingest/compile/query/lint loop. |
| `obsidian-second-brain` | `C:\Users\frank\.agents\skills\obsidian-second-brain\SKILL.md` | Governs `C:\Users\frank\OneDrive\Dokumente\Vault\Second Brain`: PARA + read-only zones (`A Home/`, `templates/`, `oracle-work/`, `archive/`, `*.canvas`), Path A MCP vs. Path B filesystem fallback, 4-point SIP LENS attestation, and `[[KNOWLEDGE-OS]]` tiers (`PUBLIC`, `INTERNAL`, `PRIVATE`, `SECRET`). |
| `mempalace-obsidian-bridge` | `C:\Users\frank\.agents\skills\mempalace-obsidian-bridge\SKILL.md` | Curates `mcp__memory-bus__memory_recall` hits into `memory/curated/<slug>.md` with `[[atom-id]]` graph backlinks upon explicit user confirmation. |
| `vision/second-brain-visualizations` | `skills/vision/second-brain-visualizations/SKILL.md` (SIS) | Defines the 5 visual metaphors, hardware compute tier profiles, `--public-only` sanitizer rules, and R3F/Three.js anti-slop craft contract. |

### 2.3 Verified Visual, Memory & Product Repositories (`C:\Users\frank\starlight\repos\`)

| Repository | Local Checkout Branch | Origin | Verified Role & Notes |
|---|---|---|---|
| `frankx-palace` | `agent/antigravity/second-brain-visual-studio` | `frankxai/frankx-palace.git` | Next.js 15.5.26 + React 19 + Three 0.171 + R3F 9 + Drei 10 + Postprocessing 3.0.4 (`basePath: process.env.PALACE_BASE_PATH ?? "/mind-palace"`). Hosts the Blessing Mind Palace and the 5-world Second Brain Visual Studio (`/studio`, `/store`, `/blueprint`, `/api/second-brain`). |
| `frankx-mind-palace` | `agent/grok/palace-w35-2026-08-30` | `frankxai/frankx-mind-palace.git` | Canonical MIT data ledger for blessed work (`palace/blessings.jsonl`, `weekly/`, `world/`). |
| `starlight-knowledge-tree` | `agent/hermes/fiction-world-intelligence` | `frankxai/starlight-knowledge-tree.git` | Open capability and scientific knowledge graph (`ONTOLOGY.md`, `apps/`, `packages/`). |
| `starlight-cosmos-engine` | `codex/reading-studio` | `frankxai/starlight-cosmos-engine.git` | Production monorepo (`apps/`, `agents/`, `mcp-servers/`, `pipelines/`). |
| `starlight-mind-os-pro` | `main` | `frankxai/starlight-mind-os-pro.git` | Commercial executive guided distribution (`experiences/`, `templates/`, `workshops/`). |
| `starlight-marketplace` | `agent/kilo/agent-plugins-starlight-core` | `frankxai/starlight-command.git` | Token-gated operator pack storefront (Next.js + Supabase; SKU `starlight-swarm-operator-pack`). |
| `second-brain-os` | `agent/claude/foundation-docs-0717` *(write-closed)* | `frankxai/second-brain-os.git` | Python 3.11+ two-vault Obsidian second-brain template with adversarial citation/contradiction verification. Local branch stays closed to writes; `main` lives on GitHub (`ca432c24`). |
| `gbrain` | `master` | `garrytan/gbrain.git` | Local single-writer fact & synthesis engine (`127.0.0.1:7318`, PGLite, embeddings off). |
| `starlight-memory` | `main` (`origin/agent/grok/memory-graph-20260921` holds `cmdGraph`) | `Starlight-Intelligence/starlight-memory.git` | Sovereign memory router (`@starlight-intelligence/memory` v0.2.1-mnemosyne.0), MCP server, multi-provider adapters, `tools/knowledge-projection/` admission gate. |
| `starlight-memory-vault` | `main` *(sync breach on dirty index)* | `Starlight-Intelligence-Systems/starlight-memory-vault.git` | Cross-device coding-agent Markdown memory vault (`atoms/`, `home/`, `starlight-repos/`, `sync.ps1`). |
| `second-brain-vault` | `agent/antigravity/quantum-jump-templates` | `frankxai/second-brain-vault` | Git clone counterpart of the curated Obsidian vault (`C:\Users\frank\OneDrive\Dokumente\Vault\Second Brain`). Never auto-commit/reset. |
| `starlight-private-memory` | `main` | `frankxai/starlight-private-memory` | Private evidence substrate (consent, retention, raw hashes, deletion truth). |

### 2.4 Research Baseline Integrated into This Architecture

1. **`docs/research/published/premium-3d-memory-palace-2026-05-17.md`**: Establishes 12 industry benchmarks (Apple Liquid Glass, Linear, Bruno Simon, Active Theory, Lenis, Stripe Press, Vercel Geist, Raycast/Arc, NASA Eyes, Heptabase, Awwwards SOTY 2025, Codrops `MeshTransmissionMaterial`), yielding seven non-negotiable rules: one warm directional key + one cool rim light, motion-driven specular highlights, selective bloom on isolated emissive channels, restrained refraction (`thickness: 0.25`, `chromaticAberration: 0.02`) for text legibility, artifact-first vault geometry, time-scrubbing rings, and zero idle wobble.
2. **`docs/research/agentic-memory-and-dashboards-survey.md` (2026-06-18)**: Synthesizes MindOS, Letta, Graphiti, AgentPrism, `rohitg00/agentmemory`, Khoj, Phidata, and OpenWebUI into four SIS initiatives: **Starlight Echo** (`PROMOTION_QUEUE.md` human review UI), **3D R3F Memory Palace Constellation** (temporal gravity + spatial cards), **Council Chamber & Swarm Tracing** (AgentPrism timelines), and **Git-Backed Vault Commitments & Local Media Ingest**.

---

## 3. Layer-by-Layer Stack Improvements & Exact Operator Runbook

### 3.1 Seven-Layer Architecture

| Layer | Canonical Owner | Target Improvement |
|---|---|---|
| **L1. Capture & Curated Human Vault** | `C:\Users\frank\OneDrive\Dokumente\Vault\Second Brain` + `obsidian-second-brain` | Wire Obsidian Local REST API MCP (`http://127.0.0.1:27123/mcp/`) into Antigravity so agents use Obsidian's live backlink index when open and fall back cleanly to Path B when closed. |
| **L2. Privacy Veil & Two-Vault Separation** | `second-brain-os` + `starlight-private-memory` + `[[KNOWLEDGE-OS]]` | Enforce hard strip at every export/API boundary (`oracle-work/`, `private/`, `_meta/`, raw note bodies, emails, absolute local paths) before any web studio or preview sees data. |
| **L3. Markdown Authority & Git Sync** | `starlight-memory-vault` + `Starlight-Intelligence-System/memory/vaults/` | Clear the live `2026-12-06` index-staged breach in `starlight-memory-vault` and standardize branch discipline (`agent/grok/memory-notes` for manual/isolated memory batches vs. clean data-only hook commits on `main`). |
| **L4. Derived Graph & Karpathy Wiki** | `starlight-memory` (`agent/grok/memory-graph-20260921`) + `starlight/tools/build-starlight-wiki.mjs` | Restore the missing `starlight-memory-graph-20260921` worktree, rebuild `memory-graph.json` and `memory-graph.public.json` (stale since `2026-10-26`), and recompile `wiki/INDEX.md`. |
| **L5. Local Accelerator & Lightweight Vectors** | `gbrain` (`127.0.0.1:7318`) + `compile-sovereign-memory.mjs` | Keep `gbrain` optional and LM Studio off; rely on `compile-sovereign-memory.mjs` deterministic 64-dim hashing-TF `vectors.npy` for zero-GPU similarity indexing, and gate `gbrain` behind `GET /health`. |
| **L6. Multi-Harness MCP Transport Plane** | `starlight-memory` MCP + Antigravity / Claude / Codex configs | Expose unified `recall` / `brief` / `obsidian` lookups without duplicating canonical stores across harnesses. |
| **L7. Spatial Studio & Commercial Storefront** | `frankx-palace` (`/mind-palace/*`) + `starlight-marketplace` + `starlight-mind-os-pro` | Serve the 5-metaphor R3F Studio (`/studio`), sanitized live-or-showcase API (`/api/second-brain`), Architecture Matrix (`/blueprint`), and Doctrine-0 fail-closed Store (`/store`). |

### 3.2 Operator Runbook 1 — Resolve `starlight-memory-vault` Sync Breach

**Observed fault:** `C:\Users\frank\starlight\logs\heartbeats\heartbeat-memory-vault-sync.json` (`2026-12-06T20:08:38Z`) shows `status: "breach"` with `"sync failed: index already has staged files; leaving it untouched"`. Inspection shows `C:\Users\frank\starlight\repos\starlight-memory-vault` is checked out on `main` with staged files from `2026-11-27`, modified `MEMORY.md`, and non-data files (`starlight-repos/lh.html`, `starlight-repos/p.html`, `home/MEMORY.md.bak-20261127`).

> **Note on branch policy drift:** `second-brain-operating-system/SKILL.md` documents `agent/grok/memory-notes` as the publish branch, whereas `sync.ps1` on `main` (commit `32f2613`, `starlight-agent-config#142`) enforces `main` for automated Claude-hook data-only commits (`.md`, `.json`, `.jsonl`). Choose **Option A** to isolate dirty changes onto `agent/grok/memory-notes` for manual review, or **Option B** to clear the stuck index and let `sync.ps1` resume on `main`.

```powershell
# 1. Inspect staged vs unstaged state first (read-only)
git -C C:\Users\frank\starlight\repos\starlight-memory-vault status --short
git -C C:\Users\frank\starlight\repos\starlight-memory-vault diff --cached --stat

# Option A — Park pending dirty work onto agent/grok/memory-notes for reviewed batching
git -C C:\Users\frank\starlight\repos\starlight-memory-vault stash push -u -m "wip-vault-sync-2026-12-06"
git -C C:\Users\frank\starlight\repos\starlight-memory-vault switch agent/grok/memory-notes
git -C C:\Users\frank\starlight\repos\starlight-memory-vault stash pop
# Review and commit valid .md/.json/.jsonl notes in batches, then switch back to main if hook sync runs on main.

# Option B — Unstage the partial 2026-11-27 index on main and re-run sync.ps1
git -C C:\Users\frank\starlight\repos\starlight-memory-vault restore --staged .
# Move non-data scratch artifacts out of the repo if unneeded (never delete user notes blindly)
pwsh -NoProfile -File C:\Users\frank\starlight\repos\starlight-memory-vault\sync.ps1
Get-Content C:\Users\frank\starlight\logs\heartbeats\heartbeat-memory-vault-sync.json
```

### 3.3 Operator Runbook 2 — Wire Obsidian Local REST API MCP into Antigravity

Add the HTTP MCP endpoint (`http://127.0.0.1:27123/mcp/`, **not** HTTPS port `27124`) to `C:\Users\frank\.gemini\antigravity\mcp_config.json` under `"mcpServers"`:

```json
{
  "mcpServers": {
    "obsidian": {
      "serverUrl": "http://127.0.0.1:27123/mcp/"
    }
  }
}
```

Verify connectivity whenever Obsidian desktop is open:

```powershell
# Expect HTTP 200/405/406 MCP response when Obsidian + obsidian-local-rest-api is running
Invoke-WebRequest -Uri "http://127.0.0.1:27123/mcp/" -TimeoutSec 2 -UseBasicParsing
```

If Obsidian is closed (connection refused / timeout), agents automatically drop to **Path B** direct file reads/writes in `C:\Users\frank\OneDrive\Dokumente\Vault\Second Brain` while obeying `obsidian-second-brain` read-only zones (`A Home/`, `templates/`, `oracle-work/`, `archive/`, `*.canvas`).

### 3.4 Operator Runbook 3 — Rebuild `memory-graph.json`, `memory-graph.public.json`, & Karpathy Wiki

Because `C:\Users\frank\starlight\worktrees\starlight-memory-graph-20260921` is missing on disk and `starlight-memory` `main` does not yet include `cmdGraph`, restore the worktree from `origin/agent/grok/memory-graph-20260921` (`80be468`):

```powershell
# 1. Restore the graph worktree
git -C C:\Users\frank\starlight\repos\starlight-memory fetch origin
git -C C:\Users\frank\starlight\repos\starlight-memory worktree add `
  C:\Users\frank\starlight\worktrees\starlight-memory-graph-20260921 `
  origin/agent/grok/memory-graph-20260921

# 2. Rebuild operator graph (~/.starlight/memory-graph.json) and public-only projection
Set-Location C:\Users\frank\starlight\worktrees\starlight-memory-graph-20260921
node bin/starlight-memory.mjs graph
node bin/starlight-memory.mjs graph --public-only

# 3. Verify privacy boundary on memory-graph.public.json (must return zero matches)
Select-String -Path C:\Users\frank\.starlight\memory-graph.public.json -Pattern "oracle-work|private/|C:\\\\Users|C:/Users"

# 4. Recompile Karpathy wiki & sovereign memory artifacts (ensure C:\Users\frank\starlight\wiki is clean first)
node C:\Users\frank\starlight\tools\build-starlight-wiki.mjs
node C:\Users\frank\starlight\tools\compile-sovereign-memory.mjs
```

### 3.5 Operator Runbook 4 — Optional Local Embeddings & `gbrain`

- **Default baseline (no GPU / no LM Studio):** `compile-sovereign-memory.mjs` computes deterministic 64-dimensional normalized hashing-TF float32 embeddings into `memory/mempalace/vectors.npy` locally with zero daemon dependencies.
- **`gbrain` (`127.0.0.1:7318`):** Remains off by default with `embeddings off`. Never start LM Studio automatically. Only query `gbrain` when `Invoke-RestMethod http://127.0.0.1:7318/health` succeeds and the task explicitly needs cited PGLite synthesis; ingest remains human-approval-gated.

---

## 4. Visual Metaphors Specification (`SecondBrainDataset` -> Three.js / R3F)

All five metaphors consume the same sanitized `SecondBrainDataset` contract and share the void palette (`#09090b` void, `#ecedf1` ink, `#9aa1ad` muted, `#f4c97a` gold, `#c9b6ff` violet) under `ACESFilmicToneMapping` with one warm directional key (`#ffe5cc`) and one cool rim light (`#7da3ff`).

| Metaphor (`view=`) | Spatial Layout | Node -> Visual Mapping | Edge -> Visual Mapping | Temporal & Interaction Grammar |
|---|---|---|---|---|
| **1. City** (`city`) | 6 domain districts arranged on an obsidian coordinate grid (`strategic`, `technical`, `creative`, `operational`, `wisdom`, `horizon`). | Architectural tower prism; height = `log(degree + 1) * weight`, footprint = `kind`, illuminated `#f4c97a` crown band = recency (`dateBucket`). | Overhead quadratic Bézier transit arcs connecting linked nodes; opacity scales with cross-domain affinity. | Click tower to fly damped camera + open Node Inspector; `ArrowLeft`/`ArrowRight` steps district towers. |
| **2. Garden** (`garden`) | Terraced radial plots organized by domain with concentric temporal rings from center (`evergreen`) to rim (`seed`). | Botanical geometry keyed by `status`: `seed` (faceted crystal bud), `growing` (branching stem canopy), `evergreen` (full multi-tier crown). | Luminous ground roots + slow gold light-pollinator motes gliding along active `[[wikilink]]` splines on hover/select. | Concentric rings scrub across capture dates; hovering a plant highlights its connected lineage. |
| **3. Mycelium** (`mycelium`) | Translucent obsidian soil horizon (`y = 0`) splitting subterranean network (`y < 0`) from surface artifacts (`y > 0`). | Below ground: raw capture / memory-bus nodes as bioluminescent nodes. Above ground: evergreen / wiki / blessed works as sculpted fruiting-body monoliths. | Subterranean `#c9b6ff` / `#f4c97a` Catmull-Rom hyphae fibers pulsing with directional nutrient/signal packets upward toward monoliths. | Clicking a monolith illuminates every subterranean source capture that feeds it. |
| **4. Data Streams** (`streams`) | 6 terraced architectural glass stage planes along the X/Z flow axis: `Capture` -> `Privacy Veil` -> `Markdown Authority` -> `Derived Graph` -> `Karpathy Wiki` -> `Multi-Harness Recall`. | Stage monoliths displaying stage throughput, sanitized count, and redacted-drop telemetry (`Privacy Veil` visibly blocks private atoms). | Directional instanced packet streams flowing between stages; stream density reflects stage volume. | Interactive `0–100%` session time-scrubbing slider replays ingestion, veil filtering, and compilation progression. |
| **5. Memory Palace** (`palace`) | Orbital sanctuary centering the Blessing Seal and 6 distinct vault artifact forms (Strategic octahedron, Technical hex-column, Creative torus-knot, Operational monolith, Wisdom icosahedron, Horizon spire). | `MeshTransmissionMaterial` (`thickness: 0.25`, `roughness: 0.05`, `chromaticAberration: 0.02`, `ior: 1.15 -> 1.5` on hover) with domain-colored inner cores — never six identical spheres. | Fine orbital filaments linking rooms and derived graph clusters; selective bloom (`luminanceThreshold >= 0.9`) on cores and filaments only. | Click-to-focus eased camera dolly + spatial artifact card; `Escape` resets to orbital overview. |

---

## 5. E-Commerce Store & Community vs. Commercial Template Architecture

### 5.1 Community Open-Source (MIT) vs. Commercial Offerings

| Capability Surface | Community Open-Source (MIT) | FrankX Commercial (Personal / Studio / Agency) |
|---|---|---|
| **Core Second Brain & Memory Substrates** | `second-brain-os` (MIT), `starlight-memory` (MIT), `frankx-mind-palace` (MIT), `frankx-palace` base renderer, `Starlight-Intelligence-System` core skills & SIP protocol. | `starlight-mind-os-pro` executive onboarding, strategy workshops, OKR suites, and guided founder playbooks. |
| **3D Visualization Templates** | Single-room Blessing Palace baseline + public schema types (`starlight.memory-graph.v1`). | **5 Production R3F Kits** (`Knowledge City Kit`, `Living Digital Garden`, `Bioluminescent Mycelium Web`, `Data Streams Telemetry HUD`, `Sovereign Memory Palace`) with compute-tier auto-scaling, `AccessibleCanvas2D`, and commercial license tiers (`Personal`, `Studio`, `Agency`). |
| **Agent Skill Packs & Starter Kits** | Core `obsidian-second-brain`, `second-brain-operating-system`, and `mempalace-obsidian-bridge` skills. | Packaged multi-harness skill bundles (`threejs-vault-renderer`, `local-cloud-privacy-bridge`), **Deployment Starter Kits** (`Local Sovereign Desktop`, `Obsidian + MCP Hybrid Workstation`, `Cloud Public Showcase`), and ecosystem bundles. |
| **Marketplace & Entitlements** | Direct GitHub clone & local CLI setup. | `starlight-marketplace` token-gated operator packs + `frankx-palace/store` interactive staging catalog. |

### 5.2 Doctrine 0 — Fail-Closed Money & Checkout Gate

Per Starlight Doctrine 0 (**Ship Autonomously, Fail Closed on Money**):
- **Autonomous scope (allowed without asking):** Building product catalog metadata, interactive storefront UI, cart state, license tier comparison, bundle discount preview math, and exporting a `staged-checkout-manifest` JSON artifact.
- **Human-gated scope (fail-closed):** No agent or client route may execute autonomous payments, modify live Stripe/Whop/Polar prices, issue paid license keys, publish external listings, or trigger billing webhooks. All `/store` checkout actions terminate in an explicit human-approval staging summary ready for Frank to review and execute via verified payment rails.

---

## 6. Local Machine vs. Cloud Machine Compute Matrix

| Tier ID | Target Hardware & Environment | Verified Reference Machine | Rendering & Simulation Budget | Data Source Default |
|---|---|---|---|---|
| `laptop` | Integrated GPU ultrabooks & standard developer laptops | **Local workstation (`STARLIGHT`)**: `Intel Core Ultra 7 255H`, `Intel Arc 140T GPU (16GB)`, `31.4 GB RAM` | `dpr={[1, 1.5]}`, `antialias: true`, up to `250` instanced nodes / `400` arcs, transmission `samples={6}`, `resolution={128}`, selective bloom capped above `22ms` frame time. | `local-sanitized` (when local graph exists) or `showcase-fallback` |
| `workstation` | Apple Silicon Pro/Max or mid-tier discrete desktop GPU | M2/M3 Pro/Max or RTX 3060/4060 class | `dpr={[1, 2]}`, soft contact shadows, `SelectiveBloom` (`luminanceThreshold={0.9}`), up to `1,500` nodes / `2,500` arcs, `samples={8}`, `resolution={256}`. | `local-sanitized` or `showcase-fallback` |
| `ultra` | High-VRAM discrete GPU local rig or cloud GPU workstation | RTX 4080/4090+ / Cloud GPU showcase | `dpr={[1, 2]}`, full `ACESFilmicToneMapping`, HDRI (`0.4–0.6`), `SelectiveBloom`, up to `3,500+` instanced nodes, `samples={12}`, `resolution={256}`, `backside={true}` hero orb. | Full sanitized graph (`3,540` nodes / `1,353` edges scale) |
| `accessible-2d` | `prefers-reduced-motion: reduce`, WebGL disabled, headless CI, low-power mobile | Any browser / screen-reader / CI runner | Zero WebGL context; renders `AccessibleCanvas2D` interactive SVG/HTML views across all 5 metaphors with full keyboard shortcuts (`1–5`, `ArrowLeft`/`ArrowRight`, `Escape`). | `local-sanitized` or `showcase-fallback` |
| *Cloud Serverless Host* | Vercel Next.js SSR + Edge/Node API (`frankx.ai/mind-palace`) | Cloud Node serverless runtime (no local filesystem access) | Server executes zero Three.js (R3F wrapped in `dynamic(..., { ssr: false })`); client GPU chooses `laptop`/`workstation`/`accessible-2d`; API serves sanitized `SHOWCASE_DATASET` (`source: "showcase-fallback"`). | **`showcase-fallback` only** (`--public-only`) |

---

## 7. Ultimate URL & Local App Directory

### 7.1 `frankx-palace` Web Application (`PALACE_BASE_PATH ?? "/mind-palace"`)

| Surface | Path (Standalone / Proxied under `frankx.ai`) | Purpose |
|---|---|---|
| Blessing Palace Home | `/` or `/mind-palace` | Original 3D Blessing Mind Palace & room witness stage |
| 5-World Visual Studio | `/studio` or `/mind-palace/studio?view=city\|garden\|mycelium\|streams\|palace` | Interactive 5-metaphor 3D/2D studio with compute-tier & data-source controls |
| Storefront & Kits | `/store` or `/mind-palace/store` | Visualization templates, agent skill packs, deployment kits, Doctrine-0 staged checkout |
| Architecture Blueprint | `/blueprint` or `/mind-palace/blueprint` | Live estate inventory, 7-layer stack, compute matrix, and URL directory |
| Sanitized Data API | `/api/second-brain` or `/mind-palace/api/second-brain` | Dynamic JSON endpoint (`local-sanitized` vs. `showcase-fallback`) |

### 7.2 Starlight Intelligence System Site (`Starlight-Intelligence-System/site/src/app/`)

| Surface | Route | Purpose |
|---|---|---|
| Memory Palace | `/palace` | SIS substrate palace showcase |
| Semantic Vaults | `/vaults` | Six-vault overview (Strategic, Technical, Creative, Operational, Wisdom, Horizon) |
| Knowledge Tree | `/knowledge-tree` | Capability & ontology projection route |
| Cosmos & Asteroids | `/cosmos`, `/asteroids` | Spatial system topology explorations |
| Queen & Cockpit | `/queen`, `/cockpit`, `/yolo` | Orchestration control plane & Hive execution telemetry |
| Published Research | `/research` | Rubric-locked research artifacts (including 3D memory palace survey) |

### 7.3 Local Machine Daemons, MCPs & Canonical Vault Paths

| Service / Resource | Local Address / Path | Notes |
|---|---|---|
| Obsidian Local REST API MCP | `http://127.0.0.1:27123/mcp/` | HTTP only (requires Obsidian desktop running + plugin active) |
| `gbrain` Local Accelerator | `http://127.0.0.1:7318/health` | Optional single-writer PGLite service (`embeddings off`) |
| SIS Observatory & Suite Cockpit | `http://127.0.0.1:4321/suite` | Local observability & OTLP trace receiver |
| SIS Memory Bridge | `http://127.0.0.1:8767/v1/memory/health` | Local memory health endpoint |
| BrowserOS Neo MCP | `http://127.0.0.1:9010/mcp` | Browser automation MCP |
| Central CDP Multiplexer Hub | `http://localhost:9223/wsEndpoint` | Shared browser debugging endpoint |
| Obsidian Live Vault (Human) | `C:\Users\frank\OneDrive\Dokumente\Vault\Second Brain` | Governed by `obsidian-second-brain` (`KNOWLEDGE-OS.md`) |
| Coding-Agent Memory Vault | `C:\Users\frank\starlight\repos\starlight-memory-vault` | Cross-device agent Markdown memory |
| Compiled Karpathy Wiki | `C:\Users\frank\starlight\wiki\INDEX.md` | Compiled via `C:\Users\frank\starlight\tools\build-starlight-wiki.mjs` |
| Operator & Public Graphs | `C:\Users\frank\.starlight\memory-graph.json` · `memory-graph.public.json` | Generated by `starlight-memory` (`agent/grok/memory-graph-20260921`) |
