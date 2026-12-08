import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { loadCatalogFile } from "../tools/product-studio/notion-product-studio-sync.mjs";

const __dirname = resolve(fileURLToPath(import.meta.url), "..");
const SIS_ROOT = resolve(__dirname, "..");

const M1_PROPOSAL_PATH =
  process.env.M1_CATALOG_PATH ||
  "C:/Users/frank/starlight/worktrees/agentic-ops-product-studio-os/studios/product-studio-os.proposal.yaml";
const SANCTUARIES_DESCRIPTOR =
  "breathwork and nervous-system training for people who work with machines";

describe("Product Studio OS — Reconciled SIS & Sync Acceptance", () => {
  it("enforces TRUTH.md invariants, non-authoritative proposal posture, and zero Gumroad channels", () => {
    assert.ok(existsSync(M1_PROPOSAL_PATH), `Missing proposal at ${M1_PROPOSAL_PATH}`);
    const m1 = loadCatalogFile(M1_PROPOSAL_PATH);

    assert.equal(m1.catalog_id, "starlight-product-studio-os");
    assert.equal(m1.proposal_only, true);
    assert.equal(m1.authoritative, false);
    assert.equal(m1.legal_entity?.bv_exists, false);
    assert.equal(m1.legal_entity?.form, "eenmanszaak");
    assert.equal(
      m1.governance?.sanctuaries_literal_descriptor,
      SANCTUARIES_DESCRIPTOR,
    );
    assert.equal(m1.studios.length, 8);
    assert.equal(m1.products.length, 34);

    for (const p of m1.products) {
      assert.equal(p.offers?.whop_upgrade?.checkout_state, "fail_closed_staged");
      assert.equal((p.offers?.channels || []).includes("channel_gumroad"), false);
      assert.ok(
        p.waitlist_url === "not_yet_available" || p.waitlist_url.startsWith("https://"),
        `Invalid waitlist_url for ${p.id}`,
      );
    }
  });

  it("verifies duplicate SIS artifacts are retired and sync outputs stay aligned", () => {
    assert.equal(existsSync(join(SIS_ROOT, "skills/foundry/product-studio-operations/SKILL.md")), false);
    assert.equal(existsSync(join(SIS_ROOT, "skills/foundry/visual-qa-iteration-loop/SKILL.md")), false);
    assert.equal(existsSync(join(SIS_ROOT, "agents/starlight-chief-designer.md")), false);
    assert.equal(existsSync(join(SIS_ROOT, "agents/starlight-principal-engineer.md")), false);
    assert.equal(existsSync(join(SIS_ROOT, "agents/starlight-ai-engineer.md")), false);
    assert.equal(existsSync(join(SIS_ROOT, "docs/product-studio/kb/00-EXECUTIVE-LEADERSHIP-CHARTER.md")), false);
    assert.equal(existsSync(join(SIS_ROOT, "tools/product-studio/visual-qa-loop.mjs")), false);

    assert.ok(existsSync(join(SIS_ROOT, "agents/starlight-whop-commerce.md")));
    assert.ok(existsSync(join(SIS_ROOT, "docs/ops/visual-qa/README.md")));
    assert.ok(existsSync(join(SIS_ROOT, "docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.md")));
    assert.ok(existsSync(join(SIS_ROOT, "docs/ops/notion-sync/sync-receipt.json")));
    assert.ok(existsSync(join(SIS_ROOT, "docs/ops/gdrive-sync/sync-receipt.json")));

    const notionReceipt = JSON.parse(
      readFileSync(join(SIS_ROOT, "docs/ops/notion-sync/sync-receipt.json"), "utf8"),
    );
    const gdriveReceipt = JSON.parse(
      readFileSync(join(SIS_ROOT, "docs/ops/gdrive-sync/sync-receipt.json"), "utf8"),
    );
    assert.equal(notionReceipt.studioCount, 8);
    assert.equal(notionReceipt.productCount, 34);
    assert.equal(notionReceipt.verifiedParity, true);
    assert.equal(gdriveReceipt.studioCount, 8);
    assert.equal(gdriveReceipt.productCount, 34);
    assert.equal(gdriveReceipt.verifiedLocalManifest, true);

    for (const execFile of [
      "starlight-ceo.md",
      "starlight-cto.md",
      "starlight-cmo.md",
      "starlight-cfo.md",
      "starlight-caio.md",
      "starlight-coo.md",
      "starlight-chief-of-staff.md",
    ]) {
      const text = readFileSync(join(SIS_ROOT, "agents/executive", execFile), "utf8");
      assert.match(text, /## Product Studio OS Mandate/);
      assert.doesNotMatch(text, /product-studio-os\.catalog\./);
    }
  });
});
