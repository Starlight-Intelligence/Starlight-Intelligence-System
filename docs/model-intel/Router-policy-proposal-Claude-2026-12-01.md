# Router policy proposal, 2026-12-01

Author: Claude (Claude Code). Created 2026-12-01. Revision 1. Review state: not independently reviewed; a different-provider review is owed before any of this is ratified.

Evidence: ingestion run `2026-12-01T190739Z`, OpenRouter models snapshot of 470 models, raw file `model-intel/raw/2026-12-01/models.json` in the `starlight-research-corpus` R2 bucket. The weekly report for 2026-W49 in `docs/model-intel/reports/` carries the full table and the sha256 of the raw response.

Target of every change below: `starlight/ops/model-arena/kb/model-routing-matrix.md`, the routing source of truth. This proposal edits nothing there. Frank ratifies matrix changes.

## The decision

Approve or reject three groups of change, in this order: fix the prices the matrix quotes (A), adopt the gate for routing changes (B), and queue the candidates for evaluation (C). A and B are safe on their own. C changes no routing until each candidate passes B.

## A. Correct what the matrix states as fact

Measured on 2026-12-01 against OpenRouter list prices, USD per million tokens. A lab's own API, a subscription CLI or the Go Plus plan can price differently; the matrix does not say which price list each row uses, and it should.

| Matrix line | Matrix says | Live list | Proposed text |
|---|---|---|---|
| Gemini 4 Argon, 1M multimodal row and long-horizon row | $2 / $10, cached input $0.10 through 2026-11-30 | $4 / $20, cache read $0.20. The batch route lists $2 / $10 / $0.10 | Quote $4 / $20 / $0.20 for the live route and name batch as the $2 / $10 lane |
| GPT-6 Sol, October cost table | $2.50 / $12.50 | $2 / $10, cache read $0.20 | $2 / $10 |
| Gemini 3.8 Flash, fast agentic row | $0.75 / $3.75 introductory | $0.825 / $4.125 | State which price list the $0.75 figure comes from, or use the live figure |
| Tencent Hy4 preview, sovereign row | $0.834 / $2.501 | $0.7506 / $2.2509. Hy4 (not preview) lists $0.417 / $1.2505 since 2026-11-04 | Update the preview price and name the general release |
| Grok 4.7, avoid list | "rumor only, no model card, id or pricing" | Listed as `x-ai/grok-4.7` at $2 / $6 since 2026-09-21 | Delete the avoid entry. The matrix's own roster note already contradicts it |

Two statements in the matrix depend on the Argon price and stop being true at list price:

- "Sonnet 5 and Gemini 4 Argon tie on $2/$10 unit economics." At $4 / $20, Argon costs twice Sonnet 5 per token.
- "Argon ($0.10/MTok cached input) leads warm-prefix agentic economics." At $0.20, Sonnet 5.5 ($0.10), GPT-6.1 Sol ($0.10) and GPT-6.2 Sol ($0.10) all read cache for less.

`[OPEN]`: whether Google's own API still honours $2 / $10 for Argon. Only the OpenRouter list was measured. Check before rewording those two sentences.

## B. Gate for any routing change

A routing change moves a workload from one model to another. Price corrections in A are not routing changes.

1. **Price evidence.** A row in the snapshot store with its run id and the sha256 of the raw response.
2. **Evaluation evidence.** A pass on the workload's pack in `tools/model-intel/eval-workloads.json`, run by a checker from a different provider than the model under test, with a receipt in `tools/arena/runs/`. A receipt older than 14 days does not count.
3. **Staging validation.** The candidate runs behind an explicit opt-in in `ops/model-arena/kb/dispatch-routing.json` for a bounded pilot of real tasks. Cost and pass rate are read from Langfuse and compared with the incumbent.
4. **Approval.** Frank ratifies. The matrix edit names the run id, the receipt and the pilot.
5. **Record.** The proposal row in `model_intel.route_proposals` moves to `approved` or `rejected` with who decided and when.

Step 3 cannot be measured today. In the trailing 30 days Langfuse holds 225,493 observations; 14 name a model, and none carries a cost. Until the harness exporters send model, token usage and cost, a pilot has nothing to compare. Fixing that is a precondition of this gate, and it is the first piece of work this proposal asks for.

Two workloads have no usable pack: creative has no fixture in this repository, and autonomous has no long-horizon task with a checkable end state. A routing change for either waits for a pack.

## C. Candidates to evaluate

Price only. None has quality evidence in this estate. Each needs gate B before it routes anything.

| Candidate | Released | List (in / out / cache) | Would challenge | Why look |
|---|---|---|---|---|
| `google/gemini-4-hydrogen` | 2026-11-12 | $1.50 / $7.50 / $0.075 | Gemini 4 Argon on the 1M multimodal row | Same context window at under half Argon's list price |
| `google/gemini-4-neon` | 2026-11-18 | $3 / $15 / $0.15 | Gemini 4 Argon | Newer, 25% below Argon |
| `openai/gpt-6.2-sol` | 2026-11-17 | $2 / $10 / $0.10 | GPT-6 Sol as maker and loop default | Same price, half the cache-read rate |
| `openai/gpt-6.2-astra` | 2026-11-17 | $8 / $40 / $0.40 | GPT-6 Astra on peak build | 20% below Astra, cache read 60% below |
| `anthropic/claude-fable-5.2` | 2026-11-09 | $8 / $40 / $0.20 | Claude Fable 5.1 on long cached sessions | 20% below Fable 5.1 on every rate |
| `anthropic/claude-opus-5.5` | 2026-09-22 | $4 / $20 / $0.20 | Claude Opus 5 ($5 / $25 / $0.50) on plan and judgment rows | Already in the matrix tier table, never priced; lists below Opus 5 |
| `openai/gpt-6-luna` | 2026-09-22 | $0.10 / $0.50 / $0.01 | GPT-5.6 Luna on classification and triage | Half the price; already in the cheap swarm |
| `tencent/hy4`, `tencent/hy4-flash` | 2026-11-04, 2026-11-16 | $0.417 / $1.2505 and $0.07 / $0.281 | Hy4 preview on the sovereign row | General release at about half the preview price |

## What this does not propose

- No change to production routing, `dispatch-routing.json`, any gateway or any budget.
- No judgment on quality. A cheaper list price says nothing about whether a model does our work.
- No conclusion from usage share, task mix, session cost or benchmarks. Those five OpenRouter Data API sources did not load in this run because no valid OpenRouter key is configured, so the report has no such section.

## Relation to work already open

- SIS pull request 656 (route chat requests to the cheapest tier that fits) and 587 (central Workers AI model ids) set prices and ids in code. The snapshot store and `sis_model_lookup` give both one place to read a live price from.
- SIS pull request 654 (Workers AI catalogue eval lane) and `services/starlight-control-plane/arena` are the evaluation runners. This proposal adds no runner; it maps workloads to what exists and names the gaps.
- `frankxai/llm-evals` holds one smoke case and an offline mock provider. It is where a real-task pack for the autonomous workload would live.
