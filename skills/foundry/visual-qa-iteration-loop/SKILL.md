---
name: visual-qa-iteration-loop
description: Run headless Chromium/Edge CDP rendered inspections and independent 30-point critic scoring across Product Studio OS deliverables with bounded Round 1 to Fix to Round 2 convergence.
---

# Visual QA Iteration Loop

## Outcome

Verify that every Product Studio OS web surface, hub interface, and HTML deliverable achieves `>= 26/30` on an independent critic rubric across both desktop (`1440x900`) and mobile (`390x844`) viewports with zero layout, contrast, or truth-rule blockers.

## Use this skill when

- Evaluating `/studio-os` (Worker Hub), `/product-studio` (Observatory), `starlight-command` views, or any studio deliverable HTML/web page before Gate G5.
- Running a multi-round visual polish cycle with screenshot and JSON/Markdown receipt evidence.

## 30-Point Rubric (6 Dimensions x 5 Points)

1. `firstReadAndHierarchy` (0–5) — Clear focal point, above-the-fold value proposition, scannable heading hierarchy.
2. `brandFitAndDistinctiveness` (0–5) — Accurate brand palette/register, zero generic AI slop, no cross-brand canon leakage.
3. `craftAndTypography` (0–5) — Cohesive font scale, spacing discipline, card alignment, reduced-motion support.
4. `accessibilityAndResponsiveness` (0–5) — Semantic `<main>`/`<nav>`/`<header>` landmarks, zero horizontal overflow (`scrollWidth <= clientWidth`), contrast compliance.
5. `factualAccuracyAndProvenance` (0–5) — Honest stage/metric claims, `TRUTH.md` compliance, literal Sanctuaries descriptor when applicable.
6. `offerClarityAndFormatCompleteness` (0–5) — Explicit target users, deliverable formats, waitlist `priceBand` capture, and fail-closed checkout posture.

**Verdict Thresholds:** `PASS` (`>= 26` and `0` blockers) · `ITERATE` (`22–25`) · `RESTART` (`< 22` or blocker). Maximum `3` rounds.

## Procedure

1. **Rendered Browser Inspection (CDP):**
   - Probe `http://127.0.0.1:9223/wsEndpoint` first per the CDP Hub Mandate; if offline, launch headless `chrome.exe` or `msedge.exe` with `--headless --remote-debugging-port` and connect over Node 24 native `WebSocket`.
   - Measure `1440x900` (desktop) and `390x844` (mobile): `scrollWidth <= clientWidth`, landmark presence, image load completeness, heading structure, and `prefers-reduced-motion` handling.
   - Capture PNG screenshots for each round (`docs/ops/visual-qa/*.png`).
2. **Independent Critic Pass (`Maker != Checker`):**
   - Score the rendered DOM and screenshots using an independent evaluator context separate from the page author.
3. **Bounded Fix & Re-Verify:**
   - If `ITERATE` or `RESTART`, apply surgical CSS/DOM/copy fixes for the named findings and re-run `node tools/product-studio/visual-qa-loop.mjs` to log Round 1 -> Round 2 progression.

## Evidence Rules

- Never mark `browserRendered: true` unless an actual Chromium/Edge CDP session measured the DOM and captured screenshots.
- Store deterministic JSON + Markdown QA receipts alongside round screenshots in `docs/ops/visual-qa/`.
