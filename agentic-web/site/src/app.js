// Page behavior. The build puts the bcm library (schema, rules, copy gate) above this,
// so the checks here are the same code the command line runs.
const $ = (id) => document.getElementById(id);
const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined) n.textContent = text; return n; };
const MANIFEST = "/.well-known/brand-context.json";
const LEVEL_NAMES = { "L1-discoverable": "L1, discoverable", "L2-governed": "L2, governed", "L3-verifiable": "L3, verifiable" };

// ---------- Person / Agent
const root = document.documentElement;
function setReader(as, remember) {
  root.dataset.reader = as;
  for (const b of document.querySelectorAll(".reader button")) b.setAttribute("aria-pressed", String(b.dataset.as === as));
  if (!remember) return;
  const u = new URL(location.href);
  if (as === "agent") u.searchParams.set("as", "agent"); else u.searchParams.delete("as");
  history.replaceState(null, "", u);
}
const reader = document.querySelector(".reader");
reader.hidden = false;
root.classList.add("js");
reader.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) setReader(b.dataset.as, true); });
setReader(new URLSearchParams(location.search).get("as") === "agent" ? "agent" : "person");

function fillSources(m) {
  for (const box of document.querySelectorAll(".src")) {
    const path = box.dataset.path;
    let value = m[path];
    if (value === undefined) continue;
    if (box.dataset.pick) value = Object.fromEntries(box.dataset.pick.split(",").filter((k) => k in value).map((k) => [k, value[k]]));
    const pre = el("pre", "", JSON.stringify({ [path]: value }, null, 2));
    pre.tabIndex = 0;
    pre.setAttribute("role", "group");
    pre.setAttribute("aria-label", `${path} in the manifest`);
    const h = el("p", "src-title", "What an agent reads here: ");
    h.append(el("code", "", path));
    box.replaceChildren(h, pre);
    box.classList.add("ready");
  }
}

// ---------- Self-check
function selfCheck(m) {
  const r = checkManifest(m, { origin: location.origin });
  const chip = document.querySelector("#selfcheck .chip");
  const text = $("selfcheck-text");
  if (r.ok) {
    chip.className = "chip live"; chip.textContent = "Passed";
    text.textContent = `Your browser just fetched our manifest from ${location.host} and checked it: ${LEVEL_NAMES[r.level]}.`;
    return;
  }
  chip.className = "chip stop"; chip.textContent = "Needs attention";
  const ids = r.schemaErrors.length ? "it does not match the schema" : r.findings.filter((f) => f.level === "error").map((f) => f.id === "S1" ? `${location.host} is not one of the brand’s domains (rule S1)` : `${f.id}: ${f.message}`).join("; ");
  text.textContent = `Your browser checked our manifest and it did not pass here: ${ids}.`;
}

// ---------- Copy gate
const SAMPLES = [
  { name: "Big promises", text: "Our seamless platform is fully autonomous and will revolutionize your brand.", cite: "",
    fix: { text: "Give your agents one file that says how you sound and what they may promise. They check it before they write.", cite: "" } },
  { name: "Missing caveat", text: "Claude Code and Codex can read and write the same local vaults.", cite: "shared-memory-across-tools", fix: "qualifier" },
  { name: "Ready to post", text: "The Starlight Intelligence Protocol is released under the MIT license.", cite: "sip-open-protocol", publish: true, fix: "disclosure" },
];
function startGate(m) {
  const draft = $("draft"), cite = $("cite"), publishing = $("publishing"), samples = $("samples"), repair = $("repair");
  const claim = (id) => m.claims.registry.find((c) => c.id === id);
  let current = null;
  for (const c of m.claims.registry) { const o = el("option", "", c.statement); o.value = c.id; cite.append(o); }

  function run() {
    const text = draft.value.trim();
    const list = $("findings");
    const say = (cls, head, why) => {
      if ($("verdict").textContent !== head) { $("verdict").textContent = head; $("verdict").className = `verdict ${cls}`; }
      if ($("verdict-why").textContent !== why) $("verdict-why").textContent = why;
    };
    if (!text) { list.replaceChildren(); repair.hidden = true; say("", "Waiting for a draft", "Type a sentence, or start from an example."); return; }
    // No origin here: the self-check above reports a wrong host; this judges the words.
    const r = checkCopy(m, text, { cite: cite.value ? [cite.value] : [], publish: publishing.checked });
    list.replaceChildren(...r.findings.map((f) => { const li = el("li"); li.append(el("code", "", f.id), el("span", "", f.message)); return li; }));
    const errors = r.findings.filter((f) => f.level === "error").length;
    if (errors) say("stop", "Stopped", errors === 1 ? "One thing breaks our rules. The agent fixes it or asks." : `${errors} things break our rules. The agent fixes them or asks.`);
    else if (r.findings.some((f) => f.id === "C8")) say("stop", "Over to a person", "The words pass. Someone here still has to approve them before they go out.");
    else say("", "Good to draft", r.findings.length ? "It passes, with a suggestion." : "Nothing here breaks our rules.");
    repair.hidden = !(errors && current?.fix);
  }
  function load(s) {
    current = s;
    draft.value = s.text; cite.value = s.cite; publishing.checked = Boolean(s.publish);
    for (const b of samples.children) b.setAttribute("aria-pressed", String(b.textContent === s.name));
    run();
  }
  for (const s of SAMPLES) { const b = el("button", "", s.name); b.type = "button"; b.addEventListener("click", () => load(s)); samples.append(b); }
  repair.addEventListener("click", () => {
    const f = current.fix;
    if (f === "qualifier") draft.value = `${current.text} ${claim(current.cite).qualifier}`;
    else if (f === "disclosure") draft.value = `${current.text}\n\n${m.agentPolicy.disclosure.label}`;
    else { draft.value = f.text; cite.value = f.cite; }
    run();
    draft.focus();
  });
  let timer;
  draft.addEventListener("input", () => {
    current = null;
    for (const b of samples.children) b.setAttribute("aria-pressed", "false");
    clearTimeout(timer); timer = setTimeout(run, 180);
  });
  cite.addEventListener("change", run);
  publishing.addEventListener("change", run);
  $("gate-tool").hidden = false;
  $("gate-fallback").hidden = true;
  load(SAMPLES[0]);
}

// ---------- Files
async function checkFile(li) {
  const out = li.querySelector(".status");
  try {
    const res = await fetch(li.querySelector("a").getAttribute("href"));
    const size = (await res.blob()).size;
    const type = (res.headers.get("content-type") ?? "no type").split(";")[0];
    out.textContent = res.ok ? `${type}, ${size < 1000 ? `${size} bytes` : `${(size / 1000).toFixed(1)} kB`}` : `Missing (${res.status})`;
    out.className = `status ${res.ok ? "ok" : "bad"}`;
  } catch { out.textContent = "Could not be fetched"; out.className = "status bad"; }
}
new IntersectionObserver((entries, o) => {
  if (!entries.some((e) => e.isIntersecting)) return;
  o.disconnect();
  document.querySelectorAll(".filelist li").forEach(checkFile);
}, { rootMargin: "300px" }).observe($("files"));

if (location.protocol.startsWith("http")) for (const n of document.querySelectorAll("[data-origin]")) n.textContent = location.origin;

(async () => {
  try {
    const res = await fetch(MANIFEST, { headers: { accept: "application/json" } });
    if (!res.ok) throw new Error(`the server answered ${res.status}`);
    const m = parseManifestText(await res.text());
    selfCheck(m); fillSources(m); startGate(m);
  } catch (e) {
    const chip = document.querySelector("#selfcheck .chip");
    chip.className = "chip stop"; chip.textContent = "Needs attention";
    $("selfcheck-text").textContent = `Our manifest could not be read here: ${e.message}. Reload to try again.`;
    $("gate-fallback").hidden = false;
  }
})();
