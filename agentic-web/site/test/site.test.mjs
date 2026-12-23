// Builds the site into a temp folder, serves it over HTTP and checks what an agent and a reader get.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { checkCopy, checkManifest, parseManifestText } from "../../bcm/lib/bcm.mjs";
import { htmlToText } from "../../bcm/bcm.mjs";
import { render } from "../markdown.mjs";

const kit = join(dirname(fileURLToPath(import.meta.url)), "..", "..");
const build = (out, args = [], env = {}) => execFileSync(process.execPath, [join(kit, "site", "build.mjs"), out, ...args], { env: { ...process.env, VERCEL_ENV: "", ...env }, encoding: "utf8" });
const read = (...p) => readFileSync(join(...p), "utf8");
let dir, out;
before(() => { dir = mkdtempSync(join(tmpdir(), "sl-site-")); out = join(dir, "site"); build(out); });
after(() => rmSync(dir, { recursive: true, force: true }));

const PAGES = ["index.html", "spec/index.html", "quickstart/index.html", "validate/index.html"];

test("the served manifest and schema are the reference files, byte for byte", () => {
  assert.equal(read(out, ".well-known/brand-context.json"), read(kit, "bcm/examples/starlight.brand-context.json"));
  const schema = read(out, "schemas/brand-context.v0.1.schema.json");
  assert.equal(schema, read(kit, "bcm/brand-context.v0.1.schema.json"));
  assert.equal(new URL(JSON.parse(schema).$id).pathname, "/schemas/brand-context.v0.1.schema.json");
});

test("a preview host is added to the built manifest only", () => {
  const p = join(dir, "preview");
  build(p, [], { VERCEL_ENV: "preview", VERCEL_URL: "abc.vercel.app", VERCEL_BRANCH_URL: "" });
  const m = parseManifestText(read(p, ".well-known/brand-context.json"));
  assert.deepEqual(m.brand.domains, ["starlightintelligence.ai", "starlightintelligence.org", "abc.vercel.app"]);
  assert.equal(checkManifest(m, { origin: "https://abc.vercel.app" }).ok, true);
  // Production builds never widen the brand's domains, whatever Vercel sets.
  const q = join(dir, "production");
  build(q, [], { VERCEL_ENV: "production", VERCEL_URL: "abc.vercel.app" });
  assert.equal(read(q, ".well-known/brand-context.json"), read(out, ".well-known/brand-context.json"));
});

test("page copy passes the gate at the state the manifest gives each claim", () => {
  const m = parseManifestText(read(out, ".well-known/brand-context.json"));
  const cite = m.claims.registry.map((c) => c.id);
  const errors = (page, cited) => checkCopy(m, htmlToText(read(out, page)), { cite: cited, publish: true }).findings.filter((f) => f.level === "error");
  assert.deepEqual(errors("index.html", cite), []);
  for (const page of ["spec/index.html", "validate/index.html"]) assert.deepEqual(errors(page, ["brand-context-manifest"]), [], page);
  // The quickstart shows a command that gates a deliberately bad sentence; those two phrases are the only errors.
  assert.deepEqual(errors("quickstart/index.html", ["brand-context-manifest"]).map((f) => f.message), ['avoided phrase "revolutionize"', 'avoided phrase "seamless"']);
});

test("the landing page shows every claim, action and offer in the manifest", () => {
  const m = JSON.parse(read(out, ".well-known/brand-context.json"));
  const text = htmlToText(read(out, "index.html"));
  for (const c of m.claims.registry) assert.ok(text.includes(c.statement), c.id);
  for (const o of m.offers) assert.ok(text.includes(o.name), o.id);
  const { value } = JSON.parse(read(kit, "..", "metrics/current.json")).metrics.registered_agents;
  assert.ok(text.includes(`${value} agents, counted on`));
});

test("every internal link and asset resolves, and nothing advertises an agent card", () => {
  for (const page of PAGES) {
    const html = read(out, page);
    const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((x) => x[1]));
    const refs = [...html.matchAll(/(?:href|src)="([^"]+)"/g)].map((x) => x[1])
      .concat([...html.matchAll(/srcset="([^"]+)"/g)].flatMap((x) => x[1].split(",").map((s) => s.trim().split(" ")[0])));
    for (const ref of refs) {
      if (ref.startsWith("https://")) continue;
      if (ref.startsWith("#")) { assert.ok(ids.has(ref.slice(1)), `${page}: ${ref}`); continue; }
      assert.ok(ref.startsWith("/"), `${page}: relative reference ${ref}`);
      const file = join(out, ref.split("#")[0]);
      assert.ok(existsSync(file) && (!statSync(file).isDirectory() || existsSync(join(file, "index.html"))), `${page}: ${ref}`);
    }
  }
  assert.ok(!existsSync(join(out, ".well-known/agent-card.json")));
  const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => e.isDirectory() ? walk(join(d, e.name)) : join(d, e.name));
  for (const f of walk(out).filter((f) => /\.(txt|json)$/.test(f) && !f.includes("schemas"))) assert.ok(!read(f).includes("agent-card.json"), f);
});

test("pages need no inline script or style, so the CSP stays strict", () => {
  for (const page of PAGES) {
    const html = read(out, page);
    assert.doesNotMatch(html, /<style|\sstyle="|\son\w+="/, page);
    for (const [tag] of html.matchAll(/<script[^>]*>/g)) assert.match(tag, /src="|application\/ld\+json/, page);
  }
  const csp = JSON.parse(read(out, "vercel.json")).headers[0].headers[0];
  assert.equal(csp.key, "Content-Security-Policy");
  assert.ok(!csp.value.includes("unsafe"));
});

test("bcm check --url reads the site over HTTP with the right content type", async () => {
  // The brand's hosts are not this machine, so the run must reach the file, accept its type and fail S1 only.
  const server = createServer((q, r) => { r.writeHead(200, { "content-type": "application/json; charset=utf-8" }); r.end(read(out, q.url)); });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  try {
    const { spawn } = await import("node:child_process");
    const child = spawn(process.execPath, [join(kit, "bcm/bcm.mjs"), "check", "--url", `http://127.0.0.1:${server.address().port}`, "--json"]);
    let text = "";
    for await (const c of child.stdout) text += c;
    const r = JSON.parse(text);
    assert.deepEqual(r.schemaErrors, []);
    assert.deepEqual(r.findings.map((f) => f.id), ["S1"]);
  } finally { server.close(); }
});

test("security.txt is current, and an origin adds a sitemap of real pages", () => {
  const expires = /^Expires: (.+)$/m.exec(read(out, ".well-known/security.txt"))[1];
  assert.ok(new Date(expires) > new Date());
  assert.ok(!existsSync(join(out, "sitemap.xml")));
  const p = join(dir, "origin");
  build(p, ["--origin", "https://starlightintelligence.ai"]);
  const urls = [...read(p, "sitemap.xml").matchAll(/<loc>([^<]+)</g)].map((x) => new URL(x[1]).pathname);
  assert.equal(urls.length, PAGES.length);
  for (const u of urls) assert.ok(existsSync(join(p, u, "index.html")), u);
});

test("the Markdown renderer escapes HTML and refuses what it cannot render", () => {
  assert.equal(render("a <b> `x < y` **c** [d](https://e.example/?a=1&b=2)").html, '<p>a &lt;b&gt; <code>x &lt; y</code> <strong>c</strong> <a href="https://e.example/?a=1&amp;b=2">d</a></p>');
  assert.throws(() => render("[x](javascript:alert)"), /unsupported link/);
  assert.throws(() => render("```\nopen"), /unclosed/);
});
