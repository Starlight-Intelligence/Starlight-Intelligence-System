# Product Studio OS — PR & Worktree Resolution Plan (2026-12-07)

> **Generated:** `2026-12-07T16:45:34.503Z` · **Apply Safe Executed:** `true`
> **Authority:** Doctrine 0 (fail-closed on `FRANK_PATHS` / unreviewed merges) + `TRUTH.md` §5a.3 (harvest drafts >7d, conflicts >14d)

## 1. Estate Summary Across 15 Target Repositories

- **Repositories Scanned:** 15
- **Worktrees Total:** 90 (`DIRTY_PRESERVE`: 40, `PRIMARY_KEEP`: 8, `ACTIVE_CLEAN_KEEP`: 42, `CLEAN_PRUNE_CANDIDATE`: 0)
- **Open PRs Total (up to 30/repo):** 137 (`READY_FOR_FRANK_MERGE`: 30, `BEHIND_SAFE_UPDATE`: 2, `REBASE_CONFLICTING`: 9, `STALE_DRAFT_HARVEST`: 45, `ACTIVE_DRAFT`: 51)

## 2. Safe Operations Executed (`--apply-safe`)

- **[APPLIED]** `git_worktree_prune` on `Starlight-Intelligence-System`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `agentic-ops`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `starlight-cloud-agents`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `starlight-command-center`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `starlight-hud`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `starlight-command`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `starlightintelligence.ai`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `publishing-house`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `arcanea-academy`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `arcanea-studio`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `arcanea-ai-app`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `frankx.ai-vercel-website`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `gencreator.ai`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `agenticincome`: Pruned stale worktree admin metadata
- **[APPLIED]** `git_worktree_prune` on `starlight-design-intelligence`: Pruned stale worktree admin metadata
- **[SKIPPED_GUARD]** `gh_pr_update_branch` on `Starlight-Intelligence/Starlight-Intelligence-System#688`: Active local worktree exists for agent/antigravity/frontier-n8n-operating-system
- **[SKIPPED_GUARD]** `gh_pr_update_branch` on `Starlight-Intelligence/Starlight-Intelligence-System#687`: Active local worktree exists for agent/antigravity/editorial-craft-gate

## 3. Repository Worktree & PR Matrix

| Repository | GitHub Slug | Worktrees | Dirty | Prune Candidates | Open PRs | Ready | Behind | Conflicting | Stale Drafts (>7d) |
|---|---|---|---|---|---|---|---|---|---|
| `Starlight-Intelligence-System` | `Starlight-Intelligence/Starlight-Intelligence-System` | 6 | 2 | 0 | 30 | 4 | 2 | 3 | 12 |
| `agentic-ops` | `frankxai/agentic-ops` | 6 | 0 | 0 | 25 | 3 | 0 | 1 | 9 |
| `starlight-cloud-agents` | `frankxai/starlight-cloud-agents` | 10 | 4 | 0 | 5 | 2 | 0 | 0 | 2 |
| `starlight-command-center` | `Starlight-Intelligence/starlight-command-center` | 4 | 2 | 0 | 12 | 2 | 0 | 2 | 2 |
| `starlight-hud` | `frankxai/starlight-hud` | 2 | 0 | 0 | 3 | 2 | 0 | 0 | 0 |
| `starlight-command` | `frankxai/starlight-command` | 3 | 2 | 0 | 3 | 0 | 0 | 0 | 1 |
| `starlightintelligence.ai` | `local` | 6 | 5 | 0 | 0 | 0 | 0 | 0 | 0 |
| `publishing-house` | `frankxai/publishing-house` | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `arcanea-academy` | `frankxai/arcanea-academy` | 1 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| `arcanea-studio` | `frankxai/arcanea-studio` | 1 | 0 | 0 | 1 | 0 | 0 | 0 | 1 |
| `arcanea-ai-app` | `Arcanea-Labs/arcanea-ai-app` | 5 | 2 | 0 | 25 | 2 | 0 | 1 | 12 |
| `frankx.ai-vercel-website` | `local` | 16 | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| `gencreator.ai` | `local` | 22 | 11 | 0 | 0 | 0 | 0 | 0 | 0 |
| `agenticincome` | `frankxai/agenticincome` | 6 | 1 | 0 | 25 | 14 | 0 | 0 | 3 |
| `starlight-design-intelligence` | `Starlight-Intelligence/starlight-design-intelligence` | 1 | 0 | 0 | 8 | 1 | 0 | 2 | 3 |

## 4. `starlight-hud` PR #3 (`CONFLICTING`) Conflict Diagnostics & Rebase Protocol

- **PR:** `frankxai/starlight-hud#3` — *feat(hud): Tauri v2 Second Brain tray, 5 spatial worlds & unified platform agent/credit watchdog*
- **Branch:** `agent/antigravity/second-brain-memory-tray` -> `feat/starlight-hud-core` (`mergeable: CONFLICTING`, `mergeStateStatus: DIRTY`)
- **Files Touched (22):** `AGENTS.md`, `README.md`, `index.html`, `src-tauri/src/clipboard.rs`, `src-tauri/src/commands.rs`, `src-tauri/src/config.rs`, `src-tauri/src/main.rs`, `src-tauri/src/memory.rs`, `src-tauri/src/watcher.rs`, `src-tauri/tauri.conf.json`, `src/App.tsx`, `src/components/ActionFooter.tsx`, ...
- **Exact Safe Rebase Steps (in isolated temp worktree, never mutating M4a `starlight-hud-product-studio`):**
  ```powershell
  git -C C:\Users\frank\starlight\repos\starlight-hud fetch origin
  git -C C:\Users\frank\starlight\repos\starlight-hud worktree add C:\Users\frank\starlight\worktrees\starlight-hud-pr3-rebase agent/antigravity/second-brain-memory-tray
  git -C C:\Users\frank\starlight\worktrees\starlight-hud-pr3-rebase merge origin/feat/starlight-hud-core
  # Resolve conflicts in src/App.tsx, src-tauri/src/commands.rs, src-tauri/src/main.rs, README.md
  cargo test --manifest-path C:\Users\frank\starlight\worktrees\starlight-hud-pr3-rebase\src-tauri\Cargo.toml
  pnpm --dir C:\Users\frank\starlight\worktrees\starlight-hud-pr3-rebase build
  ```

## 5. `TRUTH.md` §5a.3 Stale Draft & Old Conflict Harvest Candidates

> Rule: Drafts idle > 7 days (45 detected) and conflicting PRs > 14 days (0 detected) are harvested into an idea card, refuted by a second provider, then closed (reopenable).

- `Starlight-Intelligence/Starlight-Intelligence-System#648` [STALE_DRAFT_HARVEST, 8d idle] `agent/codex/companion-star-placement` — Restore the companion star on protocol favicon and Foundry icons
- `Starlight-Intelligence/Starlight-Intelligence-System#645` [STALE_DRAFT_HARVEST, 9d idle] `agent/antigravity/community-funnel-discoverability` — feat(site): expose pricing and research desk across navigation, sitemap, and onboarding funnel
- `Starlight-Intelligence/Starlight-Intelligence-System#644` [STALE_DRAFT_HARVEST, 9d idle] `agent/antigravity/production-surface-lever` — feat(audit): add production custom-domain excellence & anti-slop lever
- `Starlight-Intelligence/Starlight-Intelligence-System#643` [STALE_DRAFT_HARVEST, 8d idle] `agent/codex/desk-credit-reconciliation` — Reconcile Desk credit postings against grants, reservations and account balances
- `Starlight-Intelligence/Starlight-Intelligence-System#641` [STALE_DRAFT_HARVEST, 8d idle] `agent/antigravity/stack-registry` — feat(platform): add evidence-checked cross-cloud stack registry and /platform page
- `Starlight-Intelligence/Starlight-Intelligence-System#640` [STALE_DRAFT_HARVEST, 8d idle] `agent/antigravity/homepage-ask-starlight` — feat(site): add Ask Starlight homepage interface backed by metered Desk API
- `Starlight-Intelligence/Starlight-Intelligence-System#639` [STALE_DRAFT_HARVEST, 8d idle] `agent/antigravity/sdk-next-upgrade-2026-11-27` — chore(deps): upgrade Next.js to 16.4.6, AI SDK to 7.0.183, and Cloudflare worker toolchain
- `Starlight-Intelligence/Starlight-Intelligence-System#632` [STALE_DRAFT_HARVEST, 8d idle] `agent/antigravity/credits-ledger` — [MONEY PATH] Credits ledger (Supabase) + Stripe webhook, disabled by default, needs owner receipt
- `Starlight-Intelligence/Starlight-Intelligence-System#631` [STALE_DRAFT_HARVEST, 8d idle] `agent/antigravity/edge-agent-gateway` — fix(cloud-worker): honest multi-route Workers AI chat gateway
- `Starlight-Intelligence/Starlight-Intelligence-System#622` [STALE_DRAFT_HARVEST, 12d idle] `agent/antigravity/agent-descriptions-backfill` — chore(agents): backfill missing frontmatter descriptions across 144 SIS agent cards
- `Starlight-Intelligence/Starlight-Intelligence-System#618` [STALE_DRAFT_HARVEST, 12d idle] `agent/antigravity/gcp-web-design-critic` — feat(web-critic): add GCP Cloud Run Playwright visual QA critic agent
- `Starlight-Intelligence/Starlight-Intelligence-System#616` [STALE_DRAFT_HARVEST, 12d idle] `agent/antigravity/cloud-runner-contract-fix` — fix(cloud-runner): align fleet-ingress and Cloud Run runner contract
- `frankxai/agentic-ops#716` [STALE_DRAFT_HARVEST, 8d idle] `agent/codex/edge-saas-pro-first-run` — Review Edge SaaS Pro template placement and Launch Lab evidence
- `frankxai/agentic-ops#705` [STALE_DRAFT_HARVEST, 9d idle] `agent/opencode/signoff-approve-bridge` — feat(gate): machine approval bridge - cross-harness signoff becomes a real APPROVE review
- `frankxai/agentic-ops#686` [STALE_DRAFT_HARVEST, 10d idle] `agent/claude/cf-checker-budget-reset-dec1` — chore(cf-checker): daily review budget back to $5 from 1 Dec
- `frankxai/agentic-ops#664` [STALE_DRAFT_HARVEST, 10d idle] `agent/claude/cf-checker-persist-config` — ops(cf-checker): persist prod config (budget 100, 37 repos, reconcile cron)
- `frankxai/agentic-ops#662` [STALE_DRAFT_HARVEST, 12d idle] `agent/codex/intelligence-ledger-v1` — Add scoped organizational intelligence v1 to the existing intake gateway
- `frankxai/agentic-ops#661` [STALE_DRAFT_HARVEST, 12d idle] `agent/codex/organizational-intelligence-import` — Preserve ChatGPT export branches and publish a reviewed local briefing
- `frankxai/agentic-ops#303` [STALE_DRAFT_HARVEST, 10d idle] `agent/codex/fabric-research-2026-10-22` — Define Starlight platform, integrated release gates and verified component status
- `frankxai/agentic-ops#266` [STALE_DRAFT_HARVEST, 10d idle] `agent/codex/content-operations-2026-10-16` — Stage Content Atomizer repair with pinned voice and offline regression proof
- `frankxai/agentic-ops#207` [STALE_DRAFT_HARVEST, 10d idle] `agent/codex/swarm-activation-economics-20261008` — Prepare bounded swarm tasks and cost/readiness evidence
- `frankxai/starlight-cloud-agents#34` [STALE_DRAFT_HARVEST, 8d idle] `codex/starlight-agentkit` — Add the Starlight AgentKit self-hosted release candidate
- `frankxai/starlight-cloud-agents#32` [STALE_DRAFT_HARVEST, 8d idle] `agent/opencode/ai-burn-harness` — ai-burn: spend harness worker (Workers AI allowance -> durable assets)
- `Starlight-Intelligence/starlight-command-center#131` [STALE_DRAFT_HARVEST, 10d idle] `agent/opencode/swarm-dual-provider-20261107` — Dual-provider swarm plane: allowance windows, dry run, hard kill switch
- `Starlight-Intelligence/starlight-command-center#106` [STALE_DRAFT_HARVEST, 10d idle] `copilot/copilotissue61-security-repair` — Remove build-time Google Fonts dependency with licensed local originals
- `frankxai/starlight-command#15` [STALE_DRAFT_HARVEST, 12d idle] `agent/claude/tool-plane-memory-pin` — feat(tool-plane): run starlight-memory from a pinned release with embeddings off
- `frankxai/arcanea-studio#9` [STALE_DRAFT_HARVEST, 9d idle] `agent/antigravity/multi-provider-media-router` — feat(router): add Fal, Replicate, Cloudflare Workers AI providers & Settings UI
- `Arcanea-Labs/arcanea-ai-app#797` [STALE_DRAFT_HARVEST, 8d idle] `agent/codex/firstlight-home-exhibition` — feat(home): exhibit the Kindred Realms, World Starter and Arcanean Choir
- `Arcanea-Labs/arcanea-ai-app#796` [STALE_DRAFT_HARVEST, 8d idle] `agent/codex/arcanean-code-publisher-metadata` — Repair publisher and social metadata on the Arcanean Code article
- `Arcanea-Labs/arcanea-ai-app#795` [STALE_DRAFT_HARVEST, 8d idle] `agent/codex/repin-transferred-design-contract` — Migrate Arcanea’s design validator to the transferred repository owner

## 6. Staged `pr-gate.mjs` Commands for Frank-Gated Merges

```powershell
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Starlight-Intelligence/Starlight-Intelligence-System --pr 681  # agent/codex/web-legal-rollout-20261205
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Starlight-Intelligence/Starlight-Intelligence-System --pr 677  # dependabot/npm_and_yarn/plugins/starlight-intelligence/hono/node-server-2.1.11
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Starlight-Intelligence/Starlight-Intelligence-System --pr 674  # agent/codex/game-passport-release-verification
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Starlight-Intelligence/Starlight-Intelligence-System --pr 661  # dependabot/npm_and_yarn/site/npm-site-minor-patch-5515d5467e
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agentic-ops --pr 769  # agent/codex/velora-offer-readiness
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agentic-ops --pr 764  # agent/fixer/feedback-auth-redaction
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agentic-ops --pr 755  # agent/antigravity/credits-and-sovereign-box-20261205
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/starlight-cloud-agents --pr 54  # agent/antigravity/operation-queen-do
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/starlight-cloud-agents --pr 53  # agent/antigravity/op-queen-cf
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Starlight-Intelligence/starlight-command-center --pr 122  # feat/workforce-launch-20261105
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Starlight-Intelligence/starlight-command-center --pr 116  # agent/claude/observatory-hosted
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/starlight-hud --pr 5  # agent/antigravity/desktop-release-workflow
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/starlight-hud --pr 4  # agent/antigravity/desktop-vault-picker-v1
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Arcanea-Labs/arcanea-ai-app --pr 824  # agent/antigravity/media-contracts-slop-gate
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo Arcanea-Labs/arcanea-ai-app --pr 781  # dependabot/npm_and_yarn/docs/atlas/zod-4.6.7
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 216  # dependabot/npm_and_yarn/minor-and-patch-c926c649ba
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 215  # agent/opencode/surface-guard-startup-fix
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 214  # agent/antigravity/constellation-starter-gate-205
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 213  # agent/opencode/dep-audit-cross-spawn
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 212  # agent/antigravity/freedom-engine-capture
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 210  # agent/codex/legal-identity-reconciliation
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 209  # agent/opencode/spine
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 208  # agent/antigravity/blueprint-v4-desk-and-offer-flow
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 203  # fix/issue-70
node C:/Users/frank/starlight/tools/pr-gate.mjs verify --repo frankxai/agenticincome --pr 202  # dependabot/github_actions/actions/setup-node-7
```

**Built on SIP** — Starlight PR & Worktree Resolution Ledger
