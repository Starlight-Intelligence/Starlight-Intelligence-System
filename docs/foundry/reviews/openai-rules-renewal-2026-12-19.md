# OpenAI plugin rules renewal review - 2026-12-19

Status: **proposal; staged for cross-harness review on branch `agent/c940/mesh-refresh-20261219` (PR #725)**
Prior review: `docs/foundry/reviews/openai-rules-renewal-2026-11-04.md`
Retrieval date: 2026-12-19 UTC
Trigger: `test/v92-foundry.test.ts` failed with `RULES_FRESHNESS` on main/PR #725 (rules expired 2026-12-04).

## Decision

Renew the docs-derived OpenAI plugin preflight ruleset (`plugin-rules.v2026-12-19.json`) after live retrieval of the four official OpenAI plugin documentation authorities on 2026-12-19 UTC; remove the superseded `plugin-rules.v2026-11-04.json`; rebind the new artifact and validator default path in `foundry/validators/toolchain.lock.v1.json`; update the deterministic freshness/tamper regression tests.

## Source retrieval (2026-12-19 UTC)

| Official source URL | HTTP | UTF-8 bytes | SHA-256 (retrieved 2026-12-19 UTC) |
| --- | ---: | ---: | --- |
| `https://developers.openai.com/plugins/build/plugins` | 200 | 583,180 | `b0a41f9acd08e440f11b080ca5e14570b81edcdfd821b01cb23809c415271bc2` |
| `https://developers.openai.com/plugins/plugin-guidelines` | 200 | 474,102 | `e197ecefb5b41fbb7e34c6c1d7326e4597ab52969041fed3edc7f848b1e05386` |
| `https://developers.openai.com/plugins/deploy/submission` | 200 | 544,821 | `bba9211e9a72f6b4e7754cb7b1782ba410d73923f618c0f4c97883d52fba3262` |
| `https://developers.openai.com/plugins/deploy/submission-errors` | 200 | 472,333 | `09069966254c002e2aa199491ba9232d328a3f3cc477519ff91625b6160597c7` |

This review establishes only a local, docs-derived preflight ruleset. It does not establish OpenAI portal upload acceptance, automated skill safety/security scan approval, connected ChatGPT or Codex runtime behavior, directory review, or publication.

## Verified rule parity (retrieved pages, 2026-12-19)

- **Final submission bounds (`deploy/submission`, `deploy/submission-errors`):** package name/version ≤64; display name ≤30; short description ≤30; long description ≤4,000; developer name ≤80; capabilities ≤20 ×120 chars; starter prompts ≤3 ×128 chars; HTTPS URLs ≤1,024; light brand colour ≥2:1 contrast against white. Unchanged.
- **Assets (`deploy/submission-errors`):** icons/logos ≥48×48, raster ≤4,096 px per dimension, ≤5 MiB each; formats `.png`, `.jpg`, `.jpeg`, `.webp`, `.svg`; package validation URL bound 2,048. Unchanged.
- **Categories:** all 13 category names remain present in the retrieved text. Unchanged.
- **Skill payload:** `skill_description_too_long` still present; 1,024-char skill description and 64-char combined identity still stated. Unchanged.
- **Delta — screenshot rule:** the 2026-11-04 ruleset cited live submission error `screenshot_configuration_excluded` (skills-only ZIP uploads must not include `interface.screenshots`). On 2026-12-19 that string and the word "screenshot" are **absent from `deploy/submission` and `deploy/submission-errors`** (the only hits in `build/plugins` are UI CSS `data-codex-screenshot-*` attributes). The rule is **kept as a local conservative hold** (`skillsOnly.forbiddenInterfaceKeys: ["screenshots"]`) and the `localConservativeChecks.skillsOnlyScreenshots` note now records that the upstream error was not re-listed on 2026-12-19. No behaviour is widened without a documented source.

## Candidate artifacts and digest closure

- Rules artifact: `foundry/validators/openai/plugin-rules.v2026-12-19.json`
  - Rule id: `openai-plugin-directory-preflight-2026-12-19`
  - `reviewedAt`: `2026-12-19` · `reviewBy`: `2027-01-18` (30-day review interval)
  - SHA-256: `d0b56c983d1fa386d1786152bb7b9e47c1cf1445a2577830c0b499b41e475585`
- Validator default path update: `tools/foundry/lib/openai-preflight.mjs`
  - SHA-256: `f0ebecac16b4b3fb12fbb4f22ecd1934b8bfb3d5d77e5db8a8fb6b8dfba8b1b2`
- Lock refresh: `foundry/validators/toolchain.lock.v1.json`
  - SHA-256: `bd5b52ce6c23f554a1f4ab270954dd97f3071e326d062f1364f8063b62a7c855`
  - `openai.rules.{id, sha256, reviewBy}` updated; `validator.implementationSha256` and `sourceClosure["tools/foundry/lib/openai-preflight.mjs"]` updated; top-level `reviewedAt` left unchanged (`2026-10-04`) so non-OpenAI pins are not falsely marked re-reviewed.
- Tests updated: `test/openai-rules-freshness.test.ts` (new path; accept `2026-12-19` and `2027-01-18`, reject `2027-01-19`), `test/foundry-conformance.test.ts` (new path; expired-rules evaluation date `2026-12-05` → `2027-01-19`).
- Superseded artifact removed: `foundry/validators/openai/plugin-rules.v2026-11-04.json`.

## Verification

`node --import tsx --test test/openai-rules-freshness.test.ts test/foundry-conformance.test.ts test/v92-foundry.test.ts` (worktree at `agent/c940/mesh-refresh-20261219`, 2026-12-19):

```
ℹ suites 8
ℹ pass 59
ℹ fail 0
ℹ cancelled 0
ℹ skipped 0
ℹ duration_ms 5192.4484
exit=0
```

Baseline before the renewal on the same branch: `test/v92-foundry.test.ts` — 2 failures, both `RULES_FRESHNESS` (`Compiled OpenAI plugin failed final-directory preflight: RULES_FRESHNESS` in `tools/foundry/lib/compile.mjs:488`).
