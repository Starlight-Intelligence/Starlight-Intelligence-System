#!/usr/bin/env node
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, "../..");

export const REPOS_ROOT = "C:/Users/frank/starlight/repos";
export const PR_GATE_PATH = "C:/Users/frank/starlight/tools/pr-gate.mjs";
export const DEFAULT_PLAN_DIR = join(REPO_ROOT, "docs", "ops");
export const PLAN_BASENAME = "PR-AND-WORKTREE-RESOLUTION-2026-12-07";

export const TARGET_REPOS = [
  "Starlight-Intelligence-System",
  "agentic-ops",
  "starlight-cloud-agents",
  "starlight-command-center",
  "starlight-hud",
  "starlight-command",
  "starlightintelligence.ai",
  "publishing-house",
  "arcanea-academy",
  "arcanea-studio",
  "arcanea-ai-app",
  "frankx.ai-vercel-website",
  "gencreator.ai",
  "agenticincome",
  "starlight-design-intelligence",
];

const FRANK_PATH_PATTERNS = [
  /^\.github\/workflows\//i,
  /(^|\/)package\.json$/i,
  /(^|\/)(pnpm-lock\.yaml|package-lock\.json|yarn\.lock|Cargo\.lock)$/i,
  /(^|\/)(auth|billing|checkout|pricing|polar|whop|stripe|dns|legal|contract)/i,
  /wrangler\.(jsonc?|toml)$/i,
];

function parseArgs(argv) {
  const args = {
    writePlan: false,
    applySafe: false,
    outDir: DEFAULT_PLAN_DIR,
    maxBranchUpdates: 8,
    staleDraftDays: 7,
    conflictingHarvestDays: 14,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--write-plan") {
      args.writePlan = true;
    } else if (token === "--apply-safe") {
      args.applySafe = true;
    } else if (token === "--out" && argv[i + 1]) {
      args.outDir = argv[++i];
    } else if (token === "--max-updates" && argv[i + 1]) {
      args.maxBranchUpdates = Number(argv[++i]) || 8;
    }
  }
  if (!args.writePlan && !args.applySafe) {
    args.writePlan = true;
  }
  return args;
}

export function isFrankPath(filePath) {
  return FRANK_PATH_PATTERNS.some((re) => re.test(String(filePath || "")));
}

function runCli(bin, args, timeoutMs = 15000) {
  const res = spawnSync(bin, args, {
    encoding: "utf8",
    timeout: timeoutMs,
    maxBuffer: 32 * 1024 * 1024,
    windowsHide: true,
  });
  return {
    ok: !res.error && res.status === 0,
    status: res.status,
    stdout: (res.stdout || "").trim(),
    stderr: (res.stderr || "").trim(),
    error: res.error ? res.error.message : null,
  };
}

export function parseOriginSlug(remoteUrl) {
  if (!remoteUrl) return null;
  const m = remoteUrl.match(/github\.com[:/]([^/]+\/[^/.]+?)(?:\.git)?$/i);
  return m ? m[1] : null;
}

export function parseWorktreePorcelain(text) {
  const blocks = String(text || "")
    .split(/\r?\n\r?\n/)
    .map((b) => b.trim())
    .filter(Boolean);

  return blocks.map((block) => {
    const entry = {
      path: "",
      head: "",
      branch: null,
      detached: false,
      bare: false,
      locked: false,
      prunable: false,
    };
    for (const line of block.split(/\r?\n/)) {
      if (line.startsWith("worktree ")) {
        entry.path = line.slice("worktree ".length).trim();
      } else if (line.startsWith("HEAD ")) {
        entry.head = line.slice("HEAD ".length).trim();
      } else if (line.startsWith("branch ")) {
        entry.branch = line.slice("branch ".length).trim().replace(/^refs\/heads\//, "");
      } else if (line === "detached") {
        entry.detached = true;
      } else if (line === "bare") {
        entry.bare = true;
      } else if (line.startsWith("locked")) {
        entry.locked = true;
      } else if (line.startsWith("prunable")) {
        entry.prunable = true;
      }
    }
    return entry;
  });
}

export function classifyWorktree(wt, context = {}) {
  const { isPrimary = false, dirtyCount = 0, exists = true, mergedToBase = false } = context;
  const normPath = (wt.path || "").replace(/\\/g, "/");
  const isProductStudioActive = /product-studio/i.test(normPath) || /product-studio/i.test(wt.branch || "");

  if (isPrimary) {
    return dirtyCount > 0 ? "DIRTY_PRESERVE" : "PRIMARY_KEEP";
  }
  if (!exists || wt.prunable) {
    return "CLEAN_PRUNE_CANDIDATE";
  }
  if (dirtyCount > 0) {
    return "DIRTY_PRESERVE";
  }
  if (isProductStudioActive || wt.locked) {
    return "ACTIVE_CLEAN_KEEP";
  }
  const isTempNamed = /\/wt\d+|\/Temp\/|\.worktrees\//i.test(normPath) || wt.detached;
  if (mergedToBase && (isTempNamed || wt.detached)) {
    return "CLEAN_PRUNE_CANDIDATE";
  }
  if (mergedToBase) {
    return "CLEAN_PRUNE_CANDIDATE";
  }
  return "ACTIVE_CLEAN_KEEP";
}

export function classifyPr(pr, options = {}) {
  const nowMs = options.nowMs || Date.now();
  const staleDraftDays = options.staleDraftDays || 7;
  const updatedMs = pr.updatedAt ? new Date(pr.updatedAt).getTime() : nowMs;
  const ageDays = Math.max(0, Math.floor((nowMs - updatedMs) / 86400000));
  const touchedFiles = Array.isArray(options.files) ? options.files : [];
  const frankPathsTouched = touchedFiles.filter((f) => isFrankPath(f));

  if (pr.isDraft) {
    return {
      classification: ageDays > staleDraftDays ? "STALE_DRAFT_HARVEST" : "ACTIVE_DRAFT",
      ageDays,
      frankPathsTouched,
    };
  }

  if (pr.mergeable === "CONFLICTING" || pr.mergeStateStatus === "DIRTY") {
    return {
      classification: "REBASE_CONFLICTING",
      ageDays,
      frankPathsTouched,
    };
  }

  if (pr.mergeStateStatus === "BEHIND" && pr.mergeable === "MERGEABLE") {
    return {
      classification: frankPathsTouched.length > 0 ? "READY_FOR_FRANK_MERGE" : "BEHIND_SAFE_UPDATE",
      ageDays,
      frankPathsTouched,
    };
  }

  return {
    classification: "READY_FOR_FRANK_MERGE",
    ageDays,
    frankPathsTouched,
  };
}

function resolveDefaultBaseRef(repoPath) {
  const headSym = runCli("git", ["-C", repoPath, "symbolic-ref", "refs/remotes/origin/HEAD"]);
  if (headSym.ok && headSym.stdout) {
    return headSym.stdout.replace(/^refs\/remotes\//, "");
  }
  const hasOriginMain = runCli("git", ["-C", repoPath, "rev-parse", "--verify", "origin/main"]);
  if (hasOriginMain.ok) return "origin/main";
  return "origin/feat/starlight-hud-core";
}

function inspectRepo(repoName, nowMs) {
  const repoPath = join(REPOS_ROOT, repoName);
  if (!existsSync(repoPath)) {
    return {
      repoName,
      repoPath,
      exists: false,
      githubSlug: null,
      baseRef: null,
      worktrees: [],
      prs: [],
      errors: [`Missing repo path: ${repoPath}`],
    };
  }

  const originRes = runCli("git", ["-C", repoPath, "remote", "get-url", "origin"]);
  const githubSlug = originRes.ok ? parseOriginSlug(originRes.stdout) : null;
  const baseRef = resolveDefaultBaseRef(repoPath);

  const wtRes = runCli("git", ["-C", repoPath, "worktree", "list", "--porcelain"]);
  const rawWorktrees = wtRes.ok ? parseWorktreePorcelain(wtRes.stdout) : [];

  const worktrees = rawWorktrees.map((wt, index) => {
    const wtExists = existsSync(wt.path);
    let dirtyCount = 0;
    let mergedToBase = false;
    if (wtExists && !wt.bare) {
      const st = runCli("git", ["-C", wt.path, "status", "--porcelain"]);
      dirtyCount = st.ok && st.stdout ? st.stdout.split(/\r?\n/).filter(Boolean).length : 0;
      if (wt.head && baseRef) {
        const anc = runCli("git", ["-C", repoPath, "merge-base", "--is-ancestor", wt.head, baseRef]);
        mergedToBase = anc.ok;
      }
    }
    const classification = classifyWorktree(wt, {
      isPrimary: index === 0,
      dirtyCount,
      exists: wtExists,
      mergedToBase,
    });
    return {
      ...wt,
      isPrimary: index === 0,
      exists: wtExists,
      dirtyCount,
      mergedToBase,
      classification,
    };
  });

  const activeWorktreeBranches = new Set(
    worktrees.filter((w) => w.branch).map((w) => w.branch),
  );

  const prs = [];
  const errors = [];
  if (githubSlug) {
    const prRes = runCli(
      "gh",
      [
        "pr",
        "list",
        "--repo",
        githubSlug,
        "--state",
        "open",
        "--limit",
        "30",
        "--json",
        "number,title,headRefName,baseRefName,isDraft,mergeable,mergeStateStatus,updatedAt,url",
      ],
      20000,
    );
    if (prRes.ok && prRes.stdout) {
      const list = JSON.parse(prRes.stdout);
      for (const pr of list) {
        let files = [];
        const isBehindNonDraft =
          !pr.isDraft && pr.mergeStateStatus === "BEHIND" && pr.mergeable === "MERGEABLE";
        const isHudConflict = githubSlug.endsWith("/starlight-hud") && pr.mergeable === "CONFLICTING";
        if (isBehindNonDraft || isHudConflict) {
          const detail = runCli(
            "gh",
            ["pr", "view", String(pr.number), "--repo", githubSlug, "--json", "files"],
            15000,
          );
          if (detail.ok && detail.stdout) {
            try {
              const parsed = JSON.parse(detail.stdout);
              files = (parsed.files || []).map((f) => f.path);
            } catch {
              files = [];
            }
          }
        }
        const { classification, ageDays, frankPathsTouched } = classifyPr(pr, {
          nowMs,
          files,
        });
        prs.push({
          repo: githubSlug,
          number: pr.number,
          title: pr.title,
          headRefName: pr.headRefName,
          baseRefName: pr.baseRefName,
          isDraft: pr.isDraft,
          mergeable: pr.mergeable,
          mergeStateStatus: pr.mergeStateStatus,
          updatedAt: pr.updatedAt,
          url: pr.url,
          ageDays,
          files,
          frankPathsTouched,
          hasLocalWorktree: activeWorktreeBranches.has(pr.headRefName),
          classification,
        });
      }
    } else if (prRes.stderr) {
      errors.push(`gh pr list failed for ${githubSlug}: ${prRes.stderr}`);
    }
  }

  return {
    repoName,
    repoPath,
    exists: true,
    githubSlug,
    baseRef,
    worktrees,
    prs,
    errors,
  };
}

function buildPlanMarkdown(report) {
  const s = report.summary;
  const lines = [
    "# Product Studio OS — PR & Worktree Resolution Plan (2026-12-07)",
    "",
    `> **Generated:** \`${report.generatedAt}\` · **Apply Safe Executed:** \`${report.applySafe}\``,
    `> **Authority:** Doctrine 0 (fail-closed on \`FRANK_PATHS\` / unreviewed merges) + \`TRUTH.md\` §5a.3 (harvest drafts >7d, conflicts >14d)`,
    "",
    "## 1. Estate Summary Across 15 Target Repositories",
    "",
    `- **Repositories Scanned:** ${s.reposScanned}`,
    `- **Worktrees Total:** ${s.worktreesTotal} (\`DIRTY_PRESERVE\`: ${s.worktreeCounts.DIRTY_PRESERVE || 0}, \`PRIMARY_KEEP\`: ${s.worktreeCounts.PRIMARY_KEEP || 0}, \`ACTIVE_CLEAN_KEEP\`: ${s.worktreeCounts.ACTIVE_CLEAN_KEEP || 0}, \`CLEAN_PRUNE_CANDIDATE\`: ${s.worktreeCounts.CLEAN_PRUNE_CANDIDATE || 0})`,
    `- **Open PRs Total (up to 30/repo):** ${s.prsTotal} (\`READY_FOR_FRANK_MERGE\`: ${s.prCounts.READY_FOR_FRANK_MERGE || 0}, \`BEHIND_SAFE_UPDATE\`: ${s.prCounts.BEHIND_SAFE_UPDATE || 0}, \`REBASE_CONFLICTING\`: ${s.prCounts.REBASE_CONFLICTING || 0}, \`STALE_DRAFT_HARVEST\`: ${s.prCounts.STALE_DRAFT_HARVEST || 0}, \`ACTIVE_DRAFT\`: ${s.prCounts.ACTIVE_DRAFT || 0})`,
    "",
    "## 2. Safe Operations Executed (`--apply-safe`)",
    "",
  ];

  if (report.actionsTaken.length === 0) {
    lines.push("- None (plan-only mode or zero eligible safe operations).");
  } else {
    for (const act of report.actionsTaken) {
      lines.push(`- **[${act.status}]** \`${act.type}\` on \`${act.target}\`: ${act.detail}`);
    }
  }

  lines.push(
    "",
    "## 3. Repository Worktree & PR Matrix",
    "",
    "| Repository | GitHub Slug | Worktrees | Dirty | Prune Candidates | Open PRs | Ready | Behind | Conflicting | Stale Drafts (>7d) |",
    "|---|---|---|---|---|---|---|---|---|---|",
  );

  for (const r of report.repositories) {
    const dirty = r.worktrees.filter((w) => w.classification === "DIRTY_PRESERVE").length;
    const prune = r.worktrees.filter((w) => w.classification === "CLEAN_PRUNE_CANDIDATE").length;
    const ready = r.prs.filter((p) => p.classification === "READY_FOR_FRANK_MERGE").length;
    const behind = r.prs.filter((p) => p.classification === "BEHIND_SAFE_UPDATE").length;
    const conf = r.prs.filter((p) => p.classification === "REBASE_CONFLICTING").length;
    const stale = r.prs.filter((p) => p.classification === "STALE_DRAFT_HARVEST").length;
    lines.push(
      `| \`${r.repoName}\` | \`${r.githubSlug || "local"}\` | ${r.worktrees.length} | ${dirty} | ${prune} | ${r.prs.length} | ${ready} | ${behind} | ${conf} | ${stale} |`,
    );
  }

  // starlight-hud PR #3 diagnostic section
  const hudRepo = report.repositories.find((r) => r.repoName === "starlight-hud");
  const hudPr3 = hudRepo?.prs.find((p) => p.number === 3);
  lines.push(
    "",
    "## 4. `starlight-hud` PR #3 (`CONFLICTING`) Conflict Diagnostics & Rebase Protocol",
    "",
  );
  if (hudPr3) {
    lines.push(
      `- **PR:** \`${hudPr3.repo}#${hudPr3.number}\` — *${hudPr3.title}*`,
      `- **Branch:** \`${hudPr3.headRefName}\` -> \`${hudPr3.baseRefName}\` (\`mergeable: ${hudPr3.mergeable}\`, \`mergeStateStatus: ${hudPr3.mergeStateStatus}\`)`,
      `- **Files Touched (${hudPr3.files.length}):** ${hudPr3.files.slice(0, 12).map((f) => `\`${f}\``).join(", ")}${hudPr3.files.length > 12 ? ", ..." : ""}`,
      "- **Exact Safe Rebase Steps (in isolated temp worktree, never mutating M4a `starlight-hud-product-studio`):**",
      "  ```powershell",
      "  git -C C:\\Users\\frank\\starlight\\repos\\starlight-hud fetch origin",
      "  git -C C:\\Users\\frank\\starlight\\repos\\starlight-hud worktree add C:\\Users\\frank\\starlight\\worktrees\\starlight-hud-pr3-rebase agent/antigravity/second-brain-memory-tray",
      "  git -C C:\\Users\\frank\\starlight\\worktrees\\starlight-hud-pr3-rebase merge origin/feat/starlight-hud-core",
      "  # Resolve conflicts in src/App.tsx, src-tauri/src/commands.rs, src-tauri/src/main.rs, README.md",
      "  cargo test --manifest-path C:\\Users\\frank\\starlight\\worktrees\\starlight-hud-pr3-rebase\\src-tauri\\Cargo.toml",
      "  pnpm --dir C:\\Users\\frank\\starlight\\worktrees\\starlight-hud-pr3-rebase build",
      "  ```",
    );
  } else {
    lines.push("- `starlight-hud` PR #3 is no longer open/conflicting.");
  }

  // Stale drafts harvest section per TRUTH.md §5a.3
  const staleDrafts = report.repositories.flatMap((r) =>
    r.prs.filter((p) => p.classification === "STALE_DRAFT_HARVEST"),
  );
  const oldConflicts = report.repositories.flatMap((r) =>
    r.prs.filter((p) => p.classification === "REBASE_CONFLICTING" && p.ageDays > 14),
  );
  lines.push(
    "",
    "## 5. `TRUTH.md` §5a.3 Stale Draft & Old Conflict Harvest Candidates",
    "",
    `> Rule: Drafts idle > 7 days (${staleDrafts.length} detected) and conflicting PRs > 14 days (${oldConflicts.length} detected) are harvested into an idea card, refuted by a second provider, then closed (reopenable).`,
    "",
  );
  for (const p of [...staleDrafts, ...oldConflicts].slice(0, 30)) {
    lines.push(
      `- \`${p.repo}#${p.number}\` [${p.classification}, ${p.ageDays}d idle] \`${p.headRefName}\` — ${p.title}`,
    );
  }

  // Staged pr-gate commands for READY_FOR_FRANK_MERGE
  const readyPrs = report.repositories.flatMap((r) =>
    r.prs.filter((p) => p.classification === "READY_FOR_FRANK_MERGE"),
  );
  lines.push(
    "",
    "## 6. Staged `pr-gate.mjs` Commands for Frank-Gated Merges",
    "",
    "```powershell",
  );
  for (const p of readyPrs.slice(0, 25)) {
    lines.push(
      `node ${PR_GATE_PATH} verify --repo ${p.repo} --pr ${p.number}  # ${p.headRefName}`,
    );
  }
  lines.push("```", "", "**Built on SIP** — Starlight PR & Worktree Resolution Ledger");

  return `${lines.join("\n")}\n`;
}

export function runResolution(options = {}) {
  const nowMs = options.nowMs || Date.now();
  const outDir = resolve(options.outDir || DEFAULT_PLAN_DIR);
  const writePlan = options.writePlan !== false;
  const applySafe = Boolean(options.applySafe);
  const maxBranchUpdates = options.maxBranchUpdates ?? 8;

  const repositories = TARGET_REPOS.map((name) => inspectRepo(name, nowMs));
  const actionsTaken = [];

  if (applySafe) {
    // 1. Safe `git worktree prune` on all existing repos + safe non-forced removal of CLEAN_PRUNE_CANDIDATE
    for (const repo of repositories) {
      if (!repo.exists) continue;
      const pruneRes = runCli("git", ["-C", repo.repoPath, "worktree", "prune"]);
      actionsTaken.push({
        type: "git_worktree_prune",
        target: repo.repoName,
        status: pruneRes.ok ? "APPLIED" : "FAILED",
        detail: pruneRes.ok ? "Pruned stale worktree admin metadata" : pruneRes.stderr,
      });

      for (const wt of repo.worktrees) {
        if (wt.classification !== "CLEAN_PRUNE_CANDIDATE") continue;
        if (!wt.exists) continue; // already cleaned by prune
        // Extra defense-in-depth: never force-remove, never touch primary or dirty or product-studio
        if (wt.isPrimary || wt.dirtyCount > 0 || /product-studio/i.test(wt.path)) continue;
        const rmRes = runCli("git", ["-C", repo.repoPath, "worktree", "remove", wt.path]);
        actionsTaken.push({
          type: "git_worktree_remove",
          target: `${repo.repoName}:${wt.path}`,
          status: rmRes.ok ? "APPLIED" : "SKIPPED",
          detail: rmRes.ok
            ? `Safely removed clean merged/detached worktree (${wt.branch || "detached"})`
            : rmRes.stderr || "Skipped without --force",
        });
      }
    }

    // 2. Safe `gh api -X PUT .../update-branch` on BEHIND_SAFE_UPDATE PRs (bounded, non-FRANK_PATHS, non-local-active)
    let updatesDone = 0;
    for (const repo of repositories) {
      for (const pr of repo.prs) {
        if (updatesDone >= maxBranchUpdates) break;
        if (pr.classification !== "BEHIND_SAFE_UPDATE") continue;
        if (pr.frankPathsTouched.length > 0 || pr.hasLocalWorktree) {
          actionsTaken.push({
            type: "gh_pr_update_branch",
            target: `${pr.repo}#${pr.number}`,
            status: "SKIPPED_GUARD",
            detail: pr.hasLocalWorktree
              ? `Active local worktree exists for ${pr.headRefName}`
              : `Touches FRANK_PATHS: ${pr.frankPathsTouched.join(", ")}`,
          });
          continue;
        }

        const apiRes = runCli(
          "gh",
          ["api", "-X", "PUT", `repos/${pr.repo}/pulls/${pr.number}/update-branch`],
          15000,
        );
        updatesDone += 1;
        actionsTaken.push({
          type: "gh_pr_update_branch",
          target: `${pr.repo}#${pr.number}`,
          status: apiRes.ok ? "APPLIED" : "FAILED_SAFE",
          detail: apiRes.ok ? apiRes.stdout : apiRes.stderr || `Exited ${apiRes.status}`,
        });
      }
    }
  }

  const worktreeCounts = {};
  const prCounts = {};
  let worktreesTotal = 0;
  let prsTotal = 0;

  for (const r of repositories) {
    worktreesTotal += r.worktrees.length;
    prsTotal += r.prs.length;
    for (const w of r.worktrees) {
      worktreeCounts[w.classification] = (worktreeCounts[w.classification] || 0) + 1;
    }
    for (const p of r.prs) {
      prCounts[p.classification] = (prCounts[p.classification] || 0) + 1;
    }
  }

  const report = {
    schemaVersion: "1.0.0",
    generatedAt: new Date(nowMs).toISOString(),
    applySafe,
    summary: {
      reposScanned: repositories.length,
      worktreesTotal,
      prsTotal,
      worktreeCounts,
      prCounts,
      actionsCount: actionsTaken.length,
    },
    actionsTaken,
    repositories,
  };

  if (writePlan) {
    mkdirSync(outDir, { recursive: true });
    const jsonPath = join(outDir, `${PLAN_BASENAME}.json`);
    const mdPath = join(outDir, `${PLAN_BASENAME}.md`);
    writeFileSync(jsonPath, `${JSON.stringify(report, null, 2)}\n`, "utf8");
    writeFileSync(mdPath, buildPlanMarkdown(report), "utf8");
    report.artifacts = [jsonPath, mdPath];
  }

  return report;
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv.slice(2));
  const report = runResolution(args);
  console.log(
    JSON.stringify(
      {
        ok: true,
        summary: report.summary,
        actionsTaken: report.actionsTaken,
        artifacts: report.artifacts || [],
      },
      null,
      2,
    ),
  );
}
