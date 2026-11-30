# Workers AI Provider — Proving Ground Tooling

> Documentation for the `workers-ai-catalog.mjs` harness and its input-format matrix.

## What This Is

The Workers AI proving ground harness is a single Node script (`workers-ai-catalog.mjs`) that:
- Fetches the live Cloudflare Workers AI model catalog.
- Runs one probe per task type (embeddings, classification, translation, image..., etc.).
- For text generation, it runs a three-probe battery: arithmetic, strict JSON, grounding.
- Records per-model latency, verdict, and detailed error messages.
- Writes a receipt JSON (`tools/proving-ground/runs/workers-ai-<date>.json`) the scorecard is generated from.

Counts are generated, never typed (estate AGENTS.md §13).

## Usage

```bash
node tools/proving-ground/harness/workers-ai-catalog.mjs --list   # show models by task
node tools/proving-ground/harness/workers-ai-catalog.mjs --model @cf/meta/llama-3.1-8b-instruct
node tools/proving-ground/harness/workers-ai-catalog.mjs --task "Text Generation"
node tools/proving-ground/harness/workers-ai-catalog.mjs           # full sweep
```

Env vars:
- `CLOUDFLARE_API_TOKEN`: required.
- `CLOUDFLARE_ACCOUNT_ID`: optional override.
- `WAI_CONCURRENCY`: concurrent model calls (default 3).
- `WAI_TIMEOUT_MS`: API timeout (default 120000).

## Input-Format Matrix (derived from 2026-11-30)

The matrix below was reverse-engineered from Cloudflare's validation errors (quoted messages in `workers-ai-catalog.mjs`). It is the only reproducible source for "which model wants what body shape".

| Task | HTTP body shape | Example field | Edge cases |
|------|----------------|---------------|-----------|
| **Text Generation** | `{ messages: [{role, content}] }` for chat models; `{ prompt: "…" }` for prompt-only models | `messages: [{role:"user",content:"17×23?"}]` | Clef/clairic need decision schemas (see below) |
| **Text Embeddings** | `{ text: ["a", "b"] }` | `text: ["alpha beta", "delta"]` | Multimodal uses `input: [...]` (embeddinggemma) |
| **Text Classification** | `{ text: "…" }` | text for distilbert; `{ query, contexts: [...] }` for bge-reranker |
| **Translation** | `{ text, source_lang, target_lang }` | source/target strings | Both directions combined |
| **Text-to-Image** | JSON `{ prompt }` for flux-1-schnell; **multipart** `{ prompt }` for flux-2-* | multipart for flux-2-klein-4b/9b/dev | Most flux-2-* expect multipart; flux-1-schnell uses JSON |
| **Text-to-Speech** | `{ text: "…" }` | text field (not prompt) | All deepgram aura models require `text` |
| **Automatic Speech Recognition** | whisper: `{ audio: "<base64>" }`; nova-3: **raw binary body with `Content-Type: audio/mpeg`**; flux: websocket-only | base64 string for whisper, raw bytes for nova-3 | nova-3 JSON shapes all 400 with `required properties at '/audio' are 'body,contentType'`; multipart reaches the decoder but fails on framing; raw audio/mpeg is the transport that returns 200 |
| **Image-to-Text (moondream)** | `{ task, image (data URI or public URL), question? }` | data-URI image with `task: "caption"` | **2026-11-30: every documented REST shape (caption, query, bare base64, prompt) returns HTTP 200 with `result: {}`.** This is a provider-side empty response, recorded as an honest `empty-result` verdict, not a harness gap. |
| **Voice Activity Detection** | `{ audio: { body: "<base64>", contentType: "audio/mpeg" } }` | nested object, not string | smart-turn-v2 requires this shape |
| **Image-to-Text** | raw binary `image` bytes (plus query prompt) (moondream) | binary body | Or `{ image: [<data>[`? Unknown. moondream returns empty this account. Keep as unsupported-format. |
| **Image Classification** | raw binary body | image bytes | resnet-50, lucid, phoenix accept raw |
| **Object Detection** | raw binary body | image bytes | Same transport |
| **Summarization** | `{ input_text: "…" }` | input_text string | Single field |
| **Text Classification (Reranker)** | `{ query, contexts: [...] }` | both fields required | bge-reranker |

## Decision Models: Clef / Clairic — verified contracts

Cloudflare's decision models use discrete, per-model schemas that differ from the general chat forms. Verified 2026-11-30 against the official model pages (developers.cloudflare.com/workers-ai/models/clef/ and /clairic/) and confirmed live: all five models answer with the shapes below.

### Clef Family (clef, clef-flash, clef-omni)

Input:
```json
{
  "model": "clef",
  "state": "…string or structured object…",
  "questions": {
    "billing": { "type": "noul", "instructions": "Is this a billing issue?" },
    "team": {
      "type": "choice",
      "instructions": "Which team should handle this?",
      "criteria": { "billing": "…", "technical": "…" }
    },
    "severity": { "type": "score", "instructions": "…", "criteria": ["No impact", "Minor", "Major", "Critical"] }
  }
}
```

- `questions` is an **object map of typed questions** (`noul` | `choice` | `score`), NOT an array of strings. An array is rejected with `Bad input: required properties at '/' are 'model,state,questions'` — a misleading message; the keys are present, the value type is wrong.
- Output: `{ model, answers: { <questionId>: … }, usage }` — one answer per question id.

### Clairic Family (clairic, clairic-flash)

Input:
```json
{
  "model": "clairic",
  "state": "…non-empty string; text answers are spans of this string…",
  "fields": {
    "invoice_number": { "type": "text" },
    "total": { "type": "number", "decimals": 2, "unit": "USD", "instructions": "…" },
    "days_to_pay": { "type": "estimate", "min": 0, "max": 120, "step": 1, "instructions": "…" }
  }
}
```

- `fields` is an **object map of typed field specs**, NOT an array of names. Field types include `text`, `number`, `date`, `list`, `estimate`; unknown keys per type are rejected.
- Output: `{ model, answers: { <field>: { value, confidence, … } }, truncated, usage }` — `value` is `null` when the input does not determine it.

Both families answer under `answers`; the harness grades `passed` only when that map is present and non-empty.

## Websocket-Only Models

Only `@cf/deepgram/flux` is websocket-only. All other audio boards (aura-1/2, whisper, whisper-large-v3-turbo, nova-3) work via REST. The harness classifies them by `ASR_BINARY` flag and sends appropriate body:

- Binary route (nova-3): send raw byte array as binary body, query param optional.
- JSON route (whisper): send base64 string inside body field.

## Transport Demultiplexer

The harness encapsulates the matrix in a `resolveCall(model, spec, fixtures)` function that:
1. Checks type: `multipart` (flux-2 only) → FormData.
2. Checks binary (ASR, image classification, object detection) → octet-stream.
3. Chooses body shape: `{ messages }` vs `text` vs `{ text }` vs `prompt`.

Fallback: chat models that reject `messages` (PROMPT_ONLY) retry with `{ prompt }`. Decision errors that don't match a known pattern are recorded as `format-mismatch`.

## Proveability

Every verdict has a cause chain:
1. API response body and HTTP status.
2. Schema validation error (if `Bad input`) → the exact JSON-valued path.
3. Empty results (no vector, no scores, no labels) → listed cause in detail field.

No numbers are rounded and no "passed" claim is made without a verifiable object in the response.

## Verdict classification pitfalls (learned 2026-11-30)

- **Never match bare numeric substrings (`401`, `429`, `503`) in error text.** Cloudflare appends a hex trace id to every error; one sweep classified a schema error as `blocked` because the trace id `…2224011e8cbe` contains the substring `401`. Classification is HTTP-status-first; message regexes use whole words only.
- **`Bad input: required properties at '…'` lists required keys, not what is wrong.** When the keys are all present, the failing part is the *value type* (see the clef/clairic array-vs-object mistake). Trust the published input schema over the error text.
- **Transient provider failures are retried in place before a verdict is assigned.** `callWithRetry` retries provider 5xx, 429, and "request timeout" on the same transport attempt before falling through to the next transport. A `format-mismatch` verdict therefore means the transport shape itself was rejected, not that a gateway blip was mislabeled. (flux-2-klein-4b's v3/v4 `format-mismatch` was exactly this: a transient multipart failure masked by the fallback body attempt; the 5xx retry fixed it.)
- Provider error envelopes vary: `errors[0].message` (JSON), `http <status>` (non-JSON), `error` (client-side). `errText` covers all three.

## Extensibility

Adding a new task type:
1. Add a key to `PROBES` in `workers-ai-catalog.mjs` with that `task` name.
2. Specify `expect` values (e.g., `"decision"`, `"scores"`, boxes).
3. Choose proper `body` construction: `{someField: ...}` or `multipart: {...}` or `binary`.
4. Update `callModel` transport to handle the new field if unusual.
5. Extend grading entries for `expect` in `gradeProbe`.

Adding a decision family:
1. Add model names to `DECISION_CLEF` or `DECISION_CLAIRIC` (or a new set).
2. Copy the exact input schema from the model's official page: developers.cloudflare.com/workers-ai/models/<name>/ (Parameters table, plus schema-input.json for the raw JSON Schema). The models/search catalog endpoint does not publish per-model request schemas.
3. Add a probe in `buildProbes` that resolves accordingly; keep the grader strict (require the documented output map, not "any object").