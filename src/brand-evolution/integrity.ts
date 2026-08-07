import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, extname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const EVOLUTION_ENGINE_ID = "starlight-evolution-engine";
export const EVOLUTION_ENGINE_VERSION = "1.2.0";

const ENGINE_MODULES = [
  "admission",
  "canonical-json",
  "cli",
  "contracts",
  "evaluator",
  "index",
  "integrity",
  "ledger",
  "registry",
  "types",
] as const;

function sha256Bytes(value: Buffer | string): string {
  return createHash("sha256").update(value).digest("hex");
}

const moduleDirectory = dirname(fileURLToPath(import.meta.url));
const runtimeExtension = extname(fileURLToPath(import.meta.url));

/**
 * Identifies the exact TypeScript source tree under tsx or the exact compiled
 * JavaScript tree in a published package. This is intentionally runtime-specific:
 * a rebuilt distribution receives a new digest even when its semantic version is
 * unchanged.
 */
export const EVOLUTION_ENGINE_MODULE_DIGESTS = Object.freeze(
  ENGINE_MODULES.map((moduleName) => Object.freeze({
    module: moduleName,
    sha256: sha256Bytes(readFileSync(resolve(moduleDirectory, `${moduleName}${runtimeExtension}`))),
  })),
);

export const EVOLUTION_ENGINE_DIGEST = sha256Bytes(JSON.stringify({
  engineId: EVOLUTION_ENGINE_ID,
  engineVersion: EVOLUTION_ENGINE_VERSION,
  runtimeExtension,
  modules: EVOLUTION_ENGINE_MODULE_DIGESTS,
}));
