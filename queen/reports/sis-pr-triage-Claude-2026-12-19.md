# Starlight-Intelligence-System open-PR triage, 2026-12-19

Author: Claude (Sonnet 5.5), rev 1. Review state: unreviewed by a second provider. Repo: Starlight-Intelligence/Starlight-Intelligence-System, main at 51d3c26c.

## Result

43 open (21 drafts) against a budget of 10. A fresh `node tools/gen-pr-budget.mjs` at 2026-12-19T08:05Z still reads 43 open. I did not close or merge anything. No PR landed: the one gate-signed PR (#725) is refused by the base branch policy because the required `independent-review-policy` check wants a "trusted exact-head independent review receipt", and the receipt service (Starlight Review, cf-checker) reports "every model circuit breaker is open". That check is red on 34 of 43 PRs and absent on 9 more, so nothing that has reached the check can land, so nothing can land until it is restored or Frank names another receipt path.

## Deterministic classification

[MEASURED 2026-12-19: git fetch refs/pull/*/head, git cherry/diff against origin/main, gh api check-runs, branch ls-remote]

| Class | Count | PRs |
|---|---|---|
| Already merged (all commits patch-equivalent in main) | 0 | none |
| Zero diff against main | 0 | none |
| Head branch deleted | 0 | none |
| Head SHA differs from GitHub's | 0 | none |
| Superseded by file overlap with #725 (older dates) | 3 | #701, #690, #698 |
| Conflicting with main (38 to 65 commits behind) | 5 | #651, #639, #577, #534, #527 |
| Idle 14+ days (last update before 12-05) | 7 | #656, #651, #643, #639, #577, #534, #527 |
| Required `independent-review-policy` red | 34 | 34 of 43 (see req column; 9 PRs show no run for it) |
| Required `harness` red | 15 | #719, #717, #703, #700, #698, #697, #688, #682, #681, #679, #674, #658, #628, #627, #488 |

Reading the table columns: R = required checks in order independent-review-policy, harness, scan (f fail, s success, - no run). #687 has no check runs at all.

## Ranked proposal

1. 725
2. 651
3. 701/690/698 (close once #725 lands)
4. 719,717,700,697,688,682,681,679,674,628,627,488 (re-run harness after #725, then review)
5. 721,716,715,714,713,712,705,687,691,654,648,645,620 (reviewer, ready-flip when green)
6. 695,656 (owner splits or refreshes)
7. 534,527,577 (close, branches stay as refs/pull)
8. 632,643,610,703,677,661,658,639 (Frank)

## Per-PR table

| PR | D/R | merge | req | other red | proposal | why (one line) |
|---|---|---|---|---|---|---|
| #725 | R | ok | fss | - | LAND | gate-signed claude@275582c; only blocker is the repo review receipt; landing unblocks harness on 14 PRs |
| #721 | D | ok | -ss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #719 | R | ok | ffs | contracts-and-compiler,harness | REVIEW | harness red; re-run after #725 lands, then review |
| #717 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #716 | D | ok | -ss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #715 | D | ok | -ss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #714 | D | ok | fss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #713 | D | ok | -ss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #712 | D | ok | -ss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #705 | D | ok | -ss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #703 | R | ok | ffs | contracts-and-compiler,harness | FRANK | dependency change (cross-spawn floor): named human approval; also harness red |
| #701 | R | ok | f-- | - | CLOSE | superseded by #725 (same 4 foundry files, older rules date 12-08) |
| #700 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #698 | R | ok | ffs | harness | CLOSE | superseded by #725 (identical mesh files, older) |
| #697 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #695 | D | ok | fss | loop-kernel | REVIEW | +20,730 lines in one draft; ask owner to split before review |
| #691 | D | ok | fss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #690 | R | ok | fss | - | CLOSE | superseded by #725 (same foundry + mesh files, rules date 12-07) |
| #688 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #687 | R | ok | --- | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #682 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #681 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #679 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #677 | R | ok | f-- | - | FRANK | dependabot dependency bump: named human approval |
| #674 | R | ok | ffs | harness | REVIEW | harness red; re-run after #725 lands, then review |
| #661 | R | ok | f-- | - | FRANK | dependabot dependency bump: named human approval |
| #658 | R | ok | ffs | contracts-and-compiler,harness,reference-checks,visual-baseline | FRANK | dependabot bump, 5 red checks: named human approval |
| #656 | D | ok | f-s | evaluate | REVIEW | evaluate check red, 38 behind main, idle since 12-01 |
| #654 | D | ok | fss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #651 | D | conflict | fss | - | REVIEW+REBASE | conflicting; it is the fix that lets Codex review receipts satisfy the gate, so it unblocks the queue |
| #648 | R | ok | f-- | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #645 | D | ok | fss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #643 | D | ok | f-s | - | FRANK | money path (credit postings): human gate; also 39 behind main |
| #639 | D | conflict | fss | - | FRANK | Next.js/AI SDK upgrade: dependency approval; conflicting, 38 behind |
| #632 | D | ok | -ss | image-dependencies,image-dependencies | FRANK | money path (credits ledger + Stripe webhook): human gate |
| #628 | R | ok | ffs | contracts-and-compiler,harness | REVIEW | harness red; re-run after #725 lands, then review |
| #627 | R | ok | ffs | contracts-and-compiler,harness | REVIEW | harness red; re-run after #725 lands, then review |
| #620 | D | ok | fss | - | REVIEW | checks green except the review receipt; needs a different-provider reviewer |
| #610 | D | ok | fss | - | FRANK | partner referral settlement: money path, human gate |
| #577 | D | conflict | fss | - | CLOSE? | conflicting, 39 behind main, +3178 lines, idle since 11-29 |
| #534 | D | conflict | fss | design-contract / design-contract | CLOSE? | conflicting, 63 behind main, +4020 lines, idle since 11-27 |
| #527 | D | conflict | f-- | - | CLOSE? | conflicting, 65 behind main, idle since 11-27 |
| #488 | R | ok | -fs | harness,image-dependencies,image-dependencies | REVIEW | harness red; re-run after #725 lands, then review |

## Gate-approved merges

None landed. `node tools/pr-gate.mjs verify` on #725 says GATE CLEAR (claude pass at 275582c, author harness agent-other). `pr-gate merge` then failed with "the base branch policy prohibits" because `independent-review-policy` is red at that head. I did not use `--admin`.

## Waiting on Frank

1. Restore the review receipt path (cf-checker circuit breakers open, or accept another trusted receipt). Without it the budget cannot drop by merging.
2. Close #701, #690, #698 as superseded once #725 lands (my recommendation: yes).
3. Close or revive #534, #527, #577 (conflicting, 38 to 65 commits behind, idle since late November).
4. Money-path and dependency PRs stay human-gated: #632, #643, #610, #703, #677, #661, #658, #639.
5. The note lives in this repo because the estate-root `queen/reports/` is refused by `verify-lane.mjs` (it resolves to the control-plane repo). Say if you want it copied there.

Reaching 10 or fewer needs 33 PRs closed or merged; that is not possible without items 1 to 4.
