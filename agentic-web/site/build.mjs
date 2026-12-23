#!/usr/bin/env node
// Builds the Starlight Intelligence site for the agentic web into one static folder.
//   node agentic-web/site/build.mjs <out-dir> [--origin https://host] [--ref <git ref>] [--preview-host <host>]...
//
// Everything a page says about claims, permissions and offers is read from the manifest here,
// at build time, so the page and the file an agent reads cannot disagree.
//
//   --origin        absolute origin the site will be served from: adds canonical and share-image URLs
//   --ref           git ref for links into this repository (default: main)
//   --preview-host  add a preview host to brand.domains IN THE BUILT COPY ONLY. Rule S1 says the
//                   serving host must be one of the brand's domains, and a preview host is not.
//                   On Vercel previews (VERCEL_ENV=preview) the deployment's hosts are added.

import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import { fileURLToPath } from "node:url";
import { lib, buildValidator } from "../validator/build.mjs";
import { escapeHtml as esc, render } from "./markdown.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const kit = join(here, "..");
const read = (...p) => readFileSync(join(kit, ...p), "utf8");
const src = (f) => read("site", "src", f).trimEnd();

const args = process.argv.slice(2);
const opt = { hosts: [], ref: "main" };
let out;
for (let i = 0; i < args.length; i++) {
  if (args[i] === "--origin") opt.origin = new URL(args[++i]).origin;
  else if (args[i] === "--ref") opt.ref = args[++i];
  else if (args[i] === "--preview-host") opt.hosts.push(args[++i]);
  else if (!args[i].startsWith("--") && !out) out = args[i];
  else { console.error(`unknown argument: ${args[i]}`); process.exit(2); }
}
if (!out) { console.error("usage: build.mjs <out-dir> [--origin https://host] [--ref <git ref>] [--preview-host <host>]"); process.exit(2); }
if (process.env.VERCEL_ENV === "preview") opt.hosts.push(process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL);

const REPO = "https://github.com/Starlight-Intelligence/Starlight-Intelligence-System";
const manifestText = read("web-kit", ".well-known", "brand-context.json");
const m = JSON.parse(manifestText);
const claim = (id) => { const c = m.claims.registry.find((x) => x.id === id); if (!c) throw new Error(`claim missing: ${id}`); return c; };
const need = (map, key, what) => { if (!(key in map)) throw new Error(`no ${what} for "${key}"`); return map[key]; };

const fill = (tpl, values) => {
  const html = tpl.replace(/\{\{(\w+)\}\}/g, (_, k) => need(values, k, "template value"));
  return html;
};
const write = (path, text) => { const to = join(out, path); mkdirSync(dirname(to), { recursive: true }); writeFileSync(to, text); };
const copy = (from, to) => { mkdirSync(dirname(join(out, to)), { recursive: true }); cpSync(join(kit, from), join(out, to), { recursive: true }); };
const day = (iso) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

rmSync(join(out, "index.html"), { force: true });

// ---------- Files agents read
let served = manifestText;
const hosts = opt.hosts.filter(Boolean).filter((h) => !m.brand.domains.includes(h));
if (hosts.length) served = JSON.stringify({ ...m, brand: { ...m.brand, domains: [...m.brand.domains, ...new Set(hosts)] } }, null, 2) + "\n";
write(".well-known/brand-context.json", served);
copy("web-kit/.well-known/ai-catalog.json", ".well-known/ai-catalog.json");
copy("web-kit/llms.txt", "llms.txt");
write("robots.txt", read("web-kit", "robots.txt").trimEnd() + (opt.origin ? `\n\nSitemap: ${opt.origin}/sitemap.xml` : "") + "\n");
if (opt.origin) write("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${["/", "/spec/", "/quickstart/", "/validate/"].map((p) => `  <url><loc>${opt.origin}${p}</loc></url>`).join("\n")}\n</urlset>\n`);
// RFC 9116 needs an expiry in the future, so each build renews it for 180 days.
write(".well-known/security.txt", `Contact: ${m.contact.security}\nExpires: ${new Date(Date.now() + 180 * 864e5).toISOString().slice(0, 10)}T00:00:00Z\nPreferred-Languages: en\n`);
copy("design/tokens.css", "tokens.css");
copy("design/tokens.dtcg.json", "brand/tokens.dtcg.json");
// The schema's $id is https://starlightintelligence.org/schemas/<this file>; same path here.
copy("bcm/brand-context.v0.1.schema.json", "schemas/brand-context.v0.1.schema.json");
copy("bcm/dist/bcm.mjs", "bcm.mjs");
copy("site/assets/brand", "brand");
copy("site/assets/fonts", "fonts");
copy("site/src/site.css", "site.css");
copy("site/vercel.json", "vercel.json");
write("app.js", `"use strict";\n(() => {\n${lib}\n${src("app.js")}\n})();\n`);

// ---------- Shared parts
const share = (title, path) => opt.origin
  ? `\n  <link rel="canonical" href="${opt.origin}${path}">\n  <meta property="og:url" content="${opt.origin}${path}">\n  <meta property="og:type" content="website">\n  <meta property="og:title" content="${esc(title)}">\n  <meta property="og:image" content="${opt.origin}/brand/share.jpg">\n  <meta name="twitter:card" content="summary_large_image">`
  : "";
const READER = `<div class="reader" role="group" aria-label="Read this page as" hidden><button type="button" data-as="person" aria-pressed="true">Person</button><button type="button" data-as="agent" aria-pressed="false">Agent</button></div>`;
const parts = (path, title) => ({
  head: src("head.html") + share(title, path),
  header: fill(src("header.html"), { markw: 44, markh: 40, reader: path === "/" ? READER : "" }).replace(`<a href="${path}">`, `<a href="${path}" aria-current="page">`),
  footer: fill(src("footer.html"), {
    bigw: 118, bigh: 107, promise: esc(m.brand.promise), repo: REPO, security: esc(m.contact.security),
    contact: esc(m.contact.humans), legal: `https://${m.brand.domains[0]}`,
    disclosure: esc(m.agentPolicy.disclosure.label), bcmqualifier: esc(claim("brand-context-manifest").qualifier),
  }),
});

// ---------- Landing page
const STATES = {
  verified_live: ["live", "Live"], verified_preview: ["preview", "Preview"],
  in_development: ["", "In development"], vision: ["", "Vision"], unknown: ["stop", "Not verified"],
};
const chip = (state) => { const [cls, label] = need(STATES, state, "state label"); return `<span class="chip${cls ? ` ${cls}` : ""}">${label}</span>`; };
const agents = JSON.parse(readFileSync(join(kit, "..", "metrics", "current.json"), "utf8")).metrics.registered_agents;

const claims = m.claims.registry.map((c) => {
  // The registry asks for the dated number from metrics/current.json; read it, never retype it.
  const caveat = c.id === "agent-count"
    ? `${agents.value} agents, counted on ${day(agents.last_verified)}.`
    : c.qualifier;
  const proof = [
    ...(c.evidence ?? []).map((u) => `<a href="${esc(u)}">${esc(decodeURIComponent(u.split("/").pop()))}<span class="vh"> is the evidence</span></a>`),
    c.asOf ? `<span>Checked ${day(c.asOf)}</span>` : "",
    c.evidence?.length ? "" : `<a href="/spec/">Read the draft</a>`,
  ].join("");
  return `          <li><div>${chip(c.state)}</div><div><p class="statement">${esc(c.statement)}</p>${caveat ? `<p class="caveat">${esc(caveat)}</p>` : ""}</div><div class="proof">${proof}</div></li>`;
}).join("\n");

const ACTIONS = {
  describe: ["Describe", "Say who we are and what we make."],
  quote: ["Quote", "Repeat what we’ve published, and link to it."],
  draft: ["Draft", "Write in our voice for someone here to read."],
  publish: ["Publish", "Bring the draft to a person. They decide."],
  transact: ["Transact", "No orders, payments or commitments for us."],
  impersonate: ["Impersonate", "Never pose as Starlight or anyone who works here."],
};
const ANSWERS = {
  allow: ["allow", `<span class="chip live">Go ahead</span>`],
  "allow-with-review": ["review", `<span class="chip stop">A person decides</span>`],
  deny: ["deny", `<span class="chip">Never</span>`],
};
const lanes = Object.entries(m.agentPolicy.actions).map(([action, answer]) => {
  const [name, what] = need(ACTIONS, action, "action text");
  const [cls, label] = need(ANSWERS, answer, "answer label");
  return `        <li class="${cls}"><h3>${name}</h3>${label}<p>${what}</p><span class="lane-line" aria-hidden="true"></span></li>`;
}).join("\n");

const files = [
  ["/.well-known/brand-context.json", "Who we are, what we claim and what agents may do"],
  ["/.well-known/ai-catalog.json", "A list of the agent-readable things on this site"],
  ["/llms.txt", "A short map of the site for language models"],
  ["/robots.txt", "Whether our pages may be searched, read or trained on"],
  ["/brand/tokens.dtcg.json", "Colors, type and spacing as design tokens"],
  ["/schemas/brand-context.v0.1.schema.json", "The JSON Schema behind every check here"],
].map(([path, what]) => `          <li><a href="${path}">${path}</a><p>${what}</p><span class="status"></span></li>`).join("\n");

const offers = m.offers.map((o) => {
  const price = o.price ? (o.price.amount === 0 ? "Free" : `${o.price.amount} ${o.price.currency}`) : o.tier === "free" ? "Free" : "Priced per project";
  return `        <li>${chip(o.state)}<h3>${esc(o.name)}</h3><p>${esc(o.summary)}</p><p class="price">${price}</p><a href="${esc(o.url)}">${o.state === "in_development" ? "See the plan" : "Open on GitHub"}<span class="vh">: ${esc(o.name)}</span></a></li>`;
}).join("\n");

const jsonld = JSON.stringify({
  "@context": "https://schema.org", "@type": "Organization", name: m.brand.name, description: m.brand.description,
  url: `https://${m.brand.domains[0]}`, sameAs: m.brand.sameAs,
  logo: `https://${m.brand.domains[0]}/brand/glass-mark-256.webp`,
  contactPoint: { "@type": "ContactPoint", contactType: "customer support", url: m.contact.humans },
}).replace(/</g, "\\u003c");

const homeTitle = "Tell every agent who it speaks for";
write("index.html", fill(src("index.html"), {
  ...parts("/", homeTitle), jsonld, claims, lanes, files, offers,
  origin: opt.origin ?? `https://${m.brand.domains[0]}`, escalation: esc(m.agentPolicy.escalation),
}) + "\n");

// ---------- Documents
const PAGES = { "bcm/SPEC.md": "/spec/", "bcm/QUICKSTART.md": "/quickstart/", "validator/index.html": "/validate/", "bcm/brand-context.v0.1.schema.json": "/schemas/brand-context.v0.1.schema.json" };
function docPage(file, path, title, description, edit = (s) => s) {
  const link = (href) => {
    if (/^(https:|#)/.test(href)) return href;
    const [rel, hash] = href.split("#");
    const target = posix.normalize(posix.join(posix.dirname(file), rel));
    const page = PAGES[target] ?? `${REPO}/${rel.endsWith("/") ? "tree" : "blob"}/${opt.ref}/${posix.normalize(posix.join("agentic-web", target))}`;
    return hash ? `${page}#${hash}` : page;
  };
  const { html, headings } = render(edit(read(...file.split("/"))), { link });
  const toc = headings.filter((h) => h.level === 2).map((h) => `          <li><a href="#${h.id}">${h.html.replace(/<\/?a[^>]*>/g, "")}</a></li>`).join("\n");
  write(join(path, "index.html"), fill(src("doc.html"), { ...parts(path, title), title: esc(title), description: esc(description), toc, body: html }) + "\n");
}
docPage("bcm/SPEC.md", "/spec/", "Brand Context Manifest v0.1, draft", "The draft specification: discovery, structure, agent obligations, conformance levels, rules and signing.");
// The quickstart downloads the CLI from a release tag. This site serves the same file, so point there.
const RELEASE = /https:\/\/raw\.githubusercontent\.com\/\S+?\/agentic-web\/bcm\/dist\/bcm\.mjs/;
docPage("bcm/QUICKSTART.md", "/quickstart/", "Publish a Brand Context Manifest", "Get one file, write your manifest, put it on your site and check what you serve.", (md) => {
  if (!RELEASE.test(md)) throw new Error("quickstart download URL not found");
  return md.replace(RELEASE, `${opt.origin ?? (hosts[0] ? `https://${hosts[0]}` : `https://${m.brand.domains[0]}`)}/bcm.mjs`);
});

// ---------- Validator: same page as validator/index.html, with its inline code moved to files
// so the content security policy needs no 'unsafe-inline'.
{
  let html = buildValidator();
  const pull = (re, name, tag) => {
    const hit = re.exec(html);
    if (!hit) throw new Error(`validator: ${name} block not found`);
    write(`validate/${name}`, hit[1].trim() + "\n");
    html = html.slice(0, hit.index) + tag + html.slice(hit.index + hit[0].length);
  };
  pull(/<style>([\s\S]*?)<\/style>/, "validate.css", `<link rel="icon" href="/brand/app-icon.svg" type="image/svg+xml">\n  <link rel="brand-context" type="application/json" href="/.well-known/brand-context.json">\n  <link rel="stylesheet" href="/site.css">\n  <link rel="stylesheet" href="/validate/validate.css">`);
  pull(/<script>([\s\S]*?)<\/script>/, "validate.js", `<script src="/validate/validate.js"></script>`);
  const p = parts("/validate/", "Check a brand-context.json");
  html = html.replace("<body>", `<body class="doc">\n  ${p.header}`).replace("</body>", `  ${p.footer}\n</body>`);
  write("validate/index.html", html);
}

console.log(`site written to ${out}${hosts.length ? ` (preview hosts added to the served manifest: ${hosts.join(", ")})` : ""}`);
