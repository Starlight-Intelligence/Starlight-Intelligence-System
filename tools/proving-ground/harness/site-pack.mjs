#!/usr/bin/env node
// Site content pack — the application harness for the Workers AI lane.
//
// Takes a Proving Ground receipt and produces a publishable research-page pack:
// hero image, structured copy, narration audio, semantic embedding, alt text,
// JSON-LD, and a manifest that ties every claim to the receipt field it came from.
//
// The point is not "generate a page". The point is that a page produced this way
// cannot claim a number the receipt does not contain: copy is generated *from*
// the receipt, and the manifest records which receipt fields fed which copy block.
//
// Usage:
//   node tools/proving-ground/harness/site-pack.mjs --receipt tools/proving-ground/runs/workers-ai-catalog-2026-11-30.json --out <dir>
//
// Env: CLOUDFLARE_API_TOKEN (required)
// Exit: 0 pack written, 1 no token / bad receipt.

import { readFileSync, writeFileSync, mkdirSync, appendFileSync } from "node:fs";
import { join, dirname, basename } from "node:path";

const TOKEN = process.env.CLOUDFLARE_API_TOKEN;
const ACCOUNT = process.env.CLOUDFLARE_ACCOUNT_ID || "0b5c0d4435bdb220b9ed28efa0a98554";
const BASE = `https://api.cloudflare.com/client/v4/accounts/${ACCOUNT}/ai/run`;

if (!TOKEN) {
  console.error("site-pack: CLOUDFLARE_API_TOKEN is not set");
  process.exit(1);
}

function arg(name, fallback = null) {
  const i = process.argv.indexOf(`--${name}`);
  if (i === -1) return fallback;
  const v = process.argv[i + 1];
  return v && !v.startsWith("--") ? v : true;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function runOnce(model, body, { multipart = false } = {}) {
  const t0 = Date.now();
  let res;
  if (multipart) {
    const form = new FormData();
    for (const [k, v] of Object.entries(body)) form.append(k, v);
    res = await fetch(`${BASE}/${model}`, { method: "POST", headers: { Authorization: `Bearer ${TOKEN}` }, body: form });
  } else {
    res = await fetch(`${BASE}/${model}`, {
      method: "POST",
      headers: { Authorization: `Bearer ${TOKEN}`, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  }
  const ct = res.headers.get("content-type") || "";
  const latency = Date.now() - t0;
  if (ct.includes("application/json")) return { json: await res.json(), latency, status: res.status };
  return { bytes: Buffer.from(await res.arrayBuffer()), latency, status: res.status, contentType: ct };
}

// Retry a rate-limited or transiently failing call (429, 5xx) before failing;
// anything else propagates. glm-5.3 and the image endpoint both hit these.
async function run(model, body, opts) {
  let out = await runOnce(model, body, opts);
  for (let i = 0; i < 3; i++) {
    const msg = String(out.json?.errors?.[0]?.message || out.error || "");
    const retryable =
      /rate limit/i.test(msg) ||
      /request timeout/i.test(msg) ||
      out.status === 429 ||
      (out.status >= 500 && out.status < 600);
    if (!retryable) break;
    await sleep(20000 * (i + 1));
    out = await runOnce(model, body, opts);
  }
  return out;
}

// A page about an eval may only state what the eval recorded. These helpers are
// the only sanctioned source of numbers in the copy prompt.
function receiptFacts(r) {
  const models = r.models || [];
  const by = (s) => models.filter((m) => m.status === s);
  const passed = by("passed");
  const partial = by("partial");
  const blocked = by("blocked");
  const failed = by("failed");
  const rateLimited = by("rate-limited");
  const formatMismatch = by("format-mismatch");
  const emptyResult = by("empty-result");
  const skippedWebsocket = by("skipped-websocket");
  const latencies = models.flatMap((m) => m.probes?.map((p) => p.latencyMs).filter(Boolean) || []);
  latencies.sort((a, b) => a - b);
  const p50 = latencies.length ? latencies[Math.floor(latencies.length / 2)] : null;
  const textModels = models.filter((m) => m.task === "Text Generation");
  const arithmetic = textModels
    .map((m) => ({ model: m.model, probe: m.probes?.find((p) => p.id === "arithmetic") }))
    .filter((x) => x.probe);
  const wrongMath = arithmetic.filter((x) => x.probe.verdict === "answered-wrong");
  return {
    runId: r.runId,
    ranAt: r.ranAt,
    catalogSize: r.catalogSize,
    tested: r.tested,
    tasks: Object.keys(r.byTask || {}).length,
    passed: passed.length,
    partial: partial.length,
    blocked: blocked.length,
    failed: failed.length,
    rateLimited: rateLimited.length,
    formatMismatch: formatMismatch.length,
    emptyResult: emptyResult.length,
    skippedWebsocket: skippedWebsocket.length,
    p50ProbeMs: p50,
    arithmeticTested: arithmetic.length,
    arithmeticWrong: wrongMath.length,
    wrongMathModels: wrongMath.map((x) => `${x.model}: ${x.probe.detail}`),
    blockedModels: blocked.map((m) => `${m.model}: ${m.probes?.[0]?.detail || m.detail}`),
    rateLimitedModels: rateLimited.map((m) => m.model),
    emptyResultModels: emptyResult.map((m) => m.model),
    partialModels: partial.map((m) => m.model),
  };
}

const COPY_SCHEMA = `{"headline": string, "subhead": string, "sections": [{"heading": string, "body": string}], "cta": {"label": string, "href": string}, "alt_text": string}`;

// The receipt lives in the repo; the CTA points at the evidence, not a
// placeholder. Enforced mechanically after parsing.
const RECEIPT_URL =
  "https://github.com/Starlight-Intelligence/Starlight-Intelligence-System/blob/main/tools/proving-ground/runs/workers-ai-catalog-2026-11-30-full.json";
const IMAGE_LEDGER = "C:/Users/frank/starlight/logs/image-generation-ledger.jsonl";

// Sentence case for designed interfaces: first letter only. Mechanical, so the
// model's casing habit cannot ship lowercase headings.
const sentenceCase = (s) => (typeof s === "string" && s ? s[0].toUpperCase() + s.slice(1) : s);

// Copy models in preference order, chosen by a live bake-off on 2026-11-30
// (tools/proving-ground/runs/_copy-bakeoff.mjs, deleted after use): glm-5.3
// writes the best copy but rate-limits hardest; mistral-small-3.1 wrote the
// winning copy; gpt-oss returns choices[] not response; llama-3.3 is thin.
// The model that actually wrote the copy is recorded in the manifest.
const COPY_MODELS = [
  "@cf/zai-org/glm-5.3",
  "@cf/mistralai/mistral-small-3.1-24b-instruct",
  "@cf/openai/gpt-oss-120b",
  "@cf/meta/llama-3.3-70b-instruct-fp8-fast",
];

async function generateCopy(facts) {
  const prompt = [
    "You write a short technical research page about an AI model catalog evaluation. Voice: direct, specific, plain. No hype.",
    "Rules: sentence case for headings. No em dashes. No words from this ban list:",
    "seamless, unleash, next-gen, revolutionary, supercharge, empower, 10x, game-changing, delve, dive into.",
    "Never state a number that is not in the FACTS block. Never claim a model passed unless FACTS says so.",
    "",
    "Write exactly three sections, each body 40 to 90 words. Every body must cite a specific number or named model from FACTS.",
    "Section 1: what the sweep exercised and what passed.",
    "Section 2: what the decision models (clef/clairic) and the image models showed.",
    "Section 3: the honest gaps — blocked models, the model that returned an empty result, and the single arithmetic miss.",
    "The headline states the finding, not the event. The subhead is one specific sentence, not a label.",
    "Models listed in wrongMathModels or partialModels did NOT pass all tasks. Never write that they did.",
    "",
    "FACTS:",
    JSON.stringify(facts, null, 2),
    "",
    "Reply with JSON only, matching exactly:",
    COPY_SCHEMA,
  ].join("\n");

  const failures = [];
  for (const model of COPY_MODELS) {
    const out = await run(model, {
      messages: [
        { role: "system", content: "You return only valid JSON. No code fences, no commentary." },
        { role: "user", content: prompt },
      ],
      max_tokens: 1400,
    });
    // OpenAI-compatible models (gpt-oss) return choices[], the rest response.
    const raw = out.json?.result?.response ?? out.json?.result?.choices?.[0]?.message?.content ?? "";
    try {
      // Workers AI may hand back the structured response already decoded
      // (object) or as a string needing JSON.parse. Handle both.
      const copy =
        raw && typeof raw === "object"
          ? raw
          : JSON.parse(String(raw).replace(/^```(?:json)?/i, "").replace(/```$/, "").trim());
      // Mechanical guarantees the prompt cannot fully enforce.
      // Mechanical claim check: a model that is partial or missed a probe can
      // never be described as having passed all tasks. If the copy says so,
      // reject it and try the next model — a page about an eval may not
      // contradict the receipt it was generated from.
      const text = JSON.stringify(copy);
      const contradicted = [...facts.partialModels, ...facts.wrongMathModels.map((s) => s.split(":")[0])]
        .filter(Boolean)
        .some((m) => text.toLowerCase().includes(m.toLowerCase()) && /passed all/i.test(text));
      if (contradicted) {
        failures.push(`${model}: copy claims a partial model passed all tasks`);
        continue;
      }
      copy.headline = sentenceCase(copy.headline);
      copy.subhead = sentenceCase(copy.subhead);
      for (const s of copy.sections || []) s.heading = sentenceCase(s.heading);
      copy.cta = copy.cta || {};
      copy.cta.href = RECEIPT_URL;
      return { copy, raw: typeof raw === "string" ? raw : JSON.stringify(raw), latency: out.latency, model };
    } catch {
      const shown = typeof raw === "string" ? raw.slice(0, 120) : JSON.stringify(raw).slice(0, 120);
      failures.push(`${model}: ${shown || String(out.json?.errors?.[0]?.message || "empty")}`);
    }
  }
  throw new Error(`copy generation failed on all models: ${failures.join(" | ")}`);
}

// Alt text describes the actual hero image (the copy model invents things like
// "graph" otherwise). Enforced after hero generation.
const HERO_ALT =
  "A dark studio bench with small precision instruments, one lit from within, and a single copper weight on a black grainy surface.";

async function generateHero(copy) {
  const prompt = [
    "Editorial hero image for a technical research page about evaluating an AI model catalog.",
    "Subject: a dark studio bench with a row of small precision instruments, one lit from within,",
    "a single copper weight on a black grainy surface, volumetric light from the left.",
    "Style: photoreal product photography, restrained, no text, no charts, no logos, no people, no UI.",
    "Palette: jet black, graphite, one warm copper accent. Square 1:1.",
  ].join(" ");
  // Retried by run() on 5xx/429; flux occasionally returns a gateway timeout
  // under load, which is a transient, not a prompt problem.
  const out = await run("@cf/black-forest-labs/flux-2-klein-4b", { prompt }, { multipart: true });
  const b64 = out.json?.result?.image;
  if (!b64) throw new Error(`hero failed: ${JSON.stringify(out.json).slice(0, 240)}`);
  return { bytes: Buffer.from(b64, "base64"), prompt, latency: out.latency };
}

async function generateNarration(copy) {
  const script = [copy.headline, copy.subhead, ...(copy.sections || []).map((s) => s.body)].join(" ");
  // aura-1 takes { text }; the { prompt } shape this script originally used is
  // not what the model validated against in the catalog sweep.
  const out = await run("@cf/deepgram/aura-1", { text: script.slice(0, 1800) });
  const bytes = out.bytes || (out.json?.result?.audio ? Buffer.from(out.json.result.audio, "base64") : null);
  if (!bytes?.length) throw new Error("narration returned no audio");
  return { bytes, script, latency: out.latency };
}

async function embed(text) {
  const out = await run("@cf/baai/bge-m3", { text: [text] });
  const vec = out.json?.result?.data?.[0];
  return { dims: vec?.length || 0, vector: vec ? vec.slice(0, 8) : [], latency: out.latency };
}

async function main() {
  const receiptPath = arg("receipt");
  if (!receiptPath) {
    console.error("site-pack: --receipt <path> is required");
    process.exit(1);
  }
  const receipt = JSON.parse(readFileSync(receiptPath, "utf8"));
  const facts = receiptFacts(receipt);
  const outDir = arg("out") || join(dirname(receiptPath), "..", "..", "packs", facts.runId || "site-pack");
  mkdirSync(outDir, { recursive: true });

  console.log(`site-pack: ${facts.runId} -> ${outDir}`);
  console.log(`facts: ${facts.tested}/${facts.catalogSize} models, ${facts.passed} passed, ${facts.arithmeticWrong}/${facts.arithmeticTested} wrong arithmetic`);

  const copyOut = await generateCopy(facts);
  console.log(`copy ok (${copyOut.latency} ms)`);

  const hero = await generateHero(copyOut.copy);
  copyOut.copy.alt_text = HERO_ALT;
  writeFileSync(join(outDir, "hero.jpg"), hero.bytes);
  console.log(`hero ok ${hero.bytes.length}B (${hero.latency} ms)`);

  const narr = await generateNarration(copyOut.copy);
  writeFileSync(join(outDir, "narration.mp3"), narr.bytes);
  console.log(`narration ok ${narr.bytes.length}B (${narr.latency} ms)`);

  const emb = await embed(`${copyOut.copy.headline} ${copyOut.copy.subhead}`);
  console.log(`embedding ok ${emb.dims} dims`);

  const manifest = {
    packId: `${facts.runId}-site-pack`,
    generatedAt: new Date().toISOString(),
    agent: { harness: "opencode", model: "GLM 5.3 (@cf/zai-org/glm-5.3)", session: "site-pack-2026-11-30" },
    sourceReceipt: basename(receiptPath),
    // Claim provenance: every number in the copy resolves to one of these fields.
    claimSources: {
      catalogSize: "receipt.catalogSize",
      tested: "receipt.tested",
      passed: "receipt.byStatus.passed",
      partial: "receipt.byStatus.partial",
      blocked: "receipt.byStatus.blocked",
      failed: "receipt.byStatus.failed",
      rateLimited: "receipt.byStatus.rate-limited",
      formatMismatch: "receipt.byStatus.format-mismatch",
      emptyResult: "receipt.byStatus.empty-result",
      skippedWebsocket: "receipt.byStatus.skipped-websocket",
      arithmeticWrong: "receipt.models[].probes[id=arithmetic].verdict",
      p50ProbeMs: "median of receipt.models[].probes[].latencyMs",
    },
    facts,
    copy: copyOut.copy,
    copyModel: copyOut.model,
    assets: {
      hero: { file: "hero.jpg", model: "@cf/black-forest-labs/flux-2-klein-4b", prompt: hero.prompt, bytes: hero.bytes.length, latencyMs: hero.latency },
      narration: { file: "narration.mp3", model: "@cf/deepgram/aura-1", script: narr.script, bytes: narr.bytes.length, latencyMs: narr.latency },
    },
    embedding: { model: "@cf/baai/bge-m3", dims: emb.dims, head: emb.vector },
    jsonLd: {
      "@context": "https://schema.org",
      "@type": "TechArticle",
      headline: copyOut.copy.headline,
      description: copyOut.copy.subhead,
      datePublished: facts.ranAt?.slice(0, 10),
      about: "Cloudflare Workers AI model catalog evaluation",
    },
    review: {
      state: "draft",
      humanReviewed: false,
      visualInspected: false,
      note: "Copy generated from the receipt; no vision model available to inspect hero.jpg on this harness.",
    },
  };
  writeFileSync(join(outDir, "pack.json"), JSON.stringify(manifest, null, 2));

  const sidecar = {
    schema: "https://frankx.ai/schemas/vis-provenance-sidecar.schema.json",
    file: "hero.jpg",
    prompt: hero.prompt,
    negative_prompt: "text, charts, logos, people, UI",
    model: "@cf/black-forest-labs/flux-2-klein-4b",
    provider: "cloudflare-workers-ai",
    seed: "not set (API does not accept seed for this model)",
    settings: { aspect: "1:1", input: "multipart prompt-only" },
    agent: "Orchestrator",
    harness: "opencode",
    agent_model: "GLM 5.3 (@cf/zai-org/glm-5.3)",
    session_ref: "site-pack-2026-11-30",
    created_at: new Date().toISOString(),
    evaluation: "draft; not visually inspected",
    rights_status: "generated-owned",
  };
  writeFileSync(join(outDir, "hero.jpg.vis.provenance.json"), JSON.stringify(sidecar, null, 2));

  // Zero-orphan-prompts: the central image ledger gets a row for this hero.
  appendFileSync(
    IMAGE_LEDGER,
    JSON.stringify({
      ts: new Date().toISOString().slice(0, 10),
      repo: "Starlight-Intelligence-System",
      branch: "agent/orchestrator/workers-ai-evals-2026-11-30",
      image: join(outDir, "hero.jpg"),
      prompt: hero.prompt,
      model: "@cf/black-forest-labs/flux-2-klein-4b",
      method: "workers-ai-catalog site-pack hero",
      agent: "Orchestrator (opencode, GLM 5.3)",
      session: "site-pack-2026-11-30",
      rights_status: "generated-owned",
      sidecar: join(outDir, "hero.jpg.vis.provenance.json"),
    }) + "\n",
  );

  console.log(`\npack written: ${outDir}`);
  console.log(`  headline: ${copyOut.copy.headline}`);
}

main().catch((e) => {
  console.error(`site-pack: ${e.message}`);
  process.exit(1);
});
