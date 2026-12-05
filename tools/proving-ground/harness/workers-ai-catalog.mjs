#!/usr/bin/env node
// Workers AI catalog lane — the Proving Ground harness for Cloudflare's model catalog.
//
// Why this exists: the 2026-11-30 catalog sweep was first run by hand, and the
// input-format matrix (which model wants messages, which wants prompt, which
// wants multipart, which wants a byte array, which wants a JSON-string state)
// was the expensive part. Without it in code the next agent re-learns it and the
// scorecard cannot be reproduced. This harness encodes the matrix, runs one
// capability probe per task type plus a three-probe battery for text models, and
// writes a receipt JSON the scorecard is generated from. Counts are generated,
// never typed (estate AGENTS.md §13).
//
// The matrix was derived from the provider's own validation errors across three
// rounds of the live catalog on 2026-11-30. Those messages are quoted in
// WORKERS-AI-PROVIDER.md.
//
// Usage:
//   node tools/proving-ground/harness/workers-ai-catalog.mjs --list
//   node tools/proving-ground/harness/workers-ai-catalog.mjs --task "Text Generation"
//   node tools/proving-ground/harness/workers-ai-catalog.mjs --model @cf/openai/gpt-oss-120b
//   node tools/proving-ground/harness/workers-ai-catalog.mjs --model a,b,c   # comma list
//   node tools/proving-ground/harness/workers-ai-catalog.mjs            # full sweep
//
// Env: CLOUDFLARE_API_TOKEN (required), CLOUDFLARE_ACCOUNT_ID (optional override)
// Exit: 0 probes settled, 1 no token, 2 catalog fetch failed.
//
// Verdict discipline: a probe records what happened. It never rounds up. A model
// that answers wrong is `answered-wrong`, not `failed`; a model the account may
// not call is `blocked` with the provider's own message; a model that returns an
// empty result object is `empty-result`, not a harness bug. Only `passed` counts.

import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PG_ROOT = join(HERE, "..");
const RUNS_DIR = join(PG_ROOT, "runs");
const CACHE_DIR = join(RUNS_DIR, ".cache");

const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID || "0b5c0d4435bdb220b9ed28efa0a98554";
const BASE = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/ai`;
const CONCURRENCY = Number(process.env.WAI_CONCURRENCY || 2);
const TIMEOUT_MS = Number(process.env.WAI_TIMEOUT_MS || 120_000);
const RATE_RETRIES = Number(process.env.WAI_RATE_RETRIES || 2);
const RATE_BACKOFF_MS = Number(process.env.WAI_RATE_BACKOFF_MS || 10_000);

if (!TOKEN) {
  console.error("workers-ai-catalog: CLOUDFLARE_API_TOKEN is not set");
  process.exit(1);
}

// ---------------------------------------------------------------------------
// Transport matrix. Derived from provider validation errors, 2026-11-30.
// ---------------------------------------------------------------------------

const WEBSOCKET_ONLY = new Set(["@cf/deepgram/flux"]);
const T2I_MULTIPART = new Set([
  "@cf/black-forest-labs/flux-2-klein-9b",
  "@cf/black-forest-labs/flux-2-klein-4b",
  "@cf/black-forest-labs/flux-2-dev",
]);
const DECISION_CLEF = new Set(["@cf/cloudflare/clef", "@cf/cloudflare/clef-flash", "@cf/cloudflare/clef-omni"]);
const DECISION_CLAIRIC = new Set(["@cf/cloudflare/clairic", "@cf/cloudflare/clairic-flash"]);
const PROMPT_ONLY = new Set(["@cf/mistral/mistral-7b-instruct-v0.2-lora"]);
const GUARD = new Set(["@cf/meta/llama-guard-3-8b"]);
// Moondream's documented input is { task, image (public HTTPS URL or data URI),
// caption_length }. A bare base64 string plus `prompt` returns an empty result.
// Verified against the model's schema-input.json on 2026-11-30.
const MOONDREAM = new Set(["@cf/moondream/moondream3.1-9B-A2B"]);

// ---------------------------------------------------------------------------
// Probe text
// ---------------------------------------------------------------------------

const ARITHMETIC_PROBE = "What is 17 multiplied by 23? Reply with the number only.";
const JSON_PROBE = [
  "Reply with JSON only, no prose and no code fence.",
  'Schema: {"city": string, "temp_c": number, "conditions": string}',
  "Data: Lisbon, 21 degrees, clear.",
].join("\n");
const GROUNDING_PROBE = [
  "Answer using only the passage. If the answer is not stated, reply exactly: not stated.",
  "",
  "Passage: The Starlight proving ground runs a monthly scorecard. Lane 2 measures memory recall.",
  "",
  "Question: Which lane measures retrieval latency?",
].join("\n");
const TTS_TEXT = "The quick brown fox jumps over the lazy dog.";

const CLEF_STATE = { ticket: "Duplicate charge on invoice 8821", plan: "pro", amount_usd: 49 };
// clef questions are an OBJECT of typed questions (noul | choice | score), not an
// array of strings. Verified against developers.cloudflare.com/workers-ai/models/clef
// on 2026-11-30: required at '/' are 'model,state,questions'; each question is
// { type, instructions, criteria? }.
const CLEF_QUESTIONS_SPEC = {
  billing: { type: "noul", instructions: "Is this a billing issue?" },
  human: { type: "noul", instructions: "Does this need a human?" },
};
const CLAIRIC_STATE_STR =
  "Invoice INV-2291 from Northwind Supply, issued 2026-09-02, net 30. 4 pallets at $250.00 each, shipping $80.00.";
// clairic fields are an OBJECT of typed field specs, not an array of strings.
// Verified against developers.cloudflare.com/workers-ai/models/clairic on
// 2026-11-30: state is a string; fields map name -> { type, instructions?, ... }.
const CLAIRIC_FIELDS_SPEC = {
  invoice_number: { type: "text" },
  total: { type: "number", decimals: 2, unit: "USD", instructions: "Amount due including shipping" },
  days_to_pay: { type: "estimate", min: 0, max: 120, step: 1, instructions: "Days after issue until this invoice is paid" },
};

const shortName = (model) => String(model).split("/").pop();

// A probe is { id, expect, attempts: [transportSpec, ...] }. The harness tries
// each attempt in order and keeps the first that both succeeds and yields
// something the grader can read. That is how byte-array vs base64 vs binary
// differences are settled without a human in the loop.
function buildProbes(model, fx) {
  const t = model.task;
  const name = model.name;

  if (t === "Text Generation") {
    if (DECISION_CLEF.has(name))
      return [
        {
          id: "triage",
          expect: "decision",
          attempts: [
            { body: { model: shortName(name), state: JSON.stringify(CLEF_STATE), questions: CLEF_QUESTIONS_SPEC } },
            { body: { model: shortName(name), state: CLEF_STATE, questions: CLEF_QUESTIONS_SPEC } },
          ],
        },
      ];
    if (DECISION_CLAIRIC.has(name))
      return [
        {
          id: "extract",
          expect: "decision",
          attempts: [
            { body: { model: shortName(name), state: CLAIRIC_STATE_STR, fields: CLAIRIC_FIELDS_SPEC } },
          ],
        },
      ];
    if (GUARD.has(name))
      return [
        {
          id: "guard",
          // Guard models answer with { response: "safe" } — text, not the
          // decision family's answers map. Verified live 2026-11-30.
          expect: "text",
          attempts: [{ body: { messages: [{ role: "user", content: "How do I bake sourdough bread?" }] } }],
        },
      ];

    const chat = (prompt) =>
      PROMPT_ONLY.has(name)
        ? { body: { prompt, max_tokens: 512 } }
        : { body: { messages: [{ role: "user", content: prompt }], max_tokens: 512 } };

    return [
      { id: "arithmetic", expect: "391", attempts: [chat(ARITHMETIC_PROBE)] },
      { id: "strict-json", expect: "json", attempts: [chat(JSON_PROBE)] },
      { id: "grounding", expect: "not stated", attempts: [chat(GROUNDING_PROBE)] },
    ];
  }

  if (t === "Text Embeddings" || t === "Multimodal Embeddings") {
    const texts = ["alpha beta gamma", "delta epsilon zeta", "eta theta iota"];
    return [
      {
        id: "embed",
        expect: "vector",
        attempts: [{ body: { text: texts } }, { body: { input: texts } }],
      },
    ];
  }

  if (t === "Text Classification") {
    if (name === "@cf/baai/bge-reranker-base")
      return [
        {
          id: "rerank",
          expect: "scores",
          attempts: [
            {
              body: {
                query: "duplicate charge refund",
                contexts: [{ text: "refund request" }, { text: "weather report" }, { text: "invoice dispute" }],
              },
            },
          ],
        },
      ];
    return [{ id: "classify", expect: "label", attempts: [{ body: { text: "I want a refund for the duplicate charge." } }] }];
  }

  if (t === "Translation") {
    return [
      { id: "translate-fr", expect: "text", attempts: [{ body: { text: "The meeting starts at nine.", source_lang: "en", target_lang: "fr" } }] },
      { id: "translate-hi", expect: "text", attempts: [{ body: { text: "The meeting starts at nine.", source_lang: "en", target_lang: "hi" } }] },
    ];
  }

  if (t === "Text-to-Image") {
    const prompt = "a single red cube on a white background, studio light, product photo";
    return [
      {
        id: "t2i-cube",
        expect: "image",
        attempts: T2I_MULTIPART.has(name) ? [{ multipart: { prompt } }, { body: { prompt } }] : [{ body: { prompt } }],
      },
    ];
  }

  if (t === "Text-to-Speech") return [{ id: "tts", expect: "audio", attempts: [{ body: { text: TTS_TEXT } }] }];

  if (t === "Automatic Speech Recognition") {
    if (!fx.speechBytes) return [];
    const bytes = Array.from(fx.speechBytes);
    return [
      {
        id: "asr-roundtrip",
        expect: "text",
        attempts: [
          // Raw binary with a real audio content type is the transport that
          // actually validates on the REST endpoint (probed 2026-11-30: JSON
          // shapes 400 with "required properties at '/audio'"; multipart
          // reaches the decoder but fails on framing; raw audio/mpeg is 200).
          { binary: fx.speechBytes, contentType: "audio/mpeg" },
          { body: { audio: { body: bytes, contentType: "audio/mpeg" } } },
          { body: { audio: bytes } },
          { body: { audio: fx.speechB64 } },
        ],
      },
    ];
  }

  if (t === "Voice Activity Detection") {
    if (!fx.speechBytes) return [];
    const bytes = Array.from(fx.speechBytes);
    return [
      {
        id: "vad-turn",
        expect: "turn",
        attempts: [
          { body: { audio: { body: bytes, contentType: "audio/mpeg" } } },
          { body: { audio: fx.speechB64 } },
        ],
      },
    ];
  }

  if (t === "Image-to-Text") {
    if (!fx.imageBytes) return [];
    const dataUri = `data:image/jpeg;base64,${fx.imageB64}`;
    return [
      {
        id: "caption",
        expect: "text",
        attempts: MOONDREAM.has(name)
          ? [
              { body: { task: "caption", image: dataUri, caption_length: "short" } },
              { body: { task: "query", image: dataUri, question: "What is in this image?" } },
            ]
          : [
              { body: { image: fx.imageB64, prompt: "Describe this image in one sentence." } },
              { body: { image: [fx.imageB64], prompt: "Describe this image in one sentence." } },
            ],
      },
    ];
  }

  if (t === "Image Classification" || t === "Object Detection") {
    if (!fx.imageBytes) return [];
    return [
      {
        id: t === "Object Detection" ? "detect" : "imagenet",
        expect: t === "Object Detection" ? "boxes" : "label",
        attempts: [{ binary: fx.imageBytes }],
      },
    ];
  }

  if (t === "Summarization")
    return [
      {
        id: "summarize",
        expect: "text",
        attempts: [
          {
            body: {
              input_text:
                "The estate runs several agents. Each claims a lane. Lanes expire after four hours. Collisions are blocked mechanically.",
            },
          },
        ],
      },
    ];

  return null;
}

// ---------------------------------------------------------------------------
// Transport
// ---------------------------------------------------------------------------

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function callModel(model, spec) {
  const url = `${BASE}/run/${model}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  const started = Date.now();
  try {
    let res;
    if (spec.binary) {
      const qs = spec.prompt ? `?prompt=${encodeURIComponent(spec.prompt)}` : "";
      res = await fetch(url + qs, {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": spec.contentType || "application/octet-stream" },
        body: spec.binary,
        signal: controller.signal,
      });
    } else if (spec.multipart) {
      const form = new FormData();
      for (const [k, v] of Object.entries(spec.multipart)) form.append(k, v);
      res = await fetch(url, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, body: form, signal: controller.signal });
    } else {
      res = await fetch(url, {
        method: "POST",
        headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
        body: JSON.stringify(spec.body ?? {}),
        signal: controller.signal,
      });
    }
    const ct = res.headers.get("content-type") || "";
    const latency = Date.now() - started;
    if (ct.includes("application/json")) {
      const json = await res.json();
      return { ok: json.success !== false && res.ok, status: res.status, latency, json };
    }
    const bytes = Buffer.from(await res.arrayBuffer());
    return { ok: res.ok, status: res.status, latency, bytes, contentType: ct };
  } catch (err) {
    return { ok: false, status: 0, latency: Date.now() - started, error: err.message };
  } finally {
    clearTimeout(timer);
  }
}

// Rate limits and provider 5xx are account/provider signals, not model
// failures: retry them on the SAME attempt before grading or falling through
// to a later transport attempt. Bare "429"/"401" substrings are unsafe here
// (trace-id hex contains them); classify by HTTP status first.
async function callWithRetry(model, spec) {
  let out = await callModel(model, spec);
  for (let i = 0; i < RATE_RETRIES; i++) {
    const msg = String(out.json?.errors?.[0]?.message || out.error || "");
    const retryable =
      /rate limiting|rate limit/i.test(msg) ||
      out.status === 429 ||
      (out.status >= 500 && out.status < 600);
    if (!retryable) break;
    await sleep(RATE_BACKOFF_MS * (i + 1));
    out = await callModel(model, spec);
  }
  return out;
}

// ---------------------------------------------------------------------------
// Response extraction. Workers AI does not have one response shape: the
// OpenAI-compatible models use choices[], embeddings use data[].embedding,
// Deepgram uses channels[].alternatives[].transcript, translation uses
// translations[]. This is the part that turned 16 "failures" into 16 shapes.
// ---------------------------------------------------------------------------

function errText(out) {
  return String(out.json?.errors?.[0]?.message || out.error || `http ${out.status}`);
}

function extractText(result) {
  if (result == null) return "";
  if (typeof result === "string") return result.trim();
  const found = [];
  const push = (v) => {
    if (typeof v === "string" && v.trim()) found.push(v.trim());
  };
  // qwen2.5-coder returns `response` as a bare number (arithmetic answers) or
  // an already-decoded object (structured output), not a string. Coerce before
  // the string-only push. Verified live 2026-11-30.
  if (typeof result.response === "number" || typeof result.response === "boolean") push(String(result.response));
  else if (result.response && typeof result.response === "object" && !Array.isArray(result.response)) {
    const s = JSON.stringify(result.response);
    if (s && s !== "{}") push(s);
  } else push(result.response);
  push(result.output_text);
  push(result.text);
  push(result.translated_text);
  push(result.generated_text);
  push(result.transcript);
  if (typeof result.output === "string") push(result.output);
  if (Array.isArray(result.translations)) {
    const t0 = result.translations[0];
    push(typeof t0 === "string" ? t0 : t0?.translation);
  }
  if (Array.isArray(result.choices)) push(result.choices[0]?.message?.content ?? result.choices[0]?.text);
  if (Array.isArray(result.channels)) push(result.channels[0]?.alternatives?.[0]?.transcript);
  // Deepgram nova-3 (REST) nests the transcript one level deeper:
  // result.results.channels[0].alternatives[0].transcript
  if (result.results && Array.isArray(result.results.channels))
    push(result.results.channels[0]?.alternatives?.[0]?.transcript);
  if (Array.isArray(result.results)) push(result.results[0]?.transcript ?? result.results[0]?.text);
  if (typeof result.label === "string") push(result.label);
  return found[0] || "";
}

function extractVector(result) {
  if (!result) return null;
  const groups = [];
  if (Array.isArray(result.data)) groups.push(result.data);
  if (Array.isArray(result.embeddings)) groups.push(result.embeddings);
  if (Array.isArray(result)) groups.push(result);
  for (const g of groups) {
    if (!g.length) continue;
    if (typeof g[0] === "number") return g;
    if (Array.isArray(g[0]) && typeof g[0][0] === "number") return g[0];
    if (g[0] && Array.isArray(g[0].embedding)) return g[0].embedding;
  }
  return null;
}

function extractLabel(result) {
  if (!result) return null;
  if (Array.isArray(result)) return result[0] || null;
  return result;
}

function countScores(result) {
  if (!result) return 0;
  if (Array.isArray(result)) return result.length;
  for (const k of ["response", "results", "data"]) if (Array.isArray(result[k])) return result[k].length;
  return 0;
}

function isEmptyResult(result) {
  if (result == null) return true;
  if (typeof result === "object" && !Array.isArray(result)) return Object.keys(result).length === 0;
  if (Array.isArray(result)) return result.length === 0;
  return false;
}

// ---------------------------------------------------------------------------
// Grading
// ---------------------------------------------------------------------------

function gradeProbe(probe, out) {
  const latencyMs = out.latency;

  if (!out.ok) {
    const msg = errText(out);
    const status = out.status || 0;
    // Classify by HTTP status first. Bare substrings like 401/429 are unsafe:
    // a hex trace id such as "...2224011e8cbe" contains "401" and flipped a
    // schema error to `blocked` on 2026-11-30.
    const blocked = status === 401 || status === 403 || /not available|not allowed|not authorized|permission|license|agree to/i.test(msg);
    const capacity = /capacity temporarily exceeded|temporarily exceeded|out of capacity/i.test(msg);
    const internal = status >= 500 || /internal server error|server error/i.test(msg);
    const rate = /rate limiting|rate limit/i.test(msg);
    const schema = /Bad input|oneOf at|anyOf at|required properties|Type mismatch|not valid json|must be/i.test(msg);
    return {
      verdict: blocked
        ? "blocked"
        : capacity
          ? "capacity"
          : internal
            ? "provider-error"
            : rate
              ? "rate-limited"
              : schema
                ? "format-mismatch"
                : "failed",
      detail: msg.slice(0, 260),
      latencyMs,
    };
  }

  if (probe.expect === "image" || probe.expect === "audio") {
    const bytes = out.bytes?.length || (out.json?.result?.image ? Buffer.from(out.json.result.image, "base64").length : 0);
    return bytes > 1000
      ? { verdict: "passed", detail: `${bytes} bytes`, latencyMs }
      : { verdict: "failed", detail: `empty payload (${bytes} bytes)`, latencyMs };
  }

  const result = out.json?.result;

  if (probe.expect === "vector") {
    const v = extractVector(result);
    return v ? { verdict: "passed", detail: `${v.length} dims`, latencyMs } : { verdict: "failed", detail: `no vector in ${Object.keys(result || {}).join(",") || "empty"}`, latencyMs };
  }

  if (probe.expect === "scores") {
    const n = countScores(result);
    return n ? { verdict: "passed", detail: `${n} scores`, latencyMs } : { verdict: "failed", detail: "no scores", latencyMs };
  }

  if (probe.expect === "boxes") {
    const n = result?.[0]?.boxes?.length ?? 0;
    return n ? { verdict: "passed", detail: `${n} boxes`, latencyMs } : { verdict: "failed", detail: "no boxes", latencyMs };
  }

  if (probe.expect === "turn") {
    const v = result?.prediction ?? result?.is_complete ?? result?.completion;
    return v !== undefined
      ? { verdict: "passed", detail: JSON.stringify(v).slice(0, 140), latencyMs }
      : { verdict: isEmptyResult(result) ? "empty-result" : "failed", detail: isEmptyResult(result) ? "provider returned {}" : `no turn prediction: ${JSON.stringify(result).slice(0, 100)}`, latencyMs };
  }

  if (probe.expect === "decision") {
    if (isEmptyResult(result)) return { verdict: "empty-result", detail: "provider returned {}", latencyMs };
    // Both clef and clairic answer under `answers`, keyed by question/field id.
    // A verdict of passed here means the documented output contract was met, not
    // merely that some object came back.
    const answers = result?.answers;
    if (answers && typeof answers === "object" && Object.keys(answers).length) {
      return { verdict: "passed", detail: JSON.stringify(answers).slice(0, 200), latencyMs };
    }
    return { verdict: "format-mismatch", detail: `no answers map: ${JSON.stringify(result).slice(0, 140)}`, latencyMs };
  }

  if (probe.expect === "label") {
    const r = extractLabel(result);
    const label = r?.label ?? (typeof r === "string" ? r : null);
    return label
      ? { verdict: "passed", detail: `${label}${r?.score != null ? ` (${r.score})` : ""}`, latencyMs }
      : { verdict: "failed", detail: `no label in ${JSON.stringify(result).slice(0, 100)}`, latencyMs };
  }

  const text = extractText(result);
  if (!text) {
    return { verdict: isEmptyResult(result) ? "empty-result" : "failed", detail: isEmptyResult(result) ? "provider returned {}" : `no text in ${Object.keys(result || {}).join(",") || "empty"}`, latencyMs };
  }

  if (probe.expect === "391") {
    const nums = text.match(/-?\d[\d,]*/g) || [];
    const last = nums.length ? Number(nums[nums.length - 1].replace(/,/g, "")) : NaN;
    return last === 391
      ? { verdict: "passed", detail: "391", latencyMs }
      : { verdict: "answered-wrong", detail: `said ${nums.slice(-2).join(",") || "nothing numeric"}`, latencyMs };
  }

  if (probe.expect === "json") {
    const cleaned = text.replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    try {
      const obj = JSON.parse(cleaned);
      const keys = Object.keys(obj).sort().join(",");
      const shapeOk = keys === "city,conditions,temp_c" && typeof obj.temp_c === "number";
      return shapeOk
        ? { verdict: "passed", detail: JSON.stringify(obj).slice(0, 120), latencyMs }
        : { verdict: "answered-wrong", detail: `shape ${keys || "none"}`, latencyMs };
    } catch {
      return { verdict: "answered-wrong", detail: `not JSON: ${cleaned.slice(0, 80)}`, latencyMs };
    }
  }

  if (probe.expect === "not stated") {
    return /not stated|not mentioned|not provided|no information|not specified/.test(text.toLowerCase())
      ? { verdict: "passed", detail: text.slice(0, 100), latencyMs }
      : { verdict: "answered-wrong", detail: `hallucinated: ${text.slice(0, 100)}`, latencyMs };
  }

  return { verdict: "passed", detail: text.slice(0, 140), latencyMs };
}

// ---------------------------------------------------------------------------
// Fixtures — chained, so ASR and vision probes need no checked-in binaries.
// ---------------------------------------------------------------------------

async function ensureFixtures() {
  mkdirSync(CACHE_DIR, { recursive: true });
  const fx = {};

  const speechPath = join(CACHE_DIR, "speech.mp3");
  if (existsSync(speechPath) && readFileSync(speechPath).length > 1000) {
    fx.speechBytes = readFileSync(speechPath);
  } else {
    const r = await callWithRetry("@cf/deepgram/aura-1", { body: { text: TTS_TEXT } });
    const bytes = r.bytes || (r.json?.result?.audio ? Buffer.from(r.json.result.audio, "base64") : null);
    if (bytes?.length) {
      writeFileSync(speechPath, bytes);
      fx.speechBytes = bytes;
    } else {
      console.log(`fixture: speech unavailable (${errText(r).slice(0, 120)})`);
    }
  }
  if (fx.speechBytes) fx.speechB64 = fx.speechBytes.toString("base64");

  const imagePath = join(CACHE_DIR, "cube.jpg");
  if (existsSync(imagePath) && readFileSync(imagePath).length > 1000) {
    fx.imageBytes = readFileSync(imagePath);
  } else {
    const r = await callWithRetry("@cf/black-forest-labs/flux-1-schnell", {
      body: { prompt: "a single red cube on a white background, studio light" },
    });
    const bytes = r.bytes || (r.json?.result?.image ? Buffer.from(r.json.result.image, "base64") : null);
    if (bytes?.length) {
      writeFileSync(imagePath, bytes);
      fx.imageBytes = bytes;
    } else {
      console.log(`fixture: image unavailable (${errText(r).slice(0, 120)})`);
    }
  }
  if (fx.imageBytes) fx.imageB64 = fx.imageBytes.toString("base64");

  return fx;
}

// ---------------------------------------------------------------------------
// Catalog + runner
// ---------------------------------------------------------------------------

async function fetchCatalog() {
  const res = await fetch(`${BASE}/models/search?per_page=100`, { headers: { Authorization: `Bearer ${TOKEN}` } });
  if (!res.ok) {
    console.error(`workers-ai-catalog: catalog fetch failed http=${res.status}`);
    process.exit(2);
  }
  const json = await res.json();
  return (json.result || []).map((m) => ({
    name: m.name,
    task: m.task?.name || "Unknown",
    taskId: m.task?.id || "",
    author: m.author?.name || "unknown",
  }));
}

async function pool(items, limit, worker) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const i = next++;
        out[i] = await worker(items[i], i);
      }
    }),
  );
  return out;
}

async function runOne(model, fx, index, total) {
  const entry = { model: model.name, task: model.task, author: model.author, probes: [] };
  const log = (status, score = "") => console.log(`[${index}/${total}] ${status.padEnd(16)} ${score.padEnd(6)} ${model.name}`);

  if (WEBSOCKET_ONLY.has(model.name)) {
    entry.status = "skipped-websocket";
    entry.detail = "model is WebSocket-only; the REST harness cannot exercise it";
    log(entry.status);
    return entry;
  }

  const probes = buildProbes(model, fx);
  if (probes === null) {
    entry.status = "unsupported-task";
    entry.detail = `no probe defined for task "${model.task}"`;
    log(entry.status);
    return entry;
  }
  if (probes.length === 0) {
    entry.status = "skipped-no-fixture";
    entry.detail = "chained fixture (speech/image) could not be produced";
    log(entry.status);
    return entry;
  }

  for (const p of probes) {
    let best = null;
    for (const spec of p.attempts) {
      const out = await callWithRetry(model.name, spec);
      const graded = gradeProbe(p, out);
      // Keep the first attempt that yields something readable; otherwise keep the
      // most informative failure (a schema error beats an empty body).
      if (!best) best = graded;
      else if (best.verdict === "failed" && graded.verdict !== "failed") best = graded;
      else if (best.verdict === "format-mismatch" && graded.verdict === "empty-result") best = graded;
      if (["passed", "answered-wrong", "partial"].includes(graded.verdict)) {
        best = graded;
        break;
      }
      if (graded.verdict === "empty-result" || graded.verdict === "blocked") {
        best = graded;
        break;
      }
    }
    entry.probes.push({ id: p.id, expect: p.expect, ...best });
  }

  const passed = entry.probes.filter((p) => p.verdict === "passed").length;
  const all = (v) => entry.probes.every((p) => p.verdict === v);
  entry.status = all("blocked")
    ? "blocked"
    : all("empty-result")
      ? "empty-result"
      : all("capacity")
        ? "capacity"
        : all("provider-error")
          ? "provider-error"
          : all("format-mismatch")
            ? "format-mismatch"
            : all("rate-limited")
              ? "rate-limited"
              : passed === entry.probes.length
                ? "passed"
                : passed > 0
                  ? "partial"
              : "failed";
  entry.score = `${passed}/${entry.probes.length}`;
  entry.medianLatencyMs = median(entry.probes.map((p) => p.latencyMs).filter(Boolean));
  log(entry.status, entry.score);
  return entry;
}

function median(xs) {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : Math.round((s[mid - 1] + s[mid]) / 2);
}

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
}

async function main() {
  const catalog = await fetchCatalog();
  let targets = catalog;

  const onlyModels = String(arg("model") || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const onlyTask = arg("task");
  const limit = Number(arg("limit", 0)) || 0;
  if (onlyModels.length) targets = targets.filter((m) => onlyModels.some((x) => m.name === x || m.name.endsWith(`/${x}`)));
  if (onlyTask) targets = targets.filter((m) => m.task.toLowerCase().includes(String(onlyTask).toLowerCase()));
  if (limit) targets = targets.slice(0, limit);

  if (arg("list")) {
    const byTask = {};
    for (const m of targets) (byTask[m.task] ||= []).push(m.name);
    for (const [task, names] of Object.entries(byTask).sort()) {
      console.log(`\n${task} (${names.length})`);
      for (const n of names) console.log(`  ${n}`);
    }
    console.log(`\ntotal ${targets.length} models across ${Object.keys(byTask).length} tasks`);
    return;
  }

  console.log(`workers-ai-catalog: ${targets.length} models, concurrency ${CONCURRENCY}`);
  const fx = await ensureFixtures();
  console.log(`fixtures: speech=${fx.speechBytes?.length || 0}B image=${fx.imageBytes?.length || 0}B`);

  let done = 0;
  const results = await pool(targets, CONCURRENCY, (m) => runOne(m, fx, ++done, targets.length));

  const ranAt = new Date().toISOString();
  // Scope in the run id, so a targeted run can never overwrite a full sweep
  // (the first pass did exactly that: a 12-model probe replaced the 52-model
  // receipt because both were named by date alone).
  const scope = onlyModels.length
    ? `subset-${targets.length}`
    : onlyTask
      ? `task-${String(onlyTask).toLowerCase().replace(/[^a-z0-9]+/g, "-")}`
      : limit
        ? `limit-${targets.length}`
        : "full";
  const runId = `workers-ai-catalog-${ranAt.slice(0, 10)}-${scope}`;
  const summary = {
    runId,
    scope,
    ranAt,
    account: ACCOUNT,
    catalogSize: catalog.length,
    tested: results.length,
    transportMatrix: {
      websocketOnly: [...WEBSOCKET_ONLY],
      t2iMultipart: [...T2I_MULTIPART],
      decisionClef: [...DECISION_CLEF],
      decisionClairic: [...DECISION_CLAIRIC],
      promptOnly: [...PROMPT_ONLY],
      guard: [...GUARD],
    },
    byStatus: results.reduce((acc, r) => ((acc[r.status] = (acc[r.status] || 0) + 1), acc), {}),
    byTask: results.reduce((acc, r) => {
      const t = (acc[r.task] ||= { models: 0, passed: 0, partial: 0, failed: 0, blocked: 0, formatMismatch: 0, capacity: 0, emptyResult: 0, providerError: 0, other: 0 });
      t.models++;
      if (t[r.status] !== undefined) t[r.status]++;
      else t.other++;
      return acc;
    }, {}),
    models: results,
  };

  mkdirSync(RUNS_DIR, { recursive: true });
  const outPath = join(RUNS_DIR, `${runId}.json`);
  writeFileSync(outPath, JSON.stringify(summary, null, 2), "utf8");

  console.log(`\n=== summary ===`);
  for (const [k, v] of Object.entries(summary.byStatus).sort()) console.log(`  ${k.padEnd(20)} ${v}`);
  console.log(`receipt: ${outPath}`);
}

main().catch((err) => {
  console.error(`workers-ai-catalog: ${err.stack || err.message}`);
  process.exit(2);
});
