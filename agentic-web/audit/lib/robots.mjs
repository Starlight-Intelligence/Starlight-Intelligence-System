// robots.txt per RFC 9309, plus the two AI-preference lines seen in the wild:
// Content-Signal (Cloudflare) and Content-Usage (IETF AIPREF draft).

export function parseRobots(text) {
  const groups = [];
  const sitemaps = [];
  const signals = [];
  let group = null;
  let collecting = false; // still reading consecutive User-agent lines
  for (const raw of text.replace(/^\uFEFF/, "").split(/\r\n|\r|\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const at = line.indexOf(":");
    if (at === -1) continue;
    const key = line.slice(0, at).trim().toLowerCase();
    const value = line.slice(at + 1).trim();
    if (key === "user-agent") {
      if (!collecting) groups.push((group = { agents: [], rules: [], crawlDelay: null, signals: {} }));
      group.agents.push(value.toLowerCase());
      collecting = true;
      continue;
    }
    if (key === "sitemap") { sitemaps.push(value); continue; }
    if (key === "content-signal" || key === "content-usage") {
      signals.push({ key, value, agents: group ? [...group.agents] : ["*"] });
      if (group && key === "content-signal") Object.assign(group.signals, parseSignal(value));
      collecting = false;
      continue;
    }
    if (!group) continue;
    if (key === "allow" || key === "disallow") {
      if (value) group.rules.push({ allow: key === "allow", path: value });
      collecting = false;
    } else if (key === "crawl-delay") {
      const n = Number(value);
      if (Number.isFinite(n) && n >= 0) group.crawlDelay = n;
      collecting = false;
    }
  }
  return { groups, sitemaps, signals };
}

/** `search=yes, ai-train=no` → { search: "yes", "ai-train": "no" } */
export function parseSignal(value) {
  const out = {};
  for (const m of value.matchAll(/([a-z][a-z-]*)\s*=\s*([a-z0-9-]+)/gi)) out[m[1].toLowerCase()] = m[2].toLowerCase();
  return out;
}

/** All groups for this product token merged, else the `*` groups (RFC 9309 §2.2.1). */
export function groupFor(robots, agent) {
  const name = agent.toLowerCase();
  let hit = robots.groups.filter((g) => g.agents.includes(name));
  const named = hit.length > 0;
  if (!named) hit = robots.groups.filter((g) => g.agents.includes("*"));
  return {
    named,
    rules: hit.flatMap((g) => g.rules),
    crawlDelay: hit.map((g) => g.crawlDelay).find((d) => d !== null) ?? null,
    signals: Object.assign({}, ...hit.map((g) => g.signals)),
  };
}

// Linear-time wildcard match; a RegExp built from site input could backtrack.
export function pathMatches(pattern, path) {
  const anchored = pattern.endsWith("$");
  const parts = (anchored ? pattern.slice(0, -1) : pattern).split("*");
  if (!path.startsWith(parts[0])) return false;
  let at = parts[0].length;
  for (let i = 1; i < parts.length; i++) {
    if (anchored && i === parts.length - 1) return path.length - parts[i].length >= at && path.endsWith(parts[i]);
    const next = path.indexOf(parts[i], at);
    if (next === -1) return false;
    at = next + parts[i].length;
  }
  return !anchored || at === path.length;
}

export function isAllowed(robots, agent, path) {
  if (path === "/robots.txt") return true;
  let best = { len: -1, allow: true };
  for (const r of groupFor(robots, agent).rules) {
    if (!pathMatches(r.path, path)) continue;
    const len = r.path.length;
    if (len > best.len || (len === best.len && r.allow)) best = { len, allow: r.allow };
  }
  return best.allow;
}
