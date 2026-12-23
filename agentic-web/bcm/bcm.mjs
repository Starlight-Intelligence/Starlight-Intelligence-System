#!/usr/bin/env node
// bcm — Brand Context Manifest reference CLI. Zero dependencies, offline except `check --url`.

import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { WELL_KNOWN_PATH, checkCopy, checkManifest, parseManifestText, sha256Hex, signManifest, starterManifest, verifyManifest } from "./lib/bcm.mjs";

const MAX_MANIFEST_BYTES = 1024 * 1024;

const USAGE = `bcm — Brand Context Manifest v0.1

  bcm init  --name "<brand>" --domain <host> [--id <slug>] [--out <file>] [--force]
  bcm check <manifest.json> [--origin https://host] [--sig <env.json> --pub <key.pub>] [--json]
  bcm check --url https://host [--json]      fetch and check the served /.well-known/brand-context.json
  bcm copy  <manifest.json> <text|.html|-> [--cite id,id] [--publish] [--origin https://host] [--json]
  bcm sign  <manifest.json> --key <ed25519.key> [--out <envelope.json>]
  bcm hash  <file>

Exit 0 pass, 1 fail, 2 usage or read error. Generate an Ed25519 key pair with
\`node protocol/sign.mjs keygen <dir>\` (repo) or any tool that writes PKCS8/SPKI PEM.
Spec: https://github.com/Starlight-Intelligence/starlight-intelligence-system/blob/main/agentic-web/bcm/SPEC.md`;

function parse(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const name = a.slice(2);
      const boolean = ["json", "publish", "quiet", "force"].includes(name);
      flags[name] = boolean ? true : argv[++i];
    } else pos.push(a);
  }
  return { pos, flags };
}

const ENTITIES = { nbsp: " ", lt: "<", gt: ">", quot: '"', apos: "'", amp: "&", rsquo: "\u2019", lsquo: "\u2018", rdquo: "\u201d", ldquo: "\u201c", ndash: "\u2013", mdash: "\u2014" };
const BLOCK = "address|article|aside|blockquote|br|dd|div|dl|dt|figcaption|figure|footer|form|h[1-6]|header|hr|li|main|nav|ol|p|pre|section|table|td|th|tr|ul";

// Visible text only: drop comments and non-rendered elements (<head>, <title>,
// <template>, <style>, <script>), collapse source whitespace, break lines only at
// block elements, and join inline elements so a phrase split by markup or by a
// source line break stays whole.
export function htmlToText(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<(head|title|template|style|script|noscript)\b[\s\S]*?<\/\1\s*>/gi, "")
    .replace(/\s+/g, " ")
    .replace(new RegExp(`<\\/?(?:${BLOCK})\\b[^>]*>`, "gi"), "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&(nbsp|lt|gt|quot|apos|amp|rsquo|lsquo|rdquo|ldquo|ndash|mdash);/g, (_, n) => ENTITIES[n])
    .split("\n").map((l) => l.replace(/\s+/g, " ").trim()).filter(Boolean)
    .join("\n");
}

async function readCapped(res, limit) {
  const chunks = [];
  let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length;
    if (size > limit) throw new Error(`manifest is larger than ${limit} bytes; refusing to read further`);
    chunks.push(chunk);
  }
  return Buffer.concat(chunks).toString("utf8");
}

const readJson = (p) => JSON.parse(readFileSync(resolve(p), "utf8"));
const readManifest = (p) => parseManifestText(readFileSync(resolve(p), "utf8"));

function report(result, flags, render) {
  if (flags.json) console.log(JSON.stringify(result, null, 2));
  else if (!flags.quiet) render();
  return result.ok ? 0 : 1;
}

export async function main(argv) {
  const { pos, flags } = parse(argv);
  const [cmd, ...rest] = pos;
  try {
    if (cmd === "init") {
      if (!flags.name || !flags.domain) throw new Error("init needs --name and --domain");
      const out = resolve(flags.out ?? "brand-context.json");
      if (existsSync(out) && !flags.force) throw new Error(`${out} exists; pass --force to overwrite`);
      const m = starterManifest({ name: flags.name, domain: flags.domain, id: flags.id });
      writeFileSync(out, JSON.stringify(m, null, 2) + "\n");
      const result = checkManifest(m, { origin: `https://${m.brand.domains[0]}` });
      console.log(`wrote ${out} — ${result.ok ? "PASS" : "FAIL"}, conformance ${result.level}`);
      console.log(`serve it at https://${m.brand.domains[0]}${WELL_KNOWN_PATH}, then run: bcm check --url https://${m.brand.domains[0]}`);
      return result.ok ? 0 : 1;
    }

    if (cmd === "check" && flags.url) {
      const origin = new URL(flags.url).origin;
      const target = origin + WELL_KNOWN_PATH;
      const res = await fetch(target, { headers: { accept: "application/json" }, redirect: "follow" });
      const transport = [];
      if (!res.ok) throw new Error(`GET ${target} returned ${res.status}`);
      const finalOrigin = new URL(res.url || target).origin;
      const type = (res.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
      if (!/^application\/([a-z.+-]*\+)?json$/.test(type)) {
        transport.push({ id: "T1", level: "warning", message: `served as "${type || "no content-type"}", expected application/json` });
      }
      if (finalOrigin !== origin) {
        transport.push({ id: "T2", level: "warning", message: `redirected to ${finalOrigin}; checked against the final host` });
      }
      const result = checkManifest(parseManifestText(await readCapped(res, MAX_MANIFEST_BYTES)), { origin: finalOrigin });
      result.findings.unshift(...transport);
      result.url = res.url || target;
      return report(result, flags, () => {
        for (const e of result.schemaErrors) console.log(`  schema  ${e}`);
        for (const f of result.findings) console.log(`  ${f.level.padEnd(7)} ${f.id} ${f.message}`);
        console.log(`${result.ok ? "PASS" : "FAIL"} ${result.url} — conformance ${result.level}`);
      });
    }

    if (cmd === "check" && rest[0]) {
      const bytes = readFileSync(resolve(rest[0]));
      const manifest = parseManifestText(bytes.toString("utf8"));
      let signatureVerified = false;
      let signature;
      if (flags.sig) {
        if (!flags.pub) throw new Error("--sig needs --pub");
        signature = verifyManifest(readJson(flags.sig), [readFileSync(resolve(flags.pub), "utf8")], bytes);
        signatureVerified = signature.ok;
      }
      const result = checkManifest(manifest, { origin: flags.origin, signatureVerified });
      if (signature && !signature.ok) result.findings.push({ id: "S10", level: "warning", message: `signature: ${signature.reason}` });
      return report(result, flags, () => {
        for (const e of result.schemaErrors) console.log(`  schema  ${e}`);
        for (const f of result.findings) console.log(`  ${f.level.padEnd(7)} ${f.id} ${f.message}`);
        console.log(`${result.ok ? "PASS" : "FAIL"} ${rest[0]} — conformance ${result.level}`);
      });
    }

    if (cmd === "copy" && rest[0] && rest[1]) {
      const manifest = readManifest(rest[0]);
      let text = rest[1] === "-" ? readFileSync(0, "utf8") : readFileSync(resolve(rest[1]), "utf8");
      if (/\.html?$/i.test(rest[1])) text = htmlToText(text);
      const cite = flags.cite ? String(flags.cite).split(",").filter(Boolean) : [];
      const result = checkCopy(manifest, text, { cite, publish: Boolean(flags.publish), origin: flags.origin });
      return report(result, flags, () => {
        for (const f of result.findings) console.log(`  ${f.level.padEnd(7)} ${f.id} ${f.message}`);
        console.log(`${result.ok ? "PASS" : "FAIL"} copy gate (${manifest.brand.id})`);
      });
    }

    if (cmd === "sign" && rest[0] && flags.key) {
      const bytes = readFileSync(resolve(rest[0]));
      const check = checkManifest(parseManifestText(bytes.toString("utf8")));
      if (!check.ok) {
        console.error("bcm: refusing to sign a manifest that fails `bcm check`");
        return 1;
      }
      const envelope = JSON.stringify(signManifest(bytes, readFileSync(resolve(flags.key), "utf8")), null, 2);
      if (flags.out) writeFileSync(resolve(flags.out), envelope + "\n");
      else console.log(envelope);
      return 0;
    }

    if (cmd === "hash" && rest[0]) {
      console.log(sha256Hex(readFileSync(resolve(rest[0]))));
      return 0;
    }
  } catch (e) {
    console.error(`bcm: ${e.message}`);
    return 2;
  }
  console.error(USAGE);
  return 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  process.exitCode = await main(process.argv.slice(2));
}
