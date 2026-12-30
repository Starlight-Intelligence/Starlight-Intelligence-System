# Product standard: Starlight-Intelligence-System

Who it serves: developers and teams building agent systems on an open substrate.
What a visitor gets in the first screen: what the system does, and one command or link to try it.
What this repo must never do: publish private memory, or claim an attestation that `protocol/verify.mjs` does not confirm.

## Targets

Each row is a number, the command that measures it and where the number comes from.

| Target | Number | Measured by |
|---|---|---|
| Type errors | 0 | `npm run lint` |
| Drifted portfolio mesh files | 0 | `npm run mesh:check` |
| High or critical estate-guard findings | 0 | `node .claude/ci/estate-guard-scan.mjs --root . --fail-on high` |

All three are existing gates (`harness-check.yml` and `estate-guard.yml`). There is no speed budget for `site/` yet; add a row when one is measured.

## Done means

A change is done when `.claude/skills/verify` passes, every target holds, and a stranger can follow the acceptance criteria in the PR.
