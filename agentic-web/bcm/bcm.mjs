#!/usr/bin/env node
// bcm — Brand Context Manifest reference CLI. Zero dependencies, offline.
//
//   node agentic-web/bcm/bcm.mjs check <manifest.json> [--origin https://host] [--sig <env.json> --pub <key.pub>] [--json]
//   node agentic-web/bcm/bcm.mjs copy  <manifest.json> <text|.html|-> [--cite id,id] [--publish] [--json]
//   node agentic-web/bcm/bcm.mjs sign  <manifest.json> --key <ed25519.key> [--out <envelope.json>]
//   node agentic-web/bcm/bcm.mjs hash  <file>
//
// Exit 0 pass, 1 fail, 2 usage or read error. Generate a key pair with
// `node protocol/sign.mjs keygen <dir>`; the BCM envelope uses the same Ed25519 keys.

import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { checkCopy, checkManifest, sha256Hex, signManifest, verifyManifest } from "./lib/bcm.mjs";

const USAGE = readFileSync(new URL(import.meta.url), "utf8")
  .split("\n")
  .slice(1, 10)
  .map((l) => l.replace(/^\/\/ ?/, ""))
  .join("\n");

function parse(argv) {
  const pos = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const name = a.slice(2);
      const boolean = ["json", "publish", "quiet"].includes(name);
      flags[name] = boolean ? true : argv[++i];
    } else pos.push(a);
  }
  return { pos, flags };
}

// Visible text only: drop <style>/<script> blocks and tags, decode the few entities pages use.
export function htmlToText(html) {
  return html
    .replace(/<(style|script)[\s\S]*?<\/\1>/gi, "")
    .replace(/<[^>]+>/g, "\n")
    .replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\n\s*\n+/g, "\n")
    .trim();
}

const readJson = (p) => JSON.parse(readFileSync(resolve(p), "utf8"));

function report(result, flags, render) {
  if (flags.json) console.log(JSON.stringify(result, null, 2));
  else if (!flags.quiet) render();
  return result.ok ? 0 : 1;
}

export function main(argv) {
  const { pos, flags } = parse(argv);
  const [cmd, ...rest] = pos;
  try {
    if (cmd === "check" && rest[0]) {
      const bytes = readFileSync(resolve(rest[0]));
      const manifest = JSON.parse(bytes.toString("utf8"));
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
      const manifest = readJson(rest[0]);
      let text = rest[1] === "-" ? readFileSync(0, "utf8") : readFileSync(resolve(rest[1]), "utf8");
      if (/\.html?$/i.test(rest[1])) text = htmlToText(text);
      const cite = flags.cite ? String(flags.cite).split(",").filter(Boolean) : [];
      const result = checkCopy(manifest, text, { cite, publish: Boolean(flags.publish) });
      return report(result, flags, () => {
        for (const f of result.findings) console.log(`  ${f.level.padEnd(7)} ${f.id} ${f.message}`);
        console.log(`${result.ok ? "PASS" : "FAIL"} copy gate (${manifest.brand.id})`);
      });
    }

    if (cmd === "sign" && rest[0] && flags.key) {
      const bytes = readFileSync(resolve(rest[0]));
      const check = checkManifest(JSON.parse(bytes.toString("utf8")));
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
  process.exitCode = main(process.argv.slice(2));
}
