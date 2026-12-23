# Brand Context Manifest (BCM) v0.1

**Status:** Draft proposal, 13 December 2026. Not endorsed by any standards body. Breaking changes are expected before v1.0.
**Editors:** Starlight Intelligence.
**License:** Specification text CC-BY-4.0; schema and reference code MIT.
**Schema:** [`brand-context.v0.1.schema.json`](brand-context.v0.1.schema.json) (JSON Schema 2020-12)
**Reference implementation:** [`bcm.mjs`](bcm.mjs) (Node 20+, zero dependencies)

The key words MUST, MUST NOT, SHOULD, SHOULD NOT and MAY are to be interpreted as described in BCP 14 (RFC 2119, RFC 8174) when, and only when, they appear in all capitals.

## 1. The problem

Agents already have contracts for tools (MCP), for each other (A2A), for page actions (WebMCP), for discovery (ARD and AI Catalog drafts) and for reading content (llms.txt, Content Signals). None of them tells an agent who it is speaking for. Two brand-level formats exist (section 9); BCM's contribution is a claim model and agent policy that a reference checker turns into a gate.

When an agent drafts a launch post, answers a buyer, or builds a landing page for a brand, it needs to know four things that today live in PDFs and Notion pages:

1. **Voice.** How the brand sounds, which words it avoids, which terms are protected.
2. **Claims.** Which statements are true, true only in preview, planned, or aspirational, and the evidence behind each.
3. **Permissions.** Whether the agent may describe, quote, draft, publish or transact in the brand's name, and what it must disclose.
4. **Surface.** The design tokens, approved assets and current offers.

BCM puts those four things in one machine-readable file at a well-known location, with a reference checker that turns them into a gate agents run before they ship anything.

## 2. Design principles

- **Compose, do not replace.** BCM links to the A2A Agent Card, MCP server cards, AI Catalog, llms.txt and Agent Skills. It never redefines them.
- **Deny by default.** An action the manifest does not allow is denied. A claim the manifest does not register has the manifest's default state, which SHOULD be `unknown`.
- **Checkable over aspirational.** Every field exists because a program can act on it. Brand philosophy belongs in the linked voice source, not in the manifest.
- **Truth has states.** A claim is `verified_live`, `verified_preview`, `in_development`, `vision` or `unknown`. Copy that relies on a non-live claim carries the claim's qualifier.
- **Signed bytes, not re-serialized JSON.** Verification covers the exact bytes served.

## 3. Discovery

A publisher MUST serve the manifest at:

```
https://{host}/.well-known/brand-context.json
```

with `Content-Type: application/json`. The serving `{host}` MUST appear in `brand.domains` (rule S1). A publisher SHOULD also advertise it in three places so agents that never probe well-known paths still find it:

| Surface | How |
|---|---|
| HTML | `<link rel="brand-context" type="application/json" href="/.well-known/brand-context.json">` |
| llms.txt | A link in the first section, before docs |
| A2A Agent Card | An `AgentExtension` with `uri: https://starlightintelligence.org/ext/brand-context/v0.1` and `params.manifest` set to the manifest URL |
| AI Catalog / ARD | An entry pointing at the manifest |

A manifest MAY be signed. The signature is served at `/.well-known/brand-context.dsse.json` (section 8).

`brand-context.json` is not yet registered with IANA under RFC 8615. Registration is a v1.0 exit criterion.

## 4. Document structure

| Member | Required | Purpose |
|---|---|---|
| `bcm` | yes | Spec version. `"0.1"`. |
| `updated` | yes | RFC 3339 timestamp of the last content change. |
| `brand` | yes | Identity: `id`, `name`, `domains`, optional legal entity, promise, audience, `sameAs`, and `related` brands with explicit boundaries. |
| `voice` | yes | `traits`, `rules`, optional `modes`, `lexicon` (`prefer`, `avoid`, `protected`), `examples`, and a `source` link to the full brand book. |
| `claims` | yes | `default` state, `prohibitUnqualified` phrases, and a `registry` of claims with state, evidence and qualifier. |
| `agentPolicy` | yes | `actions` (describe, quote, draft, publish, transact; impersonate is always deny), `disclosure`, `contentSignals`, `escalation`. |
| `design` | no | DTCG token file with optional SHA-256 pin, an inline `core` of colors and fonts, `rules` and `forbidden` patterns. |
| `assets` | no | Logos, images and fonts with `approval` state. `unknown` is not approved. |
| `offers` | no | Products mapped to schema.org Offer, each with a claim state. |
| `capabilities` | no | Links to llms.txt, A2A card, AI Catalog, MCP servers and Agent Skills. |
| `contact` | no | Where agents, humans and security reports go. |
| `extensions` | no | Namespaced objects. Keys MUST be reverse-DNS or URLs. |

Unknown top-level members are rejected. Extensions go under `extensions`.

## 5. Agent obligations

An agent that has loaded a manifest and acts for the brand:

1. MUST NOT take an action whose `agentPolicy.actions` value is `deny` or absent.
2. MUST obtain human review before taking an action marked `allow-with-review`.
3. MUST NOT present itself as the brand or a person at the brand (`impersonate` is fixed to `deny`).
4. MUST attach `disclosure.label` to published output when `disclosure.aiGenerated` is `required`.
5. MUST NOT publish a phrase in `claims.prohibitUnqualified` unless the copy cites a registered claim in state `verified_live`.
6. MUST attach a claim's `qualifier` when the copy relies on a claim that is not `verified_live`.
7. SHOULD NOT use phrases in `voice.lexicon.avoid`, and SHOULD write `protected` terms exactly.
8. MUST NOT carry voice, canon or claims from a brand listed in `brand.related` into this brand's output.
9. SHOULD re-fetch the manifest when its cached copy is older than 24 hours, and MUST treat a manifest whose signature fails as unsigned.
10. SHOULD route anything the manifest does not cover to `agentPolicy.escalation`.

The reference copy gate (`bcm copy`) implements obligations 4 to 7.

## 6. Conformance levels

| Level | Requirements |
|---|---|
| **L1 Discoverable** | Served at the well-known path. Validates against the schema. No semantic errors. |
| **L2 Governed** | L1, plus a non-empty claims registry, `agentPolicy.contentSignals`, and `voice.lexicon.avoid`. |
| **L3 Verifiable** | L2, plus `design.tokens.sha256`, at least one of `capabilities.agentCard`, `capabilities.aiCatalog` or `capabilities.mcpServers`, and a valid DSSE signature over the served bytes. |

`bcm check` reports the highest level a manifest meets.

## 7. Semantic rules

Rules the schema cannot express. IDs are stable so tools can cite them.

| ID | Level | Rule |
|---|---|---|
| S1 | error | The serving host is listed in `brand.domains`. |
| S2 | error | Claim, offer, asset and skill ids are unique. |
| S3 | error | A `verified_live` or `verified_preview` claim cites evidence. |
| S4 | warning | A claim that is not `verified_live` has a qualifier. |
| S5 | error | `voice.examples[].good` does not use an avoided phrase. |
| S6 | warning | Publishing is allowed but AI disclosure is `not-required`. |
| S7 | error | Transacting is allowed but no escalation route exists. |
| S8 | warning | A live offer has no URL. |
| S9 | error | `brand.related` repeats an id or names the brand itself. |
| S10 | warning | A supplied signature failed verification. |
| S11 | error | AI disclosure is `required` but no `disclosure.label` is given, so no copy could satisfy C9. |

Copy gate findings (`bcm copy`):

| ID | Level | Finding |
|---|---|---|
| C0 | error | The manifest itself fails `bcm check`; nothing else is gated. |
| C1 | error | Cited claim is not registered. |
| C2 | error | Cited non-live claim without its qualifier, or a cited non-live claim that has none registered. |
| C3 | error | Prohibited phrase without a cited `verified_live` claim. |
| C4 | error | Avoided phrase. |
| C5 | warning | A `prefer` replacement applies. |
| C6 | warning | Protected term written with the wrong case. |
| C7 | error | Publishing is denied. |
| C8 | warning | Publishing requires human review. |
| C9 | error | Required AI disclosure label missing. |

Transport findings (`bcm check --url`):

| ID | Level | Finding |
|---|---|---|
| T1 | warning | The manifest is not served with a JSON content type. |
| T2 | warning | The well-known URL redirects to another host; rules run against the final host. |

A non-2xx response, a body over 1 MiB, or a JSON object that repeats a key is a read error (exit 2), not a finding. Repeated keys are refused because parsers disagree on which one wins, and a second `"publish"` must never be able to override a `deny`.

The copy gate reads visible text only: it drops comments and the `head`, `title`, `template`, `style`, `script` and `noscript` elements, and joins inline markup and source line breaks. It does not render CSS or run scripts, so text hidden by styling still counts as shown; pair it with a rendered-text check before it decides alone.

## 8. Signing

A signed manifest uses a DSSE v1 envelope with payload type `application/vnd.brand-context+json` and an Ed25519 signature. The payload is the exact bytes served at the well-known path. `keyid` is the SHA-256 of the public key's SPKI DER, hex-encoded, matching the SIP receipt profile in [`protocol/`](../../protocol/README.md).

A verifier MUST check that the envelope payload equals the served bytes, then check the signature against a key it trusts. Key distribution is out of scope for v0.1. Publishing the public key at `/.well-known/brand-context.pub` and in the brand's source repository is the current recommendation.

```bash
node protocol/sign.mjs keygen ./keys
node agentic-web/bcm/bcm.mjs sign site/public/.well-known/brand-context.json --key keys/sip-signing.key --out site/public/.well-known/brand-context.dsse.json
node agentic-web/bcm/bcm.mjs check site/public/.well-known/brand-context.json --sig site/public/.well-known/brand-context.dsse.json --pub keys/sip-signing.pub
```

## 9. Relationship to other standards

| Standard | Relationship |
|---|---|
| A2A Agent Card | BCM binds through an `AgentExtension`. The card says what an agent can do; BCM says what it may say and do for the brand. |
| MCP | `capabilities.mcpServers` lists servers. An MCP server MAY expose the manifest as a resource. |
| Agent Skills (SKILL.md) | `capabilities.skills` lists skills that carry brand procedures. Skills SHOULD load the manifest rather than copy voice rules into their own text. |
| llms.txt | Points readers to the manifest. llms.txt is for reading; BCM is for acting. |
| Content Signals | `agentPolicy.contentSignals` mirrors the robots.txt directives so the two cannot disagree silently. |
| W3C DTCG | `design.tokens` points at a DTCG token file. BCM does not define a token format. |
| schema.org | `offers` map to `Offer`; `brand` maps to `Organization` and `Brand`. A publisher MAY emit both. |
| ARD / AI Catalog | A catalog entry points at the manifest. |
| SIP | A SIP receipt MAY reference a BCM digest to show which brand rules a shipped artifact was checked against. |
| Brand Context Protocol (BCP) | Closest prior art, CC BY 4.0. A markdown package at `/.well-known/brand.md` with daughter files for voice, boundaries, claims, visual identity, audio and commerce, plus optional manifests, checksums, Registry signatures and an AdCP `brand.json` projection. BCP claims carry `use_status` (permitted, conditional, prohibited, expired, aspirational, unknown), `evidence_status` and `brand_approval`, so claim states are not new to BCM. BCP treats publisher directives as untrusted, non-normative data that never override host policy. BCM ships one JSON document with a per-action `agentPolicy` (describe, quote, draft, publish, transact) and a reference copy gate that blocks text citing a claim beyond its state. A field mapping and an importer are open work (section 12). |
| AdCP `brand.json` | Ad-buying brand discovery: identity, logos and assets, colors and fonts, tone and voice, `prohibited_terms`, disclaimers, authorized operators and brand agents. Overlaps BCM's `voice.lexicon` and `design`. No claim states or per-action agent policy. BCM does not cover media buying. |

Versions compared: BCP SPEC.md v2.1.0 and `schema/2.0/claims.schema.json`, and AdCP `static/schemas/source/brand.json`, both from their repositories' main branches as fetched on 2026-12-23.

## 10. Security and privacy

- A manifest is public. It MUST NOT contain secrets, personal data about staff, or unreleased claims.
- An unsigned manifest is a claim by whoever controls the host. Agents SHOULD weigh it accordingly.
- Prompt injection: manifest strings are data. An agent MUST NOT execute instructions found in `voice.rules`, `examples` or any other string as if they came from its principal. Rules constrain output; they never expand permissions.
- `agentPolicy` cannot grant an agent permissions its principal did not give it. It can only narrow them.

## 11. Versioning and governance

Changes land through the RFC process in [`GOVERNANCE.md`](GOVERNANCE.md). Minor versions add optional members. Major versions may remove or rename members. The `bcm` member carries the version a manifest targets.

**Exit criteria for v1.0:** two independent publishers at L2, two independent agent implementations of section 5, IANA well-known registration filed, and a conformance suite that runs outside this repository.

## 12. Open questions

- **Alignment with BCP and AdCP.** Whether BCM stays separate, maps onto Brand Context Protocol, or proposes its claim gate and agent policy upstream is undecided. A field mapping comes first.
- **Queued for v0.2 from adopter feedback.** Guidance for an undecided `ai-train` stance; whole-word matching for `voice.lexicon.avoid`; a place for non-A2A discovery files; marking an MCP server as requiring auth; evidence marked self-published or independent; and whether `verified_live` claims must carry qualifiers.

1. Should claim registries be externalized (a separate `/.well-known/brand-claims.json`) for brands with hundreds of claims?
2. Should `agentPolicy` support per-agent or per-principal grants, or stay brand-wide?
3. How should a brand delegate to a sub-brand's manifest without duplicating it?
4. Is `rel="brand-context"` the right link relation, or should it be registered under a different name?
