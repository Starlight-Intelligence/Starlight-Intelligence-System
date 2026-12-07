# OpenAI plugin rules renewal review — 2026-12-07

Status: **renewal, behaviour unchanged; the screenshots restriction stays fail-closed under option A and the owner ruling is still open**

Prior review: `docs/foundry/reviews/openai-rules-renewal-2026-11-04.md`  
Reviewed base: `51d3c26c2` (`origin/main`)  
Retrieval date: 2026-12-07 UTC

## Decision

Renew the docs-derived OpenAI plugin preflight ruleset as `plugin-rules.v2026-12-07.json` after live retrieval of all four official OpenAI plugin documentation authorities on 2026-12-07 UTC, remove the superseded `plugin-rules.v2026-11-04.json`, bind the new artifact and the updated validator default path in `foundry/validators/toolchain.lock.v1.json`, and update the deterministic freshness/tamper regression tests.

One upstream change is substantive and is **not** silently resolved here:

1. `deploy/submission-errors` no longer publishes `screenshot_configuration_excluded`. The string `screenshot` does not occur at all in the four retrieved pages. The only configuration-exclusion errors remaining are `mcp_configuration_excluded` and `app_configuration_excluded`.
2. The same page now says the `Skills only` path accepts skill ZIP packages *and approved local MCP plugins*, so the skills-only lane is no longer strictly MCP-free in the documentation.

This renewal **keeps the screenshots block** (`skillsOnly.forbiddenInterfaceKeys: ["screenshots"]`) because it is the conservative, fail-closed choice, and replaces the stale citation with an honest local justification marked `local decision, pending owner ruling`. The validator's behaviour is unchanged. The owner decision is recorded under "Open decision" below.

Preserved from `2026-11-04`:

1. Top-level `toolchain.lock.v1.json` `reviewedAt` stays `2026-10-04` so non-OpenAI validator pins are not falsely marked re-reviewed.
2. `localConservativeChecks` bounds for `skillMetadataBounds`, prompt normalization, symlinks, and asset decoding are unchanged.

## Source retrieval and archival digests (2026-12-07 UTC)

| Official source URL | HTTP status | UTF-8 bytes | SHA-256 digest (retrieved 2026-12-07 UTC) |
| --- | ---: | ---: | --- |
| `https://developers.openai.com/plugins/build/plugins` | 200 | 567,831 | `92e77c08c95fad28ccf4ab4ee2a39ba0994bb687bfb53cb54ada9c25a09d7fa5` |
| `https://developers.openai.com/plugins/plugin-guidelines` | 200 | 464,440 | `00fcef2b4b26d373bc099079d97ebedb61f8d4a48605edfa7891851e9a1815fc` |
| `https://developers.openai.com/plugins/deploy/submission` | 200 | 530,627 | `17fd36b006fc51cdd05e7863ba730bf04bdb1f8c7d8dc99be09c72fe8ac59a4e` |
| `https://developers.openai.com/plugins/deploy/submission-errors` | 200 | 459,266 | `0bbe51806182fb36a40fc0f659d3460c55cbb226430321a8c9fb9c9e1171a212` |

Process note: the byte counts and digests below were recorded by the retrieving agent from a single live retrieval on 2026-12-07 UTC. Nothing in CI re-fetches these pages or re-verifies the digests, and no independent party has reproduced them. Read them as a record of that retrieval, not as a reproducible guarantee; the parity statements in the next section rest on the same record.

This review establishes only a local, docs-derived preflight ruleset. It does not establish OpenAI portal upload acceptance, automated skill safety/security scan approval, connected ChatGPT or Codex runtime behavior, directory review, or publication.

## Recorded rule parity (2026-12-07 retrieval vs. 2026-11-04 review)

- **Manifest & package shape (`build/plugins`):** Root `plugin.json` with `extensions.com.openai` remains primary; `.codex-plugin/plugin.json` remains documented as a supported compatibility fallback. Foundry's compiler emits both. Unchanged.
- **Listing bounds (`deploy/submission` & `deploy/submission-errors`):** `package.name` max `64`, `version` max `64`, `displayName` max `30`, `shortDescription` max `30` for final directory submission, `longDescription` max `4,000`, `developerName` max `80`, `capabilities` max `20` items / `120` chars, `defaultPrompt` max `3` items / `128` chars, listing HTTPS URLs max `1,024` (`2,048` for package validation), minimum `2:1` contrast for light and dark brand colors, `5 MiB` / `4,096 px` square branding assets with a `48x48` minimum, and the 13-value `interface.category` enumeration all remain unchanged and in the same order.
- **Asset formats (`deploy/submission-errors`):** `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg` remain the accepted extensions; raster images must decode and be square; SVG dimensions must be numeric, square, and at least `48x48`. Unchanged.
- **Skill payload (`deploy/submission-errors`):** `skill_description_too_long` still documents `1,024` chars; `skill_identity_too_long` still documents the combined `plugin-name:skill-name` bound of `64` chars; skill names must be unique. Tighter `agents/openai.yaml` bounds (`25–64`, `128`, `256`) remain explicitly local under `localConservativeChecks.skillMetadataBounds`.
- **MCP reference shape (`deploy/submission-errors`):** A `Skills only` upload removes `.app.json`; remote MCP servers are submitted through `With MCP`; `mcp_configuration_excluded` applies unless the organization is approved for local MCP submissions. Consistent with `forbiddenPackagePaths` and the conservative checks.

The retrieval found no numeric or enumerated pin drifted upstream.

## Drift list and the open decision

1. **Stale citation (resolved in wording, not behaviour).** `localConservativeChecks.skillsOnlyScreenshots` previously cited `screenshot_configuration_excluded`. That error is gone from `deploy/submission-errors`; `screenshot` has zero occurrences across the four pages. The new artifact states the rule as a local fail-closed decision, marked `local decision, pending owner ruling`.
2. **Skills-only lane scope (documented, not acted on).** `deploy/submission-errors` now says the `Skills only` path accepts skill ZIP packages and approved local MCP plugins. The artifact still forbids `.mcp.json`, `mcpServers`, `.app.json`, and `apps` for skills-only packages. That remains stricter than the documentation allows for allowlisted organizations, which is the existing fail-closed posture and outside this renewal's scope.

### Open decision for Frank

The screenshots restriction now has no upstream citation. Choose one:

- **A (current draft):** keep blocking `interface.screenshots` on skills-only packages. Conservative, no behaviour change, honest local justification.
- **B:** drop the restriction, since upstream no longer states it and does not mention screenshots at all.
- **C:** replace it with whatever the OpenAI portal actually enforces, verified against a live upload, before changing the rule.

This draft takes A. It is reversible on your ruling; the code change would be a one-line removal from `skillsOnly.forbiddenInterfaceKeys` plus a lock refresh.

## Candidate artifacts and digest closure

- Rules artifact: `foundry/validators/openai/plugin-rules.v2026-12-07.json`
  - Rule id: `openai-plugin-directory-preflight-2026-12-07`
  - `reviewedAt`: `2026-12-07`
  - `reviewBy`: `2027-01-06` (30-day review interval)
  - SHA-256: `9d3073b92bcd196af204e8592288fba01b4e05082733ba89b10a85897bc667f4`
- Validator default path update: `tools/foundry/lib/openai-preflight.mjs`
  - SHA-256: `75b220bbf55d46bb3fbf803a625da899b4391e4ed6cfa139256268e6c82f7567`
- Lock refresh: `foundry/validators/toolchain.lock.v1.json`
  - SHA-256: `8774d3d1c92ec547e274fadabd0fb506ed6854a708c99cf40c186881321f467e`
  - `openai.rules.id` / `sha256` / `reviewBy` rebound; `openai.rules.validator.implementationSha256` and the `tools/foundry/lib/openai-preflight.mjs` source-closure entry rebound.
- Superseded artifact removed: `foundry/validators/openai/plugin-rules.v2026-11-04.json`

## Verification

1. Baseline failure reproduced on `origin/main` (`51d3c26c2`) at `2026-12-07 UTC`:
   - `node --import tsx --test test/v92-foundry.test.ts test/openai-rules-freshness.test.ts test/foundry-conformance.test.ts`
   - 59 tests, 55 pass, 2 fail, 2 skipped (Windows `EPERM` symlink fixtures). Both failures were `RULES_FRESHNESS` inside `v92-foundry.test.ts`.
2. Renewed candidate verification, same command:
   - 59 tests, 57 pass, 0 fail, 2 skipped (same `EPERM` fixtures).
   - `RULES_FRESHNESS` no longer appears in any output.

## Not performed by this agent

- Independent-provider review of this renewal. Any such review is recorded on the pull request that carried this document, not restated here.
- Board review.
- Any live OpenAI portal upload, skill safety/security scan, ChatGPT/Codex runtime check, or directory review.

The portal, scan, runtime and directory steps stay unperformed and are not implied by this renewal. The repository's own merge gate records the review that admitted it.
