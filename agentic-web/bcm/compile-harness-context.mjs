#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { checkManifest, parseManifestText } from "./lib/bcm.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
export const MAX_CONTEXT_BYTES = 8500;

export const BRAND_FILES = {
  sis: "examples/starlight.brand-context.json",
  starlight: "examples/starlight.brand-context.json",
  academy: "brands/academy.brand-context.json",
  frankx: "brands/frankx.brand-context.json",
  arcanea: "brands/arcanea.brand-context.json",
  gencreator: "brands/gencreator.brand-context.json",
  "agentic-income": "brands/agentic-income.brand-context.json",
};

const TASK_PROFILES = {
  "offer-page": {
    level: "offer",
    explicitAiRule: "MUST name AI, agents, models, or the concrete AI artifact inside the first 35 words.",
    methods: ["Dunford 5-step positioning", "Moesta 4 Forces", "Toulmin Claim+Ground+Qualifier+Limit", "Result -> Method -> Technology -> Evidence -> Limits -> One Action"],
  },
  manifesto: {
    level: "belief",
    explicitAiRule: "Belief level leads; pair every Visionaries/Intelligence claim immediately with a built system, dated result, or human capability.",
    methods: ["Holt cultural contradiction", "Aristotle ethos/pathos/logos", "Chafe intonation breath units (<=24 words)", "Quintilian cadence variance"],
  },
  lesson: {
    level: "mechanism",
    explicitAiRule: "Name exact tools, versions, and AI agent mechanics; ban 'in one hour' and fictional stand-ins.",
    methods: ["Sweller worked example first", "Collins cognitive apprenticeship", "Karpicke retrieval/unseen change", "MAST failure classes"],
  },
  facilitator: {
    level: "mechanism",
    explicitAiRule: "Enforce Two-Room Rule (never leak answer keys or twist IDs into Room 1 participant briefs) and L1-L4 measurable outcomes.",
    methods: ["Two-Room Rule", "Ren-Kraut-Kiesler identity+bond pods", "Lave & Wenger situated practice", "FernUSG legal gate check"],
  },
  ui: {
    level: "offer",
    explicitAiRule: "State the action and concrete outcome plainly; surface brief/hand-off/pause/return collaboration moments.",
    methods: ["Amershi et al. 18 human-AI guidelines", "Single logo per first screen", "1440px/375px inspection", "Reduced-motion static settle"],
  },
  outreach: {
    level: "category",
    explicitAiRule: "Open with real context and explicit AI category; one request; zero hype or fake urgency.",
    methods: ["Wiebe VoC exact phrasing", "Moesta switching anxiety check", "Humanizer spoken pass"],
  },
};

const HARNESS_NOTES = {
  claude: "Format: concise XML-free Markdown pack for Claude Code / Agent SDK.",
  codex: "Format: compact AGENTS-safe task packet respecting 32 KiB root ceiling.",
  gemini: "Format: lean Turn-0 pack avoiding unbounded skill scans.",
  chatgpt: "Format: projection packet only; never overrides TRUTH.md or Registry.",
  grok: "Format: direct adversarial-friendly packet with exact evidence links.",
};

export function compileHarnessContext({ brand, task, harness = "claude", bcmRoot = here, manifestText = undefined }) {
  const rel = BRAND_FILES[brand];
  if (!rel) throw new Error(`Unknown brand "${brand}". Valid: ${Object.keys(BRAND_FILES).join(", ")}`);
  const profile = TASK_PROFILES[task];
  if (!profile) throw new Error(`Unknown task "${task}". Valid: ${Object.keys(TASK_PROFILES).join(", ")}`);
  if (!HARNESS_NOTES[harness]) throw new Error(`Unknown harness "${harness}". Valid: ${Object.keys(HARNESS_NOTES).join(", ")}`);

  const rawText = manifestText !== undefined ? manifestText : fs.readFileSync(path.join(bcmRoot, rel), "utf8");
  const m = parseManifestText(rawText);
  const check = checkManifest(m);
  if (!check.ok) {
    const details = [...check.schemaErrors, ...check.findings.filter((f) => f.level === "error").map((f) => `${f.id}: ${f.message}`)].join("; ");
    throw new Error(`INVALID_BCM_MANIFEST: ${brand} failed validation (${details})`);
  }
  const claims = (m.claims.registry || []).map((c) => ({
    id: c.id,
    state: c.state,
    statement: c.statement,
    evidence: c.evidence || [],
    asOf: c.asOf || null,
    qualifier: c.qualifier || null,
  }));

  const packet = {
    schema: "starlight.harness_context_pack.v1",
    brand: m.brand.id,
    name: m.brand.name,
    legalEntity: m.brand.legalEntity || "Starlight Intelligence (eenmanszaak, Netherlands)",
    task,
    harness,
    languageLevel: profile.level,
    harnessNote: HARNESS_NOTES[harness],
    promise: m.brand.promise,
    audience: m.brand.audience || [],
    explicitAiRule: profile.explicitAiRule,
    siblingBoundaries: (m.brand.related || []).map((r) => `${r.id}: ${r.boundary}`),
    voiceTraits: m.voice.traits,
    voiceRules: m.voice.rules,
    avoidPhrases: (m.voice.lexicon?.avoid || []).slice(0, 15),
    protectedTerms: m.voice.lexicon?.protected || [],
    prohibitUnqualified: m.claims.prohibitUnqualified,
    claims,
    actions: m.agentPolicy.actions,
    disclosure: m.agentPolicy.disclosure.label || m.agentPolicy.disclosure.aiGenerated,
    methods: profile.methods,
    sourceManifest: rel,
    updated: m.updated,
  };

  const json = JSON.stringify(packet, null, 2);
  const bytes = Buffer.byteLength(json, "utf8");
  if (bytes > MAX_CONTEXT_BYTES) {
    throw new Error(`CONTEXT_BUDGET_EXCEEDED: ${brand}/${task}/${harness} is ${bytes} B > ${MAX_CONTEXT_BYTES} B`);
  }
  return { packet, json, bytes, estimatedTokens: Math.ceil(bytes / 4) };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const args = {};
  for (let i = 2; i < process.argv.length; i += 2) {
    if (process.argv[i].startsWith("--")) args[process.argv[i].slice(2)] = process.argv[i + 1];
  }
  if (!args.brand || !args.task) {
    console.error("Usage: node compile-harness-context.mjs --brand <id> --task <offer-page|manifesto|lesson|facilitator|ui|outreach> [--harness <claude|codex|gemini|chatgpt|grok>]");
    process.exit(2);
  }
  const res = compileHarnessContext({ brand: args.brand, task: args.task, harness: args.harness || "claude" });
  console.log(res.json);
}
