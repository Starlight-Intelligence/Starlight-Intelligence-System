#!/usr/bin/env node
// DTCG tokens -> CSS custom properties. Zero dependencies.
//   node agentic-web/design/tokens-to-css.mjs agentic-web/design/tokens.dtcg.json > tokens.css
// Handles the types this kit uses: color (hex member), dimension, duration, fontFamily, cubicBezier.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const quote = (f) => (/^[\w-]+$/.test(f) ? f : `"${f}"`);

export function toCss(tokens, selector = ":root") {
  const lines = [];
  const walk = (node, path, inheritedType) => {
    const type = node.$type ?? inheritedType;
    if ("$value" in node) {
      const v = node.$value;
      let css;
      if (type === "color") css = typeof v === "string" ? v : v.hex;
      else if (type === "dimension" || type === "duration") css = `${v.value}${v.unit}`;
      else if (type === "fontFamily") css = (Array.isArray(v) ? v : [v]).map(quote).join(", ");
      else if (type === "cubicBezier") css = `cubic-bezier(${v.join(", ")})`;
      else throw new Error(`unsupported token type "${type}" at ${path.join(".")}`);
      lines.push(`  --${path.join("-")}: ${css};`);
      return;
    }
    for (const [k, child] of Object.entries(node)) {
      if (!k.startsWith("$") && child && typeof child === "object") walk(child, [...path, k], type);
    }
  };
  walk(tokens, [], undefined);
  return `${selector} {\n${lines.join("\n")}\n}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const file = process.argv[2];
  if (!file) {
    console.error("usage: tokens-to-css.mjs <tokens.dtcg.json>");
    process.exit(2);
  }
  process.stdout.write(toCss(JSON.parse(readFileSync(file, "utf8"))));
}
