# OpenAI plugin rules renewal review — 2026-12-31

Status: **proposal; awaiting human review**

Delivery issues: #655, #699
Prior review: `docs/foundry/reviews/openai-rules-renewal-2026-11-04.md`
Reviewed base: `51d3c26c2` (`origin/main`)
Retrieval date: 2026-12-31 UTC

## Decision

Replace `plugin-rules.v2026-11-04.json` with `plugin-rules.v2026-12-31.json`. Every rule was compared with the current official documentation. The numeric bounds and the category list are unchanged. Five entries were changed, listed below. The review window is the usual 30 days (`reviewBy` 2027-01-30).

The lock's top-level `reviewedAt` stays at `2026-10-04`, because no other validator pin was reviewed here.

This is a local, docs-derived ruleset. It does not establish portal acceptance, scan approval, runtime behavior, directory review or publication.

## Sources

All pages returned HTTP 200 from a live, uncached retrieval. The digests cover the **Markdown conversion** of each page, so they are not comparable with the HTML-body digests in earlier reviews.

| Key | Official page | Markdown bytes | SHA-256 |
| --- | --- | ---: | --- |
| build | `https://developers.openai.com/plugins/build/plugins` | 41,876 | `c4a5d00d2df467575ee1597ae4d863f7519b0c1f491ff6f311e747da693e9245` |
| guidelines | `https://developers.openai.com/plugins/plugin-guidelines` | 22,357 | `2dc3030bef8fc14eec9a5de92146d91a0d4712a1074840d9ebbb64dd0b22b271` |
| submission | `https://developers.openai.com/plugins/deploy/submission` | 56,138 | `1a1f02aaba55e09bcbd5e1d4c3a5b1e7e34e112752d7e0abc0f359ce54179e27` |
| errors | `https://developers.openai.com/plugins/deploy/submission-errors` | 36,091 | `1f08019e6e10962ffbbd3806e7ea0af89de651f98c801cc5ce84ff4917312780` |
| skills | `https://developers.openai.com/plugins/build/skills` | 5,369 | `2873507a03cb401a2fcfba9d532ad2e0ad10f0f32e42984e6ea3e05320b002a5` |

`plugins/deploy/desktop-only` and `https://learn.chatgpt.com/docs/build-skills` were also read for context. They are not rule sources.

## Rules changed

| Rule | Change | Basis |
| --- | --- | --- |
| `skillsOnly.forbiddenManifestKeys` | Added `hooks` | submission: packages containing "lifecycle hooks cannot currently be submitted". build: plugins with lifecycle hooks "aren't eligible" for the public directory, and legacy packages can declare `hooks` in `.codex-plugin/plugin.json`. |
| `skillsOnly.forbiddenPackagePaths` | Added `hooks/hooks.json` | build: Codex discovers this file by default when no `hooks` value is declared. |
| `skillsOnly.forbiddenPackagePaths` | Added `mcp.json` | build and submission: portable packages always discover MCP servers in root `mcp.json`. The old rules covered only the Codex-format `.mcp.json`. |
| `skillPayload.openaiMcpDependencyTransports` | Removed `sse` | skills documents `streamable_http`. No page read documents `sse` for skill dependencies. No skill in this repository uses it. |
| `localConservativeChecks.skillsOnlyScreenshots` | Reworded; the prohibition stays | `screenshot_configuration_excluded` is no longer on any page, and `interface.screenshots` is not in the manifest field reference. It is now labelled a local hold. |

Supporting edits: the skills page was added to `sources`, because it is the page that documents the transport. `claimBoundary` now says "MCP tool scan", because the "Scan Tools" label is gone.

It is not known when OpenAI published the hook and `mcp.json` statements. They may predate the 2026-11-04 review.

Issue #699 counted 38 "screenshot" matches on the build page and inferred that the policy had moved there. Today's raw HTML has 39 matches, and all of them are the documentation site's image viewer (`data-codex-screenshot-*` markup, styles and script). There is no screenshot policy on that page.

## Rules checked and unchanged

| Rule | Value | Page |
| --- | --- | --- |
| `packageNameMaxLength` | 64 | submission, errors |
| `packageVersionMaxLength` | 64, semver | errors |
| `displayNameMaxLength` | 30 | submission, errors |
| `shortDescriptionMaxLength` | 30 | submission, errors |
| `longDescriptionMaxLength` | 4,000 | submission, errors |
| `developerNameMaxLength` | 80 | submission, errors |
| `categories` | same 13 values | errors |
| `capabilitiesMaxItems` / `capabilityMaxLength` | 20 / 120 | submission, errors |
| `defaultPromptMaxItems` / `defaultPromptMaxLength` | 3 / 128 | submission, errors |
| `urlMaxLength` / `packageUrlMaxLength` | 1,024 / 2,048 | submission, errors |
| `brandColorMinimumContrast` | 2:1 | submission, errors |
| `assetMaxBytes` / `rasterAssetMaxDimension` | 5 MiB / 4,096 px | submission, errors |
| `assetExtensions` | png, jpg, jpeg, webp, svg | submission, errors |
| `.app.json` and `apps` prohibited | `app_configuration_excluded` | submission, errors |
| `.mcp.json` and `mcpServers` prohibited | `mcp_configuration_excluded` | errors |
| `descriptionMaxLength` (skill) | 1,024 | errors |
| `combinedIdentityMaxLength` | 64 | errors |

Local conservative checks with no upstream equivalent, kept as they are: the SVG-only asset decoder, the prompt normalization algorithm, symlink rejection (upstream only warns), the 25–64 character skill short description, and the 128 / 256 character MCP dependency bounds.

The guidelines page sets review policy. No numeric or structural rule in this file comes from it.

## Gaps found, not changed here

These need validator code changes, which are outside a rules renewal.

1. The preflight reads only `.codex-plugin/plugin.json`. OpenAI ignores that file when root `plugin.json` has `extensions.com.openai`, so hooks declared there would not be caught. `plugins/starlight-foundry` does not use that object.
2. The submission page gives 4,000 characters for the package `description`; the errors page gives 1,024. The validator uses 1,024.
3. `interface.capabilities` is documented as required for Codex packages (`[]` when empty). The validator treats it as optional.
4. The submission page allows at most 25 keywords. The validator does not check this.

The skills page still shows `"apps": "./.app.json"` in a packaging example. The submission and errors pages both say to remove it, so the prohibition stays.

## Artifacts

- Rules: `foundry/validators/openai/plugin-rules.v2026-12-31.json`, SHA-256 `0b12e9fa27e539df81bff97f5ae0423dc25262aa5e39e99668e36bdc536ee595`
- Validator (default path only): `tools/foundry/lib/openai-preflight.mjs`, SHA-256 `b58fa1e31182d7705ca8e22d2d134248f5a2d7ee92f564c32970fe6d913c0978`
- Lock: `foundry/validators/toolchain.lock.v1.json`, SHA-256 `4965481ab4d44d4bf65f8a263c356b42731ef8a5ae5e3e977fef1dc39cafe1d4`
- Removed: `foundry/validators/openai/plugin-rules.v2026-11-04.json`

## Evidence

- Baseline on `51d3c26c2`: `test/v92-foundry.test.ts` 31 pass, 2 fail, both `RULES_FRESHNESS`.
- Positive: the unmodified plugin passes on 2026-12-31 and on the 2027-01-30 boundary.
- Negative: it fails on 2027-01-31. A `hooks` manifest key, `hooks/hooks.json` and root `mcp.json` each fail only their own check. An `sse` dependency fails `skill-openai-metadata`. Tampered rules and a tampered lock fail `rules-lock`.
- Both new tests fail when run against the 2026-11-04 rules.
