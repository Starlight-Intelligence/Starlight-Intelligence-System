import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

import {
  CSV_COLUMNS,
  csvEscape,
  parseCsvRows,
  runNotionSync,
} from "../tools/product-studio/notion-product-studio-sync.mjs";
import {
  RCLONE_TIMEOUT_FLAGS,
  runGdriveSync,
} from "../tools/product-studio/gdrive-product-studio-sync.mjs";
import {
  classifyPr,
  classifyWorktree,
  isFrankPath,
  parseOriginSlug,
  parseWorktreePorcelain,
} from "../tools/product-studio/resolve-prs-and-worktrees.mjs";

const __dirname = resolve(fileURLToPath(import.meta.url), "..");
const M1_CATALOG_PATH =
  "C:/Users/frank/starlight/worktrees/agentic-ops-product-studio-os/studios/product-studio-os.proposal.yaml";
const tempDirs = [];

function makeTempDir(prefix) {
  const dir = mkdtempSync(join(tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

after(() => {
  for (const dir of tempDirs) {
    rmSync(dir, { recursive: true, force: true });
  }
});

describe("Notion Product Studio Sync", () => {
  it("escapes and roundtrips RFC-4180 CSV fields containing commas, quotes, and newlines", () => {
    const raw = 'Line 1, "quoted", line 2\nnext';
    const encoded = csvEscape(raw);
    assert.equal(encoded, '"Line 1, ""quoted"", line 2\nnext"');
    const parsed = parseCsvRows(`col1,col2\r\n${encoded},ok\r\n`);
    assert.equal(parsed.length, 2);
    assert.equal(parsed[1][0], raw);
    assert.equal(parsed[1][1], "ok");
  });

  it("stages Notion payload, RFC-4180 CSV, Markdown page, and verified receipt for all 8 studios & 34 products", async (t) => {
    if (!existsSync(M1_CATALOG_PATH)) {
      t.skip(`M1 catalog not present at ${M1_CATALOG_PATH}`);
      return;
    }
    const outDir = makeTempDir("sis-notion-sync-");
    const receipt = await runNotionSync({
      catalog: M1_CATALOG_PATH,
      out: outDir,
      dryRun: true,
    });

    assert.equal(receipt.mode, "STAGED_CREDENTIALS_ABSENT");
    assert.equal(receipt.studioCount, 8);
    assert.equal(receipt.productCount, 34);
    assert.equal(receipt.csvRowCount, 34);
    assert.equal(receipt.csvColumnCount, CSV_COLUMNS.length);
    assert.equal(receipt.pageSectionsCount, 6);
    assert.equal(receipt.verifiedParity, true);

    const csvRows = parseCsvRows(
      readFileSync(join(outDir, "product-studio-os.database.csv"), "utf8").trim(),
    );
    assert.deepEqual(csvRows[0], CSV_COLUMNS);
    assert.equal(csvRows.length, 35);

    const pageMd = readFileSync(join(outDir, "product-studio-os.page.md"), "utf8");
    assert.match(pageMd, /8 Studios Matrix/);
    assert.match(pageMd, /All 34 Products in Development/);
    assert.match(
      pageMd,
      /breathwork and nervous-system training for people who work with machines/,
    );
  });
});

describe("Google Drive Product Studio Sync", () => {
  it("handles rclone timeout cleanly with STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK", (t) => {
    if (!existsSync(M1_CATALOG_PATH)) {
      t.skip(`M1 catalog not present at ${M1_CATALOG_PATH}`);
      return;
    }
    const outDir = makeTempDir("sis-gdrive-timeout-");
    const receipt = runGdriveSync({
      catalog: M1_CATALOG_PATH,
      out: outDir,
      apply: true,
      rcloneRunner: () => ({
        args: RCLONE_TIMEOUT_FLAGS,
        status: null,
        signal: "SIGTERM",
        stdout: "",
        stderr: "",
        error: "spawnSync rclone ETIMEDOUT",
        timedOut: true,
      }),
    });

    assert.equal(receipt.mode, "STAGED_RCLONE_TIMEOUT_OR_AUTH_FALLBACK");
    assert.equal(receipt.studioCount, 8);
    assert.equal(receipt.productCount, 34);
    assert.equal(receipt.verifiedLocalManifest, true);
    assert.equal(receipt.verifiedReadBack, false);
    assert.ok(existsSync(join(outDir, "product-studio-os.gdrive-manifest.json")));
    assert.ok(existsSync(join(outDir, "DRIVE-SYNC-RUNBOOK.md")));
  });

  it("executes additive mkdir, copyto, and lsf read-back verification in live mode", (t) => {
    if (!existsSync(M1_CATALOG_PATH)) {
      t.skip(`M1 catalog not present at ${M1_CATALOG_PATH}`);
      return;
    }
    const outDir = makeTempDir("sis-gdrive-live-");
    const calls = [];
    const receipt = runGdriveSync({
      catalog: M1_CATALOG_PATH,
      out: outDir,
      apply: true,
      rcloneRunner: (args) => {
        calls.push(args);
        if (args[0] === "lsf") {
          return {
            status: 0,
            timedOut: false,
            error: null,
            stdout: [
              "product-studio-os.proposal.yaml",
              "product-studio-os.page.md",
              "product-studio-os.gdrive-manifest.json",
            ].join("\n"),
            stderr: "",
          };
        }
        return { status: 0, timedOut: false, error: null, stdout: "", stderr: "" };
      },
    });

    assert.equal(receipt.mode, "LIVE_RCLONE_APPLIED");
    assert.equal(receipt.verifiedLocalManifest, true);
    assert.equal(receipt.verifiedReadBack, true);
    assert.equal(calls.length, 5);
    assert.equal(calls[0][0], "mkdir");
    assert.equal(calls[1][0], "copyto");
    assert.equal(calls[4][0], "lsf");
  });
});

describe("PR & Worktree Resolution Classification", () => {
  it("parses git worktree porcelain and preserves dirty or product-studio worktrees", () => {
    const porcelain = [
      "worktree C:/Users/frank/starlight/repos/starlightintelligence.ai",
      "HEAD 747f71f0",
      "branch refs/heads/codex/nexus",
      "",
      "worktree C:/Users/frank/AppData/Local/Temp/opencode/wt470",
      "HEAD 2e5d6d0d",
      "detached",
      "",
      "worktree C:/Users/frank/starlight/worktrees/sis-product-studio-os",
      "HEAD 51d3c26c",
      "branch refs/heads/agent/antigravity/product-studio-os",
    ].join("\n");

    const parsed = parseWorktreePorcelain(porcelain);
    assert.equal(parsed.length, 3);
    assert.equal(
      classifyWorktree(parsed[0], { isPrimary: true, dirtyCount: 2 }),
      "DIRTY_PRESERVE",
    );
    assert.equal(
      classifyWorktree(parsed[1], { isPrimary: false, dirtyCount: 0, mergedToBase: true }),
      "CLEAN_PRUNE_CANDIDATE",
    );
    assert.equal(
      classifyWorktree(parsed[1], { isPrimary: false, dirtyCount: 1, mergedToBase: true }),
      "DIRTY_PRESERVE",
    );
    assert.equal(
      classifyWorktree(parsed[2], { isPrimary: false, dirtyCount: 0, mergedToBase: true }),
      "ACTIVE_CLEAN_KEEP",
    );
  });

  it("classifies PRs and identifies FRANK_PATHS accurately", () => {
    assert.equal(isFrankPath(".github/workflows/ci.yml"), true);
    assert.equal(isFrankPath("apps/web/package.json"), true);
    assert.equal(isFrankPath("docs/ops/guide.md"), false);
    assert.equal(
      parseOriginSlug("https://github.com/frankxai/starlight-hud.git"),
      "frankxai/starlight-hud",
    );

    const nowMs = Date.parse("2026-12-07T16:00:00Z");
    assert.equal(
      classifyPr(
        { isDraft: true, updatedAt: "2026-11-20T00:00:00Z" },
        { nowMs },
      ).classification,
      "STALE_DRAFT_HARVEST",
    );
    assert.equal(
      classifyPr(
        {
          isDraft: false,
          mergeable: "CONFLICTING",
          mergeStateStatus: "DIRTY",
          updatedAt: "2026-12-07T15:00:00Z",
        },
        { nowMs },
      ).classification,
      "REBASE_CONFLICTING",
    );
    assert.equal(
      classifyPr(
        {
          isDraft: false,
          mergeable: "MERGEABLE",
          mergeStateStatus: "BEHIND",
          updatedAt: "2026-12-07T15:00:00Z",
        },
        { nowMs, files: ["docs/readme.md"] },
      ).classification,
      "BEHIND_SAFE_UPDATE",
    );
    assert.equal(
      classifyPr(
        {
          isDraft: false,
          mergeable: "MERGEABLE",
          mergeStateStatus: "BEHIND",
          updatedAt: "2026-12-07T15:00:00Z",
        },
        { nowMs, files: ["package.json"] },
      ).classification,
      "READY_FOR_FRANK_MERGE",
    );
  });
});
