---
name: vision/second-brain-visualizations
domain: vision
description: Design, build, and govern interactive 3D and 2D Second Brain visualizations across City, Garden, Mycelium, Data Streams, and Memory Palace metaphors. Enforces Markdown-as-authority, --public-only privacy boundaries, hardware compute tier scaling, and anti-slop R3F/Three.js craft.
triggers:
  keywords:
    - "second brain visualization"
    - "memory palace"
    - "knowledge city"
    - "digital garden"
    - "mycelium"
    - "data streams"
    - "frankx-palace"
    - "memory-graph.public.json"
    - "3d second brain"
    - "compute tier"
  agents:
    - "starlight-visionary"
    - "starlight-weaver"
    - "starlight-architect"
  intents:
    - "second-brain-visualization"
    - "spatial-knowledge-ui"
    - "3d-memory-palace"
priority: high
load_level: core
---

# Second Brain Visualizations

Spatial interfaces make persistent agent and human memory inspectable without turning the renderer into a second source of truth. Every scene in this system projects Markdown authority through a strict privacy boundary and scales down cleanly to accessible 2D.

## Authority & Non-Negotiable Rulings

1. **Markdown is the authority.** Canonical memory lives in frontmatter Markdown across `starlight-memory-vault`, SIS `memory/vaults/` (Strategic, Technical, Creative, Operational, Wisdom, Horizon), the human Obsidian vault (`C:\Users\frank\OneDrive\Dokumente\Vault\Second Brain` governed by `obsidian-second-brain`), and `second-brain-os` (`brain/`).
2. **Graphs and wikis are rebuildable projections.** `starlight.memory-graph.v1` (`~/.starlight/memory-graph.json`) and the Karpathy wiki (`C:\Users\frank\starlight\wiki`) are compiled views, never canon. Visualizers read projections; they never mutate canonical Markdown directly unless routed through an explicit capture/write-zone contract.
3. **Public surfaces receive `--public-only` projections only.** Any web route, Vercel preview, or commercial demo (`frankx-palace`, `starlightintelligence.org`, showcase builds) may consume only `privacy_class=public` summaries (`memory-graph.public.json` or sanitized aggregates). Never expose raw note bodies, `oracle-work/`, `private/`, personal identifiers, secrets, or absolute local filesystem paths.
4. **Paused routines stay paused.** `StarlightDreaming` remains Disabled until Frank explicitly names that task. `gbrain` (`127.0.0.1:7318`) is an optional single-writer local accelerator with approval-gated ingest — never canon and never a hard dependency for rendering.
5. **External stores are adapters, not authority.** Mem0, Supermemory, Letta, Graphiti, Cognee, and Hindsight are optional mirrors or benchmarks behind `starlight-memory` provider contracts.

## Activation

Use this skill when:
- Building or modifying any Second Brain 3D/2D route in `frankx-palace`, `Starlight-Intelligence-System/site`, `starlight-knowledge-tree`, or `frankx-mind-palace`.
- Mapping `starlight.memory-graph.v1`, Obsidian backlinks, Karpathy wiki pages, or pipeline telemetry into spatial geometry.
- Selecting WebGL quality budgets across local laptops, workstation GPUs, cloud showcases, or reduced-motion 2D fallbacks.
- Packaging a visualization scene or skill pack for community MIT release vs. commercial studio/agency kits (fail-closed on Doctrine 0 money gates).

Do NOT use this skill to bypass `obsidian-second-brain` write zones or to publish non-public graph exports.

## The Five Visual Metaphors

Each metaphor answers a different cognitive question against the same underlying `SecondBrainDataset` schema. Never treat them as five color swaps of one scene.

| Mode ID | Metaphor | Core Question | Geometry & Spatial Mapping | Primary Signal |
|---|---|---|---|---|
| `city` | **Knowledge City** | *Where is density, connectivity, and active work clustered?* | Domain districts on an obsidian grid; architectural towers sized by node weight and link degree; warm gold (`#f4c97a`) lit bands for recency; overhead transit arcs for cross-domain edges. | Structural scale & domain density |
| `garden` | **Living Digital Garden** | *How mature are these ideas and how have they grown over time?* | Terraced domain plots; node maturity (`seed` -> `growing` -> `evergreen`) mapped to botanical canopy forms; concentric temporal rings (`created` -> `updated`); warm light-pollinators moving along active `[[wikilink]]` edges. | Organic maturity & temporal rings |
| `mycelium` | **Bioluminescent Mycelium Web** | *How do raw captures and bus atoms nourish published work?* | Translucent dark soil horizon plane: subterranean violet/gold (`#c9b6ff` / `#f4c97a`) hyphae splines pulsing with signal packets (raw captures, memory bus, episodic links) feeding sculpted fruiting-body monoliths above ground (evergreen notes, wiki pages, blessed artifacts). | Subterranean provenance -> surface synthesis |
| `streams` | **Data Streams Telemetry HUD** | *What is flowing through the Second Brain pipeline right now?* | Six terraced architectural stage planes (`Capture` -> `Privacy Veil` -> `Markdown Authority` -> `Derived Graph` -> `Karpathy Wiki` -> `Multi-Harness Recall`) with directional packet streams, throughput/privacy counters, and a `0–100%` session time-scrubbing ring. | Live pipeline state & privacy gating |
| `palace` | **Sovereign Memory Palace** | *What are the enduring canonical pillars and blessed systems?* | Six distinct geometric vault artifacts (Strategic `◆`, Technical `⬡`, Creative `✦`, Operational `▸`, Wisdom `◎`, Horizon `↗`) — never six identical spheres — rendered with legible `MeshTransmissionMaterial`, orbital filaments, and click-to-focus spatial cards. | Named artifacts & curatorial permanence |

## Hardware Compute Tier Selection

Select the tier dynamically from client hardware probes or an explicit user override, and always expose an instant downgrade path:

| Tier ID | Target Hardware Profile | DPR & AA | Lighting & Postprocessing | Node / Edge Budget | Transmission Settings |
|---|---|---|---|---|---|
| `laptop` | Integrated GPU & ultrabooks (e.g., Intel Core Ultra 7 255H + Arc 140T 16GB / 31.4GB RAM, or Apple Silicon base) | `dpr={[1, 1.5]}`, `antialias: true` | Warm key + cool rim, soft shadows optional, selective bloom disabled if frame time > 22ms | `<= 250` instanced nodes, `<= 400` arcs | `samples={6}`, `resolution={128}`, `backside={false}` |
| `workstation` | Apple M-Pro/Max or mid-tier discrete desktop GPU | `dpr={[1, 2]}`, `antialias: true` | Warm key + cool rim + soft contact shadows, `SelectiveBloom` (`luminanceThreshold={0.9}`) | `<= 1,500` instanced nodes, `<= 2,500` arcs | `samples={8}`, `resolution={256}`, `backside={false}` |
| `ultra` | Discrete RTX 4080/4090+ local or cloud GPU workstation | `dpr={[1, 2]}`, `antialias: true` | Full `ACESFilmicToneMapping`, HDRI (`0.4–0.6`), `SelectiveBloom`, cursor-proximity rim fill | `<= 3,500+` instanced nodes, full graph | `samples={12}`, `resolution={256}`, `backside={true}` (hero only) |
| `accessible-2d` | `prefers-reduced-motion: reduce`, WebGL disabled, headless CI, mobile low-power | N/A (SVG/DOM) | Zero WebGL; static high-contrast SVG/HTML topology across all 5 metaphors | Full sanitized summary list & filtered SVG graph | N/A |

## `--public-only` Privacy Boundary Enforcement

Before any visualization API route, static JSON bundle, or client component consumes Second Brain data, enforce this firewall:

1. **Allowlisted fields only:** `id`, `title` (or sanitized public label), `vault` / `domain`, `kind`, `status` (`seed | growing | evergreen`), `tags` (non-sensitive hierarchical domain tags), `ring` / `dateBucket`, `degree`, and sanitized `edges`.
2. **Hard strip list (reject or omit at loader boundary):**
   - Any node where `privacy_class !== "public"` when `mode === "public"` or when running in a deployed/cloud environment (`NODE_ENV === "production"` without explicit local loopback opt-in).
   - Raw Markdown `body`, `excerpt` from private files, `oracle-work/*`, `private/*`, `_meta/*`, `.obsidian/*`, email addresses, tokens/credentials, and absolute local filesystem paths (`C:\Users\...`, `/Users/...`, `/home/...`).
3. **Explicit provenance badge:** Every API payload must declare its `source` (`"local-sanitized"` vs. `"showcase-fallback"`) so operators and buyers never mistake curated showcase fixtures for live local graph telemetry.
4. **Zero accidental Git/build leakage:** Never commit `~/.starlight/memory-graph.json` or raw vault exports into web app `public/` or `data/` directories.

## Three.js / R3F Craft & Anti-Slop Rules

Grounded in `frankx-palace/DESIGN.md`, `frankx-palace/MOTION.md`, and `docs/research/published/premium-3d-memory-palace-2026-05-17.md`:

- **Palette on void:** `#09090b` void, `#ecedf1` primary ink, `#9aa1ad` muted text, `rgba(255,255,255,.08)` hairlines, `rgba(255,255,255,.03)` + `backdrop-filter: blur(12px)` glass, `#f4c97a` gold (primary/blessing/recency), `#c9b6ff` violet (memory/witness). Never use pure `#000` or lavender "VibeCode" gradients.
- **Typography:** Geist Sans (UI/body), Instrument Serif (editorial witness titles, used sparingly), Geist Mono (counts, coordinates, week/ring codes).
- **Lighting rig:** One warm directional key (`#ffe5cc`, `1.2`), one cool rim (`#7da3ff`, `0.3`), HDRI ambient at `0.4–0.6`, and `THREE.ACESFilmicToneMapping`. Never stack N point lights.
- **Legible glass:** Keep `MeshTransmissionMaterial` restrained (`thickness={0.25}`, `roughness={0.05}`, `chromaticAberration={0.02}`, `ior={1.15}` easing toward `1.5` on hover) so inner geometry and labels remain crisp.
- **Intent-bound motion:** Zero idle wobble at rest. Animate on mount, hover, selection, or time-scrub using `expoOut` (`[0.22, 1, 0.36, 1]`) and damped camera lerps.
- **Selective bloom only:** Isolate emissive cores/filaments via high `luminanceThreshold` (`>= 0.9`). Never apply global bloom, Drei `<Stars />`, or `<Environment preset="city" />`.
- **Next.js / React 19 SSR safety:** Wrap all R3F canvases in `dynamic(..., { ssr: false })`, wrap `useSearchParams()` inside `<Suspense>`, and resolve client API/asset fetches against `basePath` (`PALACE_BASE_PATH ?? "/mind-palace"`).
- **Keyboard & accessibility parity:** Support `1`–`5` metaphor switching, `ArrowLeft`/`ArrowRight` node stepping, `Escape` reset, and automatic fallback to `AccessibleCanvas2D` when WebGL is unavailable or `prefers-reduced-motion` is active.
- **Copy discipline:** Zero emoji as UI; zero AI-slop hype filler or corporate clichés (obey `frankx-palace/DESIGN.md` refusal list).

## Verification Checklist

1. Confirm `next build` and `tsc --noEmit` succeed with zero SSR Three.js or `useSearchParams` Suspense errors.
2. Inspect the live API JSON response and verify zero `oracle-work/`, `private/`, raw bodies, emails, or local absolute paths appear.
3. Verify keyboard navigation (`1`–`5`, arrows, `Escape`), compute-tier switching (`laptop`, `workstation`, `ultra`, `accessible-2d`), and `prefers-reduced-motion` fallback.
4. Keep Doctrine 0 intact: commercial checkout flows remain human-gated staging/preview surfaces unless explicitly wired and approved by Frank.
