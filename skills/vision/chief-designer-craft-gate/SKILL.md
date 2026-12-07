---
name: chief-designer-craft-gate
description: Chief Designer daily craft gate for web routes, zero-CDN interactive Whop HTML5 apps, and visual assets. Enforces Design Taste Kernel rules, 375px-to-1440px responsive layout, reduced-motion parity, browseros-neo or CDP inspection, and native image generation priority. Use when reviewing UI or visual deliverables.
domain: vision
version: 2026-12-07
status: stable
activation_rule_id: vision-chief-designer-craft-gate
---
# Chief Designer Craft Gate

> "Static hierarchy and mobile clarity come first. If a surface fails at 375px or relies on external CDNs offline, it does not ship."

**Built on SIP** — Starlight Intelligence Protocol v1.1.1.

## When This Skill Activates

- **Keywords / phrases:** chief designer, craft gate, design taste kernel, visual qa, mobile viewport, zero-cdn app, reduced motion, browseros-neo, cdp hub.
- **Agents:** `starlight-chief-designer`, `starlight-weaver`, `starlight-cinematic-web-architect`, `starlight-asset-ui`, `starlight-asset-quality`.
- **Intents:** visual-qa-gate, responsive-design-audit, zero-cdn-verification, asset-review.

## Procedure

### 1. Load Design Kernel & Quality Standards
Read `C:/Users/frank/.starlight/policies/product-outcome-quality.md` and the Design Taste Kernel (`DESIGN_TASTE.md`, `WEB_EXPERIENCE_STANDARD.md`, `MOTION_TASTE_RUBRIC.md`, `VISUAL_QA_GATE.md`) plus the brand's `CREATOR.md` / `COPY.md` before scoring any artifact.

### 2. Static Structure & Mobile-First Audit
1. Check typography scale, contrast, spacing rhythm, and primary user action before evaluating animation.
2. Verify responsive layout across `375px`, `768px`, and `1440px` viewports with zero horizontal overflow and legible text at thumbnail/mobile size.
3. Verify `prefers-reduced-motion` static fallback, keyboard focus visibility, and print-friendly layout rules.

### 3. Zero-CDN Whop HTML5 App Verification
For embedded product apps (`index.html`, `atlas.html`, `desk.html`):
- Confirm zero external `<script src="https://...">`, `<link href="https://...">`, or `@import` CDN dependencies.
- Confirm inline CSS, inline SVG diagrams/icons, and embedded `<script type="application/json">` data parse cleanly.

### 4. Browser Inspection & Honest Fallback
- Inspect via `browseros-neo` MCP first, or connect to the central CDP multiplexer (`http://localhost:9223/wsEndpoint`). Never launch standalone `playwright.launch()`.
- If both `browseros-neo` and CDP hub are unreachable, run deterministic Node DOM/CSS/JS syntax checks and explicitly record `UNVERIFIED (CDP/browseros-neo unavailable)` in the receipt.

### 5. Media Policy Gate
- Route raster art through native `generate_image` or NanoBanana (`nb-image`) first.
- Never invoke Higgsfield MCP or skills without a written, founder-approved `/hf-plan`.

## Boundaries

- Never mark visual QA as passed without either live screenshot/DOM inspection or explicit fallback verification with honest `UNVERIFIED` live-render disclosure.
- Never import Arcanea lore or imagery into Starlight, FrankX, or Agentic Income product surfaces.

## Done Condition

Structured `PASS` or `REVISE` craft receipt emitted with inspected file paths, zero-CDN check result, viewport coverage, and honest browser QA status; reusable design patterns recorded in `memory/vaults/creative-vault.md`.
