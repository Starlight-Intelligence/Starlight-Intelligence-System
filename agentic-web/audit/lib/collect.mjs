// Collects the public evidence for one site. GET only, one request at a time,
// a pause between requests, robots.txt obeyed, private addresses refused.

import { createHash } from "node:crypto";
import { lookup as dnsLookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import zlib from "node:zlib";

import { WELL_KNOWN_PATH } from "../../bcm/lib/bcm.mjs";
import { readHtml } from "./html.mjs";
import { groupFor, isAllowed, parseRobots } from "./robots.mjs";

export const AUDIT_VERSION = "0.1.0";
export const AGENT_TOKEN = "agent-ready-audit";
const TIMEOUT_MS = 12_000;
const MAX_REDIRECTS = 5;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_REQUESTS = 26;
const KEEP_HEADERS = ["content-type", "link", "content-usage", "content-signal", "x-robots-tag", "cf-mitigated", "retry-after", "last-modified"];

const blocked = new BlockList();
for (const [net, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12],
  ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]]) {
  blocked.addSubnet(net, bits, "ipv4");
}

/** Only globally routable unicast addresses may be contacted. */
export function isPublicAddress(address) {
  const a = address.replace(/^\[|\]$/g, "");
  const family = isIP(a);
  if (family === 4) return !blocked.check(a, "ipv4");
  if (family === 6) {
    // Global unicast is 2000::/3. Everything else (loopback, ULA, link-local,
    // v4-mapped, NAT64) is refused, plus 6to4, Teredo and documentation ranges.
    return /^[23][0-9a-f]{3}:/i.test(a) && !/^(2002:|2001:0{0,3}:|2001::|2001:0?db8:|3fff:)/i.test(a);
  }
  return false;
}

export function normalizeUrl(input) {
  const s = String(input ?? "").trim();
  const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(s) ? s : `https://${s}`);
  return url;
}

function assertTarget(url) {
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error(`only http and https URLs can be audited, got ${url.protocol}`);
  if (url.username || url.password) throw new Error("URLs with credentials are refused");
  if (url.port) throw new Error("only the default ports can be audited");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) ? !isPublicAddress(host) : !host.includes(".") || /(^|\.)(localhost|local|internal|home\.arpa)\.?$/i.test(host)) {
    throw new Error(`${host} is not a public host`);
  }
}

// Checked at connect time, so a name that changes its answer between check and
// connection still cannot reach a private address.
function guardedLookup(host, opts, cb) {
  dnsLookup(host, { ...opts, all: true }, (err, list) => {
    if (err) return cb(err);
    const ok = list.filter((x) => isPublicAddress(x.address));
    if (!ok.length) return cb(new Error(`${host} resolves to a private address`));
    return opts.all ? cb(null, ok) : cb(null, ok[0].address, ok[0].family);
  });
}

// Behind an egress proxy the proxy resolves names; Node connects to the proxy only.
const usesProxy = () => process.env.NODE_USE_ENV_PROXY === "1" && Boolean(process.env.HTTPS_PROXY || process.env.https_proxy);

function getOnce(url, { accept, userAgent, trusted, timeout }) {
  return new Promise((resolve, reject) => {
    const mod = url.protocol === "https:" ? https : http;
    const options = { method: "GET", headers: { "user-agent": userAgent, accept, "accept-encoding": "gzip, deflate, br" } };
    if (!trusted && !usesProxy()) options.lookup = guardedLookup;
    const req = mod.request(url, options, (res) => {
      const encoding = (res.headers["content-encoding"] ?? "").toLowerCase();
      const decoder = { gzip: zlib.createGunzip, "x-gzip": zlib.createGunzip, deflate: zlib.createInflate, br: zlib.createBrotliDecompress }[encoding];
      const stream = decoder ? res.pipe(decoder()) : res;
      const chunks = [];
      let size = 0;
      let done = false;
      const finish = (truncated) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        resolve({ status: res.statusCode, headers: res.headers, bytes: Buffer.concat(chunks), truncated });
        if (truncated) req.destroy();
      };
      const fail = (e) => { if (!done) { done = true; clearTimeout(timer); reject(e); } };
      stream.on("data", (c) => {
        if (done) return;
        size += c.length;
        if (size > MAX_BYTES) { chunks.push(c.subarray(0, c.length - (size - MAX_BYTES))); finish(true); } else chunks.push(c);
      });
      stream.on("end", () => finish(false));
      stream.on("error", fail);
      res.on("error", fail);
      res.on("aborted", () => fail(new Error("connection closed early")));
    });
    const timer = setTimeout(() => req.destroy(new Error(`no complete answer in ${timeout / 1000}s`)), timeout);
    req.on("error", (e) => { clearTimeout(timer); reject(e); });
    req.end();
  });
}

function decode(bytes, contentType) {
  const charset = /charset="?([\w-]+)/i.exec(contentType)?.[1] ?? "utf-8";
  try { return new TextDecoder(charset).decode(bytes); } catch { return new TextDecoder().decode(bytes); }
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const PRICE_PATH = /pric|plan|preis|preci|tarif|prij/i;
const CONTACT_PATH = /conta[ck]t/i;
const OFFER_LINK = /\b(pricing|prices|plans|preise|precios|tarifs|prijzen|shop|store|products?|services|offers?)\b/i;
export const CONTACT_LINK = /\b(contact|contact-us|kontakt|contacto|support|help)\b/i;

const bare = (host) => host.replace(/^www\./, "");

function pickLink(page, origin, pattern, prefer, skip = []) {
  const ranked = [];
  for (const a of page.anchors) {
    let u;
    try { u = new URL(a.href, origin); } catch { continue; }
    if (!/^https?:$/.test(u.protocol) || bare(u.hostname) !== bare(new URL(origin).hostname)) continue;
    if (u.pathname === "/" || skip.includes(u.pathname)) continue;
    const inPath = pattern.test(u.pathname.replace(/[_/-]/g, " "));
    if (!inPath && (a.text.length > 30 || !pattern.test(a.text))) continue; // long link text mentions many things
    u.hash = ""; u.search = "";
    const second = prefer.test(u.pathname) ? 0 : 1;
    ranked.push({ url: u.href, rank: second * 100 + u.pathname.split("/").length * 10 + (inPath ? 0 : 5) });
  }
  return ranked.sort((x, y) => x.rank - y.rank)[0]?.url;
}

/**
 * @param {string} input a URL or host
 * @param {{delay?:number, contact?:string, via?:string, timeout?:number, onRequest?:(url:string)=>void, now?:Date}} [opts]
 *   via: send requests for the audited host to this address instead, to audit a build before launch
 * @returns {Promise<object>} the evidence bundle; `score()` is a pure function of it
 */
export async function collect(input, opts = {}) {
  const requested = normalizeUrl(input);
  assertTarget(requested);
  const via = opts.via ? new URL(opts.via) : null;
  const userAgent = `${AGENT_TOKEN}/${AUDIT_VERSION}${opts.contact ? ` (+${String(opts.contact).replace(/[^\x21-\x7e]|[()]/g, "")})` : ""}`;
  let delay = opts.delay ?? 1000;
  const evidence = {
    tool: `${AGENT_TOKEN}/${AUDIT_VERSION}`,
    requestedUrl: requested.href,
    collectedAt: (opts.now ?? new Date()).toISOString(),
    origin: requested.origin,
    ...(via ? { via: via.origin } : {}),
    responses: {},
  };
  const robotsByOrigin = new Map();
  let requests = 0;
  let last = 0;

  async function hop(url, accept) {
    assertTarget(url);
    const target = via && url.origin === requested.origin ? new URL(url.pathname + url.search, via) : url;
    if (++requests > MAX_REQUESTS) throw new Error("request budget used up");
    const wait = last + delay - Date.now();
    if (wait > 0) await sleep(wait);
    opts.onRequest?.(url.href);
    try {
      return await getOnce(target, { accept, userAgent, trusted: target !== url, timeout: opts.timeout ?? TIMEOUT_MS });
    } finally { last = Date.now(); }
  }

  async function robotsFor(origin) {
    if (robotsByOrigin.has(origin)) return robotsByOrigin.get(origin);
    robotsByOrigin.set(origin, { groups: [], sitemaps: [], signals: [] }); // no recursion while this one loads
    const r = await get(`robots:${origin}`, new URL("/robots.txt", origin), "text/plain, */*;q=0.1", { skipRobots: true });
    let parsed = { groups: [], sitemaps: [], signals: [] };
    // RFC 9309 §2.3.1.4: when robots.txt cannot be reached, assume everything is disallowed.
    if (r.error || r.status >= 500 || r.status === 429) parsed = { ...parsed, unreachable: r.error ?? `the server answered ${r.status}` };
    else if (r.status === 200) parsed = parseRobots(r.body);
    const wanted = groupFor(parsed, AGENT_TOKEN).crawlDelay;
    if (wanted !== null) delay = Math.max(delay, Math.min(wanted, 10) * 1000);
    robotsByOrigin.set(origin, parsed);
    return parsed;
  }

  async function get(key, target, accept, { skipRobots = false } = {}) {
    const record = { url: String(target), finalUrl: String(target), status: 0, headers: {}, redirects: [], body: "", bytes: 0, sha256: "", truncated: false };
    evidence.responses[key] = record;
    try {
      let url = new URL(target);
      for (let i = 0; ; i++) {
        assertTarget(url); // before robots.txt, so the refusal names its real reason
        if (!skipRobots) {
          const robots = await robotsFor(url.origin);
          if (robots.unreachable) { record.skipped = `robots.txt for ${url.host} could not be read (${robots.unreachable}), so the audit went no further`; return record; }
          if (!isAllowed(robots, AGENT_TOKEN, url.pathname + url.search)) { record.skipped = "robots.txt disallows this path"; return record; }
        }
        const res = await hop(url, accept);
        const location = res.headers.location;
        if ([301, 302, 303, 307, 308].includes(res.status) && location) {
          if (i >= MAX_REDIRECTS) throw new Error("too many redirects");
          let next = new URL(location, url);
          if (via && next.origin === via.origin) next = new URL(next.pathname + next.search, requested.origin);
          record.redirects.push({ status: res.status, to: next.href });
          url = next;
          continue;
        }
        record.finalUrl = url.href;
        record.status = res.status;
        for (const h of KEEP_HEADERS) if (res.headers[h]) record.headers[h] = String(res.headers[h]);
        record.bytes = res.bytes.length;
        record.sha256 = createHash("sha256").update(res.bytes).digest("hex");
        record.truncated = res.truncated;
        record.body = decode(res.bytes, record.headers["content-type"] ?? "");
        return record;
      }
    } catch (e) {
      const m = e.message || e.code || "request failed";
      record.error = /tunnel|proxy/i.test(m) ? "the proxy on this network refused the connection" : m;
      return record;
    }
  }

  const home = await get("home", requested, "text/html,application/xhtml+xml,*/*;q=0.8");
  if (home.error || home.skipped || home.status !== 200) return evidence;
  const origin = new URL(home.finalUrl).origin;
  evidence.origin = origin;
  const at = (p) => new URL(p, origin);
  const json = "application/json, */*;q=0.1";
  const text = "text/plain, text/markdown, */*;q=0.1";

  await get("probe", at(`/.well-known/audit-${createHash("sha256").update(origin).digest("hex").slice(0, 12)}`), json);
  await get("bcm", at(WELL_KNOWN_PATH), json);
  await get("brandMd", at("/.well-known/brand.md"), text);
  await get("brandJson", at("/.well-known/brand.json"), json);
  await get("agentCard", at("/.well-known/agent-card.json"), json);
  await get("aiCatalog", at("/.well-known/ai-catalog.json"), json);
  await get("ard", at("/.well-known/ard.json"), json);
  await get("apiCatalog", at("/.well-known/api-catalog"), "application/linkset+json, application/json, */*;q=0.1");
  await get("ucp", at("/.well-known/ucp"), json);
  await get("llms", at("/llms.txt"), text);
  await get("security", at("/.well-known/security.txt"), text);
  await get("homeMarkdown", new URL(home.finalUrl), "text/markdown, text/html;q=0.5");

  const declared = robotsByOrigin.get(origin)?.sitemaps ?? [];
  const own = declared.find((s) => { try { return new URL(s, origin).origin === origin; } catch { return false; } });
  if (own || !declared.length) await get("sitemap", at(own ?? "/sitemap.xml"), "application/xml, text/xml, */*;q=0.1");

  const page = readHtml(home.body);
  const offers = pickLink(page, origin, OFFER_LINK, PRICE_PATH);
  if (offers) await get("offers", offers, "text/html,*/*;q=0.8");
  const contact = pickLink(page, origin, CONTACT_LINK, CONTACT_PATH, offers ? [new URL(offers).pathname] : []);
  if (contact) await get("contact", contact, "text/html,*/*;q=0.8");

  // An agent card can name an endpoint that was never deployed. Ask it, once, with
  // a plain GET, and only on the audited host or its subdomains.
  const endpoint = agentEndpoint(evidence.responses.agentCard, origin);
  if (endpoint) await get("agentEndpoint", endpoint, json);
  return evidence;
}

export function agentEndpoint(card, origin) {
  if (card?.status !== 200) return null;
  try {
    const c = JSON.parse(card.body);
    const url = new URL(c.supportedInterfaces?.[0]?.url ?? c.url, origin);
    const base = new URL(origin).hostname.replace(/^www\./, "");
    return url.hostname === base || url.hostname.endsWith(`.${base}`) ? url.href : null;
  } catch { return null; }
}
