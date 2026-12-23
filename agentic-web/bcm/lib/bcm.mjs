// Brand Context Manifest (BCM) v0.1 — reference checks. Zero dependencies.
//
// Three jobs, all offline:
//   checkManifest(manifest, opts)  schema + semantic rules + conformance level
//   checkCopy(manifest, text, opts) gate a piece of copy against the manifest
//   signManifest / verifyManifest   DSSE v1 envelope, Ed25519 (reuses protocol/lib/dsse.mjs)
//
// The schema validator is the repo's strict 2020-12 subset (protocol/lib/jsonschema.mjs),
// so the published schema cannot smuggle in keywords a stricter validator would reject.

import { createHash, createPrivateKey, createPublicKey, sign, verify } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { assertStrict, validate } from "../../../protocol/lib/jsonschema.mjs";
import { keyIdOf, pae } from "../../../protocol/lib/dsse.mjs";

export const BCM_VERSION = "0.1";
export const BCM_PAYLOAD_TYPE = "application/vnd.brand-context+json";
export const WELL_KNOWN_PATH = "/.well-known/brand-context.json";
export const LEVELS = ["none", "L1-discoverable", "L2-governed", "L3-verifiable"];

const here = dirname(fileURLToPath(import.meta.url));
export const SCHEMA_PATH = join(here, "..", "brand-context.v0.1.schema.json");

let cachedSchema;
export function loadSchema() {
  if (!cachedSchema) {
    cachedSchema = JSON.parse(readFileSync(SCHEMA_PATH, "utf8"));
    assertStrict(cachedSchema);
  }
  return cachedSchema;
}

/**
 * The smallest honest manifest for a brand: L1, every claim `unknown`, agents
 * may describe and quote, everything else denied. `bcm init` writes this.
 * @param {{name: string, domain: string, id?: string, now?: Date}} p
 */
export function starterManifest({ name, domain, id, now = new Date() }) {
  const host = String(domain).trim().replace(/^https?:\/\//, "").replace(/\/.*$/, "").toLowerCase();
  const slug = (id ?? name).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "brand";
  return {
    $schema: "https://starlightintelligence.org/schemas/brand-context.v0.1.schema.json",
    bcm: BCM_VERSION,
    updated: now.toISOString().replace(/\.\d{3}Z$/, "Z"),
    brand: { id: slug, name: String(name).trim(), domains: [host] },
    voice: {
      traits: ["plain", "specific"],
      rules: [`Say what ${String(name).trim()} does in the first sentence.`],
    },
    claims: { default: "unknown", prohibitUnqualified: [] },
    agentPolicy: {
      actions: { describe: "allow", quote: "allow", impersonate: "deny" },
      disclosure: { aiGenerated: "recommended" },
    },
  };
}

const VERIFIED = new Set(["verified_live", "verified_preview"]);
const lower = (s) => s.toLowerCase();

/**
 * JSON.parse keeps the last of two equal keys, so `"publish": "deny"` could be
 * silently overridden by a second `"publish"`. Manifests must be unambiguous:
 * parse, then refuse any object that repeats a key.
 * @param {string} text
 */
export function parseManifestText(text) {
  const value = JSON.parse(text);
  const stack = [];
  let expectKey = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      let j = i + 1;
      while (text[j] !== '"') j += text[j] === "\\" ? 2 : 1;
      const top = stack[stack.length - 1];
      if (top instanceof Set && expectKey) {
        const key = JSON.parse(text.slice(i, j + 1));
        if (top.has(key)) throw new Error(`duplicate key "${key}"; each key may appear once per object`);
        top.add(key);
        expectKey = false;
      }
      i = j;
    } else if (ch === "{") { stack.push(new Set()); expectKey = true; }
    else if (ch === "[") stack.push(null);
    else if (ch === "}" || ch === "]") stack.pop();
    else if (ch === "," && stack[stack.length - 1] instanceof Set) expectKey = true;
  }
  return value;
}

function duplicates(values) {
  const seen = new Set();
  const dup = new Set();
  for (const v of values) (seen.has(v) ? dup : seen).add(v);
  return [...dup];
}

/**
 * Semantic rules the schema cannot express. Each finding has a stable id so a
 * failure can be looked up in SPEC.md §7.
 * @returns {{id:string, level:"error"|"warning", message:string}[]}
 */
export function semanticFindings(m, opts = {}) {
  const out = [];
  const err = (id, message) => out.push({ id, level: "error", message });
  const warn = (id, message) => out.push({ id, level: "warning", message });

  if (opts.origin) {
    const host = lower(new URL(opts.origin).hostname);
    if (!m.brand.domains.map(lower).includes(host)) {
      err("S1", `serving host ${host} is not listed in brand.domains`);
    }
  }

  const claims = m.claims.registry ?? [];
  for (const id of duplicates(claims.map((c) => c.id))) err("S2", `duplicate claim id "${id}"`);
  for (const c of claims) {
    if (VERIFIED.has(c.state) && !(c.evidence && c.evidence.length)) {
      err("S3", `claim "${c.id}" is ${c.state} but cites no evidence`);
    }
    if (c.state !== "verified_live" && !c.qualifier) {
      warn("S4", `claim "${c.id}" is ${c.state} and has no qualifier for agents to attach`);
    }
  }

  const avoid = (m.voice.lexicon?.avoid ?? []).map(lower);
  for (const [i, ex] of (m.voice.examples ?? []).entries()) {
    const hit = avoid.find((p) => lower(ex.good).includes(p));
    if (hit) err("S5", `voice.examples[${i}].good uses avoided phrase "${hit}"`);
  }

  const actions = m.agentPolicy.actions;
  if (actions.publish && actions.publish !== "deny" && m.agentPolicy.disclosure.aiGenerated === "not-required") {
    warn("S6", "agents may publish but AI disclosure is not required");
  }
  if (actions.transact && actions.transact !== "deny" && !m.agentPolicy.escalation) {
    err("S7", "agents may transact but no escalation route is declared");
  }
  if (m.agentPolicy.disclosure.aiGenerated === "required" && !m.agentPolicy.disclosure.label) {
    err("S11", "AI disclosure is required but no disclosure.label says what to write");
  }

  for (const o of m.offers ?? []) {
    if (o.state === "verified_live" && !o.url) warn("S8", `offer "${o.id}" is live but has no url`);
  }
  for (const id of duplicates((m.offers ?? []).map((o) => o.id))) err("S2", `duplicate offer id "${id}"`);
  for (const id of duplicates((m.assets ?? []).map((a) => a.id))) err("S2", `duplicate asset id "${id}"`);
  for (const id of duplicates((m.capabilities?.skills ?? []).map((s) => s.name))) {
    err("S2", `duplicate skill name "${id}"`);
  }

  const brandIds = new Set([m.brand.id, ...(m.brand.related ?? []).map((r) => r.id)]);
  if (brandIds.size !== 1 + (m.brand.related ?? []).length) err("S9", "brand.related repeats an id or names the brand itself");

  return out;
}

/** Highest level whose requirements hold. See SPEC.md §6. */
export function conformanceLevel(m, findings, { signatureVerified = false } = {}) {
  if (findings.some((f) => f.level === "error")) return "none";
  const l2 =
    (m.claims.registry ?? []).length > 0 &&
    m.agentPolicy.contentSignals !== undefined &&
    m.voice.lexicon?.avoid !== undefined;
  if (!l2) return "L1-discoverable";
  const caps = m.capabilities ?? {};
  const l3 =
    Boolean(m.design?.tokens?.sha256) &&
    Boolean(caps.agentCard || caps.aiCatalog || (caps.mcpServers ?? []).length) &&
    signatureVerified;
  return l3 ? "L3-verifiable" : "L2-governed";
}

/**
 * Full check. `ok` means schema-valid with no semantic errors.
 * @param {object} manifest
 * @param {{origin?: string, signatureVerified?: boolean}} [opts]
 */
export function checkManifest(manifest, opts = {}) {
  const schemaErrors = validate(loadSchema(), manifest);
  if (schemaErrors.length) {
    return { ok: false, level: "none", schemaErrors, findings: [] };
  }
  const findings = semanticFindings(manifest, opts);
  const level = conformanceLevel(manifest, findings, opts);
  return { ok: level !== "none", level, schemaErrors, findings };
}

function findAll(haystack, needle) {
  const hits = [];
  const h = lower(haystack);
  const n = lower(needle);
  let i = h.indexOf(n);
  while (i !== -1) {
    hits.push(i);
    i = h.indexOf(n, i + n.length);
  }
  return hits;
}

/**
 * Gate copy against a manifest before an agent ships it.
 * @param {object} m manifest
 * @param {string} text
 * @param {{cite?: string[], publish?: boolean, origin?: string}} [opts]
 *   cite: claim ids the copy relies on; publish: the copy is about to go public;
 *   origin: the host the copy will appear on (S1 must hold there too).
 */
export function checkCopy(m, text, opts = {}) {
  const findings = [];
  // A manifest that fails `bcm check` cannot vouch for claims or permissions.
  const manifest = checkManifest(m, { origin: opts.origin });
  if (!manifest.ok) {
    const why = manifest.schemaErrors.length ? "schema errors" : manifest.findings.filter((f) => f.level === "error").map((f) => f.id).join(", ");
    return { ok: false, findings: [{ id: "C0", level: "error", message: `the manifest fails bcm check (${why}); fix it before gating copy` }] };
  }
  const cited = new Map((m.claims.registry ?? []).map((c) => [c.id, c]));
  const cite = opts.cite ?? [];

  for (const id of cite) {
    const c = cited.get(id);
    if (!c) {
      findings.push({ id: "C1", level: "error", message: `cited claim "${id}" is not registered (default state: ${m.claims.default})` });
    } else if (c.state !== "verified_live" && !c.qualifier) {
      findings.push({ id: "C2", level: "error", message: `claim "${id}" is ${c.state} and has no qualifier; register one before citing it` });
    } else if (c.state !== "verified_live" && !lower(text).includes(lower(c.qualifier))) {
      findings.push({ id: "C2", level: "error", message: `claim "${id}" is ${c.state}; attach its qualifier: "${c.qualifier}"` });
    }
  }

  const liveCited = cite.some((id) => cited.get(id)?.state === "verified_live");
  for (const phrase of m.claims.prohibitUnqualified) {
    if (findAll(text, phrase).length && !liveCited) {
      findings.push({ id: "C3", level: "error", message: `"${phrase}" needs a cited verified_live claim` });
    }
  }

  for (const phrase of m.voice.lexicon?.avoid ?? []) {
    if (findAll(text, phrase).length) findings.push({ id: "C4", level: "error", message: `avoided phrase "${phrase}"` });
  }

  for (const p of m.voice.lexicon?.prefer ?? []) {
    if (p.insteadOf && findAll(text, p.insteadOf).length) {
      findings.push({ id: "C5", level: "warning", message: `prefer "${p.use}" over "${p.insteadOf}"` });
    }
  }

  const isWordChar = (ch) => ch !== undefined && /[\p{L}\p{N}_]/u.test(ch);
  for (const term of m.voice.lexicon?.protected ?? []) {
    for (const i of findAll(text, term)) {
      // Whole-word only: "SIP" must not fire inside "gossip".
      if (isWordChar(text[i - 1]) || isWordChar(text[i + term.length])) continue;
      const actual = text.slice(i, i + term.length);
      if (actual !== term) {
        findings.push({ id: "C6", level: "warning", message: `protected term written as "${actual}", expected "${term}"` });
      }
    }
  }

  if (opts.publish) {
    const action = m.agentPolicy.actions.publish ?? "deny";
    if (action === "deny") findings.push({ id: "C7", level: "error", message: "the manifest denies agent publishing" });
    if (action === "allow-with-review") {
      findings.push({ id: "C8", level: "warning", message: "publishing requires human review before release" });
    }
    const label = m.agentPolicy.disclosure.label;
    if (m.agentPolicy.disclosure.aiGenerated === "required" && !(label && text.includes(label))) {
      findings.push({ id: "C9", level: "error", message: `AI disclosure required${label ? `: "${label}"` : ""}` });
    }
  }

  return { ok: !findings.some((f) => f.level === "error"), findings };
}

/** Canonical bytes: the manifest as served. Signing covers exact bytes, not a re-serialization. */
export function sha256Hex(bytes) {
  return createHash("sha256").update(bytes).digest("hex");
}

/** DSSE v1 envelope over the manifest bytes, Ed25519. */
export function signManifest(manifestBytes, privateKeyPem) {
  const key = createPrivateKey(privateKeyPem);
  const payload = Buffer.from(manifestBytes);
  const sig = sign(null, pae(BCM_PAYLOAD_TYPE, payload), key);
  return {
    payloadType: BCM_PAYLOAD_TYPE,
    payload: payload.toString("base64"),
    signatures: [{ keyid: keyIdOf(createPublicKey(key)), sig: sig.toString("base64") }],
  };
}

/**
 * Verify an envelope against trusted public keys and, when given, the served bytes.
 * @returns {{ok: boolean, reason?: string, manifest?: object}}
 */
export function verifyManifest(envelope, trustedPublicKeysPem, servedBytes) {
  if (envelope?.payloadType !== BCM_PAYLOAD_TYPE) return { ok: false, reason: "wrong payloadType" };
  const payload = Buffer.from(envelope.payload ?? "", "base64");
  if (servedBytes && sha256Hex(payload) !== sha256Hex(Buffer.from(servedBytes))) {
    return { ok: false, reason: "envelope does not cover the served manifest" };
  }
  const keys = trustedPublicKeysPem.map((pem) => createPublicKey(pem));
  const byId = new Map(keys.map((k) => [keyIdOf(k), k]));
  const message = pae(BCM_PAYLOAD_TYPE, payload);
  for (const s of envelope.signatures ?? []) {
    const key = byId.get(s.keyid);
    if (key && verify(null, message, key, Buffer.from(s.sig, "base64"))) {
      return { ok: true, manifest: JSON.parse(payload.toString("utf8")) };
    }
  }
  return { ok: false, reason: "no signature from a trusted key" };
}
