# OpenAI plugin rules renewal review — 2026-12-08

Status: **proposal; staged for review**

Prior review: `docs/foundry/reviews/openai-rules-renewal-2026-11-04.md`
Retrieval date: 2026-12-08 UTC
Delivery issue: #699

## Decision

Renew the docs-derived OpenAI plugin preflight ruleset as `plugin-rules.v2026-12-08.json` after live
retrieval of all four official sources, bind the new artifact and the validator default path in
`foundry/validators/toolchain.lock.v1.json`, and move the deterministic freshness window to
`2026-12-08` → `2027-01-07`.

The prior window expired on 2026-12-04, so every branch has failed `RULES_FRESHNESS` since 2026-12-05 —
including `#698`, whose `Tests` step cannot pass until this lands.

## Source retrieval (2026-12-08 UTC)

| Source | bytes | SHA-256 |
| --- | ---: | --- |
| `https://developers.openai.com/plugins/build/plugins` | 570,047 | `7d6bb22143a3217754749df2ffc2ad4ccea09713c6a7ef0e3cd7ddfa8198eea0` |
| `https://developers.openai.com/plugins/plugin-guidelines` | 464,642 | `0a11bf1ba3d89cb1de5b0013b385086a2288ce9d706d089da0a43215cdb6546a` |
| `https://developers.openai.com/plugins/deploy/submission` | 535,261 | `6245805e35643dc7b03bf74da2cc1d8f5660520ee2bcb5682891467e558175eb` |
| `https://developers.openai.com/plugins/deploy/submission-errors` | 462,895 | `35e82de39f40e3f908004acee0906c8039f2276864e6712d707a5bbf8124e8d6` |

All four differ from the 2026-11-04 digests, so this is a real review, not a window extension. Every
bound the ruleset asserts was re-derived from the live text; the quoted statements below are verbatim.

## Verified rule parity

| Bound | Value | Live statement |
| --- | --- | --- |
| `displayNameMaxLength` | 30 | "Name shown to users; required, at most 30 characters." |
| `shortDescriptionMaxLength` | 30 | "Subtitle shown with the name; required, at most 30 characters." |
| `longDescriptionMaxLength` | 4000 | "required, at most 4000 characters." |
| `developerNameMaxLength` | 80 | "Publisher name; required, at most 80 characters." |
| `capabilitiesMaxItems` | 20 | "Capabilities At most 20." / "must contain 20 entries or fewer" |
| `capabilityMaxLength` | 120 | "Each capability must be non-empty, one line, and at most 120 characters." |
| `defaultPromptMaxItems` / `Length` | 3 / 128 | "Starter prompts At most 3. … at most 128 characters" |
| `urlMaxLength` | 1024 | "HTTPS product website, at most 1024 characters." (also support / privacy / terms) |
| `packageUrlMaxLength` | 2048 | "at most 2048 characters" (author URL, homepage) |
| `brandColorMinimumContrast` | 2:1 | "at least 2:1 contrast against white." |
| `assetMaxBytes` | 5 MiB | "PNG, JPEG, WebP, and SVG, at most 5 MiB each." |
| `rasterAssetMaxDimension` | 4096 | "Raster images can be at most 4096 pixels in either dimension." |
| `categories` (13 values) | unchanged | "interface.category must be Productivity, Creativity, Developer Tools, Business & Operations, Data & Analytics, Communication, Education & Research, Security, Finance, Healthcare, Travel, Entertainment, or Other." |
| `skillPayload.descriptionMaxLength` | 1024 | "description must be 1,024 characters or fewer." |
| `skillPayload.combinedIdentityMaxLength` | 64 | "combined plugin and skill name (plugin-name:skill-name) must be 64 characters or fewer" |

Every numeric bound in the 2026-11-04 ruleset still holds. No limit changed.

## The one substantive change: the screenshot rule

The 2026-11-04 review records, as *confirmed upstream*:

> Skills-only screenshot rule (`deploy/submission-errors`): Confirmed upstream error `screenshot_configuration_excluded`

Measured on 2026-12-08: `screenshot_configuration_excluded` occurs **zero** times across all four
sources. `screenshot` occurs 0 times on `plugin-guidelines`, `deploy/submission` and
`deploy/submission-errors`; the 20 hits on `build/plugins` are CSS class names
(`[data-codex-screenshot-zoomable]`), not policy. `interface.screenshots` does not appear.

So the upstream error code this check cited no longer exists in the documentation. The check is
**retained as a local conservative check** and its wording now says so explicitly, because:

1. it was live-observed on 2026-11-04, so the portal applied it then;
2. forbidding `interface.screenshots` on a skills-only ZIP costs nothing if the rule has been retired;
3. silently dropping a gate because a documentation page was reorganised would be the unsafe direction.

`skillsOnly.forbiddenInterfaceKeys: ["screenshots"]` is unchanged; only the justification string moved
from "per live submission error" to "local conservative check, upstream no longer documents it".

## Artifact digests

- `foundry/validators/openai/plugin-rules.v2026-12-08.json`
  - rule id `openai-plugin-directory-preflight-2026-12-08`, `reviewedAt 2026-12-08`, `reviewBy 2027-01-07`
  - SHA-256 `cd2092bb4528b033e593323d7f96ff5a14b82be5ed8569b6ae6680259b5b3e79`
- `tools/foundry/lib/openai-preflight.mjs` (default rules path)
  - SHA-256 `38f1cad6ac929c221bf92873797b99c1fc32f461c924acbb78f56aa7f768a40a`
- `foundry/validators/toolchain.lock.v1.json`
  - `openai.rules.id` / `sha256` / `reviewBy` and `validator.implementationSha256` +
    `sourceClosure["tools/foundry/lib/openai-preflight.mjs"]` updated
  - top-level `reviewedAt` deliberately preserved at `2026-10-04` so non-OpenAI validator pins are not
    falsely marked re-reviewed
- `test/openai-rules-freshness.test.ts`
  - rules filename, accept window `2026-12-08`/`2027-01-07`, reject boundary `2027-01-08`

The superseded `plugin-rules.v2026-11-04.json` is **not** deleted in this change, so nothing that still
references the old id breaks mid-migration. It can be removed in a follow-up once the branch settles.

## Not claimed

This review establishes only a local, docs-derived preflight ruleset. It is not an OpenAI schema, a
portal result, or evidence of directory acceptance, the skill safety/security scan, runtime behaviour,
or publication.