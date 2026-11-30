#!/usr/bin/env node
// Writes the static starfield SVGs GalaxyField serves from public/.
//   node scripts/build-starfield-svg.mjs          regenerate
//   node scripts/build-starfield-svg.mjs --check  fail if a committed file drifted

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
  STATIC_STARFIELDS,
  renderStarfieldSvg,
  staticStarfieldPath,
} from "../src/components/cosmos/starfield-data.mjs";

const SITE_ROOT = resolve(fileURLToPath(new URL("..", import.meta.url)));
const check = process.argv.includes("--check");
const failures = [];

for (const { seed, count } of STATIC_STARFIELDS) {
  const file = join(SITE_ROOT, "public", staticStarfieldPath(seed, count));
  const svg = renderStarfieldSvg(seed, count);
  if (check) {
    let current = "";
    try {
      current = readFileSync(file, "utf8");
    } catch {
      // missing file is reported below
    }
    if (current !== svg) failures.push(file);
  } else {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, svg);
    console.log(`wrote ${file} (${Buffer.byteLength(svg)} bytes)`);
  }
}

if (failures.length) {
  console.error(
    `Static starfield SVGs are out of date. Run node scripts/build-starfield-svg.mjs:\n${failures.join("\n")}`,
  );
  process.exit(1);
}
if (check) console.log("starfield SVGs match generator");
