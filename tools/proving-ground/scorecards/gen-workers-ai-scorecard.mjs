// One-shot: generate the lane scorecard JSON from the sweep receipt.
// Counts are generated, never typed (AGENTS.md §13).
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const PG = join(HERE, "..");

// The scorecard may only be generated from a FULL sweep. A subset run writes a
// narrower receipt on purpose; presenting one as catalog coverage is the exact
// overclaim this lane exists to prevent. Refuse unless the receipt says full.
const receiptPath = process.argv[2] || latestFull();
function latestFull() {
  const runsDir = join(PG, "runs");
  const candidates = (readdirSync(runsDir)).filter((f) => f.startsWith("workers-ai-catalog-") && f.endsWith("-full.json")).sort();
  if (!candidates.length) {
    console.error("scorecard: no full-scope receipt found under tools/proving-ground/runs/");
    process.exit(1);
  }
  return join(runsDir, candidates[candidates.length - 1]);
}

const receipt = JSON.parse(readFileSync(receiptPath, "utf8"));
if (receipt.scope !== "full") {
  console.error(`scorecard: refusing to score a "${receipt.scope}" run as catalog coverage (${receiptPath})`);
  process.exit(1);
}

const models = receipt.models || [];
const textGen = models.filter((m) => m.task === "Text Generation");
const byStatus = (s) => models.filter((m) => m.status === s);
const arithmetic = textGen.map((m) => m.probes?.find((p) => p.id === "arithmetic")).filter(Boolean);
const wrongMath = arithmetic.filter((p) => p.verdict === "answered-wrong");
const latencies = models.flatMap((m) => m.probes?.map((p) => p.latencyMs).filter(Boolean) || []);
latencies.sort((a, b) => a - b);

const tasksWithProbes = [...new Set(models.map((m) => m.task))].filter(
  (t) => !models.some((m) => m.task === t && m.status === "unsupported-task"),
);

// Split partial verdicts by cause. A partial whose non-passed probes are all
// rate-limit transients says nothing about the model. A partial with a real
// probe miss (wrong answer) is a capability signal. Lumping both into one
// "account tier" caveat erases the one real finding the run produced.
const brief = (m) => m.model.replace("@cf/", "");
const transientPartial = models.filter(
  (m) =>
    m.status === "rate-limited" ||
    (m.status === "partial" && m.probes?.every((p) => p.verdict === "passed" || p.verdict === "rate-limited"))
);
const capabilityPartial = models.filter(
  (m) => m.status === "partial" && !transientPartial.includes(m)
);

const scorecard = {
  runId: `workers-ai-model-lane-${receipt.ranAt.slice(0, 10)}`,
  ranAt: receipt.ranAt,
  nextRunDue: "2026-12-31",
  cadence: "monthly + on catalog change",
  antiGoodhart: "These numbers describe the Workers AI catalog as measured on one account, one probe per capability. Do not route production work to a model because it passed one probe.",
  attestation: "Built on SIP — Starlight Intelligence Protocol",

  lane: "model",
  laneVariant: "cloudflare-workers-ai-catalog",
  verdict: "REVISE",
  metrics: [
    {
      name: "catalog_coverage",
      value: receipt.tested / receipt.catalogSize,
      unit: "fraction of catalog exercised",
      sourceLane: "tools/proving-ground/harness/workers-ai-catalog.mjs",
    },
    {
      name: "arithmetic_accuracy",
      value: wrongMath.length / Math.max(arithmetic.length, 1),
      unit: "fraction of chat models answering 17*23 wrong",
      sourceLane: "receipt.models[].probes[id=arithmetic]",
    },
    {
      name: "grounding_hallucination_rate",
      value:
        textGen.filter((m) => m.probes?.some((p) => p.id === "grounding" && p.verdict === "answered-wrong")).length /
        Math.max(textGen.length, 1),
      unit: "fraction of chat models inventing an answer from a passage that lacks it",
      sourceLane: "receipt.models[].probes[id=grounding]",
    },
    {
      name: "median_probe_latency_ms",
      value: latencies[Math.floor(latencies.length / 2)] ?? null,
      unit: "median across all settled probes",
      sourceLane: "receipt.models[].probes[].latencyMs",
    },
  ],
  counts: {
    catalogSize: receipt.catalogSize,
    tested: receipt.tested,
    passed: byStatus("passed").length,
    partial: byStatus("partial").length,
    blocked: byStatus("blocked").length,
    formatMismatch: byStatus("format-mismatch").length,
    capacity: byStatus("capacity").length,
    providerError: byStatus("provider-error").length,
    rateLimited: byStatus("rate-limited").length,
    emptyResult: byStatus("empty-result").length,
    failed: byStatus("failed").length,
    skippedWebsocket: byStatus("skipped-websocket").length,
    tasksWithProbes: tasksWithProbes.length,
    chatModels: textGen.length,
    chatModelsAnsweringWrongArithmetic: wrongMath.length,
    blockedModels: byStatus("blocked").map((m) => m.model),
    failedModels: byStatus("failed").map((m) => m.model),
    formatMismatchModels: byStatus("format-mismatch").map((m) => m.model),
    capacityModels: byStatus("capacity").map((m) => m.model),
    rateLimitedModels: byStatus("rate-limited").map((m) => m.model),
    emptyResultModels: byStatus("empty-result").map((m) => m.model),
  },
  caveats: [
    "n=1 probe per capability per model — the A2 sample floor (>=2 concordant rounds) is not met; no routing rule hardens from this run alone",
    "blocked models are account-tier or license gates on this account, not capability verdicts",
    ...(transientPartial.length
      ? [`rate-limited/partial models (${transientPartial.map(brief).join(", ")}) hit account per-minute limits under sweep concurrency; verdicts reflect account tier, not model capability`]
      : []),
    ...(capabilityPartial.length
      ? [`partial models (${capabilityPartial.map(brief).join(", ")}) carry probe misses that are not rate-limit transients — capability signals, not account-tier noise`]
      : []),
    "moondream3.1-9B-A2B returns HTTP 200 with an empty result on every documented REST shape — provider-side, recorded as empty-result",
    "latency is single-shot cold, not p50 of a load profile",
    "no streaming, tool-calling, or AI Gateway cache behavior measured",
  ],
  weakness:
    "The harness proves liveness plus three narrow capability signals (arithmetic, strict JSON shape, grounding refusal) for chat models and one liveness probe for every other task. The decision family (clef/clairic) is exercised against its documented schema, but the decision grader only checks that an answers map came back, not that the answers are correct. There is still no vision verification loop: image outputs are byte-counted, never inspected, so an all-black render would pass. Routing on visual quality is therefore impossible from this receipt alone.",
  receipts: {
    sweep: receiptPath,
    transportMatrix: "tools/proving-ground/WORKERS-AI-PROVIDER.md",
    reproductions: "node tools/proving-ground/harness/workers-ai-catalog.mjs",
  },
};

const out = join(PG, "scorecards", "workers-ai-model-lane-2026-11-30.json");
writeFileSync(out, JSON.stringify(scorecard, null, 2), "utf8");
console.log(`scorecard written: ${out}`);
console.log(JSON.stringify(scorecard.counts, null, 2));
console.log(`\nmetrics:`);
for (const m of scorecard.metrics) console.log(`  ${m.name}: ${m.value} (${m.unit})`);
