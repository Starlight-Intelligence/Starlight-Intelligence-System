# Media, Partner Assets, and Anti-Slop Editorial Workflow

> Estate-wide production standard for websites, newsletters (*Frontier Intelligence*, *Starlight Horizon*, *Body of Work*, *The Living Atlas*, *Freedom Engine*), and interactive product launches.

---

## 1. The 4-Tier Media Hierarchy

Every visual asset on an estate property or newsletter issue is selected from the highest-credibility tier that fits the editorial job. Never generate decorative AI art when a real product capture, attributed partner press asset, or code-rendered diagram communicates more clearly.

| Tier | Source & Format | When to Use | Non-Negotiable Standard |
|---|---|---|---|
| **Tier 1 — Primary Partner & Product Media** | Official press-kit imagery, YouTube/Vimeo/X oEmbed launch demos behind custom click-to-play posters, GitHub release cards, and 2x retina product captures via Browser Hub (`http://localhost:9223`). | Covering frontier AI releases (*The Horizon Cut*), partner integrations, ecosystem teardowns, or showing live product behavior. | Must carry crisp source attribution (`Source: Anthropic Engineering · Dec 2026`) and direct primary link. Never crop out attribution or imply partnership where none exists. |
| **Tier 2 — Code-Rendered Diagrams & Live Charts** | React/SVG architectural schematics, D2/Mermaid rendered with strict brand tokens, Satori (`@vercel/og`) 2x PNG exports for email/social, and Observable Plot / Recharts backed by verified JSON/APIs. | System architectures, multi-agent flows, cost/latency comparisons, pricing/margin math, and newsletter visual plates. | **Never ask an image generator to render diagrams or charts with text.** All labels are code-rendered, crisp at 2x, and paired with `last_verified` timestamps when showing live numbers. |
| **Tier 3 — Crisp UI & Product Motion** | HyperFrames and Remotion (`starlight-remotion-lab`) programmatic motion sequences (15–45s MP4/WebM with poster frames and `prefers-reduced-motion` static fallbacks). | Product walkthroughs, interactive tool demos, and release highlights where motion clarifies state transitions. | No gratuitous 3D/glow chrome. Motion must explain state, latency, or workflow transformation. |
| **Tier 4 — Bespoke Generated Imagery & Video** | Native Antigravity / NanoBanana (`nb-image`) / Veo first; Higgsfield strictly behind an approved `/hf-plan` and weekly credit cap (`TRUTH.md` §5a.7). | Magazine cover plates on flagship *Frontier Intelligence* essays, authored worlds (*Arcanea*, *Anime Legends*, *Starlight Sanctuaries*), and conceptual hero scenes. | **Zero baked-in text** inside generated bitmaps (overlay headlines/metrics in HTML/SVG). Mandatory intent packet (subject, camera, lighting, material, palette, negative constraints) + human-eye inspection before commit. |

---

## 2. API & Provenance Spine

| Job | Canonical Source / API | Output / Store |
|---|---|---|
| **Frontier AI & Partner Feeds** | Official RSS/Atom + GitHub Releases API (Anthropic, OpenAI, Google DeepMind, Vercel, Cloudflare, Linear, Hugging Face) | Weekly *Horizon Cut* research queue |
| **Live Model & Cost Telemetry** | OpenRouter Models/Rankings API + public eval benchmarks | Code-rendered Tier 2 charts & *The Frontier Stack* index |
| **Official Video & Demo Embeds** | YouTube Data API v3 + oEmbed API (YouTube, Vimeo, X, Figma, Loom) | Click-to-play poster cards in web essays & newsletters |
| **Partner Vector Marks** | Curated local SVG press-kit library + Simple Icons / Brandfetch | Sharp monochrome/token-matched partner marks in matrices |
| **Diagram & Social Rendering** | Satori (`@vercel/og`) + Browser Hub (`:9223`) 2x PNG capture | Web SVG + identical 2x PNG for email & X/LinkedIn/Substack Notes |
| **Asset & Provenance Ledger** | Cloudflare R2 (`TRUTH.md` §2 default) + VIS 3.0 (`visual-intelligence`) manifest | `{ source_url, license, attribution, alt, taste_score }` |

---

## 3. The 4-Gate Pre-Ship Bar

Every public page, waitlist door, and newsletter edition must clear all four gates before `gh pr ready`:

### Gate 1 — Structural Copy Gate (`scripts/lint-editorial-craft.mjs`)
- **Negation-Formula Ceiling:** Maximum **1** `"X, not Y"` / `"rather than"` contrast construction per marketing page. State directly what the product is and what it does.
- **Zero Public Compliance/QA Leakage:** Internal engineering disclaimers (`GENERATED_DRAFT`, `worked example, not a measurement`, `not a signed credential`, `may not open`, `no date and no price`, `no announced launch date`, `no tricks, no pressure`) never appear in public copy. Early access is stated cleanly: what works today, what opens next, and whether payment is collected.
- **Zero Stale Employer / Vanity Claims:** No `Oracle Cloud AI` / `Oracle EMEA` positioning and no unverified static `downloadsCount` counters (`TRUTH.md` §0, §1).
- **The 30% Cut Rule:** Trim 30% of prose before ship; crisp verbs beat abstract adjectives.

### Gate 2 — Declutter & Card Test
- **One Job Per Surface:** Consolidate overlapping waitlists, duplicate offer routes, and stacked form boxes into focused, high-conviction surfaces.
- **Card Test:** If removing a box border, shadow, and background does not harm interaction or comprehension, delete the box and use typography, spacing, and 1px hairline dividers instead.
- **No Fake UI Mockups:** Never build fake miniature browser/email-client chrome out of glowing dots and gray placeholder bars when real product UI, real copy, or a clean code-rendered schematic belongs there.

### Gate 3 — Real Media Gate
- Every hero viewport carries either an interactive product surface, a real 2x capture, an attributed Tier 1 partner asset, a Tier 2 code-rendered diagram, or an inspected Tier 4 editorial plate.

### Gate 4 — Refero Reference Lock & Independent Visual Critique
- Lock one primary Refero style reference per surface before editing UI (`refero_search_styles` → `refero_get_style`). Preserve its canvas, type hierarchy, and accent discipline rather than averaging styles into safe indigo/cream slop.
- Verify desktop (`1440px`) and mobile (`390px`) renders via Browser Hub (`:9223`) before handoff.
