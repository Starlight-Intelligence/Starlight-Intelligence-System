# Starlight Product Studio OS — Design Direction & Reference Lock

> **Date:** 2026-12-08 · **Author:** Chief Designer & Lead Front-End Engineer  
> **Scope:** `/showcase`, `/community`, `/studio-os` (`starlight-commerce-ops` Worker) and Observatory `/product-studio`  
> **Status:** Reference-locked before implementation per `refero-design` and `product-outcome-quality.md`

---

## 1. Design Brief

Designing the unified **Starlight Product Studio OS** buyer showcase (`/showcase`), community adoption hub (`/community`), operator workbench (`/studio-os`), and Observatory console (`/product-studio`) for **builders, AI architects, technical creators, readers, and operators**.

- **Primary Goal:** Replace generic dark-card grids with a cohesive, image-led, artifact-rich studio showcase where every one of the **8 studios** and **34 cataloged products** feels tangible, inspectable, and unmistakably Starlight—while preserving Doctrine 0 (`fail_closed_staged`), `eenmanszaak` truth, and exact Sanctuaries bounds.
- **Main Objection to Overcome:** "Is this vaporware or a generic AI template wrapper?" Solved by rendering concrete, labeled `PREVIEW` deliverable frames (live Next.js storefronts, EPUB spreads, vinyl/audio spectrum sleeves, Notion SKU tables, skill trees, and 15-minute copy-paste quickstarts) alongside real Waitlist & G5 readiness transparency.

---

## 2. Three Directions Compared

| Dimension | Direction A — **Curated Signal Atelier** *(CHOSEN)* | Direction B — **Light-First Print Catalogue** *(REJECTED)* | Direction C — **High-Density Broadcast Telemetry** *(REJECTED)* |
|---|---|---|---|
| **Composition** | Full-bleed atmospheric hero stage with generated art + tilted cover-wall mosaic + asymmetric 2-column catalog/inspector workbench + stepped SVG 5-rung escalator | Strict 3-column print catalog index on warm cream paper (`#f6f6f2`), equal editorial grid cells, top index bar | Pure `#000` full-width dense data tables + CLI command blocks, minimal visual stage |
| **Typography** | Tightly tracked geometric grotesk display (`clamp(2.1rem, 4.4vw, 3.6rem)`, `-0.03em`, weight `650–760`, `text-wrap: balance`) + crisp `IBM Plex Mono` / monospace specs (`0.08em` uppercase eyebrows, `tabular-nums`) | High-contrast literary serif (`400`) headlines + Swiss grotesk body | Monospace dominant across headers & cells; flat scale contrast |
| **Material & Palette** | Shared Observatory obsidian-slate tokens (`#07090d` / `#0b0d12` / `#11141c`), `17px` technical dot-grid backing, smoked-glass rim (`inset 0 1px 0 rgba(255,255,255,0.09)`), `#73e6ff` cyan + `#77f0bf` mint + `#e8c36a` gold, domain hues isolated inside studio artwork | Warm cream paper (`#f6f6f2`), matte black ink (`#0b0d10`), antique brass accent (`#bc9c5c`) | `#000000` canvas, `#1b1c1e` `1px` hairlines (`0px` radius), coral status sparks |
| **Interaction & Motion** | Format-preview switcher per flagship card (`website`/`epub`/`pdf`/`audio`/`notion`), studio pavilion quick-filter, 140ms ease-out surface lift, immediate `START-HERE` unlock receipt, full `prefers-reduced-motion` static fallback | Static hover underlines and modal quick-view | Keyboard table sorting + command copy pills |
| **Rejected Trade-Offs** | — | Breaks continuity with Observatory `tokens.generated.css` and Starlight HUD; weakens luminous software/audio studio storytelling | Too cold and operator-dense for buyer showcase (`/showcase`) and creator/community adoption (`/community`) |

---

## 3. Refero Research Summary & Reference Lock

- **Styles Reviewed:** `9dcc1f03-c272-449e-b154-08e7539ff7c7` (**Catalog** — record shop after dark), `41e57a6c-c054-4b57-814b-2eb963e4077a` (**Raycast** — luminous command surfaces), `d4e10871-3d74-4380-8d0e-01e00ce9bb37` (**Huly** — luminous digital machinery), `fe0ac316-3a0e-4041-9da6-39c05efe2d59` (**Displace** — gallery meets operating manual).
- **Screens & Flows Reviewed:** `75fb8b8a` (Kinhive feature-voting & roadmap feed), `2b8f8897` (Cycle 3-pane feedback/activity inspector), **Flow 11853** (New Balance 3-step launch-alert waitlist + confirmation state).

```text
Primary reference/direction: Raycast (41e57a6c) smoked-glass command surfaces + Catalog (9dcc1f03) slanted cover gallery on dark matte slate, bound to Starlight Observatory tokens.generated.css (#07090d / #0b0d12 / #73e6ff / #77f0bf / #e8c36a).
Preserve:
  1. Continuous obsidian-slate canvas (#07090d -> #0b0d12) with localized studio art carrying saturated color.
  2. Smoked-glass top-rim illumination (1px subtle inner top highlight, backdrop blur) & 17px technical dot-grid proof stage.
  3. Slanted studio cover strip & tactile deliverable frames with lower-left quiet headline pocket over generated hero art.
  4. Compact rectangular action instruments (8px-10px radius) and tabular monospace metadata counters.
  5. Crisp explicit guarantee/boundary strip adapted from Displace (30-day automatic refund, eenmanszaak, Sanctuaries descriptor).
Borrow only:
  - Catalog's editorial cover contrast & dotted emblem rhythm (rebuilt as Starlight 4-point beacon mark).
  - Flow 11853's 3-step progressive confirmation state for Waitlist -> Immediate START-HERE Markdown unlock.
Role rules:
  - #e8c36a (Starlight Gold): primary flagship highlight, P0 badges, and Waitlist/G5 staging markers ONLY (never full-section background).
  - #73e6ff (Starlight Cyan): interactive focus, active filter state, primary navigation & live links ONLY.
  - #77f0bf (Starlight Mint): Rung 0 Free OSS / PASS / verified operational receipts ONLY.
  - #ff7b7b (Coral/Rose): hold/blocked invariants (`product_cecilia`, 401 fail-closed) ONLY.
  - Studio accent hues live strictly inside each studio's artwork emblem/swatch frame, keeping UI chrome neutral obsidian.
Media strategy:
  - Generated text-free raster art (showcase hero atelier, Arcanea Records vinyl prism, FrankX 4-book anthology, Sanctuaries misty ridge) stored with prompt/model/date provenance and embedded as optimized base64 WebP in the self-contained Worker + static assets in Observatory.
  - Editable SVG product mockups for all 4 flagship products + custom SVG studio emblem/preview miniatures for all 8 studios.
  - Exact HTML/SVG code overlays for all titles, numbers, track names, and PREVIEW badges (zero text baked into raster art).
Reject:
  - Generic indigo/violet SaaS washes (#6366f1 / #8b5cf6) across chrome.
  - Cookie-cutter uniform dark card borders with zero visual artifacts.
  - Warm cream/serif "calm editorial" autopilot or decorative headline word swaps.
  - Unverified proof numbers, testimonials, or live payment buttons before Gate G5.
```

---

## 4. Decision Ledger

| Decision | Source | Role Preserved | Rationale |
|---|---|---|---|
| Obsidian-slate canvas (`#07090d` / `#0b0d12` / `#11141c`) + `Manrope` / `IBM Plex Mono` system-safe fallback | Observatory `tokens.generated.css` + Raycast (`41e57a6c`) | Canvas (`--bg-deep`), surface (`--surface`), hairline (`--line-soft`) | Unifies Worker `/showcase`, `/community`, `/studio-os` with Observatory `/product-studio` into one estate |
| Asymmetric Hero with generated atelier art + lower-left text pocket + mini tilted studio tiles | Catalog (`9dcc1f03`) + Huly (`d4e10871`) | Artwork carries depth while left pocket preserves >=7:1 headline legibility | Replaces flat generic top header with immediate visual craft above the fold at 1440px and clean stacked preview at 390px |
| Inline SVG/HTML Artifact Previews (`PREVIEW` pill) on flagship & studio cards | Refero Anti-Slop #9 + `product-outcome-quality.md` | Media slot shows real product shape (Next.js frame, EPUB spread, vinyl player, Notion DB) | Shows what a buyer actually downloads rather than abstract bullet lists, without fake live claims |
| Horizontal Stepped 5-Rung Escalator SVG + Rung nodes | Funnel Architecture (`FUNNEL-AND-CLTV-ARCHITECTURE.md`) | Monospace rung tags (`Rung 0`..`Rung 4`), mint for `EUR 0`, gold for staged | Turns a flat 4-card grid into a readable progression from EUR 0 OSS proof to isolated tenants |
| 5-Surface Community Bento (3+2 balanced layout) + Interactive 7-Day Sprint Timeline + Live Pulse Filter | Kinhive (`75fb8b8a`) + Cycle (`2b8f8897`) | Activity cards + vote/filter bar without orphan 5th card | Eliminates awkward 4+1 wrapping from prior `/community` screenshot and visualizes the 7-Day Arrival Sprint |
| Motion: explicit `transform`/`border-color`/`opacity` transitions (`120–200ms`), `prefers-reduced-motion` zeroing | `refero-design/references/motion.md` | Micro feedback & continuity only; zero `transition: all` | Meets WCAG reduced-motion and smooth 60fps interaction without layout shift |


---

## 5. Print-Grade Typography & Self-Hosted Font System

Every Worker surface (`/showcase`, `/community`, `/studio-os`, `/print-proofs`, `/integrations`) and Observatory `/product-studio` embeds subsetted Latin + punctuation WOFF2 faces (`U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC,U+2192,U+2260,U+2265`) via `@font-face` data URIs or `/product-studio/fonts/` — zero external font CDN calls.

| Family | Style & Weight | Subset Size | Licence | Reserved Name | Copyright / Repo | System Role |
|---|---|---|---|---|---|---|
| `Manrope` | normal `400 800` | 22.4 KB | SIL OFL 1.1 | None | 2018 The Manrope Project Authors (`googlefonts/manrope`) | UI & marketing sans across all 8 studios |
| `Literata` | normal `400 700` | 107.0 KB | SIL OFL 1.1 | None | 2017 The Literata Project Authors (`googlefonts/literata`) | EPUB3 & print book display + reading prose (`Publishing`, `World`, `Sanctuaries`) |
| `Literata` | italic `400 700` | 98.7 KB | SIL OFL 1.1 | None | 2017 The Literata Project Authors (`googlefonts/literata`) | Pull quotes, epigraphs, subtitle accents, colophon emphasis |
| `JetBrains Mono` | normal `400 700` | 36.8 KB | SIL OFL 1.1 | None | 2020 The JetBrains Mono Project Authors (`JetBrains/JetBrainsMono`) | SKU tags, SHA-256 receipts, tabular pricing, CLI commands, colophon |

**Print Proof Templates (`/print-proofs`):** Five rendered specimen templates cover `2:3 Hardcover / EPUB Jacket`, `Title Page Recto`, `Chapter I Opener (with drop cap & 58ch measure)`, `Pull Quote & Builder Margin Callout`, and `Colophon & 130,298-Word Provenance Audit`.

---

## 6. Execution Intelligence Connection (Wiring Existing Substrates)

Product Studio OS adds the missing **Artifact Workbench + Run Panel + SSE Live Work View** seam on top of existing Observatory ACP, Queen Queue, Starlight HUD, and Cloudflare Conductor/Swarm infrastructure:

```mermaid
flowchart LR
  UI["Observatory /product-studio & Worker /studio-os"] --> ART["Artifact Editor + Live Line Diff"]
  UI --> RUN["Run Panel (Preset + Runner + Prompt)"]
  RUN -->|"local_acp (loopback)"| ACP["Observatory /api/acp/sessions + /events SSE"]
  RUN -->|"local_queen_queue"| QUEEN["C:/Users/frank/starlight/queen/inbox/*.json"]
  RUN -->|"cloud_conductor"| HUB["Worker POST /v1/studio-os/runs -> CONDUCTOR"]
  RUN -->|"v0_design_lane"| V0["starlight-v0 MCP (v0_generate_branded / v0_pull_code)"]
  ACP --> SSE["GET /api/product-studio/runs/:id/events (SSE)"]
  HUB --> WSSE["GET /v1/studio-os/runs/:id/events (SSE)"]
  SSE --> RECEIPT["Doctrine-0 Receipt (requiresHumanApproval: true, 0 spend)"]
  WSSE --> RECEIPT
```

---

## 7. Integrations & Honest Capability Comparison

| Connector | Status | Required Env Vars (Never Echoed) | Official API / Bridge Path |
|---|---|---|---|
| **Figma** | `staged` (SVG export live) | `FIGMA_ACCESS_TOKEN`, `FIGMA_EMBED_CLIENT_ID` | Local SVG+token bundle live; Embed Kit 2.0 `embed.figma.com/design/...`; REST `GET /v1/images/:key?format=svg` (`file_content:read`) fail-closed |
| **v0 (`starlight-v0`)** | `missing_credential` (MCP tools active locally) | `V0_API_KEY` | Runner preset `v0_generate_branded` / `v0_iterate` / `v0_pull_code` |
| **Notion** | `staged` (CSV/JSON live) | `NOTION_TOKEN`, `NOTION_PRODUCT_STUDIO_DB_ID` | `/v1/studio-os/notion-export?format=csv` live; `POST /v1/pages` (`Notion-Version: 2022-06-28`) fail-closed |
| **Canva Connect** | `missing_credential` | `CANVA_ACCESS_TOKEN`, `CANVA_BRAND_TEMPLATE_ID` | Optional `POST /v1/autofills` social collateral export (requires Canva Pro/Business/Enterprise) |
| **Cloud Conductor** | `missing_credential` | `CONDUCTOR`, `CONDUCTOR_TOKEN` | Service binding `CONDUCTOR -> /intake & /run` fail-closed |
| **Local ACP** | `missing_credential` (`STARLIGHT_ACP_ENABLED=1` gated) | `STARLIGHT_ACP_ENABLED` | Loopback `/api/acp/sessions` + SSE stream |
| **Queen Queue** | `live` locally / `missing_credential` on Edge | `STARLIGHT_QUEEN_DIR` | Writes `starlight.queen-dispatch.v1` envelope in `queen/inbox` |
| **Polar & Whop** | `staged` (Gate G5) | `POLAR_ACCESS_TOKEN`, `POLAR_SUCCESS_URL`, `WHOP_API_KEY` | `fail_closed_staged` until waitlist evidence + Visual QA `>= 26/30` + Frank signoff |

### Is This Just Canva? (Evidence-Based Comparison)

| Dimension | Canva | Figma | v0 (Vercel) | Notion | Starlight Product Studio OS |
|---|---|---|---|---|---|
| **Source Ownership** | Proprietary design graph | Proprietary `.fig` | React/Tailwind TSX | Workspace blocks JSON | Git TypeScript, editable SVGs, Markdown, EPUB3 |
| **Agent Loops** | Autofill text/image slots only | Read/inspect MCP | Web UI chat | REST queries (180–600 req/m) | ACP SSE + Conductor + 30-pt CDP Visual QA |
| **Brand & Canon** | Brand Kit colors/fonts | Design variables | System prompt injection | Property schemas | Enforced `CANON_LOCKED`, `TRUTH.md`, anti-slop, Sanctuaries literal |
| **Provenance** | Plan-tied stock license | Layer notes | UI code only | Manual columns | SHA-256 asset/font ledger, `845` tracks, `130,298` words |
| **Outputs** | PDF/PNG/JPG/MP4 (no EPUB3/code) | SVG/PNG/PDF | Web UI only | MD/PDF/CSV | EPUB3 + print PDF + Next.js/Worker + WAV stems + Notion CSV |
| **Pricing & Lock-In** | Free lacks API; Pro/Bus ~$15–25/seat | Paid seats | Metered generations | Per-member SaaS | `EUR 0` BYOK self-hosted substrate |
