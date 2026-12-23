import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import http from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { starterManifest } from "../../bcm/lib/bcm.mjs";
import { collect, isPublicAddress } from "../lib/collect.mjs";
import { decodeEntities, readHtml } from "../lib/html.mjs";
import { render } from "../lib/report.mjs";
import { isAllowed, parseRobots } from "../lib/robots.mjs";
import { CHECKS, PILLARS, score, unsupportedClaims } from "../lib/score.mjs";

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const SITE = "https://acme.example";
const NOW = new Date("2026-12-23T12:00:00Z");
const words = "Acme repairs bicycles in Utrecht and lends you a spare while you wait. ".repeat(14);
const ld = (o) => `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", ...o })}</script>`;

const GOOD = {
  "/": { type: "text/html", body: `<!doctype html><html lang="en"><head><title>Acme | Bicycle repair</title>
    <meta property="og:site_name" content="Acme"><meta name="description" content="Acme repairs bicycles in Utrecht within a day and lends you a spare.">
    <link rel="canonical" href="${SITE}/">${ld({ "@type": "Organization", name: "Acme", url: SITE, logo: `${SITE}/l.png`, email: "hi@acme.example", sameAs: ["https://a.example/acme", "https://b.example/acme"] })}</head>
    <body><p>${words}</p><a href="/pricing">Pricing</a><a href="/contact">Contact</a><a href="/privacy">Privacy</a><a href="/terms">Terms</a></body></html>`, md: "# Acme" },
  "/pricing": { type: "text/html", body: `<html><body><p>Repair from €40</p>${ld({ "@type": "Offer", price: "40", priceCurrency: "EUR" })}</body></html>` },
  "/contact": { type: "text/html", body: `<html><body><a href="mailto:hi@acme.example">Mail</a></body></html>` },
  "/robots.txt": { type: "text/plain", body: `User-agent: *\nContent-Signal: search=yes, ai-input=yes, ai-train=no\nAllow: /\nSitemap: ${SITE}/sitemap.xml\n` },
  "/sitemap.xml": { type: "application/xml", body: "<urlset></urlset>" },
  "/llms.txt": { type: "text/plain", body: "# Acme\n\n> Bicycle repair\n\n- [Pricing](/pricing)\n" },
  "/.well-known/security.txt": { type: "text/plain", body: "Contact: mailto:s@acme.example\nExpires: 2027-06-01T00:00:00Z\n" },
  "/.well-known/brand.md": { type: "text/markdown", body: `# Acme\n${words}` },
  "/.well-known/ai-catalog.json": { type: "application/json", body: JSON.stringify({ entries: [{ identifier: "x" }] }) },
};

let server;
let via;
let site;
let log;
before(async () => {
  server = http.createServer((req, res) => {
    log.push({ method: req.method, path: req.url, at: Date.now(), ua: req.headers["user-agent"] });
    const f = typeof site === "function" ? site(req) : site[req.url];
    if (!f) { res.writeHead(404, { "content-type": "text/plain" }); return res.end("no"); }
    if (f.md && /^text\/markdown/.test(req.headers.accept)) { res.writeHead(200, { "content-type": "text/markdown" }); return res.end(f.md); }
    res.writeHead(f.status ?? 200, { "content-type": f.type ?? "text/plain", ...f.headers });
    res.end(f.body ?? "");
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  via = `http://127.0.0.1:${server.address().port}`;
});
after(() => server.close());

const audit = async (pages, opts = {}) => {
  site = pages; log = [];
  const evidence = await collect(SITE, { via, delay: 0, now: NOW, ...opts });
  return { evidence, report: score(evidence), log };
};
const status = (r, id) => r.checks.find((c) => c.id === id).status;

test("a complete site passes every applicable check", async () => {
  const { report, evidence, log: seen } = await audit(GOOD);
  assert.deepEqual(report.checks.filter((c) => !["pass", "n/a"].includes(c.status)).map((c) => `${c.id} ${c.summary}`), []);
  assert.equal(report.score, 100);
  assert.equal(report.brandName, "Acme");
  assert.ok(seen.every((x) => x.method === "GET" && x.ua === "agent-ready-audit/0.1.0"));
  assert.ok(seen.length <= 26);
  assert.deepEqual(score(JSON.parse(JSON.stringify(evidence))), report, "same evidence, same report");
});

test("an empty script shell that answers 200 everywhere scores low and earns no file credit", async () => {
  const shell = { type: "text/html", body: "<!doctype html><title>App</title><div id=root></div>" };
  const { report } = await audit(() => shell);
  for (const id of ["I1", "I9", "I10", "T4", "T6", "A4"]) assert.equal(status(report, id), "fail", id);
  assert.ok(report.score < 40);
  assert.equal(report.level.name, "Opaque");
});

test("no score when the homepage cannot be judged", async () => {
  for (const [home, reason] of [
    [{ status: 403, type: "text/html", headers: { "cf-mitigated": "challenge" } }, /bot challenge/],
    [{ status: 503 }, /503/],
    [{ type: "application/pdf", body: "%PDF" }, /not an HTML page/],
  ]) {
    const { report } = await audit({ "/": home });
    assert.equal(report.score, null);
    assert.match(report.reason, reason);
  }
  const { report } = await audit((q) => (q.url === "/robots.txt" ? { status: 429 } : GOOD[q.url]));
  assert.match(report.reason, /robots\.txt for acme\.example could not be read \(the server answered 429\)/);
});

test("low coverage gives no score", async () => {
  const { evidence } = await audit(GOOD);
  for (const [k, r] of Object.entries(evidence.responses)) if (k !== "home") { r.status = 0; r.error = "timeout"; }
  evidence.responses.home.body = `<html><body><p>${words}</p></body></html>`;
  const report = score(evidence);
  assert.ok(report.coverage < 70);
  assert.equal(report.score, null);
});

test("robots.txt binds the audit itself", async () => {
  const { log: seen, report } = await audit({ ...GOOD, "/robots.txt": { body: "User-agent: agent-ready-audit\nDisallow: /pricing\nDisallow: /llms.txt\n" } });
  assert.ok(!seen.some((x) => ["/pricing", "/llms.txt"].includes(x.path)));
  assert.equal(status(report, "I10"), "unknown");
  const all = await audit({ ...GOOD, "/robots.txt": { body: "User-agent: *\nDisallow: /\n" } });
  assert.deepEqual(all.log.map((x) => x.path), ["/robots.txt"]);
  assert.equal(all.report.score, null);
});

test("requests are spaced", async () => {
  const { log: seen } = await audit({ "/": GOOD["/"] }, { delay: 40 });
  for (let i = 1; i < seen.length; i++) assert.ok(seen[i].at - seen[i - 1].at >= 35);
});

test("blocking answer agents costs points; blocking training crawlers does not", async () => {
  const signal = "Content-Signal: search=yes, ai-input=yes, ai-train=no\n";
  const train = await audit({ ...GOOD, "/robots.txt": { body: `User-agent: *\n${signal}Allow: /\n\nUser-agent: GPTBot\nUser-agent: ClaudeBot\nUser-agent: CCBot\nDisallow: /\n` } });
  assert.equal(status(train.report, "I2"), "pass");
  const answer = await audit({ ...GOOD, "/robots.txt": { body: `User-agent: *\n${signal}Allow: /\n\nUser-agent: ChatGPT-User\nDisallow: /\n` } });
  assert.equal(status(answer.report, "I2"), "partial");
  assert.equal(status(answer.report, "T7"), "fail", "ai-input=yes contradicts the block");
});

test("a valid manifest, brand.md and brand.json earn the same credit; a broken manifest earns none", async () => {
  const { "/.well-known/brand.md": brandMd, ...rest } = GOOD;
  const manifest = starterManifest({ name: "Acme", domain: "acme.example", now: NOW });
  const variants = {
    bcm: { "/.well-known/brand-context.json": { type: "application/json", body: JSON.stringify(manifest) } },
    md: { "/.well-known/brand.md": brandMd },
    json: { "/.well-known/brand.json": { type: "application/json", body: JSON.stringify({ house: { name: "Acme" } }) } },
  };
  for (const [k, extra] of Object.entries(variants)) assert.equal(status((await audit({ ...rest, ...extra })).report, "T6"), "pass", k);
  const bad = await audit({ ...rest, "/.well-known/brand-context.json": { type: "application/json", body: "{}" } });
  assert.equal(status(bad.report, "T6"), "fail");
});

test("an agent card whose endpoint is gone gets half credit", async () => {
  const card = { "/.well-known/agent-card.json": { type: "application/json", body: JSON.stringify({ name: "Acme agent", url: `${SITE}/a2a` }) } };
  const { report } = await audit({ ...GOOD, ...card });
  assert.equal(status(report, "A4"), "partial");
  const live = await audit({ ...GOOD, ...card, "/a2a": { status: 405 } });
  assert.equal(status(live.report, "A4"), "pass");
});

test("private and odd targets are refused", async () => {
  for (const a of ["127.0.0.1", "10.1.2.3", "169.254.169.254", "192.168.0.1", "100.64.0.1", "::1", "fe80::1", "fd00::1", "::ffff:127.0.0.1", "64:ff9b::7f00:1", "2002:7f00:1::"]) assert.equal(isPublicAddress(a), false, a);
  for (const a of ["93.184.215.14", "2606:4700::1111"]) assert.equal(isPublicAddress(a), true, a);
  for (const u of ["file:///etc/passwd", "http://localhost", "http://127.0.0.1", "http://2130706433", "http://[::1]", "http://intranet", "https://u:p@acme.example", "https://acme.example:8443", "http://db.internal"]) {
    await assert.rejects(collect(u, { delay: 0 }), undefined, u);
  }
  const { report } = await audit({ "/": { status: 302, headers: { location: "http://169.254.169.254/latest/" } } });
  assert.match(report.reason, /not a public host/);
  assert.equal(log.length, 2, "robots.txt and the redirect, nothing more");
});

test("hostile site text stays inert in every format", async () => {
  const evil = `<img src=x onerror=alert(1)>`;
  const { report } = await audit({ ...GOOD, "/": { type: "text/html", body: `<html><head><title>x</title><meta property="og:site_name" content="${evil.replace(/</g, "&lt;")}"><meta name="description" content="](javascript:alert(1)) | &#x202e; \`x\` &lt;script&gt;alert(1)&lt;/script&gt; padding padding"></head><body><p>${words}</p><p>Trusted by &lt;b&gt;everyone&lt;/b&gt; [x](http://evil.example)</p></body></html>` } });
  const html = render(report, "html");
  assert.ok(!html.includes("<img") && !html.includes("<script") && !/href="(?!https?:)/.test(html) && !html.includes("<b>"));
  const md = render(report, "md");
  assert.ok(!md.includes("<script") && !/(^|[^\\])\]\(/.test(md) && !md.includes("\u202e"));
  assert.ok(!render(report, "text").includes("\u202e"));
});

test("weights: emerging conventions hold at most a quarter of the score", () => {
  let emerging = 0;
  for (const [id, p] of Object.entries(PILLARS)) {
    const own = CHECKS.filter((c) => c.pillar === id);
    const sum = (l) => l.reduce((a, c) => a + c.weight, 0);
    emerging += (p.weight * sum(own.filter((c) => c.basis === "emerging"))) / sum(own);
  }
  assert.ok(emerging <= 25, `emerging share is ${emerging}`);
  assert.equal(Object.values(PILLARS).reduce((a, p) => a + p.weight, 0), 100);
  assert.equal(new Set(CHECKS.map((c) => c.id)).size, CHECKS.length);
});

test("html reader", () => {
  const p = readHtml(`<title>İ &amp; co</title><p>one<script>var x="<a href=/no>";</script> two</p><a href="/a"><svg aria-label="Mail"></svg></a><a href="/b"><svg></svg></a><!-- <a href="/c">c</a> --><input type="hidden"><label>Name <input name="n"></label><input name="bare">`);
  assert.equal(p.title, "İ & co");
  assert.deepEqual(p.anchors.map((a) => [a.href, a.named]), [["/a", true], ["/b", false]]);
  assert.deepEqual(p.controls.filter((c) => c.kind === "input").map((c) => c.named), [true, false]);
  assert.equal(decodeEntities("&#x41;&#66;&bogus;"), "AB&bogus;");
  const t = Date.now();
  readHtml("<".repeat(200_000) + "<a ".repeat(100_000) + '<a href="'.repeat(1000));
  assert.ok(Date.now() - t < 3000, "linear on hostile input");
});

test("robots.txt matching follows RFC 9309", () => {
  const r = parseRobots("User-agent: *\nDisallow: /a\nAllow: /a/b\nDisallow: /*.pdf$\n\nUser-agent: GPTBot\nDisallow: /\n");
  assert.equal(isAllowed(r, "x", "/a/c"), false);
  assert.equal(isAllowed(r, "x", "/a/b/c"), true);
  assert.equal(isAllowed(r, "x", "/f.pdf"), false);
  assert.equal(isAllowed(r, "x", "/f.pdfx"), true);
  assert.equal(isAllowed(r, "gptbot", "/z"), false);
});

test("the statement finder skips linked text and version numbers", () => {
  const b = (text, links = 0) => ({ text, links });
  const { shown } = unsupportedClaims([b("Trusted by millions of riders"), b("Trusted by many, see proof", 1), b("Works on 9.3.x and up"), b("Cuts cost by 40% a year")]);
  assert.deepEqual(shown, ["Trusted by millions of riders", "Cuts cost by 40% a year"]);
});

test("CLI: usage, offline scoring, --min, files", async () => {
  const run = (...a) => spawnSync(process.execPath, [here("../audit.mjs"), ...a], { encoding: "utf8" });
  assert.equal(run().status, 2);
  assert.equal(run("http://localhost").status, 2);
  assert.equal(run("acme.example", "--delay", "10").status, 2);
  const { evidence } = await audit({ "/": GOOD["/"] });
  const dir = mkdtempSync(join(tmpdir(), "audit-"));
  const file = join(dir, "e.json");
  writeFileSync(file, JSON.stringify(evidence));
  assert.match(run("--from", file).stdout, /Pre-launch build/);
  assert.equal(run("--from", file, "--min", "100").status, 1);
  assert.equal(run("--from", file, "--out", dir).status, 0);
  assert.deepEqual(readdirSync(join(dir, "acme.example")).sort(), ["brand-context.draft.json", "evidence.json", "report.html", "report.json", "report.md"]);
  assert.equal(JSON.parse(readFileSync(join(dir, "acme.example/brand-context.draft.json"))).brand.name, "Acme");
});

test("MCP server: both protocol eras, errors and refusals", async () => {
  const child = spawn(process.execPath, [here("../mcp.mjs")], { stdio: ["pipe", "pipe", "inherit"] });
  const waiting = new Map();
  createInterface({ input: child.stdout }).on("line", (l) => { const m = JSON.parse(l); waiting.get(m.id)?.(m); });
  let id = 0;
  const call = (method, params) => new Promise((r) => { waiting.set(++id, r); child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`); });
  const _meta = { "io.modelcontextprotocol/protocolVersion": "2026-07-28", "io.modelcontextprotocol/clientCapabilities": {} };
  try {
    const old = await call("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } });
    assert.equal(old.result.protocolVersion, "2025-06-18");
    assert.equal((await call("tools/list")).result.tools.length, 2);
    const found = (await call("server/discover", { _meta })).result;
    assert.ok(found.supportedVersions.includes("2026-07-28") && found.resultType === "complete" && found.ttlMs > 0);
    assert.equal((await call("tools/list", { _meta })).result.cacheScope, "public");
    assert.equal((await call("tools/list", { _meta: { ..._meta, "io.modelcontextprotocol/protocolVersion": "1999-01-01" } })).error.code, -32022);
    assert.equal((await call("tools/call", { name: "list_checks", _meta })).result.structuredContent.checks.length, CHECKS.length);
    const refused = await call("tools/call", { name: "audit_site", arguments: { url: "http://169.254.169.254/" } });
    assert.ok(refused.result.isError);
    assert.match(refused.result.content[0].text, /not a public host/);
    assert.equal((await call("nope")).error.code, -32601);
  } finally { child.kill(); }
});
