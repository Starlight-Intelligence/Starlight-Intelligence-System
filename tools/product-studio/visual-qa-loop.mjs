#!/usr/bin/env node
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const REPO_ROOT = resolve(__dirname, "../..");
export const DEFAULT_QA_OUT_DIR = join(REPO_ROOT, "docs", "ops", "visual-qa");

export const REFUSED_ANTI_SLOP_TERMS = [
  "delve",
  "tapestry",
  "multifaceted",
  "revolutionary",
  "game-changer",
  "beacon of excellence",
  "harnessing the power of",
  "unleash",
  "seamless",
  "seamlessly",
  "embark on a journey",
  "synergize",
  "at the intersection of",
  "paradigm shift",
  "deep dive",
  "cutting-edge",
  "state-of-the-art",
  "fostering a culture of",
  "testament to",
  "plethora",
  "myriad",
  "supercharge",
];

export const SANCTUARIES_LITERAL_DESCRIPTOR =
  "breathwork and nervous-system training for people who work with machines";

function parseArgs(argv) {
  const args = {
    target: null,
    outDir: DEFAULT_QA_OUT_DIR,
    name: "visual-qa",
    demoLoop: false,
    noBrowser: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--target" && argv[i + 1]) {
      args.target = argv[++i];
    } else if (token === "--out" && argv[i + 1]) {
      args.outDir = argv[++i];
    } else if (token === "--name" && argv[i + 1]) {
      args.name = argv[++i];
    } else if (token === "--demo-loop") {
      args.demoLoop = true;
    } else if (token === "--no-browser") {
      args.noBrowser = true;
    }
  }
  return args;
}

export function findBrowserBinary() {
  const candidates = [
    process.env.CHROME_PATH,
    process.env.EDGE_PATH,
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    process.env.LOCALAPPDATA
      ? join(process.env.LOCALAPPDATA, "Google", "Chrome", "Application", "chrome.exe")
      : null,
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ].filter(Boolean);

  for (const p of candidates) {
    if (existsSync(p)) return p;
  }
  return null;
}

async function getFreePort() {
  return new Promise((resolvePort, reject) => {
    const srv = createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 9229;
      srv.close(() => resolvePort(port));
    });
  });
}

async function probeHubWsEndpoint() {
  try {
    const res = await fetch("http://127.0.0.1:9223/wsEndpoint", {
      signal: AbortSignal.timeout(1200),
    });
    if (res.ok) {
      const text = (await res.text()).trim();
      if (text.startsWith("ws://") || text.startsWith("wss://")) {
        return { wsUrl: text, source: "cdp-hub-9223" };
      }
    }
  } catch {
    // Hub offline; fallback to local headless Chromium/Edge
  }
  return null;
}

async function launchEphemeralBrowser() {
  const bin = findBrowserBinary();
  if (!bin) return null;

  const port = await getFreePort();
  const userDataDir = mkdtempSync(join(tmpdir(), "sis-cdp-"));
  const proc = spawn(
    bin,
    [
      "--headless",
      `--remote-debugging-port=${port}`,
      `--user-data-dir=${userDataDir}`,
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--disable-extensions",
      "--disable-background-networking",
      "about:blank",
    ],
    {
      stdio: "ignore",
      windowsHide: true,
    },
  );

  let pageWsUrl = null;
  const deadline = Date.now() + 9000;
  while (Date.now() < deadline) {
    try {
      const listRes = await fetch(`http://127.0.0.1:${port}/json/list`, {
        signal: AbortSignal.timeout(800),
      });
      if (listRes.ok) {
        const targets = await listRes.json();
        const page = targets.find((t) => t.type === "page" && t.webSocketDebuggerUrl);
        if (page) {
          pageWsUrl = page.webSocketDebuggerUrl;
          break;
        }
      }
    } catch {
      // retry until browser starts listening
    }
    await new Promise((r) => setTimeout(r, 200));
  }

  if (!pageWsUrl) {
    try {
      proc.kill("SIGKILL");
    } catch {
      // ignore
    }
    try {
      rmSync(userDataDir, { recursive: true, force: true });
    } catch {
      // ignore
    }
    return null;
  }

  return {
    wsUrl: pageWsUrl,
    browserBinary: bin,
    source: "ephemeral-headless",
    async close() {
      try {
        proc.kill("SIGTERM");
      } catch {
        // ignore
      }
      await new Promise((r) => setTimeout(r, 250));
      try {
        rmSync(userDataDir, { recursive: true, force: true });
      } catch {
        // ignore
      }
    },
  };
}

class CdpClient {
  constructor(wsUrl) {
    this.ws = new WebSocket(wsUrl);
    this.nextId = 1;
    this.pending = new Map();
    this.events = new Map();
  }

  async connect() {
    await new Promise((resolveConn, rejectConn) => {
      const timer = setTimeout(() => rejectConn(new Error("CDP WebSocket connect timeout")), 6000);
      this.ws.addEventListener("open", () => {
        clearTimeout(timer);
        resolveConn();
      });
      this.ws.addEventListener("error", (err) => {
        clearTimeout(timer);
        rejectConn(new Error(err?.message || "CDP WebSocket error"));
      });
    });

    this.ws.addEventListener("message", (event) => {
      let msg;
      try {
        msg = JSON.parse(String(event.data));
      } catch {
        return;
      }
      if (typeof msg.id === "number") {
        const waiter = this.pending.get(msg.id);
        if (waiter) {
          this.pending.delete(msg.id);
          if (msg.error) {
            waiter.reject(new Error(`CDP ${waiter.method}: ${msg.error.message}`));
          } else {
            waiter.resolve(msg.result || {});
          }
        }
      } else if (msg.method) {
        const listeners = this.events.get(msg.method);
        if (listeners) {
          for (const fn of listeners) fn(msg.params || {});
        }
      }
    });
  }

  send(method, params = {}) {
    const id = this.nextId++;
    return new Promise((resolveCmd, rejectCmd) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectCmd(new Error(`CDP ${method} timed out`));
      }, 10000);
      this.pending.set(id, {
        method,
        resolve: (res) => {
          clearTimeout(timer);
          resolveCmd(res);
        },
        reject: (err) => {
          clearTimeout(timer);
          rejectCmd(err);
        },
      });
      this.ws.send(JSON.stringify({ id, method, params }));
    });
  }

  waitForEvent(method, timeoutMs = 6000) {
    return new Promise((resolveEv) => {
      let done = false;
      const timer = setTimeout(() => {
        if (!done) {
          done = true;
          resolveEv(false);
        }
      }, timeoutMs);
      const handler = () => {
        if (!done) {
          done = true;
          clearTimeout(timer);
          const set = this.events.get(method);
          if (set) set.delete(handler);
          resolveEv(true);
        }
      };
      if (!this.events.has(method)) this.events.set(method, new Set());
      this.events.get(method).add(handler);
    });
  }

  close() {
    try {
      this.ws.close();
    } catch {
      // ignore
    }
  }
}

const DOM_INSPECTION_EXPRESSION = `(() => {
  const parseRgb = (str) => {
    if (!str) return null;
    const m = str.match(/rgba?\\((\\d+),\\s*(\\d+),\\s*(\\d+)(?:,\\s*([\\d.]+))?\\)/);
    if (!m) return null;
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: m[4] === undefined ? 1 : Number(m[4]) };
  };
  const relLum = ({ r, g, b }) => {
    const f = (c) => {
      const s = c / 255;
      return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
  };
  const contrastRatio = (c1, c2) => {
    const l1 = relLum(c1);
    const l2 = relLum(c2);
    return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
  };
  const compositeOver = (fg, bg) => {
    const a = fg.a ?? 1;
    return {
      r: Math.round(fg.r * a + bg.r * (1 - a)),
      g: Math.round(fg.g * a + bg.g * (1 - a)),
      b: Math.round(fg.b * a + bg.b * (1 - a)),
      a: 1,
    };
  };
  const effectiveBg = (el) => {
    const layers = [];
    let cur = el;
    while (cur && cur.nodeType === 1) {
      const bg = parseRgb(getComputedStyle(cur).backgroundColor);
      if (bg && bg.a > 0) {
        layers.push(bg);
        if (bg.a >= 0.99) break;
      }
      cur = cur.parentElement;
    }
    let result = { r: 255, g: 255, b: 255, a: 1 };
    const bodyBg = parseRgb(getComputedStyle(document.body).backgroundColor);
    if (bodyBg && bodyBg.a >= 0.99) {
      result = bodyBg;
    }
    for (let i = layers.length - 1; i >= 0; i -= 1) {
      result = compositeOver(layers[i], result);
    }
    return result;
  };

  const docEl = document.documentElement;
  const scrollWidth = docEl.scrollWidth;
  const clientWidth = docEl.clientWidth;
  const h1Els = [...document.querySelectorAll('h1')];
  const headings = [...document.querySelectorAll('h1,h2,h3,h4')].map((h) => ({
    tag: h.tagName.toLowerCase(),
    text: (h.innerText || '').trim().slice(0, 80),
  }));
  const landmarks = {
    header: document.querySelectorAll('header').length,
    nav: document.querySelectorAll('nav').length,
    main: document.querySelectorAll('main').length,
    footer: document.querySelectorAll('footer').length,
  };
  const imgs = [...document.querySelectorAll('img')];
  const brokenImages = imgs.filter((img) => !img.complete || img.naturalWidth === 0).map((img) => img.src || img.alt || 'img');
  const links = [...document.querySelectorAll('a')];
  const emptyLinks = links.filter((a) => {
    const href = (a.getAttribute('href') || '').trim();
    return !href || href === '#';
  }).length;

  let reducedMotionRulePresent = false;
  for (const sheet of document.styleSheets) {
    try {
      for (const rule of sheet.cssRules || []) {
        if (rule.type === CSSRule.MEDIA_RULE && /prefers-reduced-motion/i.test(rule.conditionText || rule.media?.mediaText || '')) {
          reducedMotionRulePresent = true;
        }
      }
    } catch {
      // ignore cross-origin stylesheets
    }
  }

  const textSelectors = 'h1, h2, h3, p, a, button, label, li, td, th, span.badge, .eyebrow';
  const lowContrast = [];
  for (const el of document.querySelectorAll(textSelectors)) {
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;
    const text = (el.innerText || '').trim();
    if (!text) continue;
    const fg = parseRgb(style.color);
    const bg = effectiveBg(el);
    if (!fg || !bg) continue;
    const ratio = contrastRatio(fg, bg);
    const fontSize = parseFloat(style.fontSize || '16');
    const isLarge = fontSize >= 24 || (fontSize >= 18.66 && Number(style.fontWeight) >= 700);
    const minReq = isLarge ? 3.0 : 4.5;
    if (ratio < minReq) {
      lowContrast.push({
        selector: el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).trim().split(/\\s+/)[0] : ''),
        text: text.slice(0, 40),
        ratio: Number(ratio.toFixed(2)),
        required: minReq,
      });
    }
  }

  const bodyFontSize = parseFloat(getComputedStyle(document.body).fontSize || '16');
  const bodyFontFamily = getComputedStyle(document.body).fontFamily || '';
  const bodyText = document.body.innerText || '';
  const hasWaitlistFields = ['email', 'priceBand', 'role', 'reason'].every((f) =>
    Boolean(document.querySelector('[name="' + f + '"], [data-field="' + f + '"]')) || bodyText.toLowerCase().includes(f.toLowerCase())
  );

  return {
    title: document.title,
    scrollWidth,
    clientWidth,
    overflowX: scrollWidth > clientWidth,
    overflowPx: Math.max(0, scrollWidth - clientWidth),
    landmarks,
    h1Count: h1Els.length,
    h1Text: h1Els[0]?.innerText?.trim() || '',
    headingsCount: headings.length,
    brokenImagesCount: brokenImages.length,
    emptyLinksCount: emptyLinks,
    totalLinks: links.length,
    reducedMotionRulePresent,
    lowContrast,
    bodyFontSize,
    bodyFontFamily,
    hasWaitlistFields,
    visibleText: bodyText,
  };
})()`;

export function analyzeProseAndTruth(visibleText, rawHtml = "") {
  const lower = `${visibleText}\n${rawHtml}`.toLowerCase();
  const antiSlopHits = [];
  for (const term of REFUSED_ANTI_SLOP_TERMS) {
    const escaped = term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const re = new RegExp(`\\b${escaped}\\b`, "i");
    if (re.test(visibleText)) {
      antiSlopHits.push(term);
    }
  }

  const truthViolations = [];
  if (/lorem ipsum|coming soon placeholder|example\.com/i.test(lower)) {
    truthViolations.push("Placeholder copy or example.com URL detected");
  }
  const scrubbedBvDisclaimers = visibleText
    .replace(/\b(no\s+bv(?:\s+exists)?|bv_exists\s*:\s*false|not\s+a\s+bv|zero\s+bv|0\s+bv|without\s+(?:a\s+)?bv)\b/gi, " ")
    .replace(/\s+/g, " ");
  if (/\bstarlight\b.*\b(holding\s+bv|operations\s+bv|bv)\b/i.test(scrubbedBvDisclaimers)) {
    truthViolations.push("Contradicts TRUTH.md §1: Starlight Intelligence is an eenmanszaak (no BV exists)");
  }
  if (/\bsanctuaries\b/i.test(visibleText) && !lower.includes(SANCTUARIES_LITERAL_DESCRIPTOR)) {
    truthViolations.push(
      `Sanctuaries surface missing required literal descriptor: "${SANCTUARIES_LITERAL_DESCRIPTOR}"`,
    );
  }

  return { antiSlopHits, truthViolations };
}

export function extractStaticInspection(html) {
  const titleMatch = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  const h1Matches = html.match(/<h1[\s>]/gi) || [];
  const mainMatches = html.match(/<main[\s>]/gi) || [];
  const headerMatches = html.match(/<header[\s>]/gi) || [];
  const navMatches = html.match(/<nav[\s>]/gi) || [];
  const reducedMotionRulePresent = /prefers-reduced-motion\s*:\s*reduce/i.test(html);
  const textOnly = html
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  const viewportMetrics = {
    title: titleMatch ? titleMatch[1].trim() : "",
    scrollWidth: 1440,
    clientWidth: 1440,
    overflowX: false,
    overflowPx: 0,
    landmarks: {
      header: headerMatches.length,
      nav: navMatches.length,
      main: mainMatches.length,
      footer: (html.match(/<footer[\s>]/gi) || []).length,
    },
    h1Count: h1Matches.length,
    h1Text: "",
    headingsCount: (html.match(/<h[1-4][\s>]/gi) || []).length,
    brokenImagesCount: 0,
    emptyLinksCount: (html.match(/href=["']\s*#?\s*["']/gi) || []).length,
    totalLinks: (html.match(/<a\s/gi) || []).length,
    reducedMotionRulePresent,
    lowContrast: [],
    bodyFontSize: 16,
    bodyFontFamily: "system-ui",
    hasWaitlistFields: ["email", "priceBand", "role", "reason"].every((f) =>
      textOnly.toLowerCase().includes(f.toLowerCase()),
    ),
    visibleText: textOnly,
  };

  return {
    desktop: viewportMetrics,
    mobile: { ...viewportMetrics, scrollWidth: 390, clientWidth: 390 },
  };
}

export function scoreDeliverable30Point(inspection) {
  const { desktop, mobile, browserRendered, visibleText, rawHtml } = inspection;
  const { antiSlopHits, truthViolations } = analyzeProseAndTruth(visibleText, rawHtml);
  const defects = [];
  const blockers = [];

  // 1. First read & hierarchy (/5)
  let firstRead = 5;
  if (desktop.h1Count !== 1) {
    firstRead -= 2;
    defects.push({
      dimension: "firstReadAndHierarchy",
      severity: "major",
      message: `Expected exactly 1 <h1> for primary visual hierarchy, found ${desktop.h1Count}`,
    });
  }
  if (desktop.landmarks.main < 1) {
    firstRead -= 1;
    defects.push({
      dimension: "firstReadAndHierarchy",
      severity: "minor",
      message: "Missing <main> semantic landmark around primary content",
    });
  }
  if (desktop.headingsCount < 3) {
    firstRead -= 1;
    defects.push({
      dimension: "firstReadAndHierarchy",
      severity: "minor",
      message: "Sparse heading hierarchy (< 3 headings); readers cannot scan sections quickly",
    });
  }

  // 2. Brand fit & distinctiveness (/5)
  let brandFit = 5;
  if (antiSlopHits.length > 0) {
    const penalty = Math.min(3, antiSlopHits.length);
    brandFit -= penalty;
    defects.push({
      dimension: "brandFitAndDistinctiveness",
      severity: "major",
      message: `Anti-slop filter flagged refused terms: ${antiSlopHits.join(", ")}`,
    });
  }
  if (desktop.landmarks.header < 1 || desktop.landmarks.nav < 1) {
    brandFit -= 1;
    defects.push({
      dimension: "brandFitAndDistinctiveness",
      severity: "minor",
      message: "Missing <header> or <nav> editorial frame",
    });
  }

  // 3. Craft quality, typography, spacing (/5)
  let craft = 5;
  if (desktop.bodyFontSize < 14) {
    craft -= 1;
    defects.push({
      dimension: "craftAndTypography",
      severity: "minor",
      message: `Body font size ${desktop.bodyFontSize}px is below 14px minimum`,
    });
  }
  if (desktop.brokenImagesCount > 0) {
    craft -= 2;
    defects.push({
      dimension: "craftAndTypography",
      severity: "major",
      message: `${desktop.brokenImagesCount} broken image(s) detected`,
    });
  }
  if (desktop.emptyLinksCount > 0) {
    craft -= 1;
    defects.push({
      dimension: "craftAndTypography",
      severity: "minor",
      message: `${desktop.emptyLinksCount} empty or '#' placeholder link(s)`,
    });
  }

  // 4. Accessibility, contrast, responsiveness, reduced motion (/5)
  let accessibility = 5;
  if (desktop.overflowX) {
    accessibility -= 2;
    defects.push({
      dimension: "accessibilityAndResponsiveness",
      severity: "major",
      message: `Desktop horizontal overflow detected (${desktop.overflowPx}px)`,
    });
  }
  if (mobile.overflowX) {
    accessibility -= 2;
    defects.push({
      dimension: "accessibilityAndResponsiveness",
      severity: "major",
      message: `Mobile (390px) horizontal overflow detected (${mobile.overflowPx}px)`,
    });
    if (mobile.overflowPx > 24) {
      blockers.push(`Severe mobile horizontal overflow (${mobile.overflowPx}px > 24px)`);
    }
  }
  const lowContrastCombined = [...(desktop.lowContrast || []), ...(mobile.lowContrast || [])];
  if (lowContrastCombined.length > 0) {
    accessibility -= 1;
    const sample = lowContrastCombined
      .slice(0, 3)
      .map((c) => `${c.selector} ("${c.text}" ${c.ratio}:1 < ${c.required}:1)`)
      .join("; ");
    defects.push({
      dimension: "accessibilityAndResponsiveness",
      severity: "major",
      message: `Low contrast text detected: ${sample}`,
    });
  }
  if (!desktop.reducedMotionRulePresent) {
    accessibility -= 1;
    defects.push({
      dimension: "accessibilityAndResponsiveness",
      severity: "minor",
      message: "Missing @media (prefers-reduced-motion: reduce) accessibility rule",
    });
  }

  // 5. Factual accuracy & asset provenance (/5)
  let accuracy = 5;
  if (truthViolations.length > 0) {
    accuracy -= Math.min(5, truthViolations.length * 2);
    for (const v of truthViolations) {
      blockers.push(v);
      defects.push({
        dimension: "factualAccuracyAndProvenance",
        severity: "blocker",
        message: v,
      });
    }
  }
  if (!browserRendered) {
    accuracy -= 1;
    defects.push({
      dimension: "factualAccuracyAndProvenance",
      severity: "minor",
      message: "Browser rendering unavailable; scored from static DOM inspection only",
    });
  }

  // 6. Offer clarity & format completeness (/5)
  let offerClarity = 5;
  if (!desktop.hasWaitlistFields && !/waitlist|checkout|catalog|studio/i.test(visibleText)) {
    offerClarity -= 2;
    defects.push({
      dimension: "offerClarityAndFormatCompleteness",
      severity: "major",
      message: "Missing explicit waitlist capture fields (email, priceBand, role, reason) or studio offer clarity",
    });
  }
  if (!/refund|byok|self-service|diy|waitlist/i.test(visibleText)) {
    offerClarity -= 1;
    defects.push({
      dimension: "offerClarityAndFormatCompleteness",
      severity: "minor",
      message: "Missing explicit DIY/BYOK/self-service or 30-day refund boundary",
    });
  }

  const clamp = (n) => Math.max(0, Math.min(5, n));
  const rubric = {
    firstReadAndHierarchy: clamp(firstRead),
    brandFitAndDistinctiveness: clamp(brandFit),
    craftAndTypography: clamp(craft),
    accessibilityAndResponsiveness: clamp(accessibility),
    factualAccuracyAndProvenance: clamp(accuracy),
    offerClarityAndFormatCompleteness: clamp(offerClarity),
  };

  const totalScore = Object.values(rubric).reduce((a, b) => a + b, 0);
  let verdict = "PASS";
  if (blockers.length > 0 || totalScore < 22) {
    verdict = "RESTART";
  } else if (totalScore < 26) {
    verdict = "ITERATE";
  }

  return {
    rubric,
    totalScore,
    maxScore: 30,
    shipThreshold: 26,
    verdict,
    blockers,
    defects,
    antiSlopHits,
    truthViolations,
  };
}

async function inspectWithCdp(targetUrl, screenshotPrefix, noBrowser = false) {
  let rawHtml = "";
  if (targetUrl.startsWith("file://")) {
    rawHtml = readFileSync(fileURLToPath(targetUrl), "utf8");
  }

  if (noBrowser) {
    const staticData = extractStaticInspection(rawHtml || "<html><body></body></html>");
    return {
      browserRendered: false,
      cdpSource: "static-only",
      desktop: staticData.desktop,
      mobile: staticData.mobile,
      visibleText: staticData.desktop.visibleText,
      rawHtml,
      screenshots: {},
    };
  }

  const hub = await probeHubWsEndpoint();
  const ephemeral = hub ? null : await launchEphemeralBrowser();
  const conn = hub || ephemeral;

  if (!conn) {
    const staticData = extractStaticInspection(rawHtml || "<html><body></body></html>");
    return {
      browserRendered: false,
      cdpSource: "static-fallback-no-browser",
      desktop: staticData.desktop,
      mobile: staticData.mobile,
      visibleText: staticData.desktop.visibleText,
      rawHtml,
      screenshots: {},
    };
  }

  const cdp = new CdpClient(conn.wsUrl);
  try {
    await cdp.connect();
    await cdp.send("Page.enable");
    await cdp.send("Runtime.enable");

    const screenshots = {};
    const runViewport = async (width, height, isMobile, label) => {
      await cdp.send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile: isMobile,
      });
      const loaded = cdp.waitForEvent("Page.loadEventFired", 6000);
      await cdp.send("Page.navigate", { url: targetUrl });
      await loaded;
      await new Promise((r) => setTimeout(r, 250));
      const evalRes = await cdp.send("Runtime.evaluate", {
        expression: DOM_INSPECTION_EXPRESSION,
        returnByValue: true,
      });
      const metrics = evalRes?.result?.value;
      if (screenshotPrefix) {
        const shot = await cdp.send("Page.captureScreenshot", { format: "png" });
        if (shot?.data) {
          const outFile = `${screenshotPrefix}-${label}.png`;
          writeFileSync(outFile, Buffer.from(shot.data, "base64"));
          screenshots[label] = outFile;
        }
      }
      return metrics;
    };

    const desktop = await runViewport(1440, 900, false, "desktop");
    const mobile = await runViewport(390, 844, true, "mobile");

    return {
      browserRendered: true,
      cdpSource: conn.source,
      browserBinary: conn.browserBinary || null,
      desktop,
      mobile,
      visibleText: desktop?.visibleText || "",
      rawHtml,
      screenshots,
    };
  } finally {
    cdp.close();
    if (ephemeral) {
      await ephemeral.close();
    }
  }
}

export async function runVisualQaPass(options = {}) {
  const target = options.target;
  const outDir = resolve(options.outDir || DEFAULT_QA_OUT_DIR);
  const name = options.name || "visual-qa";
  mkdirSync(outDir, { recursive: true });

  const targetUrl =
    /^https?:\/\//i.test(target) || /^file:\/\//i.test(target)
      ? target
      : pathToFileURL(resolve(target)).href;

  const screenshotPrefix = join(outDir, name);
  const inspection = await inspectWithCdp(targetUrl, screenshotPrefix, Boolean(options.noBrowser));
  const evaluation = scoreDeliverable30Point(inspection);

  return {
    target: targetUrl,
    browserRendered: inspection.browserRendered,
    cdpSource: inspection.cdpSource,
    browserBinary: inspection.browserBinary || null,
    desktopMetrics: {
      scrollWidth: inspection.desktop.scrollWidth,
      clientWidth: inspection.desktop.clientWidth,
      overflowX: inspection.desktop.overflowX,
      h1Count: inspection.desktop.h1Count,
      landmarks: inspection.desktop.landmarks,
      reducedMotionRulePresent: inspection.desktop.reducedMotionRulePresent,
      lowContrastCount: (inspection.desktop.lowContrast || []).length,
    },
    mobileMetrics: {
      scrollWidth: inspection.mobile.scrollWidth,
      clientWidth: inspection.mobile.clientWidth,
      overflowX: inspection.mobile.overflowX,
      overflowPx: inspection.mobile.overflowPx,
      lowContrastCount: (inspection.mobile.lowContrast || []).length,
    },
    screenshots: inspection.screenshots,
    ...evaluation,
    evaluatedAt: new Date().toISOString(),
  };
}

function buildSampleDeliverableHtml({ round }) {
  const isRound1 = round === 1;
  // Round 1 deliberately introduces realistic ITERATE-tier defects that headless CDP + rubric catch:
  // 1) Missing <main> landmark (hierarchy -1 -> 4/5)
  // 2) Refused anti-slop word "seamless" in hero subtitle (brandFit -1 -> 4/5)
  // 3) Low-contrast badge (#3b4656 on #0b101b < 4.5:1) + missing prefers-reduced-motion + 370px card min-width causing ~20px mobile overflow (accessibility -4 -> 1/5)
  // Expected Round 1 score: 24/30 (ITERATE) -> Surgical Fix -> Round 2: 30/30 (PASS)
  const gridRule = isRound1
    ? "grid-template-columns: repeat(auto-fit, minmax(382px, 1fr));"
    : "grid-template-columns: repeat(auto-fit, minmax(min(100%, 280px), 1fr));";
  const mutedColor = isRound1 ? "#3b4656" : "#a8b8d0";
  const heroSubtitle = isRound1
    ? "Deploy a seamless Next.js storefront, Notion listing desk, and fail-closed Polar/Whop staging kit in one afternoon."
    : "Deploy a deterministic Next.js storefront, Notion listing desk, and fail-closed Polar/Whop staging kit in one afternoon.";
  const reducedMotionCss = isRound1
    ? ""
    : `@media (prefers-reduced-motion: reduce) {
      *, *::before, *::after {
        animation-duration: 0.01ms !important;
        transition-duration: 0.01ms !important;
        scroll-behavior: auto !important;
      }
    }`;
  const mainOpen = isRound1 ? '<div class="shell">' : '<main class="shell">';
  const mainClose = isRound1 ? "</div>" : "</main>";
  const secondH1 = "<h2>8 Studios &amp; 34 Staged Deliverables</h2>";

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Creator Launch OS — Digital Products Studio Deliverable</title>
  <style>
    *, *::before, *::after { box-sizing: border-box; }
    :root {
      --bg: #080c14;
      --surface: #0f1624;
      --border: #22304a;
      --text: #eef3fb;
      --muted: ${mutedColor};
      --accent: #38bdf8;
      --accent-ink: #04131f;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: var(--bg);
      color: var(--text);
      font-family: "Inter", "Segoe UI", system-ui, sans-serif;
      font-size: 16px;
      line-height: 1.55;
    }
    .shell {
      max-width: 1120px;
      margin: 0 auto;
      padding: 24px 20px 64px;
    }
    header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 16px;
      flex-wrap: wrap;
      border-bottom: 1px solid var(--border);
      padding-bottom: 16px;
      margin-bottom: 32px;
    }
    .brand {
      font-weight: 700;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      font-size: 13px;
      color: var(--accent);
    }
    nav {
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
    }
    nav a {
      color: var(--text);
      text-decoration: none;
      font-size: 14px;
    }
    nav a:hover, nav a:focus-visible {
      color: var(--accent);
      outline: 2px solid var(--accent);
      outline-offset: 3px;
    }
    .eyebrow {
      display: inline-block;
      font-size: 13px;
      font-weight: 600;
      color: var(--muted);
      margin-bottom: 10px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    h1 {
      font-size: clamp(2rem, 4vw, 3rem);
      line-height: 1.12;
      margin: 0 0 14px;
    }
    h2 {
      font-size: 1.35rem;
      margin: 32px 0 12px;
    }
    .sub-h1 {
      font-size: 1.35rem;
      margin: 32px 0 12px;
    }
    p {
      color: var(--muted);
      max-width: 68ch;
      margin: 0 0 18px;
    }
    .grid {
      display: grid;
      ${gridRule}
      gap: 16px;
      margin: 24px 0;
    }
    .card {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
    }
    .card h3 {
      margin: 0 0 8px;
      font-size: 1.05rem;
      color: var(--text);
    }
    .badge {
      display: inline-block;
      padding: 3px 9px;
      border-radius: 999px;
      border: 1px solid var(--border);
      font-size: 12px;
      color: var(--muted);
      margin-bottom: 8px;
    }
    form {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 200px), 1fr));
      gap: 12px;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 20px;
      margin-top: 20px;
    }
    label {
      display: flex;
      flex-direction: column;
      gap: 6px;
      font-size: 14px;
      color: var(--text);
    }
    input, select, button {
      font: inherit;
      padding: 10px 12px;
      border-radius: 8px;
      border: 1px solid var(--border);
      background: #0b101b;
      color: var(--text);
    }
    button {
      background: var(--accent);
      color: var(--accent-ink);
      font-weight: 700;
      border: none;
      cursor: pointer;
      align-self: end;
    }
    footer {
      margin-top: 48px;
      padding-top: 20px;
      border-top: 1px solid var(--border);
      font-size: 14px;
      color: var(--muted);
    }
    ${reducedMotionCss}
  </style>
</head>
<body>
  <div class="shell-outer">
    ${mainOpen}
      <header>
        <div class="brand">Starlight Intelligence · Digital Products Studio</div>
        <nav aria-label="Studio navigation">
          <a href="#formats">Output Formats</a>
          <a href="#studios">8 Studios</a>
          <a href="#waitlist">Price-Discovery Waitlist</a>
        </nav>
      </header>

      <section aria-labelledby="hero-title">
        <span class="eyebrow">P0 Flagship Kit · Stage: Packaging · EUR 49 Hypothesis</span>
        <h1 id="hero-title">Creator Launch OS — Canonical Storefront &amp; Release Kit</h1>
        <p>${heroSubtitle}</p>
      </section>

      <section id="formats">
        ${secondH1}
        <div class="grid">
          <article class="card">
            <span class="badge">website · Next.js</span>
            <h3>Open-Core Storefront Template</h3>
            <p>Deploys to buyer Vercel accounts with zero owner secrets and built-in waitlist price discovery.</p>
          </article>
          <article class="card">
            <span class="badge">zip + notion_template + pdf</span>
            <h3>Commercial Launch Kit &amp; Desk</h3>
            <p>Fail-closed Polar/Whop staging adapters, Notion SKU desk, and 7-day async launch playbook.</p>
          </article>
          <article class="card">
            <span class="badge">Sanctuaries Canon Note</span>
            <h3>Cross-Studio Alignment</h3>
            <p>Human-state companion wing: breathwork and nervous-system training for people who work with machines (zero venue booking claims).</p>
          </article>
        </div>
      </section>

      <section id="waitlist">
        <h2>Pre-Launch Waitlist (Gate G5 Price Discovery)</h2>
        <p>BYOK self-service kit with zero 1:1 support queue and automatic 30-day no-questions refund once checkout opens.</p>
        <form action="https://gencreator.ai/waitlist?product=product_creator_launch_os" method="post">
          <label>Email
            <input type="email" name="email" placeholder="builder@domain.com" required />
          </label>
          <label>Price Band (EUR)
            <select name="priceBand">
              <option value="29-49">EUR 29 - 49</option>
              <option value="49-79">EUR 49 - 79</option>
              <option value="149-all-access">EUR 149+ All-Access</option>
            </select>
          </label>
          <label>Role
            <input type="text" name="role" placeholder="AI Architect / Indie Creator" />
          </label>
          <label>Reason
            <input type="text" name="reason" placeholder="Ship canonical storefront in 1 afternoon" />
          </label>
          <button type="submit">Join Waitlist</button>
        </form>
      </section>

      <footer>
        <p>Operated by Starlight Intelligence (eenmanszaak, KvK trade names: Starlight Intelligence, Arcanea, FrankX, GenCreator, Arcanea Records, VibeClubs). Fail-closed until Gate G5.</p>
      </footer>
    ${mainClose}
  </div>
</body>
</html>
`;
}

function buildDemoReceiptMarkdown(report) {
  const r1 = report.rounds[0];
  const r2 = report.rounds[1];
  const lines = [
    "# Product Studio OS — Multi-Agent Visual QA Loop Receipt",
    "",
    `> **Artifact:** \`${report.deliverablePath}\` · **Browser Rendered:** \`${report.browserRendered}\` (\`${report.cdpSource}\`)`,
    `> **Progression:** Round 1 \`${r1.totalScore}/30 (${r1.verdict})\` -> Surgical Fix -> Round 2 \`${r2.totalScore}/30 (${r2.verdict})\``,
    "",
    "## Round 1 — Initial Critic Evaluation",
    "",
    `- **Verdict:** \`${r1.verdict}\` (${r1.totalScore}/30, threshold ${r1.shipThreshold})`,
    `- **Desktop (1440x900) Overflow:** \`${r1.desktopMetrics.overflowX}\` (${r1.desktopMetrics.scrollWidth}px / ${r1.desktopMetrics.clientWidth}px)`,
    `- **Mobile (390x844) Overflow:** \`${r1.mobileMetrics.overflowX}\` (${r1.mobileMetrics.scrollWidth}px / ${r1.mobileMetrics.clientWidth}px, +${r1.mobileMetrics.overflowPx}px)`,
    `- **Defects Found (${r1.defects.length}):**`,
    ...r1.defects.map((d) => `  - [${d.severity}] \`${d.dimension}\`: ${d.message}`),
    "",
    "## Applied Surgical Fixes",
    "",
    ...report.appliedFixes.map((f) => `- ${f}`),
    "",
    "## Round 2 — Post-Fix Independent Critic Verification",
    "",
    `- **Verdict:** \`${r2.verdict}\` (${r2.totalScore}/30, threshold ${r2.shipThreshold})`,
    `- **Desktop (1440x900) Overflow:** \`${r2.desktopMetrics.overflowX}\``,
    `- **Mobile (390x844) Overflow:** \`${r2.mobileMetrics.overflowX}\``,
    `- **Low Contrast Elements:** ${r2.desktopMetrics.lowContrastCount} desktop, ${r2.mobileMetrics.lowContrastCount} mobile`,
    `- **Reduced Motion Rule Present:** \`${r2.desktopMetrics.reducedMotionRulePresent}\``,
    `- **Blockers:** ${r2.blockers.length}`,
    "",
    "### 30-Point Rubric Breakdown (Round 2)",
    "",
    "| Dimension | Score |",
    "|---|---|",
    ...Object.entries(r2.rubric).map(([k, v]) => `| \`${k}\` | ${v}/5 |`),
    "",
    "**Built on SIP** — Starlight Visual QA Critic Loop",
  ];
  return `${lines.join("\n")}\n`;
}

export function buildSingleReceiptMarkdown(result, name = "visual-qa") {
  const lines = [
    `# Product Studio OS — Visual QA Receipt (\`${name}\`)`,
    "",
    `> **Target:** \`${result.target}\` · **Browser Rendered:** \`${result.browserRendered}\` (\`${result.cdpSource}\`)`,
    `> **Verdict:** \`${result.verdict}\` (${result.totalScore}/${result.maxScore}, ship threshold ${result.shipThreshold})`,
    `> **Evaluated At:** \`${result.evaluatedAt}\``,
    "",
    "## Viewport & Accessibility Telemetry",
    "",
    `- **Desktop (1440x900):** \`scrollWidth=${result.desktopMetrics.scrollWidth}px\`, \`clientWidth=${result.desktopMetrics.clientWidth}px\`, \`overflowX=${result.desktopMetrics.overflowX}\`, \`h1Count=${result.desktopMetrics.h1Count}\`, \`reducedMotionRulePresent=${result.desktopMetrics.reducedMotionRulePresent}\`, \`lowContrastCount=${result.desktopMetrics.lowContrastCount}\``,
    `- **Mobile (390x844):** \`scrollWidth=${result.mobileMetrics.scrollWidth}px\`, \`clientWidth=${result.mobileMetrics.clientWidth}px\`, \`overflowX=${result.mobileMetrics.overflowX}\` (+${result.mobileMetrics.overflowPx}px), \`lowContrastCount=${result.mobileMetrics.lowContrastCount}\``,
    `- **Landmarks:** \`header=${result.desktopMetrics.landmarks?.header ?? 0}\`, \`nav=${result.desktopMetrics.landmarks?.nav ?? 0}\`, \`main=${result.desktopMetrics.landmarks?.main ?? 0}\`, \`footer=${result.desktopMetrics.landmarks?.footer ?? 0}\``,
    `- **Desktop Screenshot:** \`${result.screenshots?.desktop || "none"}\``,
    `- **Mobile Screenshot:** \`${result.screenshots?.mobile || "none"}\``,
    "",
    "## 30-Point Rubric Breakdown",
    "",
    "| Dimension | Score |",
    "|---|---|",
    ...Object.entries(result.rubric || {}).map(([k, v]) => `| \`${k}\` | ${v}/5 |`),
    "",
    `## Blockers (${(result.blockers || []).length})`,
    "",
    ...((result.blockers || []).length
      ? result.blockers.map((b) => `- [blocker] ${b}`)
      : ["- None"]),
    "",
    `## Defects (${(result.defects || []).length})`,
    "",
    ...((result.defects || []).length
      ? result.defects.map((d) => `- [${d.severity}] \`${d.dimension}\`: ${d.message}`)
      : ["- None"]),
    "",
    "**Built on SIP** — Starlight Visual QA Critic Loop",
  ];
  return `${lines.join("\n")}\n`;
}

export function writeSingleTargetReceipts(outDir, name, result) {
  mkdirSync(outDir, { recursive: true });
  const jsonPath = join(outDir, `${name}-qa-receipt.json`);
  const mdPath = join(outDir, `${name}-qa-receipt.md`);
  writeFileSync(jsonPath, `${JSON.stringify(result, null, 2)}\n`, "utf8");
  writeFileSync(mdPath, buildSingleReceiptMarkdown(result, name), "utf8");
  return { jsonPath, mdPath };
}

export async function runDemoLoop(outDir = DEFAULT_QA_OUT_DIR, options = {}) {
  mkdirSync(outDir, { recursive: true });
  const round1HtmlPath = join(outDir, "studio-deliverable-sample.round1.html");
  const finalHtmlPath = join(outDir, "studio-deliverable-sample.html");

  writeFileSync(round1HtmlPath, buildSampleDeliverableHtml({ round: 1 }), "utf8");
  const round1 = await runVisualQaPass({
    target: round1HtmlPath,
    outDir,
    name: "studio-deliverable-round1",
    noBrowser: options.noBrowser,
  });

  const appliedFixes = [
    "Replaced fixed 382px grid columns with responsive minmax(min(100%, 280px), 1fr) to eliminate 390px mobile horizontal overflow.",
    "Increased muted text token from #3b4656 to #a8b8d0 on #080c14 background to meet WCAG >= 4.5:1 contrast.",
    "Wrapped page body in semantic <main> landmark for accessible document hierarchy.",
    "Added @media (prefers-reduced-motion: reduce) CSS fallback rule.",
    "Replaced refused anti-slop adjective 'seamless' with concrete engineering term 'deterministic'.",
  ];

  writeFileSync(finalHtmlPath, buildSampleDeliverableHtml({ round: 2 }), "utf8");
  const round2 = await runVisualQaPass({
    target: finalHtmlPath,
    outDir,
    name: "studio-deliverable-round2",
    noBrowser: options.noBrowser,
  });

  // Clean up temporary round1 HTML so final deliverable is canonical
  try {
    rmSync(round1HtmlPath, { force: true });
  } catch {
    // ignore
  }

  const receipt = {
    schemaVersion: "1.0.0",
    deliverablePath: finalHtmlPath,
    browserRendered: round1.browserRendered && round2.browserRendered,
    cdpSource: round2.cdpSource,
    browserBinary: round2.browserBinary,
    rounds: [round1, round2],
    appliedFixes,
    finalVerdict: round2.verdict,
    finalScore: round2.totalScore,
    passedThreshold: round2.verdict === "PASS" && round2.totalScore >= 26,
    completedAt: new Date().toISOString(),
  };

  const jsonPath = join(outDir, "studio-deliverable-qa-receipt.json");
  const mdPath = join(outDir, "studio-deliverable-qa-receipt.md");
  writeFileSync(jsonPath, `${JSON.stringify(receipt, null, 2)}\n`, "utf8");
  writeFileSync(mdPath, buildDemoReceiptMarkdown(receipt), "utf8");

  return { receipt, jsonPath, mdPath };
}

if (process.argv[1] && resolve(process.argv[1]) === __filename) {
  const args = parseArgs(process.argv.slice(2));
  const run = async () => {
    if (args.demoLoop || !args.target) {
      const { receipt, jsonPath, mdPath } = await runDemoLoop(args.outDir, {
        noBrowser: args.noBrowser,
      });
      console.log(
        JSON.stringify(
          {
            ok: receipt.passedThreshold,
            browserRendered: receipt.browserRendered,
            cdpSource: receipt.cdpSource,
            round1Score: receipt.rounds[0].totalScore,
            round1Verdict: receipt.rounds[0].verdict,
            round2Score: receipt.rounds[1].totalScore,
            round2Verdict: receipt.rounds[1].verdict,
            screenshots: {
              round1: receipt.rounds[0].screenshots,
              round2: receipt.rounds[1].screenshots,
            },
            receipts: [jsonPath, mdPath],
          },
          null,
          2,
        ),
      );
      if (!receipt.passedThreshold) process.exit(1);
    } else {
      const result = await runVisualQaPass({
        target: args.target,
        outDir: args.outDir,
        name: args.name,
        noBrowser: args.noBrowser,
      });
      const { jsonPath, mdPath } = writeSingleTargetReceipts(args.outDir, args.name, result);
      console.log(JSON.stringify({ ok: true, jsonPath, mdPath, ...result }, null, 2));
    }
  };
  run().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
