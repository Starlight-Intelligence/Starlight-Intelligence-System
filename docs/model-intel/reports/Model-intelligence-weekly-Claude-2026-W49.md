# Model intelligence weekly, 2026-W49

Author: Claude (Claude Code). Created 2026-12-01. Revision 1. Review state: not independently reviewed.
Run 2026-12-01T190739Z. Reproduce with `node tools/model-intel/ingest.mjs && node tools/model-intel/report.mjs`.

## The finding

4 of the 10 prices the routing matrix quotes no longer match the live list price (2 moved up). The matrix was last edited 2026-11-08.

![Matrix quote against live list price](charts/2026-W49-matrix-price-drift.svg)

| Model | Matrix row | Matrix quote (in / out / cache) | Live list (in / out / cache) | Status |
|---|---|---|---|---|
| `google/gemini-4-argon` | 1M multimodal repo and cached-context build | $2.00 / $10.00 / $0.100 | $4.00 / $20.00 / $0.200 | price drift |
| `anthropic/claude-sonnet-5` | Peak multi-file build | $2.00 / $10.00 / none | $2.00 / $10.00 / $0.200 | matches |
| `openai/gpt-6-astra` | Peak multi-file build | $10.00 / $50.00 / none | $10.00 / $50.00 / $1.00 | matches |
| `anthropic/claude-sonnet-5.5` | October tier table: maker | $2.00 / $10.00 / none | $2.00 / $10.00 / $0.100 | matches |
| `openai/gpt-6-sol` | October tier table: maker | $2.50 / $12.50 / none | $2.00 / $10.00 / $0.200 | price drift |
| `anthropic/claude-opus-5` | Plan before multi-file / frontier judgment | none / none / none | $5.00 / $25.00 / $0.500 | unpriced in matrix |
| `anthropic/claude-opus-5.5` | October tier table: strategic synthesis | none / none / none | $4.00 / $20.00 / $0.200 | unpriced in matrix |
| `anthropic/claude-fable-5.1` | Long-horizon cached agentic session | none / none / $0.250 | $10.00 / $50.00 / $0.250 | matches |
| `google/gemini-3.8-flash` | Fast agentic volume and multimodal scout | $0.750 / $3.75 / none | $0.825 / $4.13 / $0.083 | price drift |
| `openai/gpt-5.6-luna` | Cheap classification, routing, triage | $0.200 / $1.20 / none | $0.200 / $1.20 / $0.020 | matches |
| `x-ai/grok-4.6` | Swarm orchestration / research radar | $2.00 / $6.00 / $0.500 | $2.00 / $6.00 / $0.500 | matches |
| `tencent/hy4-preview` | Sovereign open-weight long-context fallback | $0.834 / $2.50 / none | $0.751 / $2.25 / $0.038 | price drift |
| `anthropic/claude-haiku-5.5` | Fleet cheap swarm | none / none / none | $0.100 / $0.500 / $0.010 | unpriced in matrix |
| `openai/gpt-6-luna` | Fleet cheap swarm | none / none / none | $0.100 / $0.500 / $0.010 | unpriced in matrix |
| `deepseek/deepseek-v4.1-flash` | Fleet cheap swarm | none / none / none | $0.051 / $0.567 / $0.018 | unpriced in matrix |
| `z-ai/glm-5.3` | Fleet cheap swarm | none / none / none | $0.070 / $1.40 / $0.069 | unpriced in matrix |
| `minimax/minimax-m3.1-flash` | Fleet cheap swarm | none / none / none | $0.075 / $0.300 / $0.007 | unpriced in matrix |
| `moonshotai/kimi-k3.1-pro` | Fleet premium-lite | none / none / none | $0.253 / $8.80 / $0.180 | unpriced in matrix |
| `x-ai/grok-4.7` | Avoid list: called a rumour | none / none / none | $2.00 / $6.00 / $0.500 | listed but on avoid list |

These are OpenRouter list prices for its default route. A lab's own API, a subscription CLI or a Go Plus plan can price differently, so a mismatch means "check the matrix line", and does not by itself prove the matrix wrong for the lane it describes.

## What our workloads cost at list price

![Cost of one build session](charts/2026-W49-coding-session-cost.svg)

![Cost of one unattended loop](charts/2026-W49-autonomous-loop-cost.svg)

| Workload | Shape (input / output MTok, cached share) | Cheapest routed model | Dearest routed model |
|---|---|---|---|
| Multi-file build session | 4 / 0.4, 70% | `minimax/minimax-m3.1-flash` $0.231 | `openai/gpt-6-astra` $34.80 |
| Plan and review pass | 0.6 / 0.08, 20% | `minimax/minimax-m3.1-flash` $0.061 | `openai/gpt-6-astra` $8.92 |
| Long-context synthesis | 2 / 0.1, 50% | `minimax/minimax-m3.1-flash` $0.113 | `openai/gpt-6-astra` $16.00 |
| Long-form draft with a canon prefix | 1.2 / 0.15, 80% | `minimax/minimax-m3.1-flash` $0.070 | `openai/gpt-6-astra` $10.86 |
| Unattended agent loop, one warm prefix | 12 / 0.6, 90% | `minimax/minimax-m3.1-flash` $0.351 | `openai/gpt-6-astra` $52.80 |

Workload shapes are assumptions in `tools/model-intel/route-watchlist.json`, not measurements. Langfuse should supply the real token mix; see the telemetry section for why it cannot yet.

## Route recommendations and proposed policy changes

Every item is a proposal. None changes production routing until its gate is met.

- **Reprice (up).** google/gemini-4-argon: matrix quotes input $2, output $10, cache_read $0.1; live list is input $4 (+100%), output $20 (+100%), cache_read $0.2 (+100%). Evidence: OpenRouter models snapshot. Gate: A matrix price edit, which Frank ratifies. It implies no routing change by itself.
- **Reprice (down).** openai/gpt-6-sol: matrix quotes input $2.5, output $12.5; live list is input $2 (-20%), output $10 (-20%). Evidence: OpenRouter models snapshot. Gate: A matrix price edit, which Frank ratifies. It implies no routing change by itself.
- **Reprice (up).** google/gemini-3.8-flash: matrix quotes input $0.75, output $3.75; live list is input $0.825 (+10%), output $4.125 (+10%). Evidence: OpenRouter models snapshot. Gate: A matrix price edit, which Frank ratifies. It implies no routing change by itself.
- **Reprice (down).** tencent/hy4-preview: matrix quotes input $0.834, output $2.501; live list is input $0.7506 (-10%), output $2.2509 (-10%). Evidence: OpenRouter models snapshot. Gate: A matrix price edit, which Frank ratifies. It implies no routing change by itself.
- **Stale avoid entry.** x-ai/grok-4.7 is listed at $2 / $6 (released 2026-09-21); the matrix still calls it a rumour. Evidence: OpenRouter models snapshot. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** ~google/gemini-hydrogen-latest (released 2026-11-30, $1.5 / $7.5, 1048576 ctx) is newer than the matrix and lists below google/gemini-4-argon. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** ~google/gemini-carbon-latest (released 2026-11-30, $4 / $20, 1048576 ctx) is newer than the matrix. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** ~google/gemini-neon-latest (released 2026-11-30, $3 / $15, 1048576 ctx) is newer than the matrix and lists below google/gemini-4-argon. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** ~moonshotai/kimi-pro-latest (released 2026-11-30, $0.2403 / $8.1523, 1048576 ctx) is newer than the matrix and lists below moonshotai/kimi-k3.1-pro. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** google/gemini-4-neon (released 2026-11-18, $3 / $15, 1048576 ctx) is newer than the matrix and lists below google/gemini-4-argon. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** openai/gpt-6.2-astra-pro (released 2026-11-17, $8 / $40, 1050000 ctx) is newer than the matrix and lists below openai/gpt-6-astra. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** openai/gpt-6.2-astra (released 2026-11-17, $8 / $40, 1050000 ctx) is newer than the matrix and lists below openai/gpt-6-astra. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** openai/gpt-6.2-sol-pro (released 2026-11-17, $2 / $10, 1050000 ctx) is newer than the matrix and lists below openai/gpt-6-astra. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** openai/gpt-6.2-sol (released 2026-11-17, $2 / $10, 1050000 ctx) is newer than the matrix and lists below openai/gpt-6-astra. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** tencent/hy4-flash (released 2026-11-16, $0.07 / $0.281, 1048576 ctx) is newer than the matrix and lists below tencent/hy4-preview. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** google/gemini-4-hydrogen (released 2026-11-12, $1.5 / $7.5, 1048576 ctx) is newer than the matrix and lists below google/gemini-4-argon. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** google/gemini-4-carbon (released 2026-11-10, $4 / $20, 1048576 ctx) is newer than the matrix. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.
- **Candidate to evaluate.** anthropic/claude-fable-5.2 (released 2026-11-09, $8 / $40, 1000000 ctx) is newer than the matrix and lists below anthropic/claude-fable-5.1. Evidence: OpenRouter models snapshot; price only, no quality evidence yet. Gate: Eval pass on the affected workload pack, staging validation, then Frank ratifies the matrix edit.

## Our own telemetry (Langfuse)

Trailing 30 days: 225,493 observations. 14 of them name a model (0.006%). Recorded cost: $0.000.

| Model field | Observations | Tokens | Cost |
|---|---|---|---|
| (empty) | 225,479 | 0 | $0.000 |
| sonnet | 14 | 30,256 | $0.000 |

Harness economics cannot be computed from this. Almost every observation arrives without a model name, token counts or cost, so Langfuse holds activity but no spend. Until the harness exporters send `model`, `usage` and `cost`, cost per session stays a list-price estimate.

## Coverage of this run

| Source | Status | Rows | As of | sha256 (raw) |
|---|---|---|---|---|
| models | ok | 470 | 2026-12-01T19:07:39.960Z | `56e33aa5b9a733d9` |
| langfuse-usage-30d | ok | 2 | 2026-12-01T19:07:40.228Z | `dbf615f6eec61c03` |
| rankings-daily--2026-11-24--2026-11-30 | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |
| app-rankings--coding--popular | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |
| app-rankings--coding--trending | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |
| session-cost | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |
| benchmarks--artificial-analysis | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |
| benchmarks--design-arena | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |
| benchmarks--openrouter | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |
| task-classifications | **blocked** | | | OPENROUTER_API_KEY is unset or not an sk-or- key |

8 source(s) did not load, so this report has no token-share, task-mix, app, session-cost or benchmark section. Those sections render on the first run that has the data.

## Method, licence and attribution

- Prices: OpenRouter list price for the default route to each model id, converted from USD per token to USD per million tokens. Batch, free and other variants are separate ids and are excluded from rankings here.
- Identity: `canonicalize()` in `tools/model-intel/lib.mjs` strips dated snapshots and route variants to a `family_key` and maps lab aliases across gateways.
- Raw responses are stored byte-for-byte with their sha256, fetch time and the upstream `meta.as_of`, locally and in R2 under `model-intel/raw/<date>/`.
- Source: OpenRouter models API (openrouter.ai/api/v1/models), fetched 2026-12-01 19:07 UTC. List prices, USD per million tokens.
- OpenRouter Data API datasets (rankings, apps, session cost, task classifications) are CC BY 4.0 and, when present, are cited as "Source: OpenRouter (openrouter.ai/rankings), as of <meta.as_of>. Licensed under CC BY 4.0." Benchmark scores carry the citation in each response's `meta.citation`.
- Langfuse figures are private estate telemetry and are not for republication.
