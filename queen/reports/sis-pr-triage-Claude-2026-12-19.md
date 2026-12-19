# Triage note: Starlight-Intelligence-System open PRs, 2026-12-19

Author: Claude (Sonnet 5.5), bounded worker under the Queen loop. Review state: maker's own read, not independently verified.
Source: `gh pr list` at main `51d3c26c`, `git fetch refs/pull/*/head`, measured 2026-12-19. 43 open, 21 drafts, budget 10.

## Result

**Budget not reduced; nothing merged or closed.** The only PR with a valid-looking sign-off is #725, and it is not safe to merge through the gate on that sign-off alone (see Gate). Everything else needs a reviewer or a Frank decision. Resulting open count stays 43; decisions waiting on Frank are listed at the end.

## Deterministic classification (measured)

| Class | Count | PRs |
|---|---|---|
| already-merged (head is ancestor of main) | 0 | none |
| branch-deleted | 0 | none (all 43 heads live; #656 and #643 have non-main bases) |
| zero-diff vs main | 0 | none |
| patch-superseded (git cherry, all commits in main) | 0 | none |
| superseded by content (newer PR, same files) | 3 | #690, #701 by #725 (rules renewal); #698 by #725 (mesh) |
| CONFLICTING | 5 | #651, #639, #577, #534, #527 |
| stacked on non-main base | 2 | #656, #643 |
| CI red beyond the review-policy checks | 19 | see table; the dominant failure is `harness` (15 PRs), which #725 fixes on main |

`independent-review-policy` and `Starlight Review` are red on nearly every PR because they require a different-provider reviewer; they are excluded from the CI-red column.

## Table

| PR | state | author branch | merged? | branch | zero-diff | substantive CI red (excl. review-policy) | proposal | why |
|---|---|---|---|---|---|---|---|---|
| #488 | ready | lens/vercel-web-analytics | no | live | no | harness, image-dependencies (ubuntu-latest), image-dependencies (windows-latest) | REVIEW | Vercel Web Analytics; image-dependencies + harness red; site/package.json overlap 632/639/643/661. |
| #527 | draft CONFLICT | agent/chatgpt/fleet-admission-20261031 | no | live | no | none | REBASE (conflict) | Fleet admission, CONFLICTING, 22 days; overlaps 534. |
| #534 | draft CONFLICT | agent/antigravity/cloudflare-fleet-mcp | no | live | no | design-contract / design-contract | REBASE (conflict) | Cloudflare fleet MCP, 4020 lines, CONFLICTING; overlaps 527 fleet-ingress. |
| #577 | draft CONFLICT | agent/opencode/provider-neutral-agent- | no | live | no | none | REBASE (conflict) | Provider-neutral runtime, 3178 lines, CONFLICTING since 11-29. |
| #610 | draft | agent/codex/partner-pilot-replay | no | live | no | none | REVIEW (draft) | Partner replay test (+34); small. |
| #620 | draft | agent/codex/memory-skin-submissions | no | live | no | none | REVIEW (draft) | Memory skin submissions; small. |
| #627 | ready | agent/antigravity/org-slug-package-url | no | live | no | harness, contracts-and-compiler | REVIEW after 725 | Package URL fix (+4/-4); harness+contracts red unverified. |
| #628 | ready | agent/antigravity/foundry-lock-sync | no | live | no | harness, contracts-and-compiler | REVIEW after 725 | Foundry lock sync; harness+contracts red unverified; overlaps 627/658 package.json. |
| #632 | draft | agent/antigravity/credits-ledger | no | live | no | image-dependencies (ubuntu-latest), image-dependencies (windows-latest) | FRANK (money) | [MONEY PATH] credits ledger + Stripe webhook; image-dependencies red. |
| #639 | draft CONFLICT | agent/antigravity/sdk-next-upgrade-202 | no | live | no | none | REBASE (conflict) | Next/AI SDK upgrade, CONFLICTING; deps change needs Frank approval per Doctrine 0. |
| #643 | draft | agent/codex/desk-credit-reconciliation | no | live | no | none | REBASE onto main | Stacked on agent/antigravity/credits-ledger; money path; overlaps 632. |
| #645 | draft | agent/antigravity/community-funnel-dis | no | live | no | none | REVIEW (draft) | Pricing/research nav exposure; public surface, Frank for first-time page exposure. |
| #648 | ready | agent/codex/companion-star-placement | no | live | no | none | REVIEW | Companion star placement; only policy red. |
| #651 | draft CONFLICT | agent/opencode/gate-codex-receipt | no | live | no | none | REBASE (conflict) | Codex receipt acceptance in merge gate; CONFLICTING; overlaps 716. |
| #654 | draft | agent/orchestrator/workers-ai-evals-20 | no | live | no | none | SPLIT or review | 5801 lines Workers AI evals lane. |
| #656 | draft | ccr-c6d34b54-d916c7 | no | live | no | evaluate | REBASE onto main | Stacked on non-main base agent/antigravity/edge-agent-gateway; evaluate red. |
| #658 | ready | dependabot/npm_and_yarn/npm-root-minor | no | live | no | reference-checks, harness, contracts-and-compiler, visual-baseline | FOLD into 639 | Dependabot root group; 5 red (reference, harness, contracts, visual-baseline); overlaps 639. |
| #661 | ready | dependabot/npm_and_yarn/site/npm-site- | no | live | no | none | FOLD into 639 | Dependabot site group; overlaps 639 and 632/643/488 in site/package.json. |
| #674 | ready | agent/codex/game-passport-release-veri | no | live | no | harness | REVIEW after 725 | Release verification; harness red main-inherited. |
| #677 | ready | dependabot/npm_and_yarn/plugins/starli | no | live | no | none | REVIEW (dependabot) | Hono bump; policy red + checks never ran. |
| #679 | ready | agent/antigravity/upstreams-absorption | no | live | no | harness | REVIEW after 725 | Upstream watch list; harness red main-inherited. |
| #681 | ready | agent/codex/web-legal-rollout-20261205 | no | live | no | harness | FRANK (legal) | Legal/operator disclosures: named human approval required. |
| #682 | ready | agent/antigravity/site-agent-discovery | no | live | no | harness | REVIEW after 725 | .well-known/agent.json; harness red main-inherited; small. |
| #687 | ready | agent/antigravity/editorial-craft-gate | no | live | no | none | REVIEW | Editorial craft gate; no CI red beyond policy; checks barely ran (0 pass). |
| #688 | ready | agent/antigravity/frontier-n8n-operati | no | live | no | harness | REVIEW after 725 | Editorial OS; harness red main-inherited. |
| #690 | ready | agent/opencode/foundry-rules-renewal-2 | no | live | no | none | CLOSE after 725 | Superseded by 725: same rules-renewal files, older review window (expired). |
| #691 | draft | agent/antigravity/daily-agent-workflow | no | live | no | none | REVIEW (draft) | 6-role daily workflows, 29f; overlaps 695/715/719 on harness files. |
| #695 | draft | agent/antigravity/product-studio-os | no | live | no | loop-kernel | SPLIT | +20730 lines / 42 files, 12 commits, loop-kernel red. |
| #697 | ready | chore/mesh-check-diff-diagnostic | no | live | no | harness | REVIEW after 725 | Harness red is main-inherited; tiny diagnostic (+9/-1). Re-run after 725. |
| #698 | ready | chore/mesh-refresh-installed-skills | no | live | no | harness | CLOSE after 725 | Superseded by 725: regenerated mesh files; any older mesh refresh is obsolete. |
| #700 | ready | chore/checks-true-verdict-diagnostic | no | live | no | harness | CLOSE or decline | Its own body says the defect it targeted did not exist; read-only diagnostic. |
| #701 | ready | chore/foundry-openai-rules-renewal-202 | no | live | no | none | CLOSE after 725 | Superseded by 725: same rules-renewal files, older review window (expired). |
| #703 | ready | fix/override-cross-spawn-7-1-2 | no | live | no | harness, contracts-and-compiler | REVIEW after 725 | Security floor (GHSA cross-spawn); harness+contracts red unverified; overlaps 577,639 manifests. |
| #705 | draft | agent/codex/preserve-worktree-audit | no | live | no | none | REVIEW (draft) | Worktree audit wording (+22/-17). |
| #712 | draft | claude/agentic-web-brand-context | no | live | no | none | SPLIT or review | 4155 lines / 43 files brand-context manifest; too big for one review. |
| #713 | draft | agent/grok/uplevel-sis-attribution-dri | no | live | no | none | REVIEW (draft) | Band A drift check; green except policy. |
| #714 | draft | agent/grok/uplevel-sis-target-projecti | no | live | no | none | REVIEW (draft) | agents-md --target projection; policy red only. |
| #715 | draft | agent/grok/uplevel-sis-claude-import | no | live | no | none | REVIEW (draft) | CLAUDE.md imports AGENTS.md; overlaps 691/695/719 on CLAUDE.md. |
| #716 | draft | agent/grok/sis-merge-review-workflow-r | no | live | no | none | REVIEW (draft) | Merge-review workflow_run; overlaps 651 in merge_review_gate.py. Pick one. |
| #717 | ready | agent/antigravity/sis-second-brain-vau | no | live | no | harness | REVIEW after 725 | Memory vaults; harness red main-inherited; overlaps 654, 691 vault files. |
| #719 | ready | agent/antigravity/education-editorial- | no | live | no | harness, contracts-and-compiler | REVIEW after 725 | Foundry registration (20f); harness+contracts red likely main-inherited, unverified; overlaps 691/695/715 context files. |
| #721 | draft | agent/codex/sis-availability-1216 | no | live | no | none | REVIEW (draft) | Retire web sandbox, -399 lines; draft, only policy red; deletes public surface, needs Frank per section 5e if a route goes. |
| #725 | ready | agent/c940/mesh-refresh-20261219 | no | live | no | none | LAND-FIRST | Fixes main-level harness red (mesh + expired OpenAI rules). Code checks green; blocked by Starlight Review ACTION_REQUIRED, maker provider undeclared. |

## Ranked proposal

**1. Land #725 first**, because it is the only change that turns main-level `harness` green; 15 PRs show that red. **2. After #725 lands**, re-run checks on #697, #688, #682, #679, #674, #628, #627, #719, #717, #703, #488; those that go green move to review. **3. Close after #725** (superseded, one line each in the table): #690, #701, #698. Candidate decline: #700. **4. Fold dependency bumps** #658, #661 into #639 (rebased) so one dependency PR remains. **5. Pick one** of #651 and #716 (same merge-review gate file). **6. Authors rebase** conflicting #577, #534, #527, #651, #639, and re-base stacked #656, #643 onto main. **7. Split** #695, #654, #712 before review.

## Gate

`node tools/pr-gate.mjs verify --repo Starlight-Intelligence/Starlight-Intelligence-System --pr 725` → exit 0, `signoff claude pass @275582c`. Not merged because:
- The repo ruleset `Independent source review and CI` is active and `Starlight Review` (cf-checker) reports ACTION_REQUIRED; GitHub merge state is BLOCKED.
- The maker is unnamed: branch `agent/c940/…` (`c940` is a machine, not a provider) and commits carry no model trailer. The existing signoff (2026-12-19 07:09Z, posted from the shared `frankxai` account) cannot show it came from a different provider than the maker. I did not add a second signoff for the same reason: I would be a third unknown.
Merged through the gate this run: none.

## Decisions waiting on Frank

1. **#725:** name the maker's provider or have Codex/Grok review exact head `275582c`, then merge via `pr-gate.mjs merge`.
2. **Close #690, #701, #698** once #725 lands (superseded). Close #700?
3. **#632 (money path), #681 (legal), #639 (dependencies), #645 (new public exposure), #721 (deletes a public surface):** named approval per Doctrine 0 and section 5e.
4. **#651 vs #716:** which merge-review design stays.
5. **Budget:** even if items 1 and 2 are done the repo is at 39. Reaching 10 needs roughly 29 more PRs merged, closed or folded.

## Housekeeping

- This note is written in the SIS worktree (`queen/reports/`) because `verify-lane.mjs` blocks writes under the estate root: it resolves to the control plane checkout on `agent/kilo/agent-plugins-starlight-core`. Copy it to `starlight/queen/reports/` once that checkout is free.
- No new PR opened (repo over budget). Branch pushed without PR.
