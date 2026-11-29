#!/usr/bin/env node
/**
 * Verify every Gateway model id the estate resolves to against the LIVE catalog.
 *
 * Two things resolve to a model id: the tier defaults (`balanced` and `fast` are what most
 * surfaces actually call) and the vendor table. Both are checked. A unit test cannot do this:
 * asserting a constant against an identical constant proves only that the file was not edited,
 * and a namespace check passes for a model id that does not exist.
 *
 * Usage:
 *   node scripts/verify-gateway-models.mjs                 # strict: an unreachable catalog fails
 *   node scripts/verify-gateway-models.mjs --allow-offline # the package test command: unavailable
 *                                                        # catalog warns loudly and exits 0
 *
 * Exit codes: 0 every id is served (or the catalog was unreachable and --allow-offline was
 * passed), 1 at least one id is missing, 2 the catalog could not be read in strict mode.
 *
 * The split is deliberate: an unreachable catalog is not evidence about the ids, so it must not
 * turn a correct release red, and it must not pass silently either. A WRONG id is a defect and
 * always fails, whatever the flags.
 */
import { estateModelIds, SUPPORTED_VENDORS, TIER_MODELS } from '../dist/model.js';

const CATALOG_URL = 'https://ai-gateway.vercel.sh/v1/models';
const allowOffline = process.argv.includes('--allow-offline');

let payload;
try {
  const response = await fetch(CATALOG_URL, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) {
    console.error(`Gateway catalog returned HTTP ${response.status}.`);
    if (!allowOffline) process.exit(2);
    console.warn('WARNING: gateway model ids were NOT verified (catalog unavailable).');
    process.exit(0);
  }
  payload = await response.json();
} catch (error) {
  console.error(`Could not read the Gateway catalog: ${error.message}`);
  if (!allowOffline) process.exit(2);
  console.warn(
    'WARNING: gateway model ids were NOT verified (catalog unreachable). ' +
      'Run without --allow-offline to make this a failure.',
  );
  process.exit(0);
}

const ids = new Set((payload?.data ?? []).map(entry => entry.id));
console.log(`Gateway catalog: ${ids.size} models available.`);

const expected = new Map();
for (const [tier, modelId] of Object.entries(TIER_MODELS)) {
  expected.set(modelId, `tier:${tier}`);
}
for (const [vendor, modelId] of Object.entries(SUPPORTED_VENDORS)) {
  expected.set(modelId, expected.has(modelId) ? `${expected.get(modelId)},vendor:${vendor}` : `vendor:${vendor}`);
}

const missing = [];
for (const modelId of estateModelIds()) {
  const label = expected.get(modelId) ?? 'estate';
  if (ids.has(modelId)) {
    console.log(`  ok       ${label.padEnd(22)} ${modelId}`);
  } else {
    console.log(`  MISSING  ${label.padEnd(22)} ${modelId}`);
    missing.push(`${label} (${modelId})`);
  }
}

if (missing.length > 0) {
  console.error(`\n${missing.length} model id(s) are not served by the Gateway:`);
  for (const entry of missing) console.error(`  ${entry}`);
  process.exit(1);
}

console.log('\nEvery estate model id is served by the Gateway.');
