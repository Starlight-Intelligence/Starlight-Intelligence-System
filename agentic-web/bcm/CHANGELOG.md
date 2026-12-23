# Changelog

All notable changes to the Brand Context Manifest specification, schema and reference CLI.

## 0.1.0 (proposed tag `bcm-v0.1.0`)

First public draft.

### Specification
- Discovery at `/.well-known/brand-context.json`, plus `<link rel="brand-context">` and `llms.txt` pointers.
- Document: `brand`, `voice` (traits, rules, lexicon, examples), `claims` with five states (`verified_live`, `verified_preview`, `in_development`, `vision`, `unknown`), `agentPolicy` (deny by default, disclosure, content signals, escalation), `design` (W3C DTCG tokens), `offers`, `capabilities`.
- Conformance levels L1 Discoverable, L2 Governed, L3 Verifiable.
- Semantic rules S1–S11, copy-gate findings C0–C9, transport findings T1–T2.
- Signing: DSSE v1 envelope, Ed25519, payload type `application/vnd.brand-context+json`.

### Reference tools
- `bcm init` writes the smallest honest manifest (L1).
- `bcm check` for a file, or `--url` for what a host actually serves.
- `bcm copy` gates copy against the manifest (refuses to vouch from an invalid manifest, C0; `--origin` checks the host); `bcm sign` and `bcm hash` for L3.
- Manifests that repeat a JSON key are refused; `check --url` reads at most 1 MiB.
- `dist/bcm.mjs`: the whole CLI in one file, Node 20+, no dependencies.
- Browser validator built from the same library code.

### Known gaps
- The schema `$id` host (`starlightintelligence.org/schemas/…`) must serve the schema before release.
- Governance (GOVERNANCE.md) names a single editor until a second adopter joins.
