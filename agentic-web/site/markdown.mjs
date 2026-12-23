// Small Markdown renderer for this kit's own documents. Zero dependencies.
// Supports what SPEC.md and QUICKSTART.md use: headings, paragraphs, flat lists,
// tables, fenced code, rules, inline code, bold and links. Raw HTML is escaped.
export const escapeHtml = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
export const slugify = (s) => s.toLowerCase().replace(/[`*[\]]/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").trim().replace(/\s/g, "-");

export function inline(src, link = (h) => h) {
  // Code spans first, so their contents are never read as markup.
  return src.split(/(`[^`]+`)/).map((part, i) => i % 2
    ? `\u0000${escapeHtml(part.slice(1, -1))}\u0001`
    : escapeHtml(part)).join("")
    .replace(/\[((?:[^\]\u0000]|\u0000[^\u0001]*\u0001)+)\]\(([^)\s]+)\)/g, (_, t, h) => {
      const url = link(h.replace(/&amp;/g, "&"));
      if (!/^(https:\/\/|\/|#)/.test(url)) throw new Error(`unsupported link: ${h}`);
      return `<a href="${escapeHtml(url)}">${t}</a>`;
    })
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\u0000/g, "<code>").replace(/\u0001/g, "</code>");
}

export function render(md, { link } = {}) {
  const lines = md.replace(/\r\n?/g, "\n").split("\n");
  const out = [], headings = [];
  const inl = (s) => inline(s, link);
  const cells = (row) => row.trim().replace(/^\||\|$/g, "").split("|").map((c) => inl(c.trim()));
  let i = 0;
  while (i < lines.length) {
    const l = lines[i];
    let m;
    if (!l.trim()) { i++; continue; }
    if ((m = /^```/.exec(l))) {
      const code = [];
      for (i++; i < lines.length && !lines[i].startsWith("```"); i++) code.push(lines[i]);
      if (i === lines.length) throw new Error("unclosed code fence");
      i++;
      out.push(`<pre tabindex="0" role="group" aria-label="Code example"><code>${escapeHtml(code.join("\n"))}</code></pre>`);
    } else if ((m = /^(#{1,6}) (.+)$/.exec(l))) {
      const id = slugify(m[2]);
      headings.push({ level: m[1].length, id, html: inl(m[2]) });
      out.push(`<h${m[1].length} id="${id}">${inl(m[2])}</h${m[1].length}>`);
      i++;
    } else if (/^---+$/.test(l)) { out.push("<hr>"); i++; }
    else if (l.startsWith("|") && /^\|[\s:|-]+\|$/.test(lines[i + 1] ?? "")) {
      const head = cells(l), rows = [];
      for (i += 2; i < lines.length && lines[i].startsWith("|"); i++) rows.push(cells(lines[i]));
      const name = headings.at(-1)?.html.replace(/<[^>]+>/g, "") ?? "Table";
      out.push(`<div class="table" tabindex="0" role="group" aria-label="Table: ${name}"><table><thead><tr>${head.map((c) => `<th scope="col">${c}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`);
    } else if ((m = /^(- |\d+\. )/.exec(l))) {
      const tag = m[1] === "- " ? "ul" : "ol", re = tag === "ul" ? /^- / : /^\d+\. /, items = [];
      while (i < lines.length && re.test(lines[i])) {
        let item = lines[i++].replace(re, "");
        while (i < lines.length && /^\s+\S/.test(lines[i])) item += ` ${lines[i++].trim()}`;
        items.push(`<li>${inl(item)}</li>`);
      }
      out.push(`<${tag}>${items.join("")}</${tag}>`);
    } else {
      const p = [];
      while (i < lines.length && lines[i].trim() && !/^(```|#{1,6} |\||- |\d+\. |---+$)/.test(lines[i])) p.push(lines[i++]);
      if (!p.length) throw new Error(`unsupported Markdown at line ${i + 1}: ${l}`);
      // Lines that open with bold labels (**Status:** …) stay on their own lines.
      out.push(`<p>${p.map((x, k) => (k && x.startsWith("**") ? "<br>" : k ? " " : "") + inl(x)).join("")}</p>`);
    }
  }
  return { html: out.join("\n"), headings };
}
