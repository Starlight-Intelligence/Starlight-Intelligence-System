#!/usr/bin/env node
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { buildPageMarkdown, DEFAULT_CATALOG_PATH, loadCatalogFile } from "./notion-product-studio-sync.mjs";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, "../..");

export const DEFAULT_GDRIVE_ROOT = "gdrive:03_PRODUCTS_&_BRANDS (Arcanea Labs)";
export const MANIFEST_SUBFOLDER = "_Product_Studio_OS_Manifest";
export const DEFAULT_GDRIVE_OUT_DIR = join(REPO_ROOT, "docs", "ops", "gdrive-sync");
export const RCLONE_TIMEOUT_FLAGS = ["--contimeout", "5s", "--timeout", "10s", "--retries", "1"];
export const RCLONE_SPAWN_TIMEOUT_MS = 15000;

function parseArgs(argv) {
  const args = {
    catalog: DEFAULT_CATALOG_PATH,
    out: DEFAULT_GDRIVE_OUT_DIR,
    notionPage: join(REPO_ROOT, "docs", "ops", "notion-sync", "product-studio-os.page.md"),
    remoteRoot: DEFAULT_GDRIVE_ROOT,
    apply: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--catalog" && argv[i + 1]) {
      args.catalog = argv[++i];
    } else if (token === "--out" && argv[i + 1]) {
      args.out = argv[++i];
    } else if (token === "--notion-page" && argv[i + 1]) {
      args.notionPage = argv[++i];
    } else if (token === "--remote-root" && argv[i + 1]) {
      args.remoteRoot = argv[++i];
    } else if (token === "--apply") {
      args.apply = true;
    }
  }
  return args;
}

export function defaultRcloneRunner(args) {
  const fullArgs = [...args, ...RCLONE_TIMEOUT_FLAGS];
  const res = spawnSync("rclone", fullArgs, {
    encoding: "utf8",
    timeout: RCLONE_SPAWN_TIMEOUT_MS,
    windowsHide: true,
  });
  return {
    args: fullArgs,
    status: res.status,
    signal: res.signal || null,
    stdout: res.stdout || "",
    stderr: res.stderr || "",
    error: res.error ? res.error.message : null,
    timedOut:
      Boolean(res.error && /ETIMEDOUT|timed out/i.test(res.error.message)) ||
      res.signal === "SIGTERM",
  };
}

export function buildGdriveManifest(catalog, remoteRoot = DEFAULT_GDRIVE_ROOT) {
  const studios = catalog.studios || [];
  const products = catalog.products || [];
  const manifestRemoteDir = `${remoteRoot}/${MANIFEST_SUBFOLDER}`;

  const studioMappings = studios.map((studio) => {
    const studioProducts = products.filter((p) => p.studio_id === studio.id);
    const studioRemoteFolder = `${remoteRoot}/${studio.gdrive_folder}`;
    return {
      studioId: studio.id,
      studioName: studio.name,
      tier: studio.tier,
      remoteFolder: studioRemoteFolder,
      leadAgents: studio.lead_agents,
      defaultOutputFormats: studio.default_output_formats,
      productCount: studioProducts.length,
      products: studioProducts.map((p) => ({
        productId: p.id,
        name: p.name,
        brandId: p.brand_id,
        priority: p.priority,
        stage: p.stage,
        remoteProductFolder: `${studioRemoteFolder}/${p.id}`,
        expectedDeliverables: (p.output_formats || []).map((f) => ({
          format: f.format,
          artifactName: f.artifact_name,
          specSummary: f.spec_summary,
        })),
        waitlistUrl: p.waitlist_url,
        productionUrl: p.production_url,
      })),
    };
  });

  return {
    schemaVersion: "1.0.0",
    catalogId: catalog.catalog_id,
    syncedAt: catalog.updated_at || new Date().toISOString(),
    remoteRoot,
    manifestRemoteDir,
    safetyPolicy: {
      additiveOnly: true,
      neverDeleteExistingDriveFiles: true,
      rcloneFlags: RCLONE_TIMEOUT_FLAGS,
      processTimeoutMs: RCLONE_SPAWN_TIMEOUT_MS,
    },
    studioCount: studios.length,
    productCount: products.length,
    stagedArtifacts: [
      {
        fileName: "product-studio-os.proposal.yaml",
        remoteTarget: `${manifestRemoteDir}/product-studio-os.proposal.yaml`,
      },
      {
        fileName: "product-studio-os.page.md",
        remoteTarget: `${manifestRemoteDir}/product-studio-os.page.md`,
      },
      {
        fileName: "product-studio-os.gdrive-manifest.json",
        remoteTarget: `${manifestRemoteDir}/product-studio-os.gdrive-manifest.json`,
      },
    ],
    studios: studioMappings,
  };
}

export function buildDriveRunbook(manifest, syncResult) {
  const lines = [
    "# Product Studio OS — Google Drive Sync Runbook",
    "",
    `> **Catalog:** \`${manifest.catalogId}\` · **Remote Root:** \`${manifest.remoteRoot}\` · **Mode:** \`${syncResult.mode}\``,
    "",
    "## 1. Sync Posture & Safety Invariants",
    "",
    "- **Additive Only:** Uses `rclone mkdir` and `rclone copyto` exclusively. Never uses `rclone sync --delete` or `rclone purge`.",
    `- **Strict CLI Timeouts:** Every \`rclone\` call passes \`${RCLONE_TIMEOUT_FLAGS.join(" ")}\` with a \`${RCLONE_SPAWN_TIMEOUT_MS}ms\` Node process timeout.`,
    `- **Manifest Target:** \`${manifest.manifestRemoteDir}\``,
    `- **Studios Mapped:** ${manifest.studioCount} · **Products Mapped:** ${manifest.productCount}`,
    "",
    "## 2. Studio Folder Layout",
    "",
    "| Studio ID | Tier | Products | Remote Drive Path |",
    "|---|---|---|---|",
  ];

  for (const s of manifest.studios) {
    lines.push(`| \`${s.studioId}\` | ${s.tier} | ${s.productCount} | \`${s.remoteFolder}\` |`);
  }

  lines.push(
    "",
    "## 3. Manual / Re-Run Commands",
    "",
    "```powershell",
    "node tools/product-studio/gdrive-product-studio-sync.mjs --apply",
    `rclone lsf "${manifest.manifestRemoteDir}" ${RCLONE_TIMEOUT_FLAGS.join(" ")}`,
    "```",
    "",
    "## 4. Last Execution Evidence",
    "",
    `- **Mode:** \`${syncResult.mode}\``,
    `- **Verified Local Manifest:** \`${syncResult.verifiedLocalManifest}\``,
    `- **Verified Remote Read-Back:** \`${syncResult.verifiedReadBack}\``,
    `- **Uploaded Files:** ${(syncResult.uploadedFiles || []).join(", ") || "none (staged fallback)"}`,
    `- **Read-Back Entries:** ${(syncResult.readBackEntries || []).join(", ") || "none"}`,
  );

  if (syncResult.fallbackReason) {
    lines.push(`- **Fallback Reason:** ${syncResult.fallbackReason}`);
  }

  lines.push("", "**Built on SIP** — Starlight Product Studio OS Google Drive Projection");
  return `${lines.join("\n")}\n`;
}

export function runGdriveSync(options = {}) {
  const catalogPath = resolve(options.catalog || DEFAULT_CATALOG_PATH);
  const outDir = resolve(options.out || DEFAULT_GDRIVE_OUT_DIR);
  const remoteRoot = options.remoteRoot || DEFAULT_GDRIVE_ROOT;
  const apply = Boolean(options.apply);
  const rclone = options.rcloneRunner || defaultRcloneRunner;

  if (!existsSync(catalogPath)) {
    throw new Error(`Catalog file not found: ${catalogPath}`);
  }

  const catalog = loadCatalogFile(catalogPath);
  const manifest = buildGdriveManifest(catalog, remoteRoot);

  mkdirSync(outDir, { recursive: true });
  const manifestPath = join(outDir, "product-studio-os.gdrive-manifest.json");
  const runbookPath = join(outDir, "DRIVE-SYNC-RUNBOOK.md");
  const receiptPath = join(outDir, "sync-receipt.json");

  // Ensure a clean page markdown exists for upload even if notion sync hasn't written one yet
  let pageMdPath = options.notionPage
    ? resolve(options.notionPage)
    : join(REPO_ROOT, "docs", "ops", "notion-sync", "product-studio-os.page.md");
  if (!existsSync(pageMdPath)) {
    pageMdPath = join(outDir, "product-studio-os.page.md");
    writeFileSync(pageMdPath, buildPageMarkdown(catalog, manifest.syncedAt), "utf8");
  }

  const manifestJson = `${JSON.stringify(manifest, null, 2)}\n`;
  writeFileSync(manifestPath, manifestJson, "utf8");

  const verifiedLocalManifest =
    manifest.studioCount === 8 &&
    manifest.productCount === (catalog.products || []).length &&
    manifest.studios.reduce((acc, s) => acc + s.productCount, 0) === manifest.productCount;

  const syncResult = {
    schemaVersion: "1.0.0",
    target: "gdrive",
    mode: apply ? "LIVE_PENDING" : "STAGED_DRY_RUN",
    catalogPath,
    remoteRoot,
    manifestRemoteDir: manifest.manifestRemoteDir,
    studioCount: manifest.studioCount,
    productCount: manifest.productCount,
    verifiedLocalManifest,
    verifiedReadBack: false,
    uploadedFiles: [],
    readBackEntries: [],
    fallbackReason: null,
    manifestSha256: createHash("sha256").update(manifestJson).digest("hex"),
    commandLog: [],
    syncedAt: new Date().toISOString(),
  };

  if (apply) {
    const uploads = [
      { local: catalogPath, remoteName: "product-studio-os.proposal.yaml" },
      { local: pageMdPath, remoteName: "product-studio-os.page.md" },
      { local: manifestPath, remoteName: "product-studio-os.gdrive-manifest.json" },
    ];

    const mkdirRes = rclone(["mkdir", manifest.manifestRemoteDir]);
    syncResult.commandLog.push({
      cmd: "mkdir",
      status: mkdirRes.status,
      timedOut: mkdirRes.timedOut,
      error: mkdirRes.error,
    });

    if (mkdirRes.timedOut || mkdirRes.error || mkdirRes.status !== 0) {
      syncResult.mode = "STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK";
      syncResult.fallbackReason =
        mkdirRes.error ||
        (mkdirRes.timedOut ? "rclone mkdir exceeded 15000ms timeout" : mkdirRes.stderr.trim()) ||
        `rclone mkdir exited ${mkdirRes.status}`;
    } else {
      let failed = false;
      for (const item of uploads) {
        const dest = `${manifest.manifestRemoteDir}/${item.remoteName}`;
        const copyRes = rclone(["copyto", item.local, dest]);
        syncResult.commandLog.push({
          cmd: `copyto ${item.remoteName}`,
          status: copyRes.status,
          timedOut: copyRes.timedOut,
          error: copyRes.error,
        });
        if (copyRes.timedOut || copyRes.error || copyRes.status !== 0) {
          failed = true;
          syncResult.mode = "STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK";
          syncResult.fallbackReason =
            copyRes.error ||
            (copyRes.timedOut
              ? `rclone copyto ${item.remoteName} exceeded 15000ms timeout`
              : copyRes.stderr.trim()) ||
            `rclone copyto exited ${copyRes.status}`;
          break;
        }
        syncResult.uploadedFiles.push(item.remoteName);
      }

      if (!failed) {
        const lsfRes = rclone(["lsf", manifest.manifestRemoteDir]);
        syncResult.commandLog.push({
          cmd: "lsf",
          status: lsfRes.status,
          timedOut: lsfRes.timedOut,
          error: lsfRes.error,
        });
        if (lsfRes.timedOut || lsfRes.error || lsfRes.status !== 0) {
          syncResult.mode = "STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK";
          syncResult.fallbackReason =
            lsfRes.error ||
            (lsfRes.timedOut ? "rclone lsf exceeded 15000ms timeout" : lsfRes.stderr.trim()) ||
            `rclone lsf exited ${lsfRes.status}`;
        } else {
          const entries = lsfRes.stdout
            .split(/\r?\n/)
            .map((line) => line.trim())
            .filter(Boolean);
          syncResult.readBackEntries = entries;
          const allPresent = uploads.every((u) => entries.includes(u.remoteName));
          syncResult.verifiedReadBack = allPresent;
          syncResult.mode = allPresent
            ? "LIVE_RCLONE_APPLIED"
            : "STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK";
          if (!allPresent) {
            syncResult.fallbackReason = `Read-back missing expected files: ${uploads
              .filter((u) => !entries.includes(u.remoteName))
              .map((u) => u.remoteName)
              .join(", ")}`;
          }
        }
      }
    }
  }

  const runbook = buildDriveRunbook(manifest, syncResult);
  writeFileSync(runbookPath, runbook, "utf8");
  syncResult.artifacts = [manifestPath, runbookPath, receiptPath];
  writeFileSync(receiptPath, `${JSON.stringify(syncResult, null, 2)}\n`, "utf8");
  return syncResult;
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv.slice(2));
  const result = runGdriveSync(args);
  console.log(
    JSON.stringify(
      {
        ok: true,
        mode: result.mode,
        studioCount: result.studioCount,
        productCount: result.productCount,
        verifiedLocalManifest: result.verifiedLocalManifest,
        verifiedReadBack: result.verifiedReadBack,
        fallbackReason: result.fallbackReason,
        artifacts: result.artifacts,
      },
      null,
      2,
    ),
  );
}
