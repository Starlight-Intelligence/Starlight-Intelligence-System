#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, "../..");

const CANONICAL_PROPOSAL_PATH =
  "C:/Users/frank/starlight/repos/agentic-ops/studios/product-studio-os.proposal.yaml";
const WORKTREE_PROPOSAL_PATH =
  "C:/Users/frank/starlight/worktrees/agentic-ops-product-studio-os/studios/product-studio-os.proposal.yaml";

export const DEFAULT_CATALOG_PATH =
  process.env.PRODUCT_STUDIO_CATALOG_PATH ||
  (existsSync(CANONICAL_PROPOSAL_PATH) ? CANONICAL_PROPOSAL_PATH : WORKTREE_PROPOSAL_PATH);

export function loadCatalogFile(catalogPath) {
  const raw = readFileSync(catalogPath, "utf8");
  const trimmed = raw.trimStart();
  if (trimmed.startsWith("{")) {
    return JSON.parse(raw);
  }
  const py = spawnSync(
    "python",
    ["-c", "import sys, json, yaml; print(json.dumps(yaml.safe_load(sys.stdin.read())))"],
    { input: raw, encoding: "utf8", windowsHide: true, maxBuffer: 16 * 1024 * 1024 },
  );
  if (py.status !== 0) {
    throw new Error(`Failed to parse YAML catalog ${catalogPath}: ${py.stderr || py.error?.message}`);
  }
  return JSON.parse(py.stdout);
}
export const DEFAULT_SCHEMA_PATH = join(__dirname, "notion-product-studio-schema.json");
export const DEFAULT_OUT_DIR = join(REPO_ROOT, "docs", "ops", "notion-sync");

export const CSV_COLUMNS = [
  "Product ID",
  "Name",
  "Studio",
  "Brand",
  "Priority",
  "Stage",
  "Target Users",
  "Production URL",
  "Waitlist URL",
  "Output Formats",
  "Success Criteria",
  "Offer & Shop Rails",
  "Price Hypothesis",
  "Executive Owner",
  "Studio Lead Agent",
  "Engineering & QA Layer",
  "Gate Status",
  "Last Synced",
];

function parseArgs(argv) {
  const args = {
    catalog: DEFAULT_CATALOG_PATH,
    schema: DEFAULT_SCHEMA_PATH,
    out: DEFAULT_OUT_DIR,
    dryRun: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--catalog" && argv[i + 1]) {
      args.catalog = argv[++i];
    } else if (token === "--schema" && argv[i + 1]) {
      args.schema = argv[++i];
    } else if (token === "--out" && argv[i + 1]) {
      args.out = argv[++i];
    } else if (token === "--dry-run") {
      args.dryRun = true;
    }
  }
  return args;
}

function truncateText(text, max = 1900) {
  const s = String(text ?? "");
  return s.length <= max ? s : `${s.slice(0, max - 3)}...`;
}

function richTextValue(text) {
  return [{ type: "text", text: { content: truncateText(text, 1900) } }];
}

export function csvEscape(value) {
  const s = value === null || value === undefined ? "" : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function parseCsvRows(csvText) {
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
    } else if (ch === '"') {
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
  return rows;
}

function studioLookupMap(catalog) {
  const map = new Map();
  for (const s of catalog.studios || []) {
    map.set(s.id, s);
  }
  return map;
}

function formatOfferRails(product) {
  const offers = product.offers || {};
  const channels = (offers.channels || []).join(", ");
  const posture = offers.pricing_posture || "waitlist_price_discovery";
  const whopTier = offers.whop_upgrade?.whop_tier_name || "Unstaged";
  const whopState = offers.whop_upgrade?.checkout_state || "fail_closed_staged";
  return `${posture} | channels: ${channels} | whop: ${whopTier} (${whopState})`;
}

function formatEngineeringQaLayer(product) {
  const layers = product.agent_layers || {};
  const eng = (layers.engineering || []).join(", ");
  const qa = (layers.qa_and_critic || []).join(", ");
  const commerce = (layers.commerce || []).join(", ");
  return `Eng: [${eng}] | QA: [${qa}] | Commerce: [${commerce}]`;
}

export function productToFlatRecord(product, studioMap, syncedDate) {
  const studio = studioMap.get(product.studio_id);
  const studioName = studio?.name || product.studio_id;
  const formats = (product.output_formats || []).map((f) => f.format);
  const uniqueFormats = [...new Set(formats)];
  const layers = product.agent_layers || {};
  const execOwner = (layers.executive || [])[0] || studio?.lead_agents?.executive_owner || "starlight-ceo";
  const studioLead = (layers.studio || [])[0] || studio?.lead_agents?.studio_director || "template-studio";
  const priceHypothesis =
    typeof product.offers?.price_hypothesis_eur === "number" ? product.offers.price_hypothesis_eur : null;

  return {
    "Product ID": product.id,
    Name: product.name,
    Studio: studioName,
    Brand: product.brand_id,
    Priority: product.priority,
    Stage: product.stage,
    "Target Users": product.target_users,
    "Production URL": product.production_url || "",
    "Waitlist URL": product.waitlist_url || "",
    "Output Formats": uniqueFormats.join(", "),
    "Success Criteria": (product.success_criteria || []).join(" | "),
    "Offer & Shop Rails": formatOfferRails(product),
    "Price Hypothesis": priceHypothesis === null ? "" : String(priceHypothesis),
    "Executive Owner": execOwner,
    "Studio Lead Agent": studioLead,
    "Engineering & QA Layer": formatEngineeringQaLayer(product),
    "Gate Status": product.gate_status || "NOT_RUN",
    "Last Synced": syncedDate,
    _meta: {
      uniqueFormats,
      priceHypothesis,
    },
  };
}

export function productToNotionProperties(flatRecord) {
  const props = {
    Name: { title: richTextValue(flatRecord.Name) },
    "Product ID": { rich_text: richTextValue(flatRecord["Product ID"]) },
    Studio: { select: { name: flatRecord.Studio } },
    Brand: { select: { name: flatRecord.Brand } },
    Priority: { select: { name: flatRecord.Priority } },
    Stage: { select: { name: flatRecord.Stage } },
    "Target Users": { rich_text: richTextValue(flatRecord["Target Users"]) },
    "Production URL": {
      url: /^https?:\/\//.test(flatRecord["Production URL"] || "") ? flatRecord["Production URL"] : null,
    },
    "Waitlist URL": {
      url: /^https?:\/\//.test(flatRecord["Waitlist URL"] || "") ? flatRecord["Waitlist URL"] : null,
    },
    "Output Formats": {
      multi_select: flatRecord._meta.uniqueFormats.map((name) => ({ name })),
    },
    "Success Criteria": { rich_text: richTextValue(flatRecord["Success Criteria"]) },
    "Offer & Shop Rails": { rich_text: richTextValue(flatRecord["Offer & Shop Rails"]) },
    "Price Hypothesis": { number: flatRecord._meta.priceHypothesis },
    "Executive Owner": { select: { name: flatRecord["Executive Owner"] } },
    "Studio Lead Agent": { select: { name: flatRecord["Studio Lead Agent"] } },
    "Engineering & QA Layer": { rich_text: richTextValue(flatRecord["Engineering & QA Layer"]) },
    "Gate Status": { select: { name: flatRecord["Gate Status"] } },
    "Last Synced": { date: { start: flatRecord["Last Synced"].slice(0, 10) } },
  };
  return props;
}

export function buildDatabaseCsv(catalog, syncedDate) {
  const studioMap = studioLookupMap(catalog);
  const lines = [CSV_COLUMNS.map(csvEscape).join(",")];
  for (const product of catalog.products || []) {
    const rec = productToFlatRecord(product, studioMap, syncedDate);
    lines.push(CSV_COLUMNS.map((col) => csvEscape(rec[col])).join(","));
  }
  return `${lines.join("\r\n")}\r\n`;
}

function computeBreakdowns(catalog) {
  const byPriority = {};
  const byStage = {};
  const byStudio = {};
  const byGate = {};
  for (const p of catalog.products || []) {
    byPriority[p.priority] = (byPriority[p.priority] || 0) + 1;
    byStage[p.stage] = (byStage[p.stage] || 0) + 1;
    byStudio[p.studio_id] = (byStudio[p.studio_id] || 0) + 1;
    byGate[p.gate_status] = (byGate[p.gate_status] || 0) + 1;
  }
  return { byPriority, byStage, byStudio, byGate };
}

export function buildPageMarkdown(catalog, syncedDate) {
  const studios = catalog.studios || [];
  const products = catalog.products || [];
  const studioMap = studioLookupMap(catalog);
  const { byPriority, byStage, byGate } = computeBreakdowns(catalog);
  const legal = catalog.legal_entity || {};
  const gov = catalog.governance || {};

  const lines = [
    "# Starlight Product Studio OS — Executive & Delivery Command",
    "",
    `> **Catalog ID:** \`${catalog.catalog_id}\` · **Schema:** \`${catalog.schema_version}\` · **Synced:** \`${syncedDate}\``,
    `> **Authority:** \`${gov.registry_authority || "frankxai/agentic-ops/registry"}\` & \`${gov.truth_authority || "C:/Users/frank/starlight/TRUTH.md"}\``,
    "",
    "## 1. Executive Overview",
    "",
    `- **Legal Entity:** ${legal.name || "Starlight Intelligence"} (${legal.form || "eenmanszaak"}; \`bv_exists: ${Boolean(legal.bv_exists)}\`)`,
    `- **Registered Trade Names:** ${(legal.trade_names || []).join(", ")}`,
    `- **Studios:** ${studios.length} (${studios.filter((s) => s.tier === "core").length} core + ${studios.filter((s) => s.tier === "recommended").length} recommended)`,
    `- **Products in Catalog:** ${products.length}`,
    `- **Commerce Posture:** Fail-closed (\`fail_closed_commerce: ${Boolean(gov.fail_closed_commerce)}\`, \`human_gate_required_for_live_checkout: ${Boolean(gov.human_gate_required_for_live_checkout)}\`). Pre-launch surfaces operate as waitlists capturing \`email\`, \`priceBand\`, \`role\`, and \`reason\`.`,
    `- **Sanctuaries Canon Rule:** Every Sanctuaries surface carries the exact descriptor *"${gov.sanctuaries_literal_descriptor || "breathwork and nervous-system training for people who work with machines"}"* and makes zero venue-booking claims.`,
    "",
    "## 2. 8 Studios Matrix",
    "",
    "| # | Studio ID | Name | Tier | Canonical Studios | Products | Formats | Drive Folder |",
    "|---|---|---|---|---|---|---|---|",
  ];

  studios.forEach((s, idx) => {
    const count = products.filter((p) => p.studio_id === s.id).length;
    lines.push(
      `| ${idx + 1} | \`${s.id}\` | ${s.name} | ${s.tier} | ${(s.canonical_studio_ids || []).join(", ")} | ${count} | ${(s.default_output_formats || []).join(", ")} | \`${s.gdrive_folder}\` |`,
    );
  });

  lines.push(
    "",
    `## 3. All ${products.length} Products in Development`,
    "",
    "| Product ID | Name | Studio | Brand | Priority | Stage | Formats | Production / Waitlist URL | Gate |",
    "|---|---|---|---|---|---|---|---|---|",
  );

  for (const p of products) {
    const studioName = studioMap.get(p.studio_id)?.name || p.studio_id;
    const formats = [...new Set((p.output_formats || []).map((f) => f.format))].join(", ");
    const urlLabel = p.production_url ? `Live: ${p.production_url}` : `Waitlist: ${p.waitlist_url}`;
    lines.push(
      `| \`${p.id}\` | ${p.name} | ${studioName} | \`${p.brand_id}\` | ${p.priority} | ${p.stage} | ${formats} | ${urlLabel} | ${p.gate_status} |`,
    );
  }

  lines.push(
    "",
    "## 4. Priorities & Stages Breakdown",
    "",
    "### Priorities",
    ...Object.entries(byPriority).map(([k, v]) => `- **${k}:** ${v} products`),
    "",
    "### Stages",
    ...Object.entries(byStage).map(([k, v]) => `- **${k}:** ${v} products`),
    "",
    "### Visual QA & Release Gates",
    ...Object.entries(byGate).map(([k, v]) => `- **${k}:** ${v} products (rubric ship threshold: 26/30)`),
    "",
    "## 5. Agent & System Layer Ownership Matrix",
    "",
    "| Studio | Executive Owner | Studio Director | Engineering Lead | Design Lead | QA Verifier |",
    "|---|---|---|---|---|---|",
  );

  for (const s of studios) {
    const la = s.lead_agents || {};
    lines.push(
      `| ${s.name} | \`${la.executive_owner}\` | \`${la.studio_director}\` | \`${la.engineering_lead}\` | \`${la.design_lead}\` | \`${la.qa_verifier}\` |`,
    );
  }

  const whopProducts = products.filter((p) => p.offers?.channels?.includes("whop_staged"));
  const livePricingCount = products.filter((p) => p.offers?.pricing_posture === "live_polar").length;
  lines.push(
    "",
    "## 6. Funnel & Whop Uplevel Summary",
    "",
    "- **Value Ladder:** Free OSS Kernel / Entry Gift -> Waitlist (`email`, `priceBand`, `role`, `reason`) -> DIY Kit / Playbook (EUR 27-199 hypothesis) -> All-Access Pass (EUR 349 hypothesis) -> Isolated Tenant (application only).",
    `- **Whop Staged Storefronts:** ${whopProducts.length}/${products.length} products carry a \`whop_upgrade\` pass definition with embedded quickstart modules, order bumps, and async community rooms (\`checkout_state: fail_closed_staged\`).`,
    `- **Live Checkout Status:** ${livePricingCount} products live on checkout rails (all commercial tiers remain fail-closed until Gate G5 buyer demand evidence and explicit Frank authorization).`,
    "- **Support Boundary:** DIY self-service onboarding + automatic 30-day no-questions refund (zero 1:1 support queue).",
    "",
    "**Built on SIP** — Starlight Product Studio OS Notion Sync Projection",
  );

  return `${lines.join("\n")}\n`;
}

function heading2Block(text) {
  return {
    object: "block",
    type: "heading_2",
    heading_2: { rich_text: richTextValue(text) },
  };
}

function paragraphBlock(text) {
  return {
    object: "block",
    type: "paragraph",
    paragraph: { rich_text: richTextValue(text) },
  };
}

function bulletBlock(text) {
  return {
    object: "block",
    type: "bulleted_list_item",
    bulleted_list_item: { rich_text: richTextValue(text) },
  };
}

export function buildNotionPageBlocks(catalog, syncedDate) {
  const studios = catalog.studios || [];
  const products = catalog.products || [];
  const { byPriority, byStage } = computeBreakdowns(catalog);
  const blocks = [];

  // 1. Executive Overview
  blocks.push(heading2Block("Executive Overview"));
  blocks.push(
    paragraphBlock(
      `Catalog ${catalog.catalog_id} (schema ${catalog.schema_version}, synced ${syncedDate}). Legal entity: ${catalog.legal_entity?.name || "Starlight Intelligence"} (${catalog.legal_entity?.form || "eenmanszaak"}, no BV). Studios: ${studios.length}. Products: ${products.length}. Commerce posture: fail-closed until Gate G5.`,
    ),
  );

  // 2. 8 Studios Matrix
  blocks.push(heading2Block("8 Studios Matrix"));
  for (const s of studios) {
    const count = products.filter((p) => p.studio_id === s.id).length;
    blocks.push(
      bulletBlock(
        `${s.name} [${s.tier}] (${s.id}) — ${count} products | formats: ${(s.default_output_formats || []).join(", ")} | Drive: ${s.gdrive_folder}`,
      ),
    );
  }

  // 3. All 34 Products in Development
  blocks.push(heading2Block(`All ${products.length} Products in Development`));
  for (const p of products) {
    const formats = [...new Set((p.output_formats || []).map((f) => f.format))].join(", ");
    const targetUrl = p.production_url || p.waitlist_url;
    blocks.push(
      bulletBlock(
        `${p.id} | ${p.name} | ${p.studio_id} | ${p.priority} | ${p.stage} | formats: ${formats} | url: ${targetUrl}`,
      ),
    );
  }

  // 4. Priorities / Stages
  blocks.push(heading2Block("Priorities & Stages"));
  blocks.push(
    paragraphBlock(
      `Priorities: ${Object.entries(byPriority).map(([k, v]) => `${k}=${v}`).join(", ")}. Stages: ${Object.entries(byStage).map(([k, v]) => `${k}=${v}`).join(", ")}.`,
    ),
  );

  // 5. Agent & System Layer Ownership Matrix
  blocks.push(heading2Block("Agent & System Layer Ownership Matrix"));
  for (const s of studios) {
    const la = s.lead_agents || {};
    blocks.push(
      bulletBlock(
        `${s.id}: exec=${la.executive_owner}, studio=${la.studio_director}, eng=${la.engineering_lead}, design=${la.design_lead}, qa=${la.qa_verifier}`,
      ),
    );
  }

  // 6. Funnel / Whop Uplevel Summary
  blocks.push(heading2Block("Funnel & Whop Uplevel Summary"));
  const whopCount = products.filter((p) => p.offers?.channels?.includes("whop_staged")).length;
  blocks.push(
    paragraphBlock(
      `Ladder: Free Entry Gift -> Waitlist (email, priceBand, role, reason) -> DIY Kit (EUR 27-199 hypothesis) -> All-Access (EUR 349 hypothesis) -> Isolated Tenant. Whop staged passes configured for ${whopCount}/${products.length} products (fail-closed until G5).`,
    ),
  );

  return blocks;
}

export function buildNotionPayload(catalog, schema, syncedDate) {
  const studioMap = studioLookupMap(catalog);
  const databaseRows = (catalog.products || []).map((p) => {
    const flat = productToFlatRecord(p, studioMap, syncedDate);
    return {
      productId: p.id,
      properties: productToNotionProperties(flat),
    };
  });

  const pageBlocks = buildNotionPageBlocks(catalog, syncedDate);

  return {
    schemaVersion: schema.schemaVersion || "1.0.0",
    catalogId: catalog.catalog_id,
    syncedAt: syncedDate,
    studioCount: (catalog.studios || []).length,
    productCount: (catalog.products || []).length,
    database: {
      title: schema.database?.title,
      idProperty: schema.database?.idProperty || "Product ID",
      properties: schema.database?.properties || {},
      rows: databaseRows,
    },
    page: {
      title: schema.page?.title,
      sections: schema.page?.sections || [],
      blocks: pageBlocks,
    },
  };
}

async function notionFetch(path, apiKey, method = "GET", body = null) {
  const res = await fetch(`https://api.notion.com/v1${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Notion-Version": "2022-06-28",
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`Notion API ${method} ${path} failed (${res.status}): ${JSON.stringify(json)}`);
  }
  return json;
}

async function queryAllNotionRows(dbId, apiKey) {
  const existing = new Map();
  let cursor = undefined;
  do {
    const payload = cursor ? { start_cursor: cursor, page_size: 100 } : { page_size: 100 };
    const data = await notionFetch(`/databases/${dbId}/query`, apiKey, "POST", payload);
    for (const page of data.results || []) {
      const pidParts = page.properties?.["Product ID"]?.rich_text || [];
      const pid = pidParts.map((t) => t.plain_text || t.text?.content || "").join("").trim();
      if (pid) {
        existing.set(pid, page);
      }
    }
    cursor = data.has_more ? data.next_cursor : undefined;
  } while (cursor);
  return existing;
}

async function syncLiveNotion(payload, apiKey, dbId, pageId) {
  const existing = await queryAllNotionRows(dbId, apiKey);
  let created = 0;
  let updated = 0;
  for (const row of payload.database.rows) {
    const match = existing.get(row.productId);
    if (match) {
      await notionFetch(`/pages/${match.id}`, apiKey, "PATCH", { properties: row.properties });
      updated += 1;
    } else {
      await notionFetch("/pages", apiKey, "POST", {
        parent: { database_id: dbId },
        properties: row.properties,
      });
      created += 1;
    }
  }

  let pageUpdated = false;
  if (pageId) {
    const blocks = payload.page.blocks.slice(0, 100);
    await notionFetch(`/blocks/${pageId}/children`, apiKey, "PATCH", { children: blocks });
    pageUpdated = true;
  }

  // Verified read-back parity check
  const readBack = await queryAllNotionRows(dbId, apiKey);
  const missingIds = payload.database.rows
    .map((r) => r.productId)
    .filter((id) => !readBack.has(id));

  return {
    mode: "LIVE_AUTHENTICATED",
    created,
    updated,
    pageUpdated,
    readBackCount: readBack.size,
    missingIds,
    verifiedParity: missingIds.length === 0 && readBack.size >= payload.productCount,
  };
}

export async function runNotionSync(options = {}) {
  const catalogPath = resolve(options.catalog || DEFAULT_CATALOG_PATH);
  const schemaPath = resolve(options.schema || DEFAULT_SCHEMA_PATH);
  const outDir = resolve(options.out || DEFAULT_OUT_DIR);
  const dryRun = Boolean(options.dryRun);

  if (!existsSync(catalogPath)) {
    throw new Error(`Catalog file not found: ${catalogPath}`);
  }
  if (!existsSync(schemaPath)) {
    throw new Error(`Notion schema file not found: ${schemaPath}`);
  }

  const catalog = loadCatalogFile(catalogPath);
  const schema = JSON.parse(readFileSync(schemaPath, "utf8"));
  const syncedDate = catalog.updated_at || new Date().toISOString();

  const payload = buildNotionPayload(catalog, schema, syncedDate);
  const csvText = buildDatabaseCsv(catalog, syncedDate);
  const pageMd = buildPageMarkdown(catalog, syncedDate);

  mkdirSync(outDir, { recursive: true });
  const payloadPath = join(outDir, "product-studio-os.notion-payload.json");
  const csvPath = join(outDir, "product-studio-os.database.csv");
  const pagePath = join(outDir, "product-studio-os.page.md");
  const receiptPath = join(outDir, "sync-receipt.json");

  const payloadJson = `${JSON.stringify(payload, null, 2)}\n`;
  writeFileSync(payloadPath, payloadJson, "utf8");
  writeFileSync(csvPath, csvText, "utf8");
  writeFileSync(pagePath, pageMd, "utf8");

  // Local staged parity verification
  const parsedCsv = parseCsvRows(csvText.trim());
  const csvHeader = parsedCsv[0] || [];
  const csvRows = parsedCsv.slice(1);
  const expectedIds = new Set((catalog.products || []).map((p) => p.id));
  const csvIds = new Set(csvRows.map((r) => r[0]));
  const missingInCsv = [...expectedIds].filter((id) => !csvIds.has(id));
  const payloadHash = createHash("sha256").update(payloadJson).digest("hex");

  const apiKey = process.env.NOTION_API_KEY || process.env.NOTION_TOKEN || "";
  const dbId = process.env.NOTION_PRODUCT_STUDIO_DB_ID || "";
  const pageId = process.env.NOTION_PRODUCT_STUDIO_PAGE_ID || "";

  let liveOutcome = null;
  if (!dryRun && apiKey && dbId) {
    liveOutcome = await syncLiveNotion(payload, apiKey, dbId, pageId);
  }

  const missingEnv = [];
  if (!apiKey) missingEnv.push("NOTION_API_KEY");
  if (!dbId) missingEnv.push("NOTION_PRODUCT_STUDIO_DB_ID");

  const localParityOk =
    csvHeader.length === CSV_COLUMNS.length &&
    csvRows.length === (catalog.products || []).length &&
    missingInCsv.length === 0 &&
    payload.database.rows.length === (catalog.products || []).length &&
    (catalog.studios || []).length === 8;

  const receipt = {
    schemaVersion: "1.0.0",
    target: "notion",
    mode: liveOutcome ? liveOutcome.mode : "STAGED_CREDENTIALS_ABSENT",
    catalogPath,
    studioCount: (catalog.studios || []).length,
    productCount: (catalog.products || []).length,
    csvRowCount: csvRows.length,
    csvColumnCount: csvHeader.length,
    pageSectionsCount: (schema.page?.sections || []).length,
    pageBlocksCount: payload.page.blocks.length,
    verifiedParity: liveOutcome ? liveOutcome.verifiedParity && localParityOk : localParityOk,
    missingEnv,
    payloadSha256: payloadHash,
    liveSync: liveOutcome,
    artifacts: [payloadPath, csvPath, pagePath, receiptPath],
    syncedAt: syncedDate,
  };

  writeFileSync(receiptPath, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
  return receipt;
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv.slice(2));
  runNotionSync(args)
    .then((receipt) => {
      console.log(
        JSON.stringify(
          {
            ok: true,
            mode: receipt.mode,
            studioCount: receipt.studioCount,
            productCount: receipt.productCount,
            verifiedParity: receipt.verifiedParity,
            artifacts: receipt.artifacts,
          },
          null,
          2,
        ),
      );
    })
    .catch((err) => {
      console.error(err);
      process.exit(1);
    });
}
