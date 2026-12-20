# Starlight-Intelligence-System PR triage

Author: Claude (Sonnet 5.5), 2026-12-20, revision 1. Review state: unreviewed proposal.
Source: `gh pr list` and `git` against origin/main 51d3c26c, fetched this run. Budget before: 43 open (21 drafts), budget 10 (`node tools/gen-pr-budget.mjs`).

## Result

Nothing closed, nothing merged. Budget after: still 43. The one gate-clear PR (#725) is refused by the base-branch policy, and every other PR lacks a different-provider signoff.

## Deterministic classification (all 43 PRs)

| Test | Count | PRs |
|---|---|---|
| already merged (head SHA is an ancestor of origin/main) | 0 | none |
| branch deleted on origin | 0 | all 43 heads live |
| zero diff vs origin/main (`git diff --shortstat origin/main...head`) | 0 | none |
| superseded by a newer PR on the same files | 3 | #690, #701 by #725 (same OpenAI rules renewal files, newer date); #698 by #725 (same two mesh files) |
| CI red on a check other than independent-review-policy | 20 | all but the 23 below |
| red only on independent-review-policy | 15 | #577 #610 #620 #639 #643 #645 #648 #651 #654 #661 #677 #690 #691 #701 #714 |
| no red check at all | 8 | #687 #705 #712 #713 #715 #716 #721 #725 |
| merge-conflicted (DIRTY) | 5 | #527 #534 #577 #639 #651 |

Red checks, by name:
- `harness` red on 15 PRs. origin/main fixed the mesh drift in e4ef28f1 (#689), so reds older than that are probably stale. Re-run before judging.
- `independent-review-policy` red on 33 PRs. This is the missing cross-provider review, not a code fault.
- Other reds: contracts-and-compiler (#627 #628 #658 #703 #719), image-dependencies (#488 #632), design-contract (#534), evaluate (#656), loop-kernel (#695), reference-checks and visual-baseline (#658), Starlight Review (#527).

Gate (`pr-gate verify`) on the green-or-near-green set: #725 CLEAR (claude pass at 275582c). #687 #705 #712 #713 #715 #716 #721 BLOCKED, no signoff.

## Gate-approved merges

None landed. `node tools/pr-gate.mjs merge --pr 725` was refused by GitHub: "the base branch policy prohibits the merge". `--admin` was not used. Waiting on Frank: what the policy requires (the PR shows no red required check, so likely a ruleset or required review).

## Ranked proposal

**Land first (need a reviewer or Frank's policy answer)**
1. #725 mesh refresh plus OpenAI rules renewal. Gate clear, 15 checks, 0 red. Unblock the base policy, then merge.
2. #721 retire the web sandbox, update Teammates. Draft, no red, no signoff. Needs a non-codex reviewer, then ready.
3. #716 merge-review via workflow_run. Draft, no red. Needs a non-grok reviewer. Fixes the gate itself, so it unblocks others.
4. #715, #713, #714 grok agent-doc trio (CLAUDE.md import, Band A drift check, target projection). Small, no or one red. Review as a batch by a non-grok harness.
5. #705 worktree audit wording (1 file), #687 editorial craft gate (ready, no red). Need reviewers.

**Close after Frank confirms (superseded, content lives in #725)**
- #701 OpenAI renewal 12-08, #690 OpenAI renewal 12-07, #698 mesh refresh. Each carries an older dated copy of what #725 renews.

**Need a reviewer, then decide**
- Foundry and editorial: #719, #717, #688, #682, #679, #628.
- Site, release, legal: #681, #627, #645, #648, #488, #674.
- CI tooling: #700, #697, #651 (conflicted, rebase).
- Deps: #703 cross-spawn advisory GHSA-ghv9-86vm-4v8m (security, review first among deps), #677, #661, #658.

**Hold, human gate**
- #632 credits ledger and Stripe webhook (money path, Frank executes), #643 Desk credit reconciliation (money adjacent), #620 memory skin submissions, #610 partner referral settlement (money adjacent).
- Large and stale, conflicted: #534 (+4020), #527 (+3192), #577 (+3178), #639 Next.js upgrade (dependencies need named approval). Each needs rebase or a split; consider closing with an archive note if the owner agrees.
- Big drafts: #695 (+20730, 42 files, 12 commits), #712 (+4155, 43 files), #654 (+5801), #691 (+2245). Land by slice or close; not reviewable as one diff.
- #656 chat routing by cost tier (draft, red `evaluate`).

## Decisions waiting on Frank

1. What blocks the base-branch merge on #725?
2. Confirm closing #690, #701, #698 as superseded by #725.
3. Closing the stale conflicted drafts (#527 #534 #577 #639 #651) versus asking owners to rebase.
4. Provision a non-grok, non-codex, non-antigravity reviewer lane for the batches above (a Claude pass can sign only PRs it did not author; #712 is Claude-authored and needs another provider).

Next PR-opening in this repo stays paused until open count is 10 or fewer.

## Limits

- Superseded was judged by file overlap and dated names, not by SHA identity (`git cherry` showed every commit unique).
- CI red counts come from the status rollup at fetch time; no re-runs were triggered.
- `tools/verify-lane.mjs` blocked writing into `C:/Users/frank/starlight/queen/reports/` (estate root resolves to the control plane), so this note lives in the SIS worktree at the same relative path.
