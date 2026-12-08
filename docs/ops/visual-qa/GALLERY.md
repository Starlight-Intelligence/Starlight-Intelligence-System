# Starlight Product Studio OS — Visual Preview Gallery & QA Contact Sheet

> **Date:** `2026-12-08` · **Design Direction:** [DESIGN-DIRECTION-2026-12-08.md](./DESIGN-DIRECTION-2026-12-08.md)  
> **Live Worker:** `https://starlight-commerce-ops.frankxai.workers.dev` (Version ID `5dce0679-9d36-4973-ba4c-58daddadcde1`)  
> **Browser Contact Sheet:** [index.html](./index.html) (`file:///C:/Users/frank/starlight/worktrees/sis-product-studio-os/docs/ops/visual-qa/index.html`)  
> **Rubric Gate:** Headless Chrome CDP (`visual-qa-loop.mjs`), threshold `>= 26/30`, zero low-contrast warnings, zero horizontal mobile overflow (`390x844`).

---

## 1. Live Surface Screenshots (Desktop `1440x900` & Mobile `390x844`)

| Surface | Score | Desktop Preview | Mobile Preview | QA Receipt |
|---|---|---|---|---|
| **Buyer Showcase (`/showcase`)** | **30 / 30** | ![Showcase Desktop](./live-worker-showcase-desktop.png) | ![Showcase Mobile](./live-worker-showcase-mobile.png) | [JSON](./live-worker-showcase-qa-receipt.json) · [MD](./live-worker-showcase-qa-receipt.md) |
| **4 Flagship Mockups (`/showcase#flagship-showcase`)** | **30 / 30** | ![Flagships Desktop](./live-worker-showcase-flagships-desktop.png) | ![Flagships Mobile](./live-worker-showcase-flagships-mobile.png) | [JSON](./live-worker-showcase-flagships-qa-receipt.json) · [MD](./live-worker-showcase-flagships-qa-receipt.md) |
| **Catalog & Inspector (`/showcase#catalog`)** | **30 / 30** | ![Catalog Desktop](./live-worker-showcase-catalog-desktop.png) | ![Catalog Mobile](./live-worker-showcase-catalog-mobile.png) | [JSON](./live-worker-showcase-catalog-qa-receipt.json) · [MD](./live-worker-showcase-catalog-qa-receipt.md) |
| **Community Hub (`/community`)** | **30 / 30** | ![Community Desktop](./live-worker-community-desktop.png) | ![Community Mobile](./live-worker-community-mobile.png) | [JSON](./live-worker-community-qa-receipt.json) · [MD](./live-worker-community-qa-receipt.md) |
| **Community Intake Desk (`/community#community-desk`)** | **30 / 30** | ![Community Desk Desktop](./live-worker-community-desk-desktop.png) | ![Community Desk Mobile](./live-worker-community-desk-mobile.png) | [JSON](./live-worker-community-desk-qa-receipt.json) · [MD](./live-worker-community-desk-qa-receipt.md) |
| **Print Proof Sheets (`/print-proofs`)** | **30 / 30** | ![Print Proofs Desktop](./live-worker-print-proofs-desktop.png) | ![Print Proofs Mobile](./live-worker-print-proofs-mobile.png) | [JSON](./live-worker-print-proofs-qa-receipt.json) · [MD](./live-worker-print-proofs-qa-receipt.md) |
| **Book Interior Spreads (`/print-proofs#interiors`)** | **30 / 30** | ![Print Interiors Desktop](./live-worker-print-interiors-desktop.png) | ![Print Interiors Mobile](./live-worker-print-interiors-mobile.png) | [JSON](./live-worker-print-interiors-qa-receipt.json) · [MD](./live-worker-print-interiors-qa-receipt.md) |
| **Integrations Bridge (`/integrations`)** | **30 / 30** | ![Integrations Desktop](./live-worker-integrations-desktop.png) | ![Integrations Mobile](./live-worker-integrations-mobile.png) | [JSON](./live-worker-integrations-qa-receipt.json) · [MD](./live-worker-integrations-qa-receipt.md) |
| **Canva/Figma/v0/Notion Matrix (`/integrations#canva-comparison`)** | **30 / 30** | ![Compare Desktop](./live-worker-integrations-compare-desktop.png) | ![Compare Mobile](./live-worker-integrations-compare-mobile.png) | [JSON](./live-worker-integrations-compare-qa-receipt.json) · [MD](./live-worker-integrations-compare-qa-receipt.md) |
| **Operator Console (`/studio-os`)** | **30 / 30** | ![Operator Hub Desktop](./product-studio-hub-desktop.png) | ![Operator Hub Mobile](./product-studio-hub-mobile.png) | [JSON](./product-studio-hub-qa-receipt.json) · [MD](./product-studio-hub-qa-receipt.md) |
| **Embedded Artifact & Run Workbench (`/studio-os#execution-workbench`)** | **30 / 30** | ![Exec Workbench Desktop](./product-studio-hub-exec-desktop.png) | ![Exec Workbench Mobile](./product-studio-hub-exec-mobile.png) | [JSON](./product-studio-hub-exec-qa-receipt.json) · [MD](./product-studio-hub-exec-qa-receipt.md) |
| **Observatory Console (`http://127.0.0.1:4339/product-studio`)** | **30 / 30** | ![Observatory Desktop](./observatory-product-studio-desktop.png) | ![Observatory Mobile](./observatory-product-studio-mobile.png) | [JSON](./observatory-product-studio-qa-receipt.json) · [MD](./observatory-product-studio-qa-receipt.md) |

---

## 2. Editable Flagship SVG Mockups

Synced across `sca-product-studio-os/commerce/assets/mockups/`, `scc-product-studio-os/apps/observatory/public/product-studio/mockups/`, and `agentic-ops-product-studio-os/studios/starter-kits/assets/`:

| Flagship Product | File Size | SHA-256 Prefix | SVG File |
|---|---|---|---|
| **Creator Launch OS (`product_creator_launch_os`)** | 9,347 B | `35e295bc9a989a12` | [creator-launch-os-mockup.svg](../../../../sca-product-studio-os/commerce/assets/mockups/creator-launch-os-mockup.svg) |
| **AI Architect Academy (`product_ai_architect_academy`)** | 7,741 B | `983b3c1b45088965` | [ai-architect-academy-mockup.svg](../../../../sca-product-studio-os/commerce/assets/mockups/ai-architect-academy-mockup.svg) |
| **FrankX 4-Book Anthology (`frankx-golden-age-book`)** | 10,614 B | `4f99921feccf07f2` | [frankx-anthology-mockup.svg](../../../../sca-product-studio-os/commerce/assets/mockups/frankx-anthology-mockup.svg) |
| **Arcanea Records Release (`arcanea-records-releases`)** | 7,769 B | `e767d3667f8df4a5` | [arcanea-records-mockup.svg](../../../../sca-product-studio-os/commerce/assets/mockups/arcanea-records-mockup.svg) |

---

## 3. Generated Text-Free Raster Artwork (Antigravity Native `generate_image`)

Full provenance ledger: [PROVENANCE.md](../../../../sca-product-studio-os/commerce/assets/PROVENANCE.md) · **Higgsfield Used:** `false` · **Reproducibility:** `non_reproducible_seed_unexposed`.

| Asset Key | Aspect | WebP Size | SHA-256 Prefix | WebP Path | Source Artifact |
|---|---|---|---|---|---|
| `showcase-hero-atelier` | 16:9 | 17,032 B | `aec7369f4621efe6` | [showcase-hero-atelier.webp](../../../../sca-product-studio-os/commerce/assets/generated/showcase-hero-atelier.webp) | `showcase_hero_atelier_1796689014911.jpg` |
| `community-commons-stage` | 16:9 | 20,074 B | `a44e5547646cbff1` | [community-commons-stage.webp](../../../../sca-product-studio-os/commerce/assets/generated/community-commons-stage.webp) | `starlight_community_hub_hero_v2_1796689157642.jpg` |
| `arcanea-records-cover` | 1:1 | 17,870 B | `22dcdf41f8addd1d` | [arcanea-records-cover.webp](../../../../sca-product-studio-os/commerce/assets/generated/arcanea-records-cover.webp) | `arcanea_records_cover_1796689023101.jpg` |
| `frankx-anthology-cover` | 2:3 | 28,868 B | `c7d6db0d44c20b02` | [frankx-anthology-cover.webp](../../../../sca-product-studio-os/commerce/assets/generated/frankx-anthology-cover.webp) | `frankx_anthology_cover_v2_1796689053268.jpg` |
| `sanctuaries-horizon` | 16:9 | 21,214 B | `22c0ed21f08144d3` | [sanctuaries-horizon.webp](../../../../sca-product-studio-os/commerce/assets/generated/sanctuaries-horizon.webp) | `sanctuaries_horizon_1796689077160.jpg` |

---

## 4. Self-Hosted SIL OFL 1.1 Fonts

Full licence ledger: [LICENCES.md](../../../../sca-product-studio-os/commerce/assets/fonts/LICENCES.md) · Embedded in Worker (`studio-os-fonts.ts`) and served from `/product-studio/fonts/` in Observatory (zero external font CDNs).

| Family | Style & Weight | Subset WOFF2 Size | Licence | Reserved Font Name |
|---|---|---|---|---|
| `Manrope` | normal `400 800` | 22,408 B | SIL OFL 1.1 | None |
| `Literata` | normal `400 700` | 106,988 B | SIL OFL 1.1 | None |
| `Literata` | italic `400 700` | 98,712 B | SIL OFL 1.1 | None |
| `JetBrains Mono` | normal `400 700` | 36,792 B | SIL OFL 1.1 | None |
