# The Workers AI catalog sweep

**Date:** 2026-11-30
**Status:** **PUBLISHED** — counts generated from the receipt, never typed
**Inputs:** the live Cloudflare Workers AI model catalog (52 models, 11 task types), one account, REST
**Output target:** this page + machine-readable receipt for agents
**Board memo:** operational-tier proving-ground artifact; ships without substrate Board pre-pass per `starlight-board` scope

---

## 1. What we ran

One harness, one account, every model. The sweep probed all 52 models in the live Workers AI catalog by task shape rather than by brand: a three-probe battery for chat models (arithmetic, strict JSON, grounding refusal) and one liveness probe for every other task, from embeddings, classification and translation to speech, image generation, captioning, and the clef and clairic decision models. Classification is transport-first with transient retry, so a gateway blip cannot be recorded as a format mismatch. Every count on this page regenerates from the receipt with one command.

## 2. What the receipt says

44 of 52 models passed every probe. Three returned partials, and the split matters: glm-5.3 and deepseek-v4.1-flash-1017 hit the account's per-minute inference limit under sweep concurrency, which reflects the account tier, not the models. mistral-7b-instruct-v0.2-lora answered 17 × 23 with 34,401, which reflects the model.

Three models are blocked on this account: eurollm-9b-it (startup-tier gate), apertus-v1.5-8b (access gate) and llama-3.2-11b-vision-instruct (one-time license agreement). moondream3.1-9B-A2B returns an empty result provider-side on every documented REST shape, and one model is websocket-only. Zero format mismatches, zero outright failures, median probe latency 770 ms.

## 3. What this does not say

One probe per capability proves a model answers; it does not rank models. The blocked verdicts are account-tier facts, not capability facts. Do not route production work on any single probe, including ours.

## 4. Re-run it

The harness, receipt and scorecard live in the repository. `node tools/proving-ground/harness/workers-ai-catalog.mjs --scope full` re-runs the sweep, and the scorecard generator refuses any non-full-scope receipt presented as catalog coverage. The declared cadence is monthly and on catalog change; the next run is due 2026-12-31.

## 5. Falsifiers

This page is wrong if the primary-source links in its footer do not resolve, if any count here disagrees with the scorecard generator's output on the canonical receipt, or if a full-scope re-run on the same catalog produces materially different verdicts for a passing model. The account-tier verdicts falsify if the same models pass from a non-startup account.

*Built on SIP — 2026-11-30*
