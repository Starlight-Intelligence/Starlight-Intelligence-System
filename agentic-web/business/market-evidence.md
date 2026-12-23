# Market evidence: brand context for agents

Snapshot as of 2026-12-13. Source: Product Hunt catalogue (search via the Product Hunt connector). Points and dates are as listed on Product Hunt on that day; treat them as a dated snapshot, not live figures.

Search-volume evidence is missing: the Semrush account connected to this workspace had no API units left on 2026-12-13, so no keyword volumes were pulled. Rerun `phrase_these` for `llms.txt;brand voice ai;brand guidelines ai;ai brand kit;agent card` once units are available.

## What the snapshot shows

The category "brand context for agents" has formed in the last six months, and every entrant is a hosted service. None publishes an open file format that a brand serves from its own domain.

| Product | Launched | What it is | Model | Relation to BCM |
|---|---|---|---|---|
| Rainbrand | 2026-11-05 (117 pts, #9) | "The brand layer for agents", MCP server, YC Spring 2026 | Closed, hosted | Direct competitor on the job. Candidate consumer: it could read `/.well-known/brand-context.json` as an import source. |
| Brandfetch MCP | MCP added; latest launch 2026-12-11 | Logos, colors, fonts and "brand context" for 50M+ brands | Closed, third-party scraped | Supplies what a brand looks like, as seen from outside. BCM carries what the brand itself permits and claims. Complementary. |
| OnBrand by SlideSpeak | 2026-06-22 (101 pts, #13) | "Design context for AI agents" | Open source | Closest in spirit. Covers design only; no voice, claims or agent policy. |
| Textok | 2024-01-03 (146 pts) | Brand voice and tone automation | Closed SaaS | Voice only, inside one tool. |
| Guideit, Ethos, Corebook, Niice | 2022–2025 | Brand guideline generators and hubs for humans | Closed SaaS | Human-readable guidelines. No agent-facing contract. |
| LLMs.txt generators (two products) | 2024-11, 2025-07 | Generate `llms.txt` for a site | Closed tools | Adjacent: discovery only, no brand semantics. BCM links from `llms.txt`. |
| AGENTS.md (OpenAI) | 2025-08-21 (219 pts) | A file convention for coding agents | Open convention | Precedent: a plain file at a known path can become a de facto standard quickly. |

## Positioning that follows

1. **Own the file, not the service.** Rainbrand and Brandfetch prove demand for agent-readable brand data. Both are hosted. BCM is the publisher-owned, signed file those services can import, the way `robots.txt` sits under every crawler.
2. **Lead with what nobody else carries.** Design tokens are crowded (Brandfetch, OnBrand, Figma). Claim states also exist in Brand Context Protocol (`use_status`), so lead with what BCM ships: a reference copy gate and a per-action agent policy that denies by default. Describe these as what BCM does, not as what BCP or AdCP lack; BCP has a validator and names claim-checking tools.
3. **Make adoption cheap for the competitors.** Ship an importer note in the RFC tracker addressed to MCP-based brand services: read BCM when present, fall back to scraping when absent.
4. **Follow the AGENTS.md path.** One file, one well-known path, a validator, and reference adopters. Governance before a neutral home is chosen stays an open decision.

## Gaps in this evidence

- No search-volume data (Semrush units exhausted).
- Product Hunt coverage skews to launches; enterprise brand-governance vendors (Frontify, Bynder) are not represented and should be checked before any public claim about the category.
- Points measure launch-day attention, not adoption.
