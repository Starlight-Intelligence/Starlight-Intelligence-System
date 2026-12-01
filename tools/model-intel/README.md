# Model Intelligence Observatory

Tracks what models exist, what they cost and how that compares with the estate routing matrix. It reads OpenRouter and our own Langfuse project, keeps the raw responses as evidence, and turns the result into a weekly report and a list of proposed routing changes. It never changes routing.

## Run it

```
node tools/model-intel/ingest.mjs --r2 starlight-research-corpus   # daily snapshot
node tools/model-intel/ingest.mjs --backfill --r2 starlight-research-corpus   # rankings from 2025-01-01
node tools/model-intel/report.mjs   # weekly report and charts into docs/model-intel/reports/
```

Needs Node 22.18 or newer (the scripts import `src/model-intel.ts` directly). No install step and no dependencies.

`ingest.mjs` exits 0 only when every source loaded. Exit 2 means at least one source was blocked or failed, and the manifest names it. Schedule nothing on exit code alone without reading that.

## Environment

| Variable | Used for | Without it |
|---|---|---|
| `OPENROUTER_API_KEY` | Data API: daily rankings, app rankings, session cost, benchmarks, task classifications | Those five sources are recorded as blocked. The public model catalogue still loads |
| `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` | Our own usage by model, trailing 30 days | The Langfuse section is skipped |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_API_TOKEN` | Copying raw evidence to R2 with `--r2 <bucket>` | Evidence stays local |
| `STARLIGHT_MODEL_INTEL_DIR` | Where the store lives | `~/.starlight/model-intel` |

The Data API allows 30 requests a minute per key and 500 a day per account. A full backfill is two ranking requests plus eight others.

## What is stored

- `raw/<date>/<source>.json`: the upstream response, byte for byte.
- `raw/<date>/manifest-<run>.json`: for each response its URL, fetch time, upstream `as_of`, size, sha256, licence, citation line, method note and R2 key.
- `normalized/models.jsonl`, `snapshots/models-<date>.jsonl`: one row per model, prices in USD per million tokens.
- `normalized/price_events.jsonl`: only what changed between two snapshots (listed, changed, delisted).
- `normalized/rankings_daily.jsonl`, `task_classifications.jsonl`, `benchmarks_*.jsonl`, `app_rankings_*.jsonl`, `session_cost.json`: present once a key is configured.
- `route-watchlist.json`: copied in on each run so the MCP tools work without this checkout.

`supabase/0001_model_intel.sql` is the same model as tables in a `model_intel` schema.

## Licence and attribution

OpenRouter Data API datasets are CC BY 4.0. Anything republished carries the line in the manifest's `citation` field, which uses the response's own `meta.as_of`. Benchmark scores belong to their publishers and carry `meta.citation`. Langfuse figures are private and are not republished.

## Files

- `src/model-intel.ts`: identity normalization, price diffing, workload cost, matrix drift and proposals. The scripts and the MCP server share this one implementation.
- `route-watchlist.json`: the models the routing matrix names and the prices it quotes. Edit it when the matrix changes.
- `eval-workloads.json`: which existing eval assets cover each workload, and the gaps.
- MCP tools in `src/mcp-server.ts`: `sis_model_lookup`, `sis_model_price_drift`, `sis_model_cost`, `sis_model_route_proposals`. All read-only.
- Tests: `npm run test:model-intel`.
