// node --test agentic-web/bcm/test/bcm.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { generateKeyPairSync } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  checkCopy,
  checkManifest,
  loadSchema,
  sha256Hex,
  signManifest,
  parseManifestText,
  starterManifest,
  verifyManifest,
} from "../lib/bcm.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const json = (p) => JSON.parse(read(p));
const clone = (o) => JSON.parse(JSON.stringify(o));
const ids = (r) => r.findings.map((f) => f.id);

const starlight = json("examples/starlight.brand-context.json");
const minimal = json("examples/minimal.brand-context.json");

test("the schema is strict 2020-12 and loads", () => {
  const schema = loadSchema();
  assert.equal(schema.$schema, "https://json-schema.org/draft/2020-12/schema");
  assert.equal(schema.properties.bcm.const, "0.1");
});

test("reference manifests pass and report their level", () => {
  const s = checkManifest(starlight, { origin: "https://starlightintelligence.org" });
  assert.deepEqual(s.schemaErrors, []);
  assert.equal(s.ok, true);
  assert.equal(s.level, "L2-governed");

  const m = checkManifest(minimal);
  assert.equal(m.ok, true);
  assert.equal(m.level, "L1-discoverable");
});

test("every invalid fixture fails, each for its own reason", () => {
  const expected = {
    "invalid-impersonate.json": /impersonate/,
    "invalid-unknown-field.json": /surprise/,
    "invalid-unevidenced-claim.json": /S3/,
    "invalid-transact-without-escalation.json": /S7/,
  };
  const files = readdirSync(join(root, "fixtures"));
  assert.deepEqual(files.sort(), Object.keys(expected).sort());
  for (const f of files) {
    const r = checkManifest(json(`fixtures/${f}`));
    assert.equal(r.ok, false, `${f} passed`);
    const text = [...r.schemaErrors, ...r.findings.map((x) => `${x.id} ${x.message}`)].join("\n");
    assert.match(text, expected[f], `${f}: ${text}`);
  }
});

test("S1: a manifest cannot speak for a host it does not list", () => {
  const r = checkManifest(starlight, { origin: "https://evil.example" });
  assert.equal(r.ok, false);
  assert.ok(ids(r).includes("S1"));
});

test("S5: voice examples must obey the manifest's own avoid list", () => {
  const m = clone(starlight);
  m.voice.examples[0].good = "A seamless prototype.";
  assert.ok(ids(checkManifest(m)).includes("S5"));
});

test("copy gate: clean on-brand copy passes", () => {
  const text = "Pick up where your best thinking left off. SIP keeps the memory; you keep the keys.";
  const r = checkCopy(starlight, text);
  assert.equal(r.ok, true, JSON.stringify(r.findings));
});

test("copy gate: avoided and prohibited phrases fail", () => {
  const r = checkCopy(starlight, "Seamless, fully autonomous agents.");
  assert.equal(r.ok, false);
  assert.ok(ids(r).includes("C3"));
  assert.ok(ids(r).includes("C4"));
});

test("copy gate: a prohibited phrase passes only behind a verified_live claim", () => {
  const m = clone(starlight);
  m.claims.registry.push({
    id: "autonomy",
    statement: "The nightly sync runs fully autonomous.",
    state: "verified_live",
    evidence: ["/evidence/sync"],
  });
  assert.equal(checkCopy(m, "The sync is fully autonomous.", { cite: ["autonomy"] }).ok, true);
  assert.equal(checkCopy(m, "The sync is fully autonomous.").ok, false);
});

test("copy gate: a non-live claim needs its qualifier; unknown claims fail", () => {
  const bare = checkCopy(starlight, "Shared memory across your tools.", { cite: ["shared-memory-across-tools"] });
  assert.ok(ids(bare).includes("C2"));
  const q = "Runs locally; you bring your own tools and keys.";
  assert.equal(checkCopy(starlight, `Shared memory across your tools. ${q}`, { cite: ["shared-memory-across-tools"] }).ok, true);
  assert.ok(ids(checkCopy(starlight, "x", { cite: ["nope"] })).includes("C1"));
});

test("copy gate: protected terms match whole words only", () => {
  assert.ok(!ids(checkCopy(starlight, "Office gossip.")).includes("C6"));
  assert.ok(ids(checkCopy(starlight, "Built on Sip.")).includes("C6"));
});

test("copy gate: publishing enforces disclosure and review", () => {
  const label = starlight.agentPolicy.disclosure.label;
  const missing = checkCopy(starlight, "Hello.", { publish: true });
  assert.ok(ids(missing).includes("C9"));
  const ok = checkCopy(starlight, `Hello.\n\n${label}`, { publish: true });
  assert.equal(ok.ok, true);
  assert.ok(ids(ok).includes("C8"));
  const denied = clone(starlight);
  denied.agentPolicy.actions.publish = "deny";
  assert.ok(ids(checkCopy(denied, label, { publish: true })).includes("C7"));
});

test("signing: round trip, tamper detection, wrong key, L3 promotion", () => {
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const pem = privateKey.export({ type: "pkcs8", format: "pem" });
  const pub = publicKey.export({ type: "spki", format: "pem" });
  const other = generateKeyPairSync("ed25519").publicKey.export({ type: "spki", format: "pem" });

  const m = clone(starlight);
  m.design.tokens.sha256 = sha256Hex(read("../design/tokens.dtcg.json"));
  const bytes = Buffer.from(JSON.stringify(m, null, 2));
  const env = signManifest(bytes, pem);

  assert.equal(verifyManifest(env, [pub], bytes).ok, true);
  assert.equal(verifyManifest(env, [other], bytes).ok, false);
  assert.equal(verifyManifest(env, [pub], Buffer.from("{}")).ok, false);

  const tampered = clone(env);
  tampered.payload = Buffer.from(JSON.stringify({ ...m, brand: { ...m.brand, name: "X" } })).toString("base64");
  assert.equal(verifyManifest(tampered, [pub]).ok, false);

  assert.equal(checkManifest(m, { signatureVerified: true }).level, "L3-verifiable");
  assert.equal(checkManifest(m, { signatureVerified: false }).level, "L2-governed");
});

test("the web kit serves the reference manifest unchanged", () => {
  const served = read("../web-kit/.well-known/brand-context.json");
  assert.deepEqual(JSON.parse(served), starlight);
});

test("design tokens are DTCG-shaped and agree with the manifest's inline core", () => {
  const tokens = json("../design/tokens.dtcg.json");
  const flat = {};
  const walk = (node, path) => {
    if (node && typeof node === "object" && "$value" in node) flat[path.join(".")] = node;
    else for (const [k, v] of Object.entries(node)) if (!k.startsWith("$")) walk(v, [...path, k]);
  };
  walk(tokens, []);
  for (const [name, hex] of Object.entries(starlight.design.core.colors)) {
    const t = flat[`color.${name}`];
    assert.ok(t, `tokens missing color.${name}`);
    assert.equal(t.$type, "color");
    assert.equal(t.$value.colorSpace, "srgb");
    assert.equal(t.$value.hex, hex.toLowerCase(), `color.${name}`);
  }
  for (const [name, t] of Object.entries(flat)) assert.ok(typeof t.$type === "string", `${name} has no $type`);
});

test("A2A agent card template links back to the manifest", () => {
  const card = json("../web-kit/.well-known/agent-card.json");
  assert.ok(Array.isArray(card.skills) && card.skills.length > 0);
  assert.ok(JSON.stringify(card).includes("/.well-known/brand-context.json"));
  // A2A v1.0 required AgentCard fields; the BCM binding rides on capabilities.extensions.
  for (const k of ["name", "description", "version", "supportedInterfaces", "defaultInputModes", "defaultOutputModes", "skills", "capabilities"]) {
    assert.ok(card[k] !== undefined, `agent card missing ${k}`);
  }
  const ext = card.capabilities.extensions.find((e) => e.uri.includes("/ext/brand-context/"));
  assert.ok(ext, "agent card does not declare the brand-context extension");
});

test("init: the starter manifest is L1 for its own host and fails on any other", () => {
  const m = starterManifest({ name: "Acme Coffee", domain: "https://WWW.Acme.coffee/about", now: new Date("2026-12-22T00:00:00Z") });
  assert.equal(m.brand.id, "acme-coffee");
  assert.deepEqual(m.brand.domains, ["www.acme.coffee"]);
  assert.equal(m.updated, "2026-12-22T00:00:00Z");
  assert.equal(m.claims.default, "unknown");
  for (const a of ["draft", "publish", "transact"]) assert.equal(m.agentPolicy.actions[a], undefined, `${a} must stay denied`);
  const own = checkManifest(m, { origin: "https://www.acme.coffee" });
  assert.equal(own.ok, true);
  assert.equal(own.level, "L1-discoverable");
  const other = checkManifest(m, { origin: "https://evil.example" });
  assert.equal(other.ok, false);
  assert.ok(other.findings.some((f) => f.id === "S1"));
});

test("dist: the single-file CLI gives the same verdicts as the library", async () => {
  const { execFileSync } = await import("node:child_process");
  const dist = join(root, "dist", "bcm.mjs");
  const run = (args) => {
    try {
      return { code: 0, out: JSON.parse(execFileSync(process.execPath, [dist, ...args], { encoding: "utf8" })) };
    } catch (e) {
      return { code: e.status, out: e.stdout ? JSON.parse(e.stdout) : null };
    }
  };
  for (const f of ["examples/starlight.brand-context.json", "examples/minimal.brand-context.json", ...readdirSync(join(root, "fixtures")).map((x) => `fixtures/${x}`)]) {
    const lib = checkManifest(JSON.parse(read(f)));
    const cli = run(["check", join(root, f), "--json"]);
    assert.equal(cli.out.ok, lib.ok, f);
    assert.equal(cli.out.level, lib.level, f);
    assert.equal(cli.code, lib.ok ? 0 : 1, f);
  }
});

test("copy gate: an invalid manifest vouches for nothing (C0)", () => {
  const bad = JSON.parse(read("fixtures/invalid-unevidenced-claim.json"));
  const ids = (bad.claims.registry ?? []).map((c) => c.id);
  const r = checkCopy(bad, "Anything at all.", { cite: ids, publish: true });
  assert.equal(r.ok, false);
  assert.deepEqual(r.findings.map((f) => f.id), ["C0"]);
});

test("copy gate: a cited non-live claim with no registered qualifier is blocked (C2)", () => {
  const m = JSON.parse(read("examples/starlight.brand-context.json"));
  const c = m.claims.registry.find((x) => x.state !== "verified_live" && x.qualifier);
  delete c.qualifier;
  const r = checkCopy(m, c.statement, { cite: [c.id] });
  assert.ok(r.findings.some((f) => f.id === "C2" && f.level === "error"), JSON.stringify(r.findings));
});

test("html: inline markup does not split a phrase; blocks still break lines", async () => {
  const { htmlToText } = await import("../bcm.mjs");
  assert.equal(htmlToText("<p>Our <strong>fully</strong> autonomous agents.</p><p>Next&nbsp;line</p>"), "Our fully autonomous agents.\nNext line");
  assert.equal(htmlToText("<p>In today&#x27;s market, fully&#160;autonomous &amp; more</p>"), "In today's market, fully autonomous & more");
});

test("html: a disclosure only in <title> does not count, and a phrase wrapped over source lines is found", async () => {
  const { htmlToText } = await import("../bcm.mjs");
  const page = "<html><head><title>AI-generated</title></head><body><!-- AI-generated --><p>Our fully\n   autonomous agents</p></body></html>";
  const text = htmlToText(page);
  assert.equal(text, "Our fully autonomous agents");
});

test("manifest: duplicate keys are refused, so a second key cannot override a deny", () => {
  assert.throws(() => parseManifestText('{"a":{"publish":"deny","publish":"allow"}}'), /duplicate key "publish"/);
  assert.deepEqual(parseManifestText('{"a":[{"k":1},{"k":2}],"b":"\\"k\\""}'), { a: [{ k: 1 }, { k: 2 }], b: '"k"' });
  const m = read("examples/starlight.brand-context.json");
  assert.deepEqual(parseManifestText(m), JSON.parse(m));
});

test("copy gate: copy for a host the manifest does not list is blocked (C0 via S1)", () => {
  const m = JSON.parse(read("examples/starlight.brand-context.json"));
  const r = checkCopy(m, "Hello.", { origin: "https://wrong.example" });
  assert.equal(r.ok, false);
  assert.equal(r.findings[0].id, "C0");
});

test("S11: required disclosure without a label is an error", () => {
  const m = JSON.parse(read("examples/starlight.brand-context.json"));
  delete m.agentPolicy.disclosure.label;
  const r = checkManifest(m);
  assert.equal(r.ok, false);
  assert.ok(r.findings.some((f) => f.id === "S11"));
});
