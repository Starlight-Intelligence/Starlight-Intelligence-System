# Starlight for the agentic web

Agents now have open contracts for tools (MCP), for each other (A2A), for page actions (WebMCP), for discovery (ARD, AI Catalog) and for reading (llms.txt, Content Signals). None of them tells an agent **who it speaks for**: the voice, the claims it can prove, and what it may do in a brand's name. Two brand-level formats do exist, Brand Context Protocol (`/.well-known/brand.md`) and AdCP's `brand.json`; see [SPEC section 9](bcm/SPEC.md#9-relationship-to-other-standards).

This directory proposes a draft open standard, the **Brand Context Manifest (BCM)**, and builds the Starlight brand on top of it as the reference implementation. Every layer below reads the same manifest, so a skill, a page and a post all follow one source of truth.

> **Status:** draft proposal, v0.1. Not endorsed by any standards body. The reference checker, signer and copy gate run today with zero dependencies on Node 20+.

## The stack

```text
                ┌──────────────────────────────────────────────────────┐
  Business      │ offer architecture · product spec · GTM playbook     │  business/
                └───────────────▲──────────────────────────────────────┘
                ┌───────────────┴──────────────────────────────────────┐
  Content       │ pillar → atoms · distribution matrix · weekly cadence │  content/
                └───────────────▲──────────────────────────────────────┘
                ┌───────────────┴──────────────────────────────────────┐
  Web design    │ DTCG tokens → CSS · landing template · contrast rules │  design/
                └───────────────▲──────────────────────────────────────┘
                ┌───────────────┴──────────────────────────────────────┐
  Skills        │ reader · copy gate · web designer · atomizer ·        │  skills/
                │ product forge · agent-ready site   (SKILL.md)         │
                └───────────────▲──────────────────────────────────────┘
                ┌───────────────┴──────────────────────────────────────┐
  Standard      │ Brand Context Manifest: schema · rules · copy gate ·  │  bcm/
                │ DSSE signing · conformance L1–L3                      │
                └───────────────▲──────────────────────────────────────┘
                ┌───────────────┴──────────────────────────────────────┐
  Agentic web   │ /.well-known/brand-context.json · A2A card extension ·│  web-kit/
                │ llms.txt · AI Catalog · Content Signals · <link rel>  │
                └──────────────────────────────────────────────────────┘
```

## What each layer gives you

| Layer | Directory | What it does | Proof |
|---|---|---|---|
| Standard | [`bcm/`](bcm/) | Spec, JSON Schema, semantic rules S1–S11, copy-gate findings C0–C9, transport findings T1–T2, Ed25519/DSSE signing, conformance levels | `node --test agentic-web/bcm/test/bcm.test.mjs` |
| Web kit | [`web-kit/`](web-kit/) | Drop-in well-known files for any site, with the A2A AgentExtension binding | Test: served manifest equals the reference |
| Skills | [`skills/`](skills/) | Six Agent Skills that load the manifest instead of copying brand rules into prompts | `python3 .claude/ci/agent-lint.py agentic-web/skills` |
| Web design | [`design/`](design/) | W3C DTCG tokens, a generator to CSS, a landing template that passes the copy gate | CI diff of generated CSS; copy gate on the page |
| Site | [`site/`](site/) | The Starlight site, built from the manifest: live copy gate, claims with their states, permissions, and the manifest and schema at their published paths | `node --test agentic-web/site/test/site.test.mjs` |
| Content | [`content/`](content/) | Pillar-to-atom system, weekly cadence, templates with a gate line on every atom | Each atom records its gate result |
| Business | [`business/`](business/) | Offer ladder with honest states, pricing method, product spec template, GTM playbook | Offers and claims land in the manifest and pass `bcm check` |

## Publish your own in five minutes

Follow [`bcm/QUICKSTART.md`](bcm/QUICKSTART.md): one downloaded file, `init`, upload, `check --url`. CI runs that path end to end on every change.

## Try it in one minute

```bash
# Validate the Starlight manifest and see its conformance level
node agentic-web/bcm/bcm.mjs check agentic-web/bcm/examples/starlight.brand-context.json --origin https://starlightintelligence.ai

# Gate some copy before it ships
echo "Unlock the power of fully autonomous agents." \
  | node agentic-web/bcm/bcm.mjs copy agentic-web/bcm/examples/starlight.brand-context.json - --publish

# Sign the manifest and reach L3
node protocol/sign.mjs keygen ./keys
node agentic-web/bcm/bcm.mjs sign agentic-web/bcm/examples/starlight.brand-context.json --key keys/sip-signing.key --out bcm.dsse.json
```

## What BCM adds

- **It composes.** BCM binds into A2A through the existing `AgentExtension` mechanism, sits next to llms.txt and ARD at a well-known path, points at DTCG tokens, and lists SKILL.md packages. It replaces none of them.
- **It is checkable.** Every field drives a rule or a gate. Brand philosophy stays in the linked brand book.
- **Claims have states that gate copy.** Brand Context Protocol also gives claims a use status. BCM's reference checker blocks copy that cites a claim beyond its state. States: `verified_live`, `verified_preview`, `in_development`, `vision`, `unknown`. Agents attach qualifiers to anything not live. This comes straight from the Starlight brand pack's claims policy and generalizes to any brand.
- **It narrows, never grants.** A manifest can stop an agent from publishing or transacting. It can never give an agent more than its principal did.

## How the Starlight brands use it

Each brand publishes its own manifest and its own offer ladder. `brand.related` declares the boundaries, so an agent writing for Starlight never imports FrankX's personal voice or Arcanea's canon.

| Brand | Manifest | Status |
|---|---|---|
| Starlight Intelligence | [`bcm/examples/starlight.brand-context.json`](bcm/examples/starlight.brand-context.json) | Reference, L2 (L3 once signed and deployed) |
| FrankX | to write | — |
| Arcanea | to write | — |

## Governance

Changes go through the RFC process in [`bcm/GOVERNANCE.md`](bcm/GOVERNANCE.md). Promoting BCM into the SIP substrate is a substrate-tier change and needs `/starlight-board` first; this directory does not touch `SIP.md`.
