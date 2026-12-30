---
name: verify
description: Proves a change in Starlight-Intelligence-System works by running its real checks, opening the affected pages and measuring the targets. Use before saying a change is done, before marking a PR ready, and whenever someone asks "did you check it".
metadata:
  owner: maintainer
  status: active
  defers_to: outside-judge
---

# Verify Starlight-Intelligence-System

`outside-judge` says what counts as proof. This file says which commands produce it here. Reading the diff is rung 1 and is not evidence.

## 1. Setup and static checks (always)

```
npm install --global pnpm@11.5.0
pnpm install --frozen-lockfile
pnpm run build:core
npm run lint
npm run agents:harness-check
npm run mesh:check
```

`build:core` comes before `lint`: the type check imports the built core package.

## 2. Tests for the touched area

Run the narrowest suite that covers the change first, then the default suite when the change crosses an area.

```
node --import tsx --test test/<file>.test.ts
npm test
npm run test:terminal
node .claude/ci/estate-guard-scan.mjs --root . --fail-on high
```

`npm run verify` is the full gate, including both sites. Protocol changes also run `node --test protocol/test/conform.test.mjs protocol/test/sign.test.mjs`.

## 3. See it running

```
npm run build
npm run build:site
```

For `site/` changes, open the affected routes on the preview at 390 and 1440 px and fail on any new console error. For CLI, MCP or protocol changes, run the command and paste its real output.

## 4. Measure the targets

Run each command in the Targets table of `docs/standards/PRODUCT.md` and paste the number next to its target. A missed target is a failed verification, even when every test is green.

## 5. Report

One block, in this order: what changed, the commands run with their results, the evidence rung, the screenshots or preview URL, the targets measured, and what was not checked. Name anything not run as not run.

## When verification fails

Fix the cause and run the failing step again. After two failed fixes for the same step, stop and report what is known. Add one line to `AGENTS.md` for each piece of context that would have prevented the miss.
