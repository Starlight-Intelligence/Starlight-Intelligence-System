import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";

import {
  analyzeProseAndTruth,
  findBrowserBinary,
  runDemoLoop,
  scoreDeliverable30Point,
  writeSingleTargetReceipts,
} from "../tools/product-studio/visual-qa-loop.mjs";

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

describe("Visual QA Anti-Slop, TRUTH.md, and 30-Point Rubric", () => {
  it("flags anti-slop terms, fabricated BV claims, and missing Sanctuaries descriptor", () => {
    const bad = analyzeProseAndTruth(
      "Starlight Holding BV invites you to delve into a seamless Sanctuaries retreat.",
    );
    assert.ok(bad.antiSlopHits.includes("delve"));
    assert.ok(bad.antiSlopHits.includes("seamless"));
    assert.equal(bad.truthViolations.length, 2);

    const good = analyzeProseAndTruth(
      "Starlight Intelligence (eenmanszaak, 0 BV, no BV exists). Starlight Sanctuaries offers breathwork and nervous-system training for people who work with machines.",
    );
    assert.equal(good.antiSlopHits.length, 0);
    assert.equal(good.truthViolations.length, 0);
  });

  it("scores Round 1 defects below 26 (ITERATE) and clean geometry >= 26 (PASS)", () => {
    const cleanInspection = {
      browserRendered: true,
      visibleText:
        "Creator Launch OS waitlist email priceBand role reason BYOK self-service 30-day automatic refund",
      rawHtml: "<main><header><nav></nav></header><h1>Creator Launch OS</h1></main>",
      desktop: {
        scrollWidth: 1440,
        clientWidth: 1440,
        overflowX: false,
        overflowPx: 0,
        landmarks: { header: 1, nav: 1, main: 1, footer: 1 },
        h1Count: 1,
        headingsCount: 4,
        brokenImagesCount: 0,
        emptyLinksCount: 0,
        reducedMotionRulePresent: true,
        lowContrast: [],
        bodyFontSize: 16,
        hasWaitlistFields: true,
      },
      mobile: {
        scrollWidth: 390,
        clientWidth: 390,
        overflowX: false,
        overflowPx: 0,
        lowContrast: [],
      },
    };

    const passScore = scoreDeliverable30Point(cleanInspection);
    assert.equal(passScore.totalScore, 30);
    assert.equal(passScore.verdict, "PASS");
    assert.equal(passScore.blockers.length, 0);

    const brokenInspection = {
      ...cleanInspection,
      visibleText: `${cleanInspection.visibleText} seamless`,
      desktop: {
        ...cleanInspection.desktop,
        h1Count: 2,
        landmarks: { header: 1, nav: 1, main: 0, footer: 1 },
        reducedMotionRulePresent: false,
      },
      mobile: {
        scrollWidth: 410,
        clientWidth: 390,
        overflowX: true,
        overflowPx: 20,
        lowContrast: [{ selector: "span.badge", text: "P0", ratio: 2.1, required: 4.5 }],
      },
    };
    const iterScore = scoreDeliverable30Point(brokenInspection);
    assert.ok(iterScore.totalScore < 26);
    assert.equal(iterScore.verdict, "ITERATE");
    assert.ok(iterScore.defects.length >= 4);
  });

  it("runs Round 1 -> Fix -> Round 2 loop and reaches PASS >= 26/30", async () => {
    const outDir = makeTempDir("sis-visual-qa-");
    const hasBrowser = Boolean(findBrowserBinary());
    const { receipt, jsonPath, mdPath } = await runDemoLoop(outDir, {
      noBrowser: !hasBrowser,
    });

    assert.equal(receipt.rounds.length, 2);
    assert.ok(receipt.rounds[0].totalScore < 26);
    assert.notEqual(receipt.rounds[0].verdict, "PASS");
    assert.ok(receipt.rounds[1].totalScore >= 26);
    assert.equal(receipt.rounds[1].verdict, "PASS");
    assert.equal(receipt.passedThreshold, true);
    assert.ok(existsSync(jsonPath));
    assert.ok(existsSync(mdPath));
    assert.ok(existsSync(join(outDir, "studio-deliverable-sample.html")));

    if (hasBrowser) {
      assert.equal(receipt.browserRendered, true);
      assert.ok(existsSync(receipt.rounds[1].screenshots.desktop));
      assert.ok(existsSync(receipt.rounds[1].screenshots.mobile));
    }

    const md = readFileSync(mdPath, "utf8");
    assert.match(md, /Round 1/);
    assert.match(md, /Round 2/);
  });

  it("writes both JSON and Markdown receipts for single-target runs", () => {
    const outDir = makeTempDir("sis-visual-qa-single-");
    const sampleResult = {
      target: "https://example.invalid/studio-os",
      browserRendered: true,
      cdpSource: "ephemeral-headless",
      desktopMetrics: {
        scrollWidth: 1440,
        clientWidth: 1440,
        overflowX: false,
        h1Count: 1,
        landmarks: { header: 1, nav: 1, main: 1, footer: 1 },
        reducedMotionRulePresent: true,
        lowContrastCount: 0,
      },
      mobileMetrics: {
        scrollWidth: 390,
        clientWidth: 390,
        overflowX: false,
        overflowPx: 0,
        lowContrastCount: 0,
      },
      screenshots: { desktop: "desktop.png", mobile: "mobile.png" },
      rubric: {
        firstReadAndHierarchy: 5,
        brandFitAndDistinctiveness: 5,
        craftAndTypography: 5,
        accessibilityAndResponsiveness: 5,
        factualAccuracyAndProvenance: 5,
        offerClarityAndFormatCompleteness: 5,
      },
      totalScore: 30,
      maxScore: 30,
      shipThreshold: 26,
      verdict: "PASS",
      blockers: [],
      defects: [],
      evaluatedAt: "2026-12-07T17:00:00Z",
    };
    const { jsonPath, mdPath } = writeSingleTargetReceipts(outDir, "sample-hub", sampleResult);
    assert.ok(existsSync(jsonPath));
    assert.ok(existsSync(mdPath));
    const md = readFileSync(mdPath, "utf8");
    assert.match(md, /Visual QA Receipt/);
    assert.match(md, /30\/30/);
  });
});
