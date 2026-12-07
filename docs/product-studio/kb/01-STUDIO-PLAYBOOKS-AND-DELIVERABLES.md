# Product Studio OS — Studio Playbooks, Deliverables & Visual QA Loop

> **Catalog Authority:** `C:\Users\frank\starlight\repos\agentic-ops\studios\product-studio-os.catalog.yaml` (`8` studios · `34` products)
> **Portfolio Breakdown:** `4` Core Studios · `4` Recommended Studios · Priorities `P0: 14`, `P1: 12`, `P2: 6`, `P3: 2` · Stages `live: 1`, `packaging: 10`, `building: 17`, `concept: 2`, `gated: 4`.

---

## 1. The 8 Studio Verticals & Deliverable Contracts

| # | Studio ID | Tier | `product_studios.yaml` Link | Exec Owner | Default Formats | Flagship SKUs |
|---|---|---|---|---|---|---|
| 1 | `digital-products` | **Core** | `studio_templates`, `studio_software` | `starlight-ceo` | `website`, `zip`, `notion_template`, `skill_pack`, `pdf` | `product_creator_launch_os`, `product_agentic_income_website_starter`, `product_gencreator_os`, `product_vibe_os_signature_pack`, `product_property_intelligence_starter`, `product_sanctum`, `product_frankx_public` |
| 2 | `mini-courses-and-courses` | **Core** | `studio_publishing` | `starlight-coo` | `website`, `video`, `pdf`, `notion_template` | `product_ai_architect_academy`, `product_ai_music_academy`, `product_learner_teacher_os`, `product_ai_momentum_challenge`, `product_velora` |
| 3 | `publishing-house` | **Core** | `studio_publishing` | `starlight-cmo` | `epub`, `pdf`, `website`, `audio` | `product_author_os`, `product_agentic_architecture_field_guide`, `product_library_os`, `frankx-golden-age-book` |
| 4 | `arcanea-records` | **Core** | `studio_media` | `starlight-cmo` | `audio`, `video`, `website`, `zip` | `product_music_producer_os`, `product_vibe_os`, `arcanea-records-releases` |
| 5 | `software-and-agent-platforms` | Recommended | `studio_software` | `starlight-cto` | `mcp_server`, `desktop_app`, `website`, `zip` | `product_starlight_intelligence`, `product_acos`, `product_starlight_atlas`, `product_second_brain_os`, `product_starlight_you`, `product_ocean_intelligence`, `product_multi_agent_ops`, `starlight-hud` |
| 6 | `world-and-experience-studio` | Recommended | `studio_world_experience` | `starlight-ceo` | `website`, `epub`, `audio`, `video` | `product_arcanea`, `product_arcanea_world_seed`, `product_cinematic_experience_starter`, `product_anime_legends`, `product_unique_collector_artifact` |
| 7 | `visual-and-media-lab` | Recommended | `studio_media` | `starlight-cmo` | `website`, `video`, `zip`, `pdf` | `product_infogenius` (plus `starlight-design-intelligence` brand packs & Remotion kits) |
| 8 | `sanctuaries-and-human-state` | Recommended | `studio_media`, `studio_publishing` | `starlight-coo` | `audio`, `pdf`, `website` | `starlight-sanctuaries-audio-and-guides` |

---

## 2. Format Specifications & Acceptance Standards

Every SKU in the catalog declares structured `output_formats` (`format`, `artifact_name`, `spec_summary`) and objective `success_criteria`:

1. **`website` (Next.js / Cloudflare Pages / Workers HTML):**
   - Semantic `<header>`, `<nav>`, `<main>`, `<footer>` landmarks and single `<h1>`.
   - Desktop (`1440x900`) and mobile (`390x844`) zero horizontal overflow (`scrollWidth <= clientWidth`).
   - WCAG contrast `>= 4.5:1` for body text, explicit `@media (prefers-reduced-motion: reduce)` rule, and 4-field waitlist form (`email`, `priceBand`, `role`, `reason`) for pre-launch SKUs.
2. **`zip` & `skill_pack` (Local-First Bundles):**
   - SHA-256 checksum manifest, `START-HERE.md` 15-minute quickstart, BYOK env template (no embedded keys), and passing install/smoke script.
3. **`epub` & `pdf` (Publishing House & Workbooks):**
   - Validated EPUB3 archive (TOC, accessible reading order, cover metadata, word-count provenance — e.g., `4` verified `>15k`-word anthology titles: `golden-age` `38,880w`, `fable` `41,419w`, `wordless-laws` `32,473w`, `arcanea-legends` `17,526w`) and print-ready typeset PDF with colophon.
4. **`notion_template` (Self-Service Workspaces):**
   - Duplicate-ready Notion template link, normalized CSV fallback, and 3-step self-service setup card.
5. **`audio` & `video` (Arcanea Records, Vibe OS, Courses, Media Lab):**
   - Verified rights provenance (e.g., `845` Suno tracks in `arcanea-records-releases`), `9:16` Spotify Canvas / square Apple Music motion artwork specs, and `<video poster>` fallback.
6. **`mcp_server` & `desktop_app` (SIS, ACOS, `starlight-hud`):**
   - Clean JSON-RPC handshake or `cargo test` + `vite build` verification, local SQLite persistence, and zero unsolicited network mutations.

---

## 3. Multi-Agent Visual QA Pass & Bounded Iteration Loop

Tool: `tools/product-studio/visual-qa-loop.mjs` · Skill: `foundry/visual-qa-iteration-loop` · Leads: `starlight-chief-designer` + `starlight-sentinel` / `starlight-evaluator` (`Maker != Checker`).

### 3.1 Browser Rendering & Inspection Protocol
1. Probes `http://127.0.0.1:9223/wsEndpoint` (CDP Hub Mandate) first.
2. When offline, launches local `chrome.exe` or `msedge.exe` (`--headless --remote-debugging-port`) over Node 24 native `WebSocket` CDP (`Page.navigate`, `Emulation.setDeviceMetricsOverride`, `Runtime.evaluate`, `Page.captureScreenshot`).
3. Inspects real rendered DOM at `1440x900` and `390x844`: `scrollWidth <= clientWidth`, landmark counts, heading hierarchy, computed contrast ratios, `prefers-reduced-motion`, anti-slop terms, and `TRUTH.md` claims.

### 3.2 30-Point Critic Rubric & Thresholds

| Dimension | Max | What Earns 5/5 |
|---|---|---|
| `firstReadAndHierarchy` | 5 | Immediate value clarity, single `<h1>`, crisp scannable structure |
| `brandFitAndDistinctiveness` | 5 | Brand-locked palette/voice, zero generic AI slop, zero cross-brand leakage |
| `craftAndTypography` | 5 | Cohesive spacing, typographic contrast, reduced-motion CSS support |
| `accessibilityAndResponsiveness` | 5 | Zero desktop/mobile overflow, full landmarks, `>= 4.5:1` contrast |
| `factualAccuracyAndProvenance` | 5 | Honest stage/metric claims, `TRUTH.md` & literal Sanctuaries rules respected |
| `offerClarityAndFormatCompleteness` | 5 | Explicit user, deliverables, `priceBand` waitlist, and fail-closed checkout |

- **Verdicts:** `PASS` (`>= 26/30` and `0` blockers) · `ITERATE` (`22–25/30`) · `RESTART` (`< 22/30` or blocker). Max `3` rounds.

### 3.3 Verified M5 Execution Evidence (`docs/ops/visual-qa/`)
- **Live Worker Hub (`https://starlight-commerce-ops.frankxai.workers.dev/studio-os`):** Headless Chrome CDP (`browserRendered: true`), `0` overflow on desktop (`1425x900`) & mobile (`390x844`), `0` low-contrast hits, `30/30 PASS` (`product-studio-hub-qa-receipt.json`).
- **Studio Deliverable Loop (`studio-deliverable-sample.html`):**
  - **Round 1 (`24/30 ITERATE`):** Flagged missing `<main>`, refused anti-slop term `"seamless"`, `12px` mobile horizontal overflow at `390px`, `10` low-contrast spans (`2.05:1`), and missing `prefers-reduced-motion`.
  - **Surgical Fixes Applied:** Responsive `minmax(min(100%, 280px), 1fr)` grid, `#a8b8d0` contrast token on `#080c14`, semantic `<main>`, `prefers-reduced-motion: reduce`, and concrete term `"deterministic"`.
  - **Round 2 (`30/30 PASS`):** `0px` mobile overflow, `0` low-contrast hits, `0` anti-slop hits (`studio-deliverable-qa-receipt.json` + desktop/mobile PNGs).

---

**Built on SIP** — Starlight Intelligence Protocol · Operational Knowledgebase 01
