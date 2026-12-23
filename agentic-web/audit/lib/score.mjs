// score(evidence) → report. Pure: the same evidence always gives the same score.
//
// Three questions, one pillar each: can an agent identify this brand, trust what
// it reads, and act on it? Every check returns pass, partial, fail, n/a or
// unknown, with the evidence it used. n/a and unknown leave the arithmetic.

import { parseManifestText, checkManifest } from "../../bcm/lib/bcm.mjs";
import { CONTACT_LINK, agentEndpoint } from "./collect.mjs";
import { jsonLdNodes, readHtml, typesOf } from "./html.mjs";
import { groupFor, isAllowed, parseRobots } from "./robots.mjs";

export const PILLARS = {
  identify: { title: "Identify", question: "Can an agent tell who this is?", weight: 40 },
  trust: { title: "Trust", question: "Can an agent check what it reads?", weight: 30 },
  act: { title: "Act", question: "Can an agent take the next step?", weight: 30 },
};
export const LEVELS = [
  { min: 85, name: "Ready", meaning: "Agents can identify, check and act for this brand with little guesswork." },
  { min: 65, name: "Usable", meaning: "Agents get the basics right and guess in a few places." },
  { min: 40, name: "Patchy", meaning: "Agents find parts of the brand and fill the gaps themselves." },
  { min: 0, name: "Opaque", meaning: "Agents will mostly guess, or use somebody else's description." },
];
export const MIN_COVERAGE = 70;

// Agents that fetch a page to answer someone right now. Training crawlers are left
// out on purpose: blocking them is a policy choice, not a readiness fault.
export const ANSWER_AGENTS = ["ChatGPT-User", "OAI-SearchBot", "Claude-User", "Claude-SearchBot", "PerplexityBot"];
const AI_AGENTS = [...ANSWER_AGENTS, "GPTBot", "ClaudeBot", "anthropic-ai", "CCBot", "Google-Extended", "Applebot-Extended", "Perplexity-User", "Bytespider", "meta-externalagent", "Amazonbot"];

const CREDIT = { pass: 1, partial: 0.5, fail: 0 };
const pass = (summary, evidence = []) => ({ status: "pass", summary, evidence });
const partial = (summary, evidence = []) => ({ status: "partial", summary, evidence });
const fail = (summary, evidence = []) => ({ status: "fail", summary, evidence });
const na = (summary) => ({ status: "n/a", summary, evidence: [] });
const unknown = (summary, evidence = []) => ({ status: "unknown", summary, evidence });

/** Site text is untrusted: one line, no control or direction-changing characters. */
export function clean(value, max = 160) {
  const s = String(value ?? "").replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]+/gu, " ").replace(/\s+/g, " ").trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}
const ev = (r, quote) => ({ url: r.finalUrl, ...(quote ? { quote: clean(quote) } : {}) });

const isHtml = (r) => /html/i.test(r.headers["content-type"] ?? "") || /^\s*(<!doctype html|<html|<head)/i.test(r.body.slice(0, 300));
/** present | absent | unknown. An HTML page at a well-known path is a site shell, not the file. */
function fileState(r) {
  if (!r) return "absent";
  if (r.error || r.skipped || r.truncated) return "unknown";
  if ([404, 410].includes(r.status)) return "absent";
  if (r.status !== 200) return "unknown";
  return isHtml(r) || !r.body.trim() ? "absent" : "present";
}
const why = (r) => r?.skipped ?? r?.error ?? (r?.truncated ? "the file is larger than the audit reads" : `the server answered ${r?.status}`);
function jsonFile(r) {
  const state = fileState(r);
  if (state !== "present") return { state };
  try {
    const value = JSON.parse(r.body.replace(/^\uFEFF/, ""));
    return value && typeof value === "object" && !Array.isArray(value) ? { state, value } : { state: "invalid", reason: "not a JSON object" };
  } catch { return { state: "invalid", reason: "not valid JSON" }; }
}
const str = (v) => (typeof v === "string" ? v.trim() : "");
const hostOf = (u, base) => { try { return new URL(u, base).hostname.toLowerCase().replace(/^www\./, ""); } catch { return ""; } };

const ORG = /^(Organization|Corporation|LocalBusiness|OnlineBusiness|OnlineStore|Store|NGO|EducationalOrganization|CollegeOrUniversity|School|GovernmentOrganization|GovernmentAgency|NewsMediaOrganization|PerformingGroup|MusicGroup|SportsOrganization|SportsTeam|MedicalOrganization|MedicalBusiness|Hospital|ProfessionalService|FinancialService|LegalService|Restaurant|Hotel|LodgingBusiness|FoodEstablishment|HealthAndBeautyBusiness|HomeAndConstructionBusiness|AutomotiveBusiness|EntertainmentBusiness|ResearchOrganization|Project|FundingAgency|Consortium|Airline|LibrarySystem|WorkersUnion|PoliticalParty|Brand|Person)$/;

function context(evidence) {
  const R = evidence.responses;
  const home = R.home;
  const page = readHtml(home.body);
  const ld = jsonLdNodes(page.jsonLd);
  const host = hostOf(evidence.origin);
  const orgs = ld.nodes.filter((n) => typesOf(n).some((t) => ORG.test(t)));
  const org = orgs.find((n) => str(n.url) && hostOf(n.url, evidence.origin) === host && !typesOf(n).includes("Person"))
    ?? orgs.find((n) => !typesOf(n).includes("Person")) ?? orgs[0];
  const robotsRes = R[`robots:${evidence.origin}`];
  const robotsState = !robotsRes || robotsRes.error ? "unknown" : robotsRes.status === 200 && !isHtml(robotsRes) ? "present" : robotsRes.status >= 500 || robotsRes.status === 429 ? "unknown" : "absent";
  const robots = robotsState === "present" ? parseRobots(robotsRes.body) : { groups: [], sitemaps: [], signals: [] };
  const usablePage = (r) => (r?.status === 200 && !r.truncated && isHtml(r) ? readHtml(r.body) : null);
  let bcm = { state: fileState(R.bcm) };
  if (bcm.state === "present") {
    try {
      const manifest = parseManifestText(R.bcm.body.replace(/^\uFEFF/, ""));
      bcm = { state: "present", manifest, result: checkManifest(manifest, { origin: new URL(R.bcm.finalUrl).origin }) };
    } catch (e) { bcm = { state: "invalid", reason: e.message }; }
  }
  return { evidence, R, home, page, ld, org, host, robots, robotsRes, robotsState, bcm,
    offers: usablePage(R.offers), contact: usablePage(R.contact), card: jsonFile(R.agentCard) };
}

const norm = (s) => s.toLowerCase().normalize("NFKD").replace(/[^\p{L}\p{N}]+/gu, "")
  .replace(/(incorporated|inc|llc|ltd|limited|gmbh|corp|corporation|pbc|plc|bv)$/u, "");

const PRICE = /(?:[$€£¥₹]\s?\d|\b(?:USD|EUR|GBP|CHF|JPY|AUD|CAD)\s?\d|\d(?:[.,]\d+)?\s?(?:€|£|kr\b|zł|USD\b|EUR\b|GBP\b|CHF\b))/;
const ON_REQUEST = /\b(contact sales|talk to sales|on request|request a quote|get a quote|custom pricing|free of charge|free plan)\b/i;
const ACTION = /\b(get started|start(ed)?|sign ?up|register|join|subscribe|buy|order|shop|book|reserve|schedule|download|install|try|contact|talk to|request|demo|pricing|docs|documentation|learn more|donate|apply|kaufen|bestellen|buchen|anmelden|kontakt|kopen|aanmelden|afspraak|comprar|reservar|contacto|acheter|réserver|s'inscrire)\b/i;

// ── Checks ───────────────────────────────────────────────────────────────────
// basis: "established" = long-standing web practice; "emerging" = a draft or young
// convention few sites use. Emerging checks hold at most a quarter of the score.
export const CHECKS = [
  {
    id: "I1", pillar: "identify", weight: 8, basis: "established", title: "The homepage says something without JavaScript",
    fix: "Render the main copy on the server, so a plain HTTP request returns at least 150 words that say what you do.",
    run: ({ page, home }) => {
      const e = [ev(home, page.blocks.find((b) => b.text.split(" ").length > 5)?.text ?? page.text)];
      const n = `${page.words} words are readable in the raw HTML`;
      return page.words >= 150 ? pass(`${n}.`, e) : page.words >= 40 ? partial(`Only ${n}.`, e) : fail(`Only ${n}. An agent that does not run scripts sees almost nothing.`, e);
    },
  },
  {
    id: "I2", pillar: "identify", weight: 8, basis: "established", title: "Answer agents are allowed in",
    fix: `Allow the agents that fetch pages to answer people (${ANSWER_AGENTS.join(", ")}) in robots.txt. You can keep training crawlers out.`,
    run: ({ robots, robotsState, robotsRes }) => {
      if (robotsState === "unknown") return unknown(`robots.txt could not be read: ${why(robotsRes)}.`);
      if (robotsState === "absent") return pass("There is no robots.txt, so nothing is blocked there.", [ev(robotsRes)]);
      const out = ANSWER_AGENTS.filter((a) => !isAllowed(robots, a, "/"));
      if (!out.length) return pass("robots.txt lets the answer agents read the homepage.", [ev(robotsRes)]);
      const say = `robots.txt keeps ${out.join(", ")} off the homepage.`;
      return out.length === ANSWER_AGENTS.length ? fail(say, [ev(robotsRes)]) : partial(say, [ev(robotsRes)]);
    },
  },
  {
    id: "I3", pillar: "identify", weight: 6, basis: "established", title: "One name, everywhere",
    fix: "Use the same brand name in og:site_name, the Organization JSON-LD and any manifest or agent card.",
    run: ({ page, ld, org, home, bcm, card, R }) => {
      const names = [];
      const add = (where, value, r) => { if (str(value)) names.push({ where, value: str(value), r }); };
      add("og:site_name", page.meta["og:site_name"], home);
      add("Organization JSON-LD", org?.name, home);
      add("WebSite JSON-LD", ld.nodes.find((n) => typesOf(n).includes("WebSite"))?.name, home);
      if (bcm.result?.ok) add("brand manifest", bcm.manifest.brand.name, R.bcm);
      add("agent card provider", card.value?.provider?.organization, R.agentCard);
      if (!names.length) return fail("No machine-readable brand name: og:site_name, Organization and WebSite markup are all missing.", [ev(home, page.title)]);
      const e = names.map((n) => ev(n.r, `${n.where}: ${n.value}`));
      const keys = names.map((n) => norm(n.value)).filter(Boolean);
      const agree = keys.every((a) => keys.every((b) => a.includes(b) || b.includes(a)));
      if (!agree) return fail("The brand goes by different names in different places.", e);
      return names.length > 1 ? pass(`${names.length} sources agree on the name.`, e) : partial("Only one source states the name, so nothing confirms it.", e);
    },
  },
  {
    id: "I4", pillar: "identify", weight: 6, basis: "established", title: "Organization markup",
    fix: "Add schema.org Organization JSON-LD to the homepage with name, url and logo.",
    run: ({ org, ld, home, host, evidence }) => {
      if (!org) return fail(ld.blocks ? "The homepage has JSON-LD, but none of it describes the organization." : "The homepage has no JSON-LD.", [ev(home)]);
      const e = [ev(home, `${typesOf(org).join(", ")}: ${str(org.name) || "(no name)"}`)];
      const missing = ["name", "url"].filter((k) => !str(org[k]));
      if (!org.logo && !org.image) missing.push("logo");
      if (str(org.url) && hostOf(org.url, evidence.origin) !== host) return partial(`The markup names another host: ${clean(org.url, 80)}.`, e);
      return missing.length ? partial(`The markup is missing ${missing.join(" and ")}.`, e) : pass("Name, URL and logo are declared.", e);
    },
  },
  {
    id: "I5", pillar: "identify", weight: 4, basis: "established", title: "A description in one sentence",
    fix: "Write a meta description of 50 to 160 characters that says what you do and for whom.",
    run: ({ page, home }) => {
      const d = page.meta.description || page.meta["og:description"] || "";
      if (!d) return fail("The homepage has no description.", [ev(home, page.title)]);
      return d.length >= 50 ? pass("The homepage describes itself.", [ev(home, d)]) : partial(`The description is only ${d.length} characters long.`, [ev(home, d)]);
    },
  },
  {
    id: "I6", pillar: "identify", weight: 3, basis: "established", title: "Links to its own profiles",
    fix: "List your official profiles in the Organization's sameAs, so an agent can tell you apart from look-alikes.",
    run: ({ org, home }) => {
      const links = [org?.sameAs].flat().filter((x) => /^https?:\/\//.test(str(x)));
      if (!links.length) return fail("No sameAs links, so an agent cannot connect this site to its official profiles.", [ev(home)]);
      const e = links.slice(0, 5).map((l) => ev(home, l));
      return links.length > 1 ? pass(`${links.length} official profiles are declared.`, e) : partial("Only one official profile is declared.", e);
    },
  },
  {
    id: "I7", pillar: "identify", weight: 2, basis: "established", title: "One address for the homepage",
    fix: "Serve the homepage over HTTPS with a rel=canonical link that points to the address you want quoted.",
    run: ({ page, home, host }) => {
      if (!home.finalUrl.startsWith("https:")) return fail("The homepage is not served over HTTPS.", [ev(home)]);
      const href = page.linkTags.find((l) => l.rel.split(/\s+/).includes("canonical"))?.href;
      if (!href) return partial("HTTPS is on, but there is no canonical link.", [ev(home)]);
      return hostOf(href, home.finalUrl) === host ? pass("HTTPS with a canonical link on the same host.", [ev(home, href)]) : partial("The canonical link points to another host.", [ev(home, href)]);
    },
  },
  {
    id: "I8", pillar: "identify", weight: 2, basis: "established", title: "A sitemap",
    fix: "Publish a sitemap and name it in robots.txt.",
    run: ({ R, robots, robotsRes }) => {
      const r = R.sitemap;
      if (!r) return robots.sitemaps.length ? pass("robots.txt names a sitemap on another host; it was not fetched.", [ev(robotsRes, robots.sitemaps[0])]) : unknown("No sitemap was fetched.");
      if (r.status === 200 && (/<(urlset|sitemapindex)\b/i.test(r.body.slice(0, 20000)) || /\.gz$/i.test(new URL(r.finalUrl).pathname))) return pass("The sitemap is readable.", [ev(r)]);
      if (r.error || r.skipped || ![200, 404, 410].includes(r.status)) return unknown(`The sitemap could not be read: ${why(r)}.`, [ev(r)]);
      return fail("No readable sitemap.", [ev(r)]);
    },
  },
  {
    id: "I9", pillar: "identify", weight: 3, basis: "established", title: "Missing files say they are missing",
    fix: "Return 404 for paths that do not exist, above all under /.well-known/.",
    run: ({ R }) => {
      const r = R.probe;
      if (!r || r.error || r.skipped) return unknown(`The test path could not be fetched: ${why(r)}.`);
      if ([404, 410].includes(r.status)) return pass(`A path that does not exist answers ${r.status}.`, [ev(r)]);
      if (r.status === 200) return fail("A path that does not exist answers 200, so an agent cannot tell which files are real.", [ev(r)]);
      return unknown(`A path that does not exist answers ${r.status}.`, [ev(r)]);
    },
  },
  {
    id: "I10", pillar: "identify", weight: 2, basis: "emerging", title: "llms.txt",
    fix: "Publish /llms.txt: a title, a one-line summary, then links to the pages an agent should read first.",
    run: ({ R }) => {
      const r = R.llms;
      const s = fileState(r);
      if (s === "unknown") return unknown(`llms.txt could not be read: ${why(r)}.`, [ev(r)]);
      if (s === "absent") return fail("There is no llms.txt.", [ev(r)]);
      const heading = /^\uFEFF?\s*#\s+(.+)$/m.exec(r.body)?.[1];
      const links = (r.body.match(/\]\(\s*(?:https?:\/\/|\/)/g) ?? []).length;
      return heading && links ? pass(`llms.txt has a title and ${links} links.`, [ev(r, heading)]) : partial(`llms.txt has no ${heading ? "links" : "title"}.`, [ev(r, r.body.slice(0, 120))]);
    },
  },
  {
    id: "T1", pillar: "trust", weight: 6, basis: "established", title: "A way to reach a person",
    fix: "Put an email address, phone number or contactPoint in the page or its JSON-LD, and link a contact page.",
    run: ({ page, org, home, contact, R }) => {
      const direct = (p) => p?.anchors.find((a) => /^(mailto|tel):/i.test(a.href))?.href;
      const inLd = org && (org.contactPoint || str(org.email) || str(org.telephone));
      if (inLd) return pass("The organization markup carries contact details.", [ev(home, str(org.email) || str(org.telephone) || "contactPoint")]);
      if (direct(page)) return pass("The homepage links a direct contact.", [ev(home, direct(page).split("?")[0])]);
      if (direct(contact)) return pass("The contact page links a direct contact.", [ev(R.contact, direct(contact).split("?")[0])]);
      if (contact) return contact.messageForm ? pass("The contact page has a message form.", [ev(R.contact)]) : partial("There is a contact or support page, but its HTML has no address, number or message form.", [ev(R.contact)]);
      if (R.contact) return unknown(`The contact page could not be read: ${why(R.contact)}.`, [ev(R.contact)]);
      const away = page.anchors.find((a) => a.text.length <= 30 && CONTACT_LINK.test(a.text) && /^https?:/i.test(a.href));
      if (away) return partial("A contact or help link leads to another host, which was not fetched.", [ev(home, `${away.text}: ${away.href}`)]);
      return fail("No contact route was found in the homepage HTML.", [ev(home)]);
    },
  },
  {
    id: "T2", pillar: "trust", weight: 4, basis: "established", title: "Terms and privacy are linked",
    fix: "Link your privacy policy and your terms from the homepage footer as plain links.",
    run: ({ page, home }) => {
      const find = (re) => page.anchors.find((a) => re.test(a.text) || re.test(a.href));
      const privacy = find(/privacy|datenschutz|privacidad|confidentialit/i);
      const terms = page.anchors.find((a) => a !== privacy && (/\bterms\b|conditions|voorwaarden|\bagb\b|términos|mentions légales|impressum|imprint/i.test(a.text) || /\b(terms|tos|agb|conditions|impressum|voorwaarden)\b/i.test(a.href)))
        ?? page.anchors.find((a) => a !== privacy && /^legal( notice| information)?$/i.test(a.text) && !/solution|industr/i.test(a.href));
      const e = [privacy, terms].filter(Boolean).map((a) => ev(home, `${a.text}: ${a.href}`));
      if (privacy && terms) return pass("Both are linked from the homepage.", e);
      return privacy || terms ? partial(`No link to ${privacy ? "terms" : "a privacy policy"} was found.`, e) : fail("Neither terms nor a privacy policy is linked from the homepage HTML.", [ev(home)]);
    },
  },
  {
    id: "T3", pillar: "trust", weight: 3, basis: "established", title: "Structured data that parses",
    fix: "Repair the JSON-LD blocks that do not parse.",
    run: ({ ld, home }) => {
      if (!ld.blocks) return na("There is no JSON-LD to check; I4 covers that.");
      if (!ld.invalid) return pass(`${ld.blocks} JSON-LD block${ld.blocks > 1 ? "s" : ""} on the homepage parse${ld.blocks > 1 ? "" : "s"}.`, [ev(home)]);
      return (ld.invalid < ld.blocks ? partial : fail)(`${ld.invalid} of ${ld.blocks} JSON-LD blocks do not parse.`, [ev(home)]);
    },
  },
  {
    id: "T4", pillar: "trust", weight: 3, basis: "established", title: "security.txt",
    fix: "Publish /.well-known/security.txt with Contact and an Expires date in the future (RFC 9116).",
    run: ({ R, evidence }) => {
      const r = R.security;
      const s = fileState(r);
      if (s === "unknown") return unknown(`security.txt could not be read: ${why(r)}.`, [ev(r)]);
      const contact = s === "present" && /^contact:\s*(\S+)/im.exec(r.body)?.[1];
      if (!contact) return fail(s === "absent" ? "There is no security.txt." : "security.txt has no Contact line.", [ev(r)]);
      const expires = /^expires:\s*(\S+)/im.exec(r.body)?.[1];
      const when = Date.parse(expires ?? "");
      if (Number.isNaN(when)) return partial("security.txt has no valid Expires date.", [ev(r, contact)]);
      return when > Date.parse(evidence.collectedAt) ? pass("security.txt is present and current.", [ev(r, `Expires: ${expires}`)]) : partial("security.txt has expired.", [ev(r, `Expires: ${expires}`)]);
    },
  },
  {
    id: "T5", pillar: "trust", weight: 4, basis: "emerging", title: "Stated terms for AI use",
    fix: "State what AI may do with your content: a Content-Signal line in robots.txt, or Content-Usage from the IETF draft.",
    run: ({ robots, robotsState, robotsRes, home }) => {
      const header = home.headers["content-usage"] ?? home.headers["content-signal"];
      if (header) return pass("A response header states the terms.", [ev(home, header)]);
      if (robots.signals.length) return pass("robots.txt states the terms.", [ev(robotsRes, `${robots.signals[0].key}: ${robots.signals[0].value}`)]);
      if (robotsState === "unknown") return unknown(`robots.txt could not be read: ${why(robotsRes)}.`);
      const named = AI_AGENTS.filter((a) => groupFor(robots, a).named);
      if (named.length) return partial("robots.txt has rules for named AI crawlers, but does not say which uses are allowed.", [ev(robotsRes, named.join(", "))]);
      return fail("Nothing says whether AI may search, quote or train on this content.", [ev(robotsRes ?? home)]);
    },
  },
  {
    id: "T6", pillar: "trust", weight: 5, basis: "emerging", title: "A brand file agents can load",
    fix: "Publish one brand file with voice, claims and permissions. The Brand Context Manifest, Brand Context Protocol (brand.md) and AdCP brand.json all count.",
    run: ({ bcm, R }) => {
      const found = [];
      if (bcm.result?.ok) found.push([R.bcm, `Brand Context Manifest, ${bcm.result.level}`]);
      if (fileState(R.brandMd) === "present" && R.brandMd.body.trim().length >= 200) found.push([R.brandMd, "brand.md; its contents were not validated"]);
      const bj = jsonFile(R.brandJson);
      if (bj.value && ["authoritative_location", "house", "brands", "brand_refs", "brand_agent", "house_domain", "names", "id"].some((k) => k in bj.value)) found.push([R.brandJson, "AdCP brand.json; its contents were not validated"]);
      if (found.length) return pass("An agent can load a brand file.", found.map(([r, q]) => ev(r, q)));
      if (bcm.state === "invalid") return fail(`The Brand Context Manifest cannot be read: ${clean(bcm.reason)}.`, [ev(R.bcm)]);
      if (bcm.result) {
        const errors = [...bcm.result.schemaErrors, ...bcm.result.findings.filter((f) => f.level === "error").map((f) => `${f.id} ${f.message}`)];
        return fail("The Brand Context Manifest fails its own check, so agents should not rely on it.", errors.slice(0, 5).map((x) => ev(R.bcm, x)));
      }
      const states = [R.bcm, R.brandMd, R.brandJson].map(fileState);
      if (states.every((s) => s === "unknown")) return unknown(`No brand file could be read: ${why(R.bcm)}.`, [ev(R.bcm)]);
      return fail("There is no brand file, so voice, claims and permissions are left to the agent.", [ev(R.bcm)]);
    },
  },
  {
    id: "T7", pillar: "trust", weight: 2, basis: "emerging", title: "The files agree with each other",
    fix: "Make robots.txt, the brand file and the agent card say the same thing.",
    run: ({ robots, robotsRes, bcm, card, host, R, evidence }) => {
      const problems = [];
      let compared = 0;
      const signals = { ...groupFor(robots, "*").signals };
      const manifest = bcm.result?.ok ? bcm.manifest : null;
      const mine = manifest?.agentPolicy.contentSignals;
      if (mine && Object.keys(signals).length) {
        compared++;
        for (const [k, v] of Object.entries(mine)) if (signals[k] && signals[k] !== v) problems.push(ev(R.bcm, `${k}: robots.txt says ${signals[k]}, the manifest says ${v}`));
      }
      if (signals["ai-input"] === "yes") {
        compared++;
        const out = ANSWER_AGENTS.filter((a) => !isAllowed(robots, a, "/"));
        if (out.length) problems.push(ev(robotsRes, `ai-input=yes, but ${out.join(", ")} may not read the homepage`));
      }
      if (str(card.value?.provider?.url)) {
        compared++;
        const h = hostOf(card.value.provider.url, evidence.origin);
        if (h !== host && !h.endsWith(`.${host}`) && !host.endsWith(`.${h}`)) problems.push(ev(R.agentCard, `the agent card's provider is ${h}`));
      }
      if (!compared) return na("Fewer than two files to compare.");
      return problems.length ? fail("The files contradict each other.", problems) : pass("The files that can be compared agree.", [ev(robotsRes ?? R.home)]);
    },
  },
  {
    id: "A1", pillar: "act", weight: 6, basis: "established", title: "Offers and prices an agent can read",
    fix: "Put prices in the HTML and mark them up as schema.org Offer with price and priceCurrency. When a price is on request, say so.",
    run: ({ ld, page, offers, R, home }) => {
      const nodes = [...ld.nodes.map((n) => [n, home]), ...(offers ? jsonLdNodes(offers.jsonLd).nodes.map((n) => [n, R.offers]) : [])];
      const priced = nodes.find(([n]) => typesOf(n).some((t) => /^(Offer|AggregateOffer|UnitPriceSpecification|PriceSpecification)$/.test(t)) && (n.price ?? n.lowPrice) !== undefined && n.priceCurrency);
      if (priced) return pass("Prices are marked up.", [ev(priced[1], `${priced[0].price ?? priced[0].lowPrice} ${priced[0].priceCurrency}`)]);
      if (!R.offers) return na("No pricing, product or service page was found from the homepage.");
      if (!offers) return unknown(`The offers page could not be read: ${why(R.offers)}.`, [ev(R.offers)]);
      const sources = [[offers, R.offers], [page, home]];
      for (const [p, r] of sources) { const b = p.blocks.find((x) => PRICE.test(x.text)); if (b) return partial("Prices are readable as text, but not marked up.", [ev(r, b.text)]); }
      for (const [p, r] of sources) { const b = p.blocks.find((x) => ON_REQUEST.test(x.text)); if (b) return partial("No price is given; the page says it is free or on request.", [ev(r, b.text)]); }
      return fail("No price was found in the HTML of the offers page.", [ev(R.offers)]);
    },
  },
  {
    id: "A2", pillar: "act", weight: 5, basis: "established", title: "The next step is a plain link",
    fix: "Make the main call to action an <a href> with words that say what happens next.",
    run: ({ page, home }) => {
      const real = page.anchors.filter((a) => a.named && !/^(#|javascript:)/i.test(a.href));
      const hits = real.filter((a) => a.text.length <= 60 && ACTION.test(a.text));
      if (hits.length) return pass("An agent can follow the next step without guessing.", hits.slice(0, 3).map((a) => ev(home, `${a.text}: ${a.href}`)));
      if (real.length) return partial("There are links, but none was recognized as a next step. The word list covers six languages, so check this by hand.", real.slice(0, 3).map((a) => ev(home, `${a.text}: ${a.href}`)));
      return fail("The homepage HTML has no usable links.", [ev(home)]);
    },
  },
  {
    id: "A3", pillar: "act", weight: 5, basis: "established", title: "Controls have names",
    fix: "Give every link, button and field a text label or aria-label. Browser agents and screen readers use the same names.",
    run: ({ page, home, contact, R }) => {
      const all = [...page.controls.map((c) => [c, home]), ...(contact?.controls ?? []).map((c) => [c, R.contact])];
      if (!all.length) return na("No links, buttons or fields are in the HTML.");
      const bad = all.filter(([c]) => !c.named);
      const share = 1 - bad.length / all.length;
      const e = bad.slice(0, 5).map(([c, r]) => ev(r, `unnamed ${c.kind}: ${c.hint || "(no identifier)"}`));
      const say = `${all.length - bad.length} of ${all.length} controls have a name.`;
      return share >= 0.98 ? pass(say, e) : share >= 0.9 ? partial(say, e) : fail(say, e);
    },
  },
  {
    id: "A4", pillar: "act", weight: 4, basis: "emerging", title: "A declared interface for agents",
    fix: "When you run an agent, MCP server or API, list it in /.well-known/ai-catalog.json. Do not publish a card for something that is not running.",
    run: ({ R, page, card, home, evidence }) => {
      const found = [];
      for (const key of ["aiCatalog", "ard"]) {
        const f = jsonFile(R[key]);
        if (Array.isArray(f.value?.entries) && f.value.entries.length) found.push(ev(R[key], `${f.value.entries.length} catalog entries`));
      }
      const cardOk = str(card.value?.name) && (card.value.supportedInterfaces?.length || str(card.value.url));
      if (cardOk) found.push(ev(R.agentCard, `A2A agent: ${card.value.name}`));
      if (Array.isArray(jsonFile(R.apiCatalog).value?.linkset)) found.push(ev(R.apiCatalog, "API catalog (RFC 9727)"));
      if (jsonFile(R.ucp).value) found.push(ev(R.ucp, "commerce profile; its contents were not validated"));
      const link = page.linkTags.find((l) => /(^|\s)(service-desc|api-catalog|ai-catalog|ard)(\s|$)/.test(l.rel));
      if (link) found.push(ev(home, `link rel=${link.rel}: ${link.href}`));
      const headerRel = /rel="?(service-desc|api-catalog|ai-catalog|ard)"?/i.exec(home.headers.link ?? "");
      if (headerRel) found.push(ev(home, `Link header: ${headerRel[1]}`));
      if (cardOk && agentEndpoint(R.agentCard, evidence.origin)) {
        const e = R.agentEndpoint;
        if (e && (e.error || [404, 410].includes(e.status) || e.status >= 500)) return partial(`An agent card is published, but its endpoint does not answer: ${why(e)}.`, [...found, ev(e)]);
      }
      if (found.length) return pass("Agents can discover an interface.", found);
      const states = ["aiCatalog", "ard", "agentCard", "apiCatalog", "ucp"].map((k) => fileState(R[k]));
      if (states.every((s) => s === "unknown")) return unknown(`No discovery file could be read: ${why(R.aiCatalog)}.`);
      return fail("No agent, MCP or API interface is declared.", [ev(R.aiCatalog)]);
    },
  },
  {
    id: "A5", pillar: "act", weight: 1, basis: "emerging", title: "Markdown on request",
    fix: "Answer Accept: text/markdown with a markdown version of the page.",
    run: ({ R }) => {
      const r = R.homeMarkdown;
      if (!r || r.error || r.skipped || r.status !== 200) return unknown(`The markdown request got no page: ${why(r)}.`);
      return /text\/markdown/i.test(r.headers["content-type"] ?? "") ? pass("The homepage is available as markdown.", [ev(r)]) : fail("The homepage is HTML only.", [ev(r)]);
    },
  },
];

const STRONG = /(^|\s)#1\b|\bnumber one\b|\bno\. ?1\b|\b(world'?s|industry'?s) (first|best|fastest|largest|leading|most)\b|\b(world[- ]class|market[- ]leading|industry[- ]leading|best[- ]in[- ]class|unmatched|guaranteed?|proven|the (?:best|fastest|safest|leading|only))\b|\btrusted by\b|\b\d+(?:[.,]\d+)*\s?(?:%|x|×)(?=\s|$|[.,;])|\b\d[\d.,]*\s?(?:k|m|million|billion)?\+(?=\s|$)/i;

/** Statements an agent would repeat, with no link beside them. Advisory: never scored. */
export function unsupportedClaims(blocks, max = 8) {
  const seen = new Set();
  const out = [];
  for (const b of blocks) {
    const words = b.text.split(" ").length;
    if (b.links || words < 3 || words > 60 || seen.has(b.text) || !STRONG.test(b.text)) continue;
    seen.add(b.text);
    out.push(clean(b.text, 200));
  }
  return { total: out.length, shown: out.slice(0, max) };
}

function overall(results) {
  let sum = 0;
  let weights = 0;
  const pillars = {};
  for (const [id, p] of Object.entries(PILLARS)) {
    const scored = results.filter((r) => r.pillar === id && r.status in CREDIT);
    const possible = scored.reduce((a, r) => a + r.weight, 0);
    const earned = scored.reduce((a, r) => a + r.weight * CREDIT[r.status], 0);
    pillars[id] = possible ? (100 * earned) / possible : null;
    if (possible) { sum += pillars[id] * p.weight; weights += p.weight; }
  }
  return { score: weights ? sum / weights : null, pillars };
}

/** @param {object} evidence the bundle from `collect()` */
export function score(evidence) {
  const base = {
    tool: evidence.tool, requestedUrl: evidence.requestedUrl, origin: evidence.origin, auditedAt: evidence.collectedAt,
    ...(evidence.via ? { via: evidence.via } : {}),
  };
  const home = evidence.responses.home;
  const refused = !home || home.error || home.skipped || home.status !== 200 || home.truncated || !isHtml(home) || home.headers["cf-mitigated"];
  if (refused) {
    const reason = !home ? "nothing was fetched"
      : home.headers["cf-mitigated"] ? "the site answered with a bot challenge"
      : home.status === 200 && !home.truncated ? "the homepage is not an HTML page" : why(home);
    return { ...base, conclusive: false, score: null, level: null, coverage: 0, reason: `The homepage could not be audited: ${clean(reason)}.`, pillars: {}, checks: [], fixes: [], claims: { total: 0, shown: [] }, brandName: "" };
  }
  const ctx = context(evidence);
  const checks = CHECKS.map(({ run, ...meta }) => ({ ...meta, ...run(ctx) }));
  const applicable = checks.filter((c) => c.status !== "n/a");
  const coverage = Math.round((100 * applicable.filter((c) => c.status !== "unknown").reduce((a, c) => a + c.weight, 0)) / applicable.reduce((a, c) => a + c.weight, 0));
  const now = overall(checks);
  const conclusive = coverage >= MIN_COVERAGE;
  const value = Math.round(now.score);
  const fixes = checks
    .filter((c) => c.status === "fail" || c.status === "partial")
    .map((c) => ({ id: c.id, title: c.title, fix: c.fix, basis: c.basis, gain: Math.round(10 * (overall(checks.map((x) => (x === c ? { ...x, status: "pass" } : x))).score - now.score)) / 10 }))
    .sort((a, b) => b.gain - a.gain || (a.basis === b.basis ? 0 : a.basis === "established" ? -1 : 1));
  const title = ctx.page.title.split(/\s+[|\\/·•–—-]\s+|:\s+/).find((t) => norm(t).length > 1 && (norm(ctx.host).includes(norm(t)) || norm(t).includes(norm(ctx.host.split(".")[0]))));
  const brandName = clean(ctx.bcm.result?.ok ? ctx.bcm.manifest.brand.name : str(ctx.org?.name) || title || ctx.page.meta["og:site_name"] || ctx.host, 80);
  return {
    ...base, brandName, conclusive,
    score: conclusive ? value : null,
    level: conclusive ? LEVELS.find((l) => value >= l.min) : null,
    coverage,
    reason: conclusive ? "" : `Only ${coverage}% of the checks could be answered; a score needs ${MIN_COVERAGE}%.`,
    pillars: Object.fromEntries(Object.entries(now.pillars).map(([k, v]) => [k, v === null ? null : Math.round(v)])),
    checks, fixes, claims: unsupportedClaims(ctx.page.blocks),
  };
}
