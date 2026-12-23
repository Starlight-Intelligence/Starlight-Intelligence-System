---
name: brand-web-designer
description: Design or build a web page for a brand from its Brand Context Manifest and DTCG tokens, so layout, color, type and motion follow the brand rules and the copy passes the gate. Use when asked to make a landing page, product page, launch page or site section for a brand that publishes a manifest.
---

# Brand web designer

## Result

A static page (HTML plus CSS custom properties generated from the DTCG tokens) that meets the manifest's design rules, passes the copy gate, and meets WCAG 2.2 AA contrast.

## Triggers

- A request for a page, section or component for a named brand.
- A redesign where the brand already has tokens.

## Read and write scope

- Reads: the manifest, its DTCG token file, `agentic-web/design/templates/landing.html`.
- Writes: the new page and its stylesheet in the target project, on a branch.

## Procedure

1. Load the manifest with brand-context-reader. Note `design.rules` and `design.forbidden`.
2. Map tokens to CSS custom properties (`--color-canvas`, `--font-display`, and so on). Use the colour `hex` member; keep units from dimension tokens.
3. Start from `agentic-web/design/templates/landing.html`. Structure: one clear promise, one primary action in the primary color, proof that cites registered claims, offers from `offers[]` with their state, and the AI disclosure where required.
4. Use only assets whose `approval` is `approved`. Use text or a neutral placeholder otherwise.
5. Check contrast for every text and background pair against WCAG 2.2 AA (4.5:1 body, 3:1 large text).
6. Respect `prefers-reduced-motion`: motion settles to its final frame.
7. Run brand-copy-gate on all visible text with `--publish`.

## Done when

Contrast pairs are listed with ratios that pass, `bcm copy --publish` exits 0 on the page text, and a screenshot at 390px and 1440px shows no forbidden pattern.

## Boundaries

- Never invent a colour, font or logo the manifest does not provide.
- Never show an offer as available when its state is `in_development`, `vision` or `unknown`; label it.
- Does not deploy. Hand off to agent-ready-site or the owner.
