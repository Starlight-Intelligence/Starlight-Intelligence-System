# PR & Worktree Resolution Report (2026-12-08)

> **Generated:** `2026-12-08T03:25:31.668602+00:00` · **Repos:** 15 · **Merged by Steward:** `0` · **Worktrees Removed:** `0`
> **Authority:** Doctrine 0 (`FRANK_PATHS` human gate) + `pr-gate.mjs` (maker != checker) + `starlight-ops` lease protection + `TRUTH.md` §5a.3

## 1. Before / After Counts

| Metric | 2026-12-07 Plan | 2026-12-08 Initial Re-Audit | 2026-12-08 Final (Post-Actions) |
|---|---:|---:|---:|
| Repositories Scanned | 15 | 15 | 15 |
| Registered Worktrees | 90 | 95 | 95 |
| Open PRs Across 15 Repos | 137 *(missed 3 dotted repos, SIS capped 30)* | 157 | 159 *(+4 Draft PRs pre-hold, -2 external merges in agenticincome)* |
| Worktrees Safely Removed | 0 (`git worktree prune` only) | 0 | **0** *(16 clean+merged worktrees remain `active`-leased in `swarm-leases`)* |
| Unregistered Orphan Dirs in `worktrees/` | n/a | 67 | 67 *(logged; mostly `node_modules` leftovers + 2 standalone clones)* |

### PR Triage Buckets (Final Live State)
- **`MERGE-READY`:** 0
- **`NEEDS-SYNC`:** 0
- **`NEEDS-FIX`:** 60
- **`FRANK-GATE`:** 4
- **`STALE-CANDIDATE`:** 47
- **`ACTIVE-DRAFT`:** 48

### Worktree Classification Buckets (95 Registered)
- **`primary`:** 15
- **`dirty`:** 33
- **`leased`:** 40
- **`clean-merged-removable`:** 0
- **`clean-unpushed-or-open`:** 7
- **`orphaned`:** 0
- *(Sub-note: `16` `leased` worktrees are clean & their GitHub PR is `MERGED`, awaiting `starlight-ops` lease closure before `git worktree remove`.)*

## 2. Actions Executed (With Exact SHAs & Links)

- **[APPLIED_PRE_HOLD]** `git_push_and_draft_pr` on `frankxai/starlight-cloud-agents` @ `1870379` · https://github.com/frankxai/starlight-cloud-agents/pull/55 — Pushed & opened Draft PR #55 (27/27 tests pass, typecheck pass; touches commerce/wrangler.jsonc FRANK_PATHS) prior to parent's pause-task-2 update; Reconciler will clean/update this lane.
- **[APPLIED_PRE_HOLD]** `git_push_and_draft_pr` on `frankxai/agentic-ops` @ `81c51ef9` · https://github.com/frankxai/agentic-ops/pull/777 — Pushed & opened Draft PR #777 (12/12 tests pass; touches studios/offers/* FRANK_PATHS) prior to parent's pause-task-2 update; Reconciler will clean/update this lane.
- **[APPLIED_PRE_HOLD]** `git_push_and_draft_pr` on `Starlight-Intelligence/starlight-command-center` @ `5ac05f2` · https://github.com/Starlight-Intelligence/starlight-command-center/pull/193 — Pushed & opened Draft PR #193 (9/9 product-studio tests pass, 574/579 full observatory tests pass, typecheck pass) prior to parent's pause-task-2 update; Reconciler will clean/update this lane.
- **[APPLIED_PRE_HOLD]** `git_push_and_draft_pr` on `frankxai/starlight-hud` @ `619dd8b` · https://github.com/frankxai/starlight-hud/pull/6 — Pushed & opened Draft PR #6 targeting feat/starlight-hud-core (vite build pass, cargo test 20/21 with 1 pre-existing vault.rs:1482 failure; touches Cargo.lock FRANK_PATHS) prior to parent's pause-task-2 update.
- **[HELD_FOR_RECONCILER]** `skipped_per_parent_hold` on `Starlight-Intelligence/Starlight-Intelligence-System` @ `28dff23a` — Not pushed / no Draft PR opened per parent directive; awaiting Reconciler cleanup. (Local 18/18 Product Studio tests passed; agents:harness-check passed.)
- **[BLOCKED]** `blocked_reserved_name` on `frankxai/starlight-command` @ `9bc12dd` — Staged 5 files uncommitted (0 commits ahead of main): C:/Users/frank/starlight/repos/security/git-hooks/reserved-names.sh blocks data/product-studio-summary.json:1414 ('name': 'Velora') and no starlight-ops lease exists. STL_ALLOW_RESERVED_NAMES was NOT set. (5/5 product-studio-cockpit tests pass.)
- **[GATE_CLEAR_FRANK_1CLICK]** `pr_gate_signoff_and_verify` on `Starlight-Intelligence/Starlight-Intelligence-System#677` @ `dd11728b4e` · https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/677 — Exact-SHA diff review (@hono/node-server 2.1.5 -> 2.1.11 in plugins/starlight-intelligence/package-lock.json); antigravity/pass signed & verified GATE CLEAR.
- **[GATE_CLEAR_FRANK_1CLICK]** `pr_gate_signoff_and_verify` on `Starlight-Intelligence/Starlight-Intelligence-System#661` @ `5517626f53` · https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/661 — Exact-SHA review of site/package.json + site/pnpm-lock.yaml minor/patch bumps; antigravity/pass signed & verified GATE CLEAR.
- **[GATE_CLEAR_NEEDS_RULING]** `pr_gate_signoff_and_verify` on `Starlight-Intelligence/Starlight-Intelligence-System#690` @ `48ab60c866` · https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/690 — Exact-SHA review of all 8 changed files; 13/13 CI checks incl. harness pass; antigravity/pass signed & verified GATE CLEAR. Still requires Frank ruling on screenshots (Option A/B/C) + trusted App independent-review-policy receipt.
- **[GATE_CLEAR_FRANK_1CLICK]** `pr_gate_verify_existing` on `frankxai/frankx.ai-vercel-website#1438` @ `d751ac14e7` · https://github.com/frankxai/frankx.ai-vercel-website/pull/1438 — Already signed antigravity/pass @d751ac1; 15/15 CI checks pass; verified GATE CLEAR.

## 3. Repository Matrix (Final)

| Repository | Spine | WTs | Dirty | Leased | Open PRs | MERGE-READY | NEEDS-SYNC | NEEDS-FIX | FRANK-GATE | STALE-CANDIDATE | ACTIVE-DRAFT |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `Starlight-Intelligence-System` | YES | 6 | 1 | 0 | 36 | 0 | 0 | 12 | 2 | 9 | 13 |
| `agentic-ops` | no | 6 | 0 | 5 | 10 | 0 | 0 | 1 | 0 | 6 | 3 |
| `starlight-cloud-agents` | no | 10 | 2 | 7 | 5 | 0 | 0 | 1 | 0 | 3 | 1 |
| `starlight-command-center` | no | 4 | 0 | 3 | 7 | 0 | 0 | 2 | 1 | 2 | 2 |
| `starlight-hud` | no | 2 | 0 | 1 | 4 | 0 | 0 | 2 | 0 | 0 | 2 |
| `starlight-command` | no | 3 | 1 | 1 | 3 | 0 | 0 | 0 | 0 | 1 | 2 |
| `starlightintelligence.ai` | YES | 10 | 4 | 2 | 20 | 0 | 0 | 14 | 0 | 2 | 4 |
| `publishing-house` | no | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `arcanea-academy` | no | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `arcanea-studio` | no | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 0 | 1 | 0 |
| `arcanea-ai-app` | no | 5 | 1 | 3 | 13 | 0 | 0 | 2 | 0 | 4 | 7 |
| `frankx.ai-vercel-website` | YES | 16 | 11 | 4 | 18 | 0 | 0 | 2 | 1 | 10 | 5 |
| `gencreator.ai` | no | 22 | 11 | 10 | 15 | 0 | 0 | 9 | 0 | 5 | 1 |
| `agenticincome` | YES | 7 | 2 | 4 | 25 | 0 | 0 | 13 | 0 | 4 | 8 |
| `starlight-design-intelligence` | no | 1 | 0 | 0 | 2 | 0 | 0 | 2 | 0 | 0 | 0 |

## 4. PRs Ready for Frank 1-Click Merge (`FRANK-GATE` + `pr-gate.mjs` Verified)

> Note: In `Starlight-Intelligence-System`, `#677` and `#661` passed `Proof` and `pr-gate.mjs verify` (`GATE CLEAR` via `antigravity/pass`) and are listed in `NEEDS-FIX` solely because the repo's `independent-review-policy` workflow requires a trusted-app (`cursor` / `chatgpt-codex-connector`) `STARLIGHT-INDEPENDENT-REVIEW-V1` receipt in addition to `pr-gate.mjs` signoff. They are ready for Frank's 1-click / trusted-app completion alongside the `FRANK-GATE` rows below:

- **[GATE CLEAR · Proof PASS · needs `independent-review-policy` App receipt or Frank merge]** [Starlight-Intelligence/Starlight-Intelligence-System#677](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/677) (`dependabot` @ `dd11728b4e`): `plugins/starlight-intelligence/package-lock.json` (`@hono/node-server` `2.1.5 -> 2.1.11`)
- **[GATE CLEAR · Proof PASS · needs `independent-review-policy` App receipt or Frank merge]** [Starlight-Intelligence/Starlight-Intelligence-System#661](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/661) (`dependabot` @ `5517626f53`): `site/package.json` + `site/pnpm-lock.yaml` minor/patch bumps

- **[GATE CLEAR]** [Starlight-Intelligence/Starlight-Intelligence-System#690](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/690) (`agent/opencode/foundry-rules-renewal-20261207` @ `48ab60c866`, harness `opencode`): chore(foundry): renew the OpenAI plugin rules review window (needs owner ruling on screenshots) — Needs Frank owner ruling on screenshots (Option A/B/C) + trusted App receipt
- **[NEEDS NON-AUTHOR CHECKER / SIGNOFF]** [Starlight-Intelligence/Starlight-Intelligence-System#488](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/488) (`lens/vercel-web-analytics` @ `a893776430`, harness `unlabeled`): feat(site): add Vercel Web Analytics (privacy-safe, no Speed Insights) — FRANK_PATHS (site/package.json); missing pr-gate signoff
- **[NEEDS NON-AUTHOR CHECKER / SIGNOFF]** [Starlight-Intelligence/starlight-command-center#141](https://github.com/Starlight-Intelligence/starlight-command-center/pull/141) (`agent/opencode/profile-capabilities-20261108` @ `ef0dbfc510`, harness `opencode`): feat(profiles): capabilities, MCP servers, and research sources — FRANK_PATHS (.github/workflows/ci.yml, .github/workflows/cockpit-windows-proof.yml); missing pr-gate signoff
- **[GATE CLEAR]** [frankxai/frankx.ai-vercel-website#1438](https://github.com/frankxai/frankx.ai-vercel-website/pull/1438) (`dependabot/npm_and_yarn/major-9c6194194d` @ `d751ac14e7`, harness `dependabot`): chore(deps): bump the major group across 1 directory with 11 updates — FRANK_PATHS (package.json, pnpm-lock.yaml, templates/agent-payments-guard/package.json, templates/mcp-server-kit/package.json, templates/swarm-governance-starter/package.json); pr-gate signed (antigravity/pass @d751ac1)

## 5. `NEEDS-FIX` PRs (Exact Failures)

- [Starlight-Intelligence-System#688](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/688) (`antigravity`, `agent/antigravity/frontier-n8n-operating-system` @ `8e68341`): harness:FAILURE; Starlight Review:ACTION_REQUIRED (ADVISORY · medium risk); independent-review-policy:FAILURE (independent-review-policy)
- [Starlight-Intelligence-System#687](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/687) (`antigravity`, `agent/antigravity/editorial-craft-gate` @ `5d00879`): Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk)
- [Starlight-Intelligence-System#682](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/682) (`antigravity`, `agent/antigravity/site-agent-discovery` @ `7ffea07`): harness:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); independent-review-policy:FAILURE (independent-review-policy)
- [Starlight-Intelligence-System#681](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/681) (`codex`, `agent/codex/web-legal-rollout-20261205` @ `d8d02eb`): harness:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); independent-review-policy:FAILURE (independent-review-policy)
- [Starlight-Intelligence-System#679](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/679) (`antigravity`, `agent/antigravity/upstreams-absorption-map-2026-12-04` @ `c060c09`): harness:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); independent-review-policy:FAILURE (independent-review-policy)
- [Starlight-Intelligence-System#677](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/677) (`dependabot`, `dependabot/npm_and_yarn/plugins/starlight-intelligence/hono/node-server-2.1.11` @ `dd11728`): independent-review-policy:FAILURE (independent-review-policy); also FRANK_PATHS (1)
- [Starlight-Intelligence-System#674](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/674) (`codex`, `agent/codex/game-passport-release-verification` @ `e0c6d19`): harness:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · critical risk); independent-review-policy:FAILURE (independent-review-policy)
- [Starlight-Intelligence-System#661](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/661) (`dependabot`, `dependabot/npm_and_yarn/site/npm-site-minor-patch-5515d5467e` @ `5517626`): independent-review-policy:FAILURE (independent-review-policy); also FRANK_PATHS (2)
- [Starlight-Intelligence-System#658](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/658) (`dependabot`, `dependabot/npm_and_yarn/npm-root-minor-patch-4f4ead6b52` @ `b233ffd`): reference-checks:FAILURE; harness:FAILURE; contracts-and-compiler:FAILURE; visual-baseline:FAILURE; independent-review-policy:FAILURE (independent-review-policy); also FRANK_PATHS (5)
- [Starlight-Intelligence-System#648](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/648) (`codex`, `agent/codex/companion-star-placement` @ `3d58239`): independent-review-policy:FAILURE (independent-review-policy)
- [Starlight-Intelligence-System#628](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/628) (`antigravity`, `agent/antigravity/foundry-lock-sync` @ `af1a98b`): harness:FAILURE; contracts-and-compiler:FAILURE; independent-review-policy:FAILURE (independent-review-policy); also FRANK_PATHS (1)
- [Starlight-Intelligence-System#627](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/627) (`antigravity`, `agent/antigravity/org-slug-package-urls` @ `b1891df`): harness:FAILURE; Context continuity / windows-latest:FAILURE; contracts-and-compiler:FAILURE; independent-review-policy:FAILURE (independent-review-policy); also FRANK_PATHS (1)
- [agentic-ops#755](https://github.com/frankxai/agentic-ops/pull/755) (`antigravity`, `agent/antigravity/credits-and-sovereign-box-20261205` @ `ab743c6`): Starlight Review:FAILURE (REQUEST_CHANGES · critical risk); blocked signoff (workers-ai); behind 31
- [starlight-cloud-agents#53](https://github.com/frankxai/starlight-cloud-agents/pull/53) (`antigravity`, `agent/antigravity/op-queen-cf` @ `6664c3c`): Starlight Review:FAILURE (REQUEST_CHANGES · critical risk); blocked by signoff (workers-ai); also FRANK_PATHS (5)
- [starlight-command-center#144](https://github.com/Starlight-Intelligence/starlight-command-center/pull/144) (`codex`, `agent/codex/control-room-20261113` @ `09b2f56`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: .github/workflows/control-room-quality.yml, apps/mission-control-edge/package-lock.json, apps/mission-control-edge/package.json, apps/mission-control-edge/src/auth.js, apps/mission-control-edge/wrangler.jsonc
- [starlight-command-center#116](https://github.com/Starlight-Intelligence/starlight-command-center/pull/116) (`claude`, `agent/claude/observatory-hosted` @ `05885ed`): Starlight Review:FAILURE (REQUEST_CHANGES · critical risk); blocked by signoff (workers-ai); also FRANK_PATHS (1)
- [starlight-hud#5](https://github.com/frankxai/starlight-hud/pull/5) (`antigravity`, `agent/antigravity/desktop-release-workflow` @ `d9894fc`): unresolved chatgpt-codex-connector findings + FRANK_PATHS
- [starlight-hud#4](https://github.com/frankxai/starlight-hud/pull/4) (`antigravity`, `agent/antigravity/desktop-vault-picker-v1` @ `bbc5266`): unresolved chatgpt-codex-connector findings + FRANK_PATHS
- [starlightintelligence.ai#505](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/505) (`opencode`, `agent/opencode/first-light-fixes` @ `3e00818`): build:FAILURE; Starlight CI / release aggregate:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); Vercel:FAILURE; behind 1
- [starlightintelligence.ai#498](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/498) (`antigravity`, `agent/antigravity/operation-queen-experiences` @ `9b7344a`): Starlight Review:FAILURE (REQUEST_CHANGES · medium risk); Vercel:FAILURE; blocked signoff (workers-ai); behind 20
- [starlightintelligence.ai#492](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/492) (`antigravity`, `agent/antigravity/founder-sovereign-playbook-20261205` @ `d3b81a5`): Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); behind 27
- [starlightintelligence.ai#460](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/460) (`dependabot`, `dependabot/cargo/apps/desktop/src-tauri/cookie-0.18.3` @ `39b4831`): pr-gate / decide:FAILURE; pr-gate / decide:CANCELLED; also FRANK_PATHS (1)
- [starlightintelligence.ai#457](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/457) (`dependabot`, `dependabot/npm_and_yarn/types/node-26.6.11` @ `aff2993`): Vercel:FAILURE; also FRANK_PATHS (5)
- [starlightintelligence.ai#456](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/456) (`dependabot`, `dependabot/npm_and_yarn/sparticuz/chromium-158.0.0` @ `c38bceb`): Vercel:FAILURE; also FRANK_PATHS (2)
- [starlightintelligence.ai#426](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/426) (`antigravity`, `agent/antigravity/agents-health-router-repair-loop` @ `d5f7383`): Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); Vercel:FAILURE; behind 2
- [starlightintelligence.ai#381](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/381) (`codex`, `agent/codex/founder-photography-20261119` @ `b03554f`): merge conflict (CONFLICTING/DIRTY)
- [starlightintelligence.ai#375](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/375) (`codex`, `agent/codex/foundry-community-reproduction` @ `6f6268d`): Starlight Review:ACTION_REQUIRED (ADVISORY · medium risk); Vercel:FAILURE; behind 2
- [starlightintelligence.ai#366](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/366) (`codex`, `codex/frontier-experience-adoption-20261118` @ `cc287ac`): Starlight Review:FAILURE (REQUEST_CHANGES · critical risk); blocked by signoff (workers-ai); also FRANK_PATHS (1)
- [starlightintelligence.ai#357](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/357) (`codex`, `agent/codex/network-intake-merge-candidate-20261113` @ `70ca043`): Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); behind 3
- [starlightintelligence.ai#356](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/356) (`codex`, `codex/network-github-federation-20261113` @ `bd500b9`): Starlight Review:FAILURE (REQUEST_CHANGES · critical risk); blocked signoff (workers-ai)
- [starlightintelligence.ai#284](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/284) (`codex`, `agent/codex/cloudflare-cutover-guard-20261104` @ `d3a5cd5`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: .github/workflows/workers-agents.yml
- [starlightintelligence.ai#280](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/280) (`codex`, `agent/codex/runtime-integration-20261104` @ `97d02df`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: .github/workflows/workers-agents.yml, apps/desktop/package.json, apps/desktop/pnpm-lock.yaml, apps/extension/package.json, apps/extension/pnpm-lock.yaml
- [arcanea-ai-app#794](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/794) (`codex`, `codex/luminor-request-status` @ `20c257a`): Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); behind 4
- [arcanea-ai-app#781](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/781) (`dependabot`, `dependabot/npm_and_yarn/docs/atlas/zod-4.6.7` @ `a38ac79`): Frozen Atlas (ubuntu-latest):FAILURE; Frozen Atlas (windows-latest):FAILURE; also FRANK_PATHS (1)
- [frankx.ai-vercel-website#1451](https://github.com/frankxai/frankx.ai-vercel-website/pull/1451) (`antigravity`, `agent/antigravity/visual-primitives-ax-parity` @ `15c47f9`): review-gate:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); Review Gate:FAILURE; behind 15
- [frankx.ai-vercel-website#1415](https://github.com/frankxai/frankx.ai-vercel-website/pull/1415) (`codex`, `agent/codex/legal-identity-reconciliation` @ `98b38e9`): review-gate:FAILURE; review-gate:CANCELLED; review-gate:CANCELLED; also FRANK_PATHS (9)
- [gencreator.ai#451](https://github.com/frankxai/gencreator.ai/pull/451) (`antigravity`, `agent/antigravity/territory-b-wave2` @ `a165e19`): Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); behind 4
- [gencreator.ai#450](https://github.com/frankxai/gencreator.ai/pull/450) (`opencode`, `agent/opencode/territory-b-design-fixes` @ `a033fa9`): surface-guard:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); Surface Guard:FAILURE; behind 4
- [gencreator.ai#448](https://github.com/frankxai/gencreator.ai/pull/448) (`dependabot`, `dependabot/npm_and_yarn/terser-5.51.4` @ `cfa203c`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: pnpm-lock.yaml
- [gencreator.ai#433](https://github.com/frankxai/gencreator.ai/pull/433) (`dependabot`, `dependabot/npm_and_yarn/minimatch-11.0.10` @ `c2c05fd`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: pnpm-lock.yaml
- [gencreator.ai#408](https://github.com/frankxai/gencreator.ai/pull/408) (`dependabot`, `dependabot/github_actions/actions-11413fc399` @ `efac834`): surface-guard:FAILURE; Surface Guard:FAILURE; also FRANK_PATHS (5)
- [gencreator.ai#405](https://github.com/frankxai/gencreator.ai/pull/405) (`codex`, `codex/pocket-shot-list-recovery-20261129` @ `a06de93`): review-gate:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); Review Gate:FAILURE; behind 2
- [gencreator.ai#387](https://github.com/frankxai/gencreator.ai/pull/387) (`antigravity`, `agent/antigravity/frontier-self-service-webdesign` @ `e3ff862`): Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); behind 4
- [gencreator.ai#385](https://github.com/frankxai/gencreator.ai/pull/385) (`antigravity`, `agent/antigravity/ai-sdk-companion-tools` @ `379c53a`): review-gate:FAILURE; e2e (chromium):FAILURE; e2e (mobile):FAILURE; e2e (reduced-motion):FAILURE; CI Status:FAILURE; Starlight Review:ACTION_REQUIRED (ADVISORY · medium risk); Review Gate:FAILURE; behind 1
- [gencreator.ai#361](https://github.com/frankxai/gencreator.ai/pull/361) (`codex`, `codex/frontier-owned-surface-review` @ `acef3a6`): review / Inspect Frontier paths:CANCELLED; surface-guard:CANCELLED; review / Frontier surface verdict:FAILURE; CI Status:FAILURE; also FRANK_PATHS (1)
- [agenticincome#216](https://github.com/frankxai/agenticincome/pull/216) (`dependabot`, `dependabot/npm_and_yarn/minor-and-patch-c926c649ba` @ `c54becb`): build:FAILURE; Vercel:FAILURE; also FRANK_PATHS (2)
- [agenticincome#215](https://github.com/frankxai/agenticincome/pull/215) (`opencode`, `agent/opencode/surface-guard-startup-fix` @ `3e69b0b`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: .github/workflows/surface-guard.yml
- [agenticincome#214](https://github.com/frankxai/agenticincome/pull/214) (`antigravity`, `agent/antigravity/constellation-starter-gate-205` @ `0b1ca0a`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: pnpm-lock.yaml
- [agenticincome#212](https://github.com/frankxai/agenticincome/pull/212) (`antigravity`, `agent/antigravity/freedom-engine-capture` @ `ccf15f9`): review / Inspect Frontier paths:CANCELLED; review-gate:CANCELLED; review-gate:CANCELLED; Dependency audit:FAILURE; review / Frontier surface verdict:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); behind 2
- [agenticincome#210](https://github.com/frankxai/agenticincome/pull/210) (`codex`, `agent/codex/legal-identity-reconciliation` @ `cc4278e`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: pnpm-lock.yaml
- [agenticincome#209](https://github.com/frankxai/agenticincome/pull/209) (`opencode`, `agent/opencode/spine` @ `d7fcc12`): review-gate:FAILURE; Dependency audit:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · low risk); Review Gate:FAILURE; blocked signoff (antigravity); behind 2
- [agenticincome#208](https://github.com/frankxai/agenticincome/pull/208) (`antigravity`, `agent/antigravity/blueprint-v4-desk-and-offer-flow` @ `56f0915`): review-gate:FAILURE; review / Inspect Frontier paths:CANCELLED; review-gate:CANCELLED; Dependency audit:FAILURE; review / frontier / frontier-experience:FAILURE; review / frontier / frontier-experience:FAILURE; review / Frontier surface verdict:FAILURE; review / Frontier surface verdict:FAILURE; review / Frontier surface verdict:FAILURE; Review Gate:FAILURE; Starlight Review:FAILURE (REQUEST_CHANGES · critical risk); blocked signoff (workers-ai); behind 2
- [agenticincome#203](https://github.com/frankxai/agenticincome/pull/203) (`unlabeled`, `fix/issue-70` @ `b40a688`): Vercel:FAILURE; blocked signoff (antigravity); behind 1
- [agenticincome#202](https://github.com/frankxai/agenticincome/pull/202) (`dependabot`, `dependabot/github_actions/actions/setup-node-7` @ `6f5edc8`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: .github/workflows/knowledge-freshness.yml, .github/workflows/release-contract.yml, .github/workflows/review-gate.yml, .github/workflows/surface-guard.yml, .github/workflows/web-excellence.yml
- [agenticincome#201](https://github.com/frankxai/agenticincome/pull/201) (`dependabot`, `dependabot/github_actions/actions/checkout-7` @ `1e0d49e`): Dependency audit:FAILURE; blocked by signoff (antigravity); also FRANK_PATHS (6)
- [agenticincome#195](https://github.com/frankxai/agenticincome/pull/195) (`opencode`, `agent/opencode/blueprint-v301` @ `6b22403`): review / Inspect Frontier paths:CANCELLED; review-gate:CANCELLED; Dependency audit:FAILURE; review / Frontier surface verdict:FAILURE; also FRANK_PATHS (1)
- [agenticincome#176](https://github.com/frankxai/agenticincome/pull/176) (`opencode`, `agent/opencode/econ-bars` @ `c712930`): review-gate:FAILURE; Dependency audit:FAILURE; review / frontier / frontier-experience:FAILURE; review / Frontier surface verdict:FAILURE; Review Gate:FAILURE; Starlight Review:FAILURE (REQUEST_CHANGES · medium risk); blocked signoff (workers-ai); behind 2
- [agenticincome#139](https://github.com/frankxai/agenticincome/pull/139) (`claude`, `agent/claude/blueprint-v3-gate` @ `288c5d0`): review-gate:FAILURE; review-gate:FAILURE; Dependency audit:FAILURE; review / frontier / frontier-experience:FAILURE; review / frontier / frontier-experience:FAILURE; review / Frontier surface verdict:FAILURE; review / Frontier surface verdict:FAILURE; Starlight Review:ACTION_REQUIRED (NEEDS HUMAN · medium risk); Review Gate:FAILURE; behind 2
- [starlight-design-intelligence#74](https://github.com/Starlight-Intelligence/starlight-design-intelligence/pull/74) (`codex`, `agent/codex/agy-sdi-windows-tests-20261104` @ `c156059`): merge conflict (CONFLICTING/DIRTY); FRANK_PATHS: .github/workflows/materials-consumer.yml, packages/materials/examples/next-app/package.json
- [starlight-design-intelligence#73](https://github.com/Starlight-Intelligence/starlight-design-intelligence/pull/73) (`antigravity`, `agent/antigravity/living-design-trunk` @ `659f162`): merge conflict (CONFLICTING/DIRTY)

## 6. `STALE-CANDIDATE` PRs (>7d Drafts / >14d Conflicting — Recommend Harvest & Close, Not Closed)

- [Starlight-Intelligence-System#656](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/656) (`unlabeled`, 7.1d idle): Route chat requests to the cheapest tier that fits, with one gateway for frontier models
- [Starlight-Intelligence-System#651](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/651) (`opencode`, 7.1d idle): fix(merge-review): accept Codex review receipts at the exact head
- [Starlight-Intelligence-System#643](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/643) (`codex`, 8.9d idle): Reconcile Desk credit postings against grants, reservations and account balances
- [Starlight-Intelligence-System#641](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/641) (`antigravity`, 9.0d idle): feat(platform): add evidence-checked cross-cloud stack registry and /platform page
- [Starlight-Intelligence-System#639](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/639) (`antigravity`, 9.0d idle): chore(deps): upgrade Next.js to 16.4.6, AI SDK to 7.0.183, and Cloudflare worker toolchain
- [Starlight-Intelligence-System#622](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/622) (`antigravity`, 12.6d idle): chore(agents): backfill missing frontmatter descriptions across 144 SIS agent cards
- [Starlight-Intelligence-System#577](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/577) (`opencode`, 8.9d idle): feat(agent-runtime): provider-neutral agent runtime for every agentic surface
- [Starlight-Intelligence-System#534](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/534) (`antigravity`, 10.9d idle): feat(cloudflare): evolve fleet-ingress and starlight-intelligence Workers to 2026 architecture
- [Starlight-Intelligence-System#527](https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/pull/527) (`agent-other`, 10.9d idle): fix(fleet): gate source admission and reconcile dispatch before exact-SHA execution
- [agentic-ops#705](https://github.com/frankxai/agentic-ops/pull/705) (`opencode`, 9.5d idle): feat(gate): machine approval bridge - cross-harness signoff becomes a real APPROVE review
- [agentic-ops#686](https://github.com/frankxai/agentic-ops/pull/686) (`claude`, 10.6d idle): chore(cf-checker): daily review budget back to $5 from 1 Dec
- [agentic-ops#664](https://github.com/frankxai/agentic-ops/pull/664) (`claude`, 11.1d idle): ops(cf-checker): persist prod config (budget 100, 37 repos, reconcile cron)
- [agentic-ops#303](https://github.com/frankxai/agentic-ops/pull/303) (`codex`, 11.0d idle): Define Starlight platform, integrated release gates and verified component status
- [agentic-ops#266](https://github.com/frankxai/agentic-ops/pull/266) (`codex`, 11.0d idle): Stage Content Atomizer repair with pinned voice and offline regression proof
- [agentic-ops#207](https://github.com/frankxai/agentic-ops/pull/207) (`codex`, 11.0d idle): Prepare bounded swarm tasks and cost/readiness evidence
- [starlight-cloud-agents#34](https://github.com/frankxai/starlight-cloud-agents/pull/34) (`codex`, 8.9d idle): Add the Starlight AgentKit self-hosted release candidate
- [starlight-cloud-agents#32](https://github.com/frankxai/starlight-cloud-agents/pull/32) (`opencode`, 8.9d idle): ai-burn: spend harness worker (Workers AI allowance -> durable assets)
- [starlight-cloud-agents#26](https://github.com/frankxai/starlight-cloud-agents/pull/26) (`opencode`, 7.2d idle): feat(swarm): Pi-harness multi-agent command plane + fleet baseline repair
- [starlight-command-center#131](https://github.com/Starlight-Intelligence/starlight-command-center/pull/131) (`opencode`, 10.9d idle): Dual-provider swarm plane: allowance windows, dry run, hard kill switch
- [starlight-command-center#106](https://github.com/Starlight-Intelligence/starlight-command-center/pull/106) (`copilot`, 10.9d idle): Remove build-time Google Fonts dependency with licensed local originals
- [starlight-command#15](https://github.com/frankxai/starlight-command/pull/15) (`claude`, 12.6d idle): feat(tool-plane): run starlight-memory from a pinned release with embeddings off
- [starlightintelligence.ai#446](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/446) (`opencode`, 7.6d idle): feat(copilot): site copilot dock on Workers AI, fail-closed by construction
- [starlightintelligence.ai#427](https://github.com/Starlight-Intelligence/starlightintelligence.ai/pull/427) (`opencode`, 7.6d idle): Agent plane activation: trust chain, batch engine v4, swarm plan
- [arcanea-studio#9](https://github.com/Arcanea-Labs/arcanea-studio/pull/9) (`antigravity`, 9.5d idle): feat(router): add Fal, Replicate, Cloudflare Workers AI providers & Settings UI
- [arcanea-ai-app#783](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/783) (`claude`, 10.6d idle): fix: harden master digest binding (stacked on #763)
- [arcanea-ai-app#721](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/721) (`opencode`, 31.0d idle): fix(billing): mirror Stripe state and harden the webhook
- [arcanea-ai-app#719](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/719) (`agent-other`, 10.9d idle): feat(web): unify AI gateway routing, fail-closed billing & credit capacity UX, and native PWA
- [arcanea-ai-app#623](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/623) (`agent-other`, 27.7d idle): [Jules Auto-Ship] Issue #529: P0 trust: atomic idempotent credit debit, refund
- [frankx.ai-vercel-website#1353](https://github.com/frankxai/frankx.ai-vercel-website/pull/1353) (`codex`, 10.1d idle): Living Studio: open with the November picture and sound screen test
- [frankx.ai-vercel-website#1331](https://github.com/frankxai/frankx.ai-vercel-website/pull/1331) (`codex`, 12.9d idle): Integrate the first-party Glass Essential commerce rehearsal on main
- [frankx.ai-vercel-website#1306](https://github.com/frankxai/frankx.ai-vercel-website/pull/1306) (`codex`, 14.1d idle): Route existing product waitlists to the correct launch list
- [frankx.ai-vercel-website#1301](https://github.com/frankxai/frankx.ai-vercel-website/pull/1301) (`codex`, 15.1d idle): Stage the ACOS Creator Kit sample, checkout attribution and daily receipts
- [frankx.ai-vercel-website#1255](https://github.com/frankxai/frankx.ai-vercel-website/pull/1255) (`antigravity`, 11.0d idle): feat(guides): 4-ICP AcademyMissionBridge, visual curriculum 2026 guide & academy SVG diagrams
- [frankx.ai-vercel-website#1253](https://github.com/frankxai/frankx.ai-vercel-website/pull/1253) (`antigravity`, 11.0d idle): [contract-change] feat(mcp): add v2 skills, blueprints, disclosed stack engine, and /mcp console
- [frankx.ai-vercel-website#1084](https://github.com/frankxai/frankx.ai-vercel-website/pull/1084) (`codex`, 11.0d idle): content: integrate the reviewed Tella guide candidate with current main
- [frankx.ai-vercel-website#1075](https://github.com/frankxai/frankx.ai-vercel-website/pull/1075) (`codex`, 10.0d idle): Repair catalog-bound paid product delivery
- [frankx.ai-vercel-website#1074](https://github.com/frankxai/frankx.ai-vercel-website/pull/1074) (`unlabeled`, 11.0d idle): chore(agents): retire the vendored hive-mind coordinators; install queen-ops
- [frankx.ai-vercel-website#950](https://github.com/frankxai/frankx.ai-vercel-website/pull/950) (`unlabeled`, 11.0d idle): [contract-change] test(homepage): rendered-HTML helper + move non-contract homepage tests onto server HTML
- [gencreator.ai#407](https://github.com/frankxai/gencreator.ai/pull/407) (`claude`, 7.2d idle): feat(ax): add /.well-known/agent.json
- [gencreator.ai#402](https://github.com/frankxai/gencreator.ai/pull/402) (`opencode`, 7.5d idle): feat(copilot): fail-closed site copilot route and dock
- [gencreator.ai#393](https://github.com/frankxai/gencreator.ai/pull/393) (`codex`, 9.4d idle): Open Creator Studio on the working creative brief
- [gencreator.ai#392](https://github.com/frankxai/gencreator.ai/pull/392) (`codex`, 9.4d idle): [preview] GenCreator flagship — one source-to-edition workspace
- [gencreator.ai#305](https://github.com/frankxai/gencreator.ai/pull/305) (`codex`, 8.5d idle): Preserve source evidence across Growth planning, native handoffs and project recovery
- [agenticincome#198](https://github.com/frankxai/agenticincome/pull/198) (`agent-other`, 8.4d idle): feat(offers): blueprint offer page to the mobile bar
- [agenticincome#191](https://github.com/frankxai/agenticincome/pull/191) (`opencode`, 8.3d idle): feat(copilot): site copilot dock on Workers AI, fail-closed by construction
- [agenticincome#173](https://github.com/frankxai/agenticincome/pull/173) (`codex`, 9.4d idle): Put the working AI pilot calculator on the Agentic Income homepage
- [agenticincome#163](https://github.com/frankxai/agenticincome/pull/163) (`unlabeled`, 10.1d idle): Open Agentic Income with an MCP-backed revenue conversation

## 7. Clean+Merged Worktrees Blocked by Active `starlight-ops` Leases (Removal Candidates)

- `agentic-ops`: `C:/Users/frank/starlight/worktrees/aops-agent-registry-20261207` (`agent/antigravity/unified-agent-registry-20261207` @ `f8ed73a76a`, PR [#767](https://github.com/frankxai/agentic-ops/pull/767) `MERGED`, headMatch=True) — leases: ops-2dbc08f4492746cbec95.json (antigravity:active)
- `agentic-ops`: `C:/Users/frank/starlight/worktrees/aops-whop-playbook` (`agent/antigravity/whop-ops-playbook` @ `db55854be2`, PR [#768](https://github.com/frankxai/agentic-ops/pull/768) `MERGED`, headMatch=True) — leases: ops-ca2ff29a45a44cd29f9d.json (antigravity:active)
- `starlight-cloud-agents`: `C:/Users/frank/starlight/repos/starlight-cloud-agents/.worktrees/gateway-routing` (`agent/fixer/gateway-routing-20261130` @ `f45b4ac53b`, PR [#45](https://github.com/frankxai/starlight-cloud-agents/pull/45) `MERGED`, headMatch=False) — leases: ops-5c338d569918435c7e10.json (fixer:active)
- `starlight-cloud-agents`: `C:/Users/frank/starlight/repos/starlight-cloud-agents/.worktrees/kitesurf-browser-qa` (`agent/opencode/kitesurf-browser-qa` @ `2dd8ff6da5`, PR [#43](https://github.com/frankxai/starlight-cloud-agents/pull/43) `MERGED`, headMatch=True) — leases: ops-0266c7dd3c7a5e3ce95e.json (opencode:active)
- `starlight-cloud-agents`: `C:/Users/frank/starlight/worktrees/starlight-cloud-agents-queen-v2` (`agent/antigravity/operation-queen-do` @ `dfa6e4379e`, PR [#54](https://github.com/frankxai/starlight-cloud-agents/pull/54) `MERGED`, headMatch=False) — leases: ops-5f2799b2915228abbe4a.json (antigravity:active)
- `starlight-command-center`: `C:/Users/frank/starlight/worktrees/scc-frontier-editorial` (`agent/antigravity/mission-control-frontier-editorial` @ `b6eb33fab1`, PR [#189](https://github.com/Starlight-Intelligence/starlight-command-center/pull/189) `MERGED`, headMatch=True) — leases: ops-f1d9abac3536917454a4.json (antigravity:active)
- `starlight-command-center`: `C:/Users/frank/starlight/worktrees/scc-visual-workspace` (`agent/antigravity/visual-workspace-hub` @ `d91705757d`, PR [#190](https://github.com/Starlight-Intelligence/starlight-command-center/pull/190) `MERGED`, headMatch=True) — leases: ops-f19e20ad60f7475fed7e.json (antigravity:active)
- `arcanea-ai-app`: `C:/Users/frank/starlight/worktrees/antigravity-aether-arcanea-gallery` (`agent/antigravity/aether-collection-architecture` @ `3b89205991`, PR [#811](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/811) `MERGED`, headMatch=True) — leases: ops-65d87dc2390968313a03.json (antigravity:active)
- `arcanea-ai-app`: `C:/Users/frank/starlight/worktrees/arcanea-visual-contracts-wave2` (`agent/antigravity/media-contracts-slop-gate` @ `49437106e6`, PR [#824](https://github.com/Arcanea-Labs/arcanea-ai-app/pull/824) `MERGED`, headMatch=True) — leases: ops-014ffe9d5f71d2e74c9b.json (antigravity:active)
- `gencreator.ai`: `C:/Users/frank/starlight/repos/gencreator.ai/.worktrees/opencode-design-evidence-workflow` (`agent/opencode/design-evidence-workflow` @ `1523bef9d5`, PR [#454](https://github.com/frankxai/gencreator.ai/pull/454) `MERGED`, headMatch=True) — leases: ops-ad25d2d59ef886391dd6.json (opencode:active)
- `gencreator.ai`: `C:/Users/frank/starlight/worktrees/gc-viewport-20261206` (`agent/opencode/viewport-fit-cover` @ `8d077c8e3a`, PR [#424](https://github.com/frankxai/gencreator.ai/pull/424) `MERGED`, headMatch=True) — leases: ops-995c2018ef118150e076.json (opencode:active)
- `gencreator.ai`: `C:/Users/frank/starlight/worktrees/gencreator-ascension-v3` (`agent/antigravity/gencreator-unified-os-v3` @ `1d8e02f4e9`, PR [#425](https://github.com/frankxai/gencreator.ai/pull/425) `MERGED`, headMatch=False) — leases: ops-9771a93017fc99608b19.json (antigravity:active)
- `gencreator.ai`: `C:/Users/frank/starlight/worktrees/gencreator-declutter-v2` (`agent/antigravity/gencreator-declutter-uplevel` @ `89cfb8c93f`, PR [#426](https://github.com/frankxai/gencreator.ai/pull/426) `MERGED`, headMatch=False) — leases: ops-9549facbacc035456d32.json (antigravity:active)
- `gencreator.ai`: `C:/Users/frank/starlight/worktrees/gencreator-open-light-intelligence` (`agent/antigravity/agency-learning-community-kit` @ `9928fa325c`, PR [#429](https://github.com/frankxai/gencreator.ai/pull/429) `MERGED`, headMatch=True) — leases: ops-bfa914f4d04c06b4c484.json (antigravity:active)
- `gencreator.ai`: `C:/Users/frank/starlight/worktrees/gencreator-visual-elevation-2026-12-06` (`agent/antigravity/visual-elevation-2026-12-06` @ `b0ab994733`, PR [#427](https://github.com/frankxai/gencreator.ai/pull/427) `MERGED`, headMatch=False) — leases: ops-1d4d1bffb771a550ee25.json (antigravity:active)
- `gencreator.ai`: `C:/Users/frank/starlight/worktrees/gencreator-visual-rebuild` (`agent/antigravity/visual-primitives-territory-b-rebuild` @ `4dd4cf5fd9`, PR [#437](https://github.com/frankxai/gencreator.ai/pull/437) `MERGED`, headMatch=False) — leases: ops-a4d173863fd5b2c4624f.json (antigravity:active)

## 8. Orphaned / Unregistered Directories Under `C:\Users\frank\starlight\worktrees` (67 Matching 15-Repo Prefixes)

- `starlight-hud-prod` has `.git` pointing to `repos/starlight-hud/.git/worktrees/starlight-hud-prod` (`C:/Users/frank/starlight/worktrees/starlight-hud-prod/.git`), yet is not listed by `git worktree list`.
- 2 folders (`gencreator-first-paint-20261129`, `starlightintelligence.ai-pr-gate`) are standalone `.git/` clones.
- Remaining folders are mostly leftover `node_modules`/build artifacts (`leftover-dir-no-git`) or worktrees registered to non-target repos (`agentic-ops-hub`, `FrankX`). Logged for explicit cleanup; none force-deleted.

**Built on SIP** — Starlight PR & Worktree Resolution Ledger (2026-12-08)
