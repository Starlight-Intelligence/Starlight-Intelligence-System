import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { checkManifest, parseManifestText } from "../lib/bcm.mjs";
import { BRAND_FILES, MAX_CONTEXT_BYTES, compileHarnessContext } from "../compile-harness-context.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const uniqueBrands = ["sis", "academy", "frankx", "arcanea", "gencreator", "agentic-income"];
const tasks = ["offer-page", "manifesto", "lesson", "facilitator", "ui", "outreach"];
const PRIVATE_COMMERCIAL_RE = /Polar denied|awaits founder approval|awaiting founder approval|release-gate|release gate PASS|fail-closed|EUR 1 test|BV\/MSA\/DPA|FernUSG|Apache-2\.0 public release checklist/i;

test("all 6 brand manifests pass BCM v0.1 validation at L2-governed with zero local paths or private commercial disclosures", () => {
  for (const b of uniqueBrands) {
    const raw = fs.readFileSync(path.join(root, BRAND_FILES[b]), "utf8");
    assert.doesNotMatch(raw, /C:[/\\]Users[/\\]frank/i, `${b} leaks local path`);
    assert.doesNotMatch(raw, PRIVATE_COMMERCIAL_RE, `${b} leaks private commercial/internal readiness status`);
    const parsed = parseManifestText(raw);
    const res = checkManifest(parsed);
    assert.deepEqual(res.schemaErrors, [], `${b} schema errors`);
    assert.equal(res.ok, true, `${b} findings: ${JSON.stringify(res.findings)}`);
    assert.ok(res.level === "L2-governed" || res.level === "L3-verifiable", `${b} level=${res.level}`);
  }
});

test("all 36 brand x task context packs fit strictly under 8,500 B (~2,125 tokens) and preserve claim evidence/asOf", () => {
  for (const b of uniqueBrands) {
    for (const t of tasks) {
      const { packet, bytes, estimatedTokens } = compileHarnessContext({ brand: b, task: t, harness: "codex" });
      assert.ok(bytes <= MAX_CONTEXT_BYTES, `${b}/${t} too large: ${bytes} B`);
      assert.ok(estimatedTokens < 2500, `${b}/${t} exceeds token target: ${estimatedTokens}`);
      assert.equal(packet.actions.impersonate, "deny");
      assert.ok(packet.explicitAiRule.length > 10);
      assert.ok(packet.methods.length >= 2);
      for (const claim of packet.claims) {
        assert.ok(Array.isArray(claim.evidence), `${b}/${t}/${claim.id} missing evidence array`);
        assert.ok("asOf" in claim, `${b}/${t}/${claim.id} missing asOf field`);
      }
    }
  }
  const { packet } = compileHarnessContext({ brand: "sis", task: "offer-page", harness: "claude" });
  const sip = packet.claims.find((c) => c.id === "sip-open-protocol");
  assert.ok(sip?.evidence?.length >= 1, "sip-open-protocol should preserve evidence URL");
  assert.equal(sip?.asOf, "2026-12-13T00:00:00Z");
});

test("compiler rejects duplicate keys overriding deny with allow and rejects unevidenced verified_live claims", () => {
  const baseRaw = fs.readFileSync(path.join(root, BRAND_FILES.sis), "utf8");
  const dupRaw = baseRaw.replace('"transact": "deny"', '"transact": "deny", "transact": "allow"');
  assert.notEqual(dupRaw, baseRaw, "replacement must inject duplicate key");
  assert.throws(
    () => compileHarnessContext({ brand: "sis", task: "offer-page", manifestText: dupRaw }),
    /duplicate key "transact"/i
  );

  const badObj = parseManifestText(baseRaw);
  badObj.claims.registry.push({
    id: "unsupported-live-claim",
    statement: "Unsupported live capability.",
    state: "verified_live",
  });
  assert.throws(
    () => compileHarnessContext({ brand: "sis", task: "offer-page", manifestText: JSON.stringify(badObj) }),
    /INVALID_BCM_MANIFEST/
  );
});

test("starlight manifest separates 5-tool tested preview from broader guidance and pins reachable skill URLs", () => {
  const { packet } = compileHarnessContext({ brand: "sis", task: "offer-page", harness: "claude" });
  assert.equal(packet.claims.find((c) => c.id === "starlight-kernel-private"), undefined);
  assert.equal(packet.claims.find((c) => c.id === "visionaries-cultural-identity"), undefined);
  const waitlist = packet.claims.find((c) => c.id === "commercial-offers-waitlist");
  assert.equal(waitlist?.state, "verified_live");
  assert.match(packet.promise, /Claude Code, Cursor, Codex, Gemini CLI, and OpenCode in preview/i);

  const raw = JSON.parse(fs.readFileSync(path.join(root, BRAND_FILES.sis), "utf8"));
  for (const s of raw.capabilities.skills) {
    assert.match(s.href, /\/tree\/0b56b72dac200c32a8b4321df5f6b06a5b1d3194\/agentic-web\/skills\//);
  }
});
