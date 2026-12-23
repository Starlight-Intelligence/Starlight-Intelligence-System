// Tolerant, linear-time HTML reader for the audit. Zero dependencies.
// It reads what a non-rendering agent sees: no CSS, no scripts.

const RAW = new Set(["script", "style", "textarea", "title", "noscript", "template"]);
const VOID = new Set(["area", "base", "br", "col", "embed", "hr", "img", "input", "link", "meta", "source", "track", "wbr"]);
const BLOCK = new Set(("address article aside blockquote body br dd div dl dt figcaption figure footer form h1 h2 h3 h4 h5 h6 " +
  "header hr li main nav ol option p pre section table td th tr ul").split(" "));
const NAMED = { nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", amp: "&", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“", ndash: "–", mdash: "—", hellip: "…", copy: "©", reg: "®", trade: "™", euro: "€", pound: "£", yen: "¥", middot: "·" };

export function decodeEntities(s) {
  return s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]{2,8}));/gi, (all, hex, dec, name) => {
    if (name) return NAMED[name.toLowerCase()] ?? all;
    const cp = hex ? parseInt(hex, 16) : Number(dec);
    return cp > 0 && cp <= 0x10ffff && !(cp >= 0xd800 && cp <= 0xdfff) ? String.fromCodePoint(cp) : "";
  });
}

const squash = (s) => s.replace(/\s+/g, " ").trim();

function readTag(html, i) {
  // html[i] === "<"; returns { name, attrs, close, end } or null when this is not a tag.
  let j = i + 1;
  const close = html[j] === "/";
  if (close) j++;
  const start = j;
  while (j < html.length && /[a-zA-Z0-9:-]/.test(html[j])) j++;
  if (j === start || !/[a-zA-Z]/.test(html[start])) return null;
  const name = html.slice(start, j).toLowerCase();
  const attrs = Object.create(null);
  while (j < html.length && html[j] !== ">") {
    if (/[\s/]/.test(html[j])) { j++; continue; }
    const a = j;
    j++; // always advance, even on a stray "="
    while (j < html.length && !/[\s=>/]/.test(html[j])) j++;
    const key = html.slice(a, j).toLowerCase();
    let k = j;
    while (k < html.length && /\s/.test(html[k])) k++;
    let value = "";
    if (html[k] === "=") {
      j = k + 1;
      while (j < html.length && /\s/.test(html[j])) j++;
      const q = html[j];
      if (q === '"' || q === "'") {
        const e = html.indexOf(q, j + 1);
        value = html.slice(j + 1, e === -1 ? html.length : e);
        j = e === -1 ? html.length : e + 1;
      } else {
        const v = j;
        while (j < html.length && !/[\s>]/.test(html[j])) j++;
        value = html.slice(v, j);
      }
    }
    if (!(key in attrs)) attrs[key] = decodeEntities(value);
  }
  return { name, attrs, close, end: Math.min(j + 1, html.length) };
}

/**
 * @returns {{title:string, meta:Record<string,string>, linkTags:{rel:string,href:string,type:string}[],
 *   anchors:{href:string,text:string,named:boolean}[], controls:{kind:string,named:boolean,hint:string}[],
 *   messageForm:boolean, blocks:{text:string,links:number}[], text:string, words:number, jsonLd:string[], lang:string}}
 */
export function readHtml(html) {
  const lower = html.replace(/[A-Z]+/g, (c) => c.toLowerCase()); // ASCII only, so offsets still match
  const out = { title: "", meta: Object.create(null), linkTags: [], anchors: [], controls: [], messageForm: false, blocks: [], text: "", words: 0, jsonLd: [], lang: "" };
  let block = { text: "", links: 0 };
  let label = null;
  let svg = 0;
  const open = []; // open <a>/<button> controls collecting their text
  const labels = new Map();
  const pending = [];
  const flush = () => {
    const text = squash(block.text);
    if (text) out.blocks.push({ text, links: block.links });
    block = { text: "", links: 0 };
  };
  const addText = (raw) => {
    const t = decodeEntities(raw);
    if (!svg) block.text += t;
    for (const c of open) c.text += t;
    if (label) label.text += t;
  };

  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf("<", i);
    if (lt === -1) { addText(html.slice(i)); break; }
    if (lt > i) addText(html.slice(i, lt));
    if (html.startsWith("<!--", lt)) {
      const e = html.indexOf("-->", lt + 4);
      i = e === -1 ? html.length : e + 3;
      continue;
    }
    if (html[lt + 1] === "!" || html[lt + 1] === "?") {
      const e = html.indexOf(">", lt);
      i = e === -1 ? html.length : e + 1;
      continue;
    }
    const tag = readTag(html, lt);
    if (!tag) { addText("<"); i = lt + 1; continue; }
    i = tag.end;
    const { name, attrs, close } = tag;
    const accessible = squash([attrs["aria-label"], attrs["aria-labelledby"], attrs.title].filter(Boolean).join(" "));

    if (!close && RAW.has(name)) {
      if (name === "title" && svg) { for (const c of open) c.svgTitle = true; }
      const e = lower.indexOf(`</${name}`, i);
      const body = html.slice(i, e === -1 ? html.length : e);
      const gt = e === -1 ? -1 : html.indexOf(">", e);
      i = gt === -1 ? html.length : gt + 1;
      if (name === "title" && !svg && !out.title) out.title = squash(decodeEntities(body));
      if (name === "script" && /^application\/ld\+json/i.test((attrs.type ?? "").trim())) out.jsonLd.push(body);
      if (name === "textarea") pending.push({ kind: "textarea", attrs, accessible, label });
      continue;
    }
    if (name === "svg") svg = Math.max(0, svg + (close ? -1 : 1));
    if (BLOCK.has(name)) flush();
    else if (!close && VOID.has(name)) block.text += " ";

    if (close) {
      if (name === "a" || name === "button") {
        const at = open.map((c) => c.kind).lastIndexOf(name);
        if (at !== -1) finish(open.splice(at, 1)[0]);
      }
      if (name === "label" && label) label = null;
      continue;
    }
    if (name === "html") out.lang = attrs.lang ?? "";
    if (name === "meta") {
      const key = (attrs.name ?? attrs.property ?? "").toLowerCase();
      if (key && !(key in out.meta)) out.meta[key] = squash(attrs.content ?? "");
    }
    if (name === "link" && attrs.rel) out.linkTags.push({ rel: attrs.rel.toLowerCase(), href: attrs.href ?? "", type: (attrs.type ?? "").toLowerCase() });
    if (accessible) for (const c of open) c.accessible ||= accessible; // a labelled icon names its link
    if (name === "img" && attrs.alt) for (const c of open) c.text += ` ${attrs.alt} `;
    if (name === "label") { label = { text: "" }; if (attrs.for) labels.set(attrs.for, label); }
    if (name === "a" || name === "button") {
      if (name === "a") {
        const at = open.map((c) => c.kind).lastIndexOf("a"); // anchors do not nest
        if (at !== -1) finish(open.splice(at, 1)[0]);
        if (attrs.href) block.links++;
      }
      open.push({ kind: name, attrs, accessible, text: "" });
    }
    if (name === "input" || name === "select") pending.push({ kind: name, attrs, accessible, label });
  }
  while (open.length) finish(open.pop());
  flush();

  function finish(c) {
    const text = squash(c.text);
    const named = Boolean(text || c.accessible || c.svgTitle);
    if (c.kind === "a") {
      if (!c.attrs.href) return;
      out.anchors.push({ href: c.attrs.href.trim(), text: text || c.accessible, named });
    }
    if (c.attrs["aria-hidden"] === "true" || "hidden" in c.attrs) return;
    out.controls.push({ kind: c.kind, named, hint: c.attrs.href ?? c.attrs.id ?? c.attrs.class ?? "" });
  }
  out.messageForm = pending.some((p) => p.kind === "textarea") && pending.some((p) => /e-?mail/i.test(`${p.attrs.type} ${p.attrs.name}`));
  for (const p of pending) {
    const type = (p.attrs.type ?? "text").toLowerCase();
    if (type === "hidden" || p.attrs["aria-hidden"] === "true" || "hidden" in p.attrs) continue;
    const button = ["submit", "reset", "button", "image"].includes(type);
    const labelled = p.label?.text.trim() || labels.get(p.attrs.id)?.text.trim();
    const own = button ? p.attrs.value || p.attrs.alt || type === "submit" || type === "reset" : p.attrs.placeholder;
    out.controls.push({ kind: p.kind, named: Boolean(p.accessible || labelled || own), hint: p.attrs.name ?? p.attrs.id ?? type });
  }

  out.text = out.blocks.map((b) => b.text).join("\n");
  const cjk = (out.text.match(/[\u3040-\u30ff\u3400-\u9fff\uac00-\ud7af]/g) ?? []).length;
  out.words = out.text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length + Math.floor(cjk / 2);
  return out;
}

/** Every typed JSON-LD node on the page, nested ones included. */
export function jsonLdNodes(blocks) {
  const nodes = [];
  let invalid = 0;
  const walk = (v, depth) => {
    if (depth > 12 || nodes.length > 2000 || !v || typeof v !== "object") return;
    if (Array.isArray(v)) { for (const x of v) walk(x, depth + 1); return; }
    if (v["@type"]) nodes.push(v);
    for (const [k, x] of Object.entries(v)) if (k !== "@context") walk(x, depth + 1);
  };
  for (const b of blocks) {
    try { walk(JSON.parse(b.trim()), 0); } catch { invalid++; }
  }
  return { nodes, invalid, blocks: blocks.length };
}

export const typesOf = (node) => [node["@type"]].flat().filter((t) => typeof t === "string").map((t) => t.replace(/^https?:\/\/schema\.org\//, ""));
