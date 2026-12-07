import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const __dirname = resolve(fileURLToPath(import.meta.url), "..");
const SIS_ROOT = resolve(__dirname, "..");

const M1_CATALOG_PATH =
  process.env.M1_CATALOG_PATH ||
  "C:/Users/frank/starlight/worktrees/agentic-ops-product-studio-os/studios/product-studio-os.catalog.json";
const M4B_PROJECTION_PATH =
  process.env.M4B_PROJECTION_PATH ||
  "C:/Users/frank/starlight/worktrees/starlight-command-product-studio/data/product-studio-summary.json";
const WORKER_BASE_URL =
  process.env.PRODUCT_STUDIO_HUB_URL ||
  "https://starlight-commerce-ops.frankxai.workers.dev";

const SANCTUARIES_DESCRIPTOR =
  "breathwork and nervous-system training for people who work with machines";

function readJson(filePath) {
  return JSON.parse(readFileSync(filePath, "utf8"));
}

function parseCsvRfc4180(csvText) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < csvText.length; i += 1) {
    const ch = csvText[i];
    if (inQuotes) {
      if (ch === '"') {
        if (csvText[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\r") {
      if (csvText[i + 1] === "\n") i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else if (ch === "\n") {
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field.length > 0 || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => !(r.length === 1 && r[0] === ""));
}

async function fetchJson(url, init) {
  const response = await fetch(url, {
    ...init,
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  return { status: response.status, headers: response.headers, text, json };
}

describe("Product Studio OS — Cross-System Black-Box E2E Acceptance", () => {
  it("enforces TRUTH.md invariants, 8 studios (4 core, 4 recommended), and 34 products in M1 canonical catalog", () => {
    assert.ok(existsSync(M1_CATALOG_PATH), `Missing M1 catalog at ${M1_CATALOG_PATH}`);
    const m1 = readJson(M1_CATALOG_PATH);

    assert.equal(m1.catalog_id, "starlight-product-studio-os");
    assert.equal(m1.legal_entity?.bv_exists, false);
    assert.equal(m1.legal_entity?.form, "eenmanszaak");
    assert.equal(
      m1.governance?.sanctuaries_literal_descriptor,
      SANCTUARIES_DESCRIPTOR,
    );
    assert.equal(m1.governance?.fail_closed_commerce, true);
    assert.equal(m1.governance?.human_gate_required_for_live_checkout, true);

    assert.equal(m1.studios.length, 8);
    assert.equal(
      m1.studios.filter((s) => s.tier === "core").length,
      4,
    );
    assert.equal(
      m1.studios.filter((s) => s.tier === "recommended").length,
      4,
    );
    assert.equal(m1.products.length, 34);

    const sanctuariesStudio = m1.studios.find(
      (s) => s.id === "sanctuaries-and-human-state",
    );
    assert.ok(sanctuariesStudio, "Missing sanctuaries-and-human-state studio");
    assert.ok(
      sanctuariesStudio.mission.includes(SANCTUARIES_DESCRIPTOR),
      "Sanctuaries studio mission must carry literal descriptor",
    );

    const sanctuariesProduct = m1.products.find(
      (p) => p.id === "starlight-sanctuaries-audio-and-guides",
    );
    assert.ok(sanctuariesProduct, "Missing starlight-sanctuaries-audio-and-guides");
    assert.ok(
      JSON.stringify(sanctuariesProduct).includes(SANCTUARIES_DESCRIPTOR),
      "Sanctuaries product must carry literal descriptor",
    );

    for (const product of m1.products) {
      assert.equal(
        product.offers?.whop_upgrade?.checkout_state,
        "fail_closed_staged",
        `Product ${product.id} must remain fail_closed_staged`,
      );
    }
  });

  it("verifies full parity between M1 catalog, M2 live Cloudflare Worker API, M4b projection, M5 Notion CSV/JSON, and M5 GDrive manifest", async () => {
    const m1 = readJson(M1_CATALOG_PATH);
    assert.ok(existsSync(M4B_PROJECTION_PATH), `Missing M4b projection at ${M4B_PROJECTION_PATH}`);
    const m4b = readJson(M4B_PROJECTION_PATH);

    const notionPayloadPath = join(
      SIS_ROOT,
      "docs/ops/notion-sync/product-studio-os.notion-payload.json",
    );
    const notionCsvPath = join(
      SIS_ROOT,
      "docs/ops/notion-sync/product-studio-os.database.csv",
    );
    const notionReceiptPath = join(
      SIS_ROOT,
      "docs/ops/notion-sync/sync-receipt.json",
    );
    const gdriveManifestPath = join(
      SIS_ROOT,
      "docs/ops/gdrive-sync/product-studio-os.gdrive-manifest.json",
    );

    assert.ok(existsSync(notionPayloadPath));
    assert.ok(existsSync(notionCsvPath));
    assert.ok(existsSync(notionReceiptPath));
    assert.ok(existsSync(gdriveManifestPath));

    const notionPayload = readJson(notionPayloadPath);
    const notionReceipt = readJson(notionReceiptPath);
    const gdriveManifest = readJson(gdriveManifestPath);
    const localCsvRows = parseCsvRfc4180(readFileSync(notionCsvPath, "utf8"));

    // Live M2 Worker endpoints
    const [
      healthRes,
      schemaRes,
      studiosRes,
      productsRes,
      syncStatusRes,
      workerCsvRes,
      workerGdriveRes,
      hubHtmlRes,
    ] = await Promise.all([
      fetchJson(`${WORKER_BASE_URL}/v1/studio-os/health`),
      fetchJson(`${WORKER_BASE_URL}/v1/studio-os/schema`),
      fetchJson(`${WORKER_BASE_URL}/v1/studio-os/studios`),
      fetchJson(`${WORKER_BASE_URL}/v1/studio-os/products`),
      fetchJson(`${WORKER_BASE_URL}/v1/studio-os/sync-status`),
      fetch(`${WORKER_BASE_URL}/v1/studio-os/notion-export?format=csv`, {
        signal: AbortSignal.timeout(15000),
      }),
      fetchJson(`${WORKER_BASE_URL}/v1/studio-os/gdrive-manifest`),
      fetch(`${WORKER_BASE_URL}/studio-os`, {
        signal: AbortSignal.timeout(15000),
      }),
    ]);

    assert.equal(healthRes.status, 200);
    assert.equal(healthRes.json?.ok, true);
    assert.equal(healthRes.json?.studioCount, 8);
    assert.equal(healthRes.json?.productCount, 34);
    assert.equal(healthRes.json?.failClosedCommerce, true);

    assert.equal(schemaRes.status, 200);
    assert.equal(schemaRes.json?.ok, true);
    assert.equal(schemaRes.json?.studioCount, 8);
    assert.equal(schemaRes.json?.productCount, 34);
    assert.equal(schemaRes.json?.authority?.legalEntity?.bv_exists, false);
    assert.equal(
      schemaRes.json?.authority?.sanctuariesLiteralDescriptor,
      SANCTUARIES_DESCRIPTOR,
    );
    assert.equal(
      schemaRes.json?.whopFailClosedSummary?.checkoutState,
      "fail_closed_staged",
    );

    assert.equal(studiosRes.status, 200);
    assert.equal(studiosRes.json?.studios?.length, 8);
    assert.equal(productsRes.status, 200);
    assert.equal(productsRes.json?.products?.length, 34);

    assert.equal(syncStatusRes.status, 200);
    assert.equal(syncStatusRes.json?.expectedCounts?.studios, 8);
    assert.equal(syncStatusRes.json?.expectedCounts?.products, 34);
    assert.equal(
      syncStatusRes.json?.targets?.["worker-catalog"]?.verifiedParity,
      true,
    );

    assert.equal(workerCsvRes.status, 200);
    const workerCsvText = await workerCsvRes.text();
    const workerCsvRows = parseCsvRfc4180(workerCsvText);
    assert.equal(workerCsvRows.length, 35);

    assert.equal(workerGdriveRes.status, 200);
    assert.equal(workerGdriveRes.json?.studioCount, 8);
    assert.equal(workerGdriveRes.json?.productCount, 34);
    assert.equal(workerGdriveRes.json?.studios?.length, 8);

    assert.equal(hubHtmlRes.status, 200);
    const hubHtml = await hubHtmlRes.text();
    assert.match(hubHtml, /Product Studio OS/i);
    assert.match(hubHtml, /<main/i);
    assert.match(hubHtml, /prefers-reduced-motion/i);

    // M4b parity
    assert.equal(m4b.summary?.studio_count, 8);
    assert.equal(m4b.summary?.product_count, 34);
    assert.equal(m4b.summary?.core_studio_count, 4);
    assert.equal(m4b.summary?.recommended_studio_count, 4);
    assert.equal(m4b.summary?.all_whop_fail_closed, true);
    assert.equal(m4b.legal_entity?.bv_exists, false);
    assert.equal(
      m4b.governance?.sanctuaries_literal_descriptor,
      SANCTUARIES_DESCRIPTOR,
    );

    // M5 Notion JSON & CSV parity
    assert.equal(notionReceipt.studioCount, 8);
    assert.equal(notionReceipt.productCount, 34);
    assert.equal(notionReceipt.verifiedParity, true);
    assert.equal(notionPayload.studioCount, 8);
    assert.equal(notionPayload.productCount, 34);
    assert.equal(notionPayload.database?.rows?.length, 34);
    assert.equal(localCsvRows.length, 35);

    // M5 GDrive parity
    assert.equal(gdriveManifest.studioCount, 8);
    assert.equal(gdriveManifest.productCount, 34);
    assert.equal(gdriveManifest.studios?.length, 8);

    // Exact Studio IDs & tiers parity across M1, M2, M4b, M5 GDrive, M2 GDrive
    const m1StudioMap = new Map(m1.studios.map((s) => [s.id, s]));
    const m2StudioMap = new Map(studiosRes.json.studios.map((s) => [s.id, s]));
    const m4bStudioMap = new Map(m4b.studios.map((s) => [s.id, s]));
    const m5GdriveStudioMap = new Map(
      gdriveManifest.studios.map((s) => [s.studioId, s]),
    );
    const m2GdriveStudioMap = new Map(
      workerGdriveRes.json.studios.map((s) => [s.studio_id, s]),
    );

    for (const [id, m1Studio] of m1StudioMap.entries()) {
      const m2Studio = m2StudioMap.get(id);
      const m4bStudio = m4bStudioMap.get(id);
      const m5GdriveStudio = m5GdriveStudioMap.get(id);
      const m2GdriveStudio = m2GdriveStudioMap.get(id);

      assert.ok(m2Studio, `M2 missing studio ${id}`);
      assert.ok(m4bStudio, `M4b missing studio ${id}`);
      assert.ok(m5GdriveStudio, `M5 GDrive manifest missing studio ${id}`);
      assert.ok(m2GdriveStudio, `M2 GDrive manifest missing studio ${id}`);

      assert.equal(m2Studio.name, m1Studio.name);
      assert.equal(m2Studio.tier, m1Studio.tier);
      assert.equal(m4bStudio.name, m1Studio.name);
      assert.equal(m4bStudio.tier, m1Studio.tier);
      assert.equal(m5GdriveStudio.studioName, m1Studio.name);
      assert.equal(m5GdriveStudio.tier, m1Studio.tier);
      assert.equal(m2GdriveStudio.studio_name, m1Studio.name);
      assert.equal(m2GdriveStudio.tier, m1Studio.tier);
    }

    // Exact Product parity across all 34 products
    const m2ProductMap = new Map(productsRes.json.products.map((p) => [p.id, p]));
    const m4bProductMap = new Map(m4b.products.map((p) => [p.id, p]));
    const notionJsonMap = new Map(
      notionPayload.database.rows.map((r) => [r.productId, r]),
    );

    const localCsvHeader = localCsvRows[0];
    const localIdIdx = localCsvHeader.indexOf("Product ID");
    const localNameIdx = localCsvHeader.indexOf("Name");
    const localStudioIdx = localCsvHeader.indexOf("Studio");
    const localPriorityIdx = localCsvHeader.indexOf("Priority");
    const localStageIdx = localCsvHeader.indexOf("Stage");
    const localCsvMap = new Map(
      localCsvRows.slice(1).map((r) => [r[localIdIdx], r]),
    );

    const workerCsvHeader = workerCsvRows[0];
    const workerIdIdx = workerCsvHeader.indexOf("Product ID");
    const workerNameIdx = workerCsvHeader.indexOf("Name");
    const workerPriorityIdx = workerCsvHeader.indexOf("Priority");
    const workerStageIdx = workerCsvHeader.indexOf("Stage");
    const workerCsvMap = new Map(
      workerCsvRows.slice(1).map((r) => [r[workerIdIdx], r]),
    );

    const m5GdriveProductMap = new Map();
    for (const st of gdriveManifest.studios) {
      for (const p of st.products) {
        m5GdriveProductMap.set(p.productId, { ...p, studioId: st.studioId });
      }
    }
    const m2GdriveProductMap = new Map();
    for (const st of workerGdriveRes.json.studios) {
      for (const p of st.products) {
        m2GdriveProductMap.set(p.product_id, { ...p, studioId: st.studio_id });
      }
    }

    assert.equal(m2ProductMap.size, 34);
    assert.equal(m4bProductMap.size, 34);
    assert.equal(notionJsonMap.size, 34);
    assert.equal(localCsvMap.size, 34);
    assert.equal(workerCsvMap.size, 34);
    assert.equal(m5GdriveProductMap.size, 34);
    assert.equal(m2GdriveProductMap.size, 34);

    for (const p of m1.products) {
      const studioName = m1StudioMap.get(p.studio_id)?.name;
      const m2p = m2ProductMap.get(p.id);
      const m4bp = m4bProductMap.get(p.id);
      const njp = notionJsonMap.get(p.id);
      const lcp = localCsvMap.get(p.id);
      const wcp = workerCsvMap.get(p.id);
      const m5gp = m5GdriveProductMap.get(p.id);
      const m2gp = m2GdriveProductMap.get(p.id);

      assert.ok(m2p, `M2 missing product ${p.id}`);
      assert.ok(m4bp, `M4b missing product ${p.id}`);
      assert.ok(njp, `M5 Notion JSON missing product ${p.id}`);
      assert.ok(lcp, `M5 Notion CSV missing product ${p.id}`);
      assert.ok(wcp, `M2 Notion CSV missing product ${p.id}`);
      assert.ok(m5gp, `M5 GDrive manifest missing product ${p.id}`);
      assert.ok(m2gp, `M2 GDrive manifest missing product ${p.id}`);

      assert.equal(m2p.name, p.name);
      assert.equal(m2p.studio_id, p.studio_id);
      assert.equal(m2p.brand_id, p.brand_id);
      assert.equal(m2p.priority, p.priority);
      assert.equal(m2p.stage, p.stage);
      assert.equal(m2p.waitlist_url, p.waitlist_url);
      assert.equal(m2p.production_url ?? null, p.production_url ?? null);
      assert.equal(m2p.offers?.whop_upgrade?.checkout_state, "fail_closed_staged");

      assert.equal(m4bp.name, p.name);
      assert.equal(m4bp.studio_id, p.studio_id);
      assert.equal(m4bp.brand_id, p.brand_id);
      assert.equal(m4bp.priority, p.priority);
      assert.equal(m4bp.stage, p.stage);

      assert.equal(njp.properties.Studio.select.name, studioName);
      assert.equal(njp.properties.Priority.select.name, p.priority);
      assert.equal(njp.properties.Stage.select.name, p.stage);

      assert.equal(lcp[localNameIdx], p.name);
      assert.equal(lcp[localStudioIdx], studioName);
      assert.equal(lcp[localPriorityIdx], p.priority);
      assert.equal(lcp[localStageIdx], p.stage);

      assert.equal(wcp[workerNameIdx], p.name);
      assert.equal(wcp[workerPriorityIdx], p.priority);
      assert.equal(wcp[workerStageIdx], p.stage);

      assert.equal(m5gp.name, p.name);
      assert.equal(m5gp.studioId, p.studio_id);
      assert.equal(m5gp.priority, p.priority);
      assert.equal(m5gp.stage, p.stage);

      assert.equal(m2gp.name, p.name);
      assert.equal(m2gp.studioId, p.studio_id);
      assert.equal(m2gp.priority, p.priority);
      assert.equal(m2gp.stage, p.stage);
    }
  });

  it("enforces fail-closed 401 on unauthenticated live Worker POST /v1/studio-os/contributions and /sync-status", async () => {
    const contribRes = await fetchJson(
      `${WORKER_BASE_URL}/v1/studio-os/contributions`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          productId: "product_creator_launch_os",
          authorAgent: "starlight-qa",
          authorHarness: "node-test",
          kind: "sync_note",
          summary: "Gate 1 unauthenticated write rejection check",
          payload: { probe: true },
        }),
      },
    );
    assert.equal(contribRes.status, 401);
    assert.equal(contribRes.json?.ok, false);

    const syncRes = await fetchJson(
      `${WORKER_BASE_URL}/v1/studio-os/sync-status`,
      {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          target: "worker-catalog",
          mode: "PROBE",
          studioCount: 8,
          productCount: 34,
          verifiedParity: true,
        }),
      },
    );
    assert.equal(syncRes.status, 401);
    assert.equal(syncRes.json?.ok, false);
  });

  it("verifies Visual QA receipts show Round 1 -> Round 2 PASS >= 26/30 and live /studio-os PASS >= 26/30", () => {
    const deliverableReceiptPath = join(
      SIS_ROOT,
      "docs/ops/visual-qa/studio-deliverable-qa-receipt.json",
    );
    const hubReceiptPath = join(
      SIS_ROOT,
      "docs/ops/visual-qa/product-studio-hub-qa-receipt.json",
    );

    assert.ok(existsSync(deliverableReceiptPath), "Missing studio-deliverable-qa-receipt.json");
    assert.ok(existsSync(hubReceiptPath), "Missing product-studio-hub-qa-receipt.json");

    const deliverable = readJson(deliverableReceiptPath);
    assert.equal(deliverable.rounds?.length, 2);
    assert.ok(deliverable.rounds[0].totalScore < 26, "Round 1 must be < 26");
    assert.notEqual(deliverable.rounds[0].verdict, "PASS");
    assert.ok(deliverable.rounds[1].totalScore >= 26, "Round 2 must be >= 26");
    assert.equal(deliverable.rounds[1].verdict, "PASS");
    assert.equal(deliverable.finalVerdict, "PASS");
    assert.ok(deliverable.finalScore >= 26);
    assert.equal(deliverable.passedThreshold, true);

    assert.ok(
      existsSync(join(SIS_ROOT, "docs/ops/visual-qa/studio-deliverable-round1-desktop.png")),
    );
    assert.ok(
      existsSync(join(SIS_ROOT, "docs/ops/visual-qa/studio-deliverable-round2-desktop.png")),
    );

    const hub = readJson(hubReceiptPath);
    assert.equal(hub.target, `${WORKER_BASE_URL}/studio-os`);
    assert.equal(hub.verdict, "PASS");
    assert.ok(hub.totalScore >= 26, `Expected live /studio-os score >= 26, got ${hub.totalScore}`);
    assert.equal(hub.blockers?.length, 0);
    assert.ok(
      existsSync(join(SIS_ROOT, "docs/ops/visual-qa/product-studio-hub-desktop.png")),
    );
    assert.ok(
      existsSync(join(SIS_ROOT, "docs/ops/visual-qa/product-studio-hub-mobile.png")),
    );
  });

  it("verifies PR & worktree resolution plan/JSON, all 4 KBs, 4 specialist cards, and 7 executive mandates exist", () => {
    const prMdPath = join(
      SIS_ROOT,
      "docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.md",
    );
    const prJsonPath = join(
      SIS_ROOT,
      "docs/ops/PR-AND-WORKTREE-RESOLUTION-2026-12-07.json",
    );
    assert.ok(existsSync(prMdPath), "Missing PR-AND-WORKTREE-RESOLUTION-2026-12-07.md");
    assert.ok(existsSync(prJsonPath), "Missing PR-AND-WORKTREE-RESOLUTION-2026-12-07.json");
    const prJson = readJson(prJsonPath);
    assert.ok(prJson.summary?.reposScanned >= 1);
    assert.ok(Array.isArray(prJson.repositories) && prJson.repositories.length >= 1);

    const kbFiles = [
      "00-EXECUTIVE-LEADERSHIP-CHARTER.md",
      "01-STUDIO-PLAYBOOKS-AND-DELIVERABLES.md",
      "02-FUNNELS-WHOP-POLAR-AND-CLTV.md",
      "03-TECHNICAL-INTEGRATION-MAP.md",
    ];
    for (const kb of kbFiles) {
      const kbPath = join(SIS_ROOT, "docs/product-studio/kb", kb);
      assert.ok(existsSync(kbPath), `Missing KB file ${kb}`);
      assert.ok(readFileSync(kbPath, "utf8").trim().length > 200);
    }

    const specialists = [
      "starlight-chief-designer.md",
      "starlight-principal-engineer.md",
      "starlight-ai-engineer.md",
      "starlight-whop-commerce.md",
    ];
    for (const agentFile of specialists) {
      const agentPath = join(SIS_ROOT, "agents", agentFile);
      assert.ok(existsSync(agentPath), `Missing specialist agent card ${agentFile}`);
    }

    const executives = [
      "starlight-ceo.md",
      "starlight-cto.md",
      "starlight-cmo.md",
      "starlight-cfo.md",
      "starlight-caio.md",
      "starlight-coo.md",
      "starlight-chief-of-staff.md",
    ];
    for (const execFile of executives) {
      const execPath = join(SIS_ROOT, "agents/executive", execFile);
      assert.ok(existsSync(execPath), `Missing executive agent card ${execFile}`);
      const content = readFileSync(execPath, "utf8");
      assert.match(
        content,
        /## Product Studio OS Mandate/,
        `${execFile} missing Product Studio OS Mandate section`,
      );
    }
  });
});
