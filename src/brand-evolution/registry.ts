import { createHash, createPublicKey } from "node:crypto";
import { existsSync, readFileSync, realpathSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { assertEvaluatorPack, assertRegistrySnapshot } from "./contracts.js";
import { compareAscii, sha256Canonical } from "./canonical-json.js";
import type {
  EvaluatorPack,
  EvaluatorPackLock,
  EvolutionPolicy,
  EvolutionRegistrySnapshot,
  EvolutionTargetProfile,
  HumanApprovalKey,
  RegistryLock,
} from "./types.js";

export const CANONICAL_ACTIVE_BRAND_IDS = [
  "ai-architect-coe",
  "agentic-income-network",
  "anime-legends-media-ip",
  "arcanea-product-ip",
  "creator-systems-acos",
  "frankx-demand",
  "reality-architect",
  "research-mind-intelligence",
  "starlight-substrate",
  "tooling-oss-distribution",
] as const;

export const CANONICAL_INCUBATOR_IDS = [
  "chat-exporter-starter-forks",
  "dream-life-library-intelligence",
  "health-intelligence",
  "investor-intelligence",
  "music-intelligence",
] as const;

export const CANONICAL_FOUNDATION_IDS = [
  "brand-integrity",
  "cost-capacity",
  "cross-repo-delivery",
  "memory-evidence",
  "proving-ground-evaluation",
  "queen-orchestration",
  "registry-governance",
  "security-trust",
] as const;

export interface EvolutionContext {
  root: string;
  registry: EvolutionRegistrySnapshot;
  registryDigest: string;
  targets: ReadonlyMap<string, EvolutionTargetProfile>;
  policies: ReadonlyMap<string, EvolutionPolicy>;
  packs: ReadonlyMap<string, EvaluatorPack>;
  packDigests: ReadonlyMap<string, string>;
  approvalKeys: ReadonlyMap<string, HumanApprovalKey>;
  warnings: readonly string[];
}

const trustedContexts = new WeakSet<object>();
const trustedClocks = new WeakMap<object, () => number>();
const PACKAGE_ROOT = realpathSync(resolve(dirname(fileURLToPath(import.meta.url)), "..", ".."));

class FrozenReadonlyMap<K, V> implements ReadonlyMap<K, V> {
  readonly #values: Map<K, V>;

  constructor(entries: Iterable<readonly [K, V]>) {
    this.#values = new Map(entries);
    Object.freeze(this);
  }

  get size(): number { return this.#values.size; }
  get(key: K): V | undefined { return this.#values.get(key); }
  has(key: K): boolean { return this.#values.has(key); }
  entries(): MapIterator<[K, V]> { return this.#values.entries(); }
  keys(): MapIterator<K> { return this.#values.keys(); }
  values(): MapIterator<V> { return this.#values.values(); }
  [Symbol.iterator](): MapIterator<[K, V]> { return this.#values[Symbol.iterator](); }
  forEach(
    callbackfn: (value: V, key: K, map: ReadonlyMap<K, V>) => void,
    thisArg?: unknown,
  ): void {
    this.#values.forEach((value, key) => callbackfn.call(thisArg, value, key, this));
  }
}

function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === "object" && !Object.isFrozen(value)) {
    for (const key of Reflect.ownKeys(value)) {
      deepFreeze((value as Record<PropertyKey, unknown>)[key]);
    }
    Object.freeze(value);
  }
  return value;
}

function frozenMap<K, V>(values: ReadonlyMap<K, V>): ReadonlyMap<K, V> {
  return new FrozenReadonlyMap(values.entries());
}

function assertEd25519PublicKey(publicKeySpkiBase64: string, label: string): void {
  try {
    const key = createPublicKey({
      key: Buffer.from(publicKeySpkiBase64, "base64"),
      format: "der",
      type: "spki",
    });
    if (key.asymmetricKeyType !== "ed25519") throw new Error("wrong key type");
  } catch {
    throw new Error(`${label} is not a valid Ed25519 SPKI public key`);
  }
}

export function assertTrustedEvolutionContext(
  value: unknown,
): asserts value is EvolutionContext {
  if (value === null || typeof value !== "object" || !trustedContexts.has(value)) {
    throw new Error("EVOLUTION_CONTEXT_UNTRUSTED_OR_FORGED");
  }
}

function readJson(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    throw new Error(`Cannot read JSON at ${path}: ${message}`);
  }
}

function assertLock(value: unknown, kind: "registry" | "pack"): asserts value is RegistryLock | EvaluatorPackLock {
  if (value === null || typeof value !== "object" || Array.isArray(value)) throw new Error(`${kind} lock must be an object`);
  const record = value as Record<string, unknown>;
  const keys = kind === "registry"
    ? ["schemaVersion", "registryId", "registryVersion", "algorithm", "sha256"]
    : ["schemaVersion", "packId", "version", "algorithm", "sha256"];
  const extras = Object.keys(record).filter((key) => !keys.includes(key));
  const missing = keys.filter((key) => !Object.prototype.hasOwnProperty.call(record, key));
  if (extras.length > 0 || missing.length > 0) {
    throw new Error(`${kind} lock shape invalid; missing=${missing.join(",")} extras=${extras.join(",")}`);
  }
  if (
    record.schemaVersion !== "1.0.0" ||
    record.algorithm !== "sha256-canonical-json-v1" ||
    typeof record.sha256 !== "string" ||
    !/^[a-f0-9]{64}$/.test(record.sha256)
  ) {
    throw new Error(`${kind} lock metadata is invalid`);
  }
}

function uniqueMap<T extends { id: string }>(items: T[], label: string): Map<string, T> {
  const result = new Map<string, T>();
  for (const item of items) {
    if (result.has(item.id)) throw new Error(`${label} contains duplicate id: ${item.id}`);
    result.set(item.id, item);
  }
  return result;
}

function sameIds(actual: string[], expected: readonly string[]): boolean {
  return actual.slice().sort(compareAscii).join("\n") === expected.slice().sort(compareAscii).join("\n");
}

function loadPack(root: string, packId: string, version = "1.0.0"): { pack: EvaluatorPack; digest: string } {
  const directory = resolve(root, "brand-evolution", "evaluator-packs", packId, version);
  const packValue = readJson(resolve(directory, "pack.json"));
  assertEvaluatorPack(packValue);
  const lockValue = readJson(resolve(directory, "pack.lock.json"));
  assertLock(lockValue, "pack");
  const lock = lockValue as EvaluatorPackLock;
  const digest = sha256Canonical(packValue);
  if (packValue.packId !== packId || packValue.version !== version) {
    throw new Error(`Evaluator pack path does not match its identity: ${packId}@${version}`);
  }
  if (lock.packId !== packId || lock.version !== version || lock.sha256 !== digest) {
    throw new Error(`Evaluator pack lock mismatch: ${packId}@${version}`);
  }
  const checkerPath = resolve(root, "agents", `${packValue.checkerId}.md`);
  if (!existsSync(checkerPath)) throw new Error(`Evaluator checker agent is missing: ${packValue.checkerId}`);
  const checkerDigest = createHash("sha256").update(readFileSync(checkerPath)).digest("hex");
  if (checkerDigest !== packValue.checkerSourceDigest) {
    throw new Error(`Evaluator checker source drifted without a new pack version: ${packId}@${version}`);
  }
  for (const key of packValue.attestationKeys) {
    assertEd25519PublicKey(key.publicKeySpkiBase64, `Evaluator attestation key ${key.keyId}`);
  }
  return { pack: deepFreeze(packValue), digest };
}

function loadEvolutionContextAtRoot(root: string, clock: () => number): EvolutionContext {
  const trustedRoot = realpathSync(root);
  const registryPath = resolve(trustedRoot, "brand-evolution", "registries", "brand-operating-units.v1.json");
  const lockPath = resolve(trustedRoot, "brand-evolution", "registries", "brand-operating-units.v1.lock.json");
  const registryValue = readJson(registryPath);
  assertRegistrySnapshot(registryValue);
  const lockValue = readJson(lockPath);
  assertLock(lockValue, "registry");
  const registryLock = lockValue as RegistryLock;
  const registryDigest = sha256Canonical(registryValue);
  if (
    registryLock.registryId !== registryValue.registryId ||
    registryLock.registryVersion !== registryValue.registryVersion ||
    registryLock.sha256 !== registryDigest
  ) {
    throw new Error("Evolution registry lock does not match the canonical snapshot");
  }

  for (const key of registryValue.authority.approvalKeys) {
    assertEd25519PublicKey(key.publicKeySpkiBase64, `Human approval key ${key.keyId}`);
  }
  const registry = deepFreeze(registryValue);

  const targets = uniqueMap(registry.targets, "evolution registry targets");
  const policies = uniqueMap(registry.policies, "evolution registry policies");
  const approvalKeys = new Map(registry.authority.approvalKeys.map((key) => [key.keyId, key]));
  const activeBrands = registry.targets
    .filter((target) => target.targetType === "brand" && target.status === "active")
    .map((target) => target.id);
  const incubators = registry.targets
    .filter((target) => target.targetType === "brand" && target.status === "incubator")
    .map((target) => target.id);
  const foundations = registry.targets
    .filter((target) => target.targetType === "foundation" && target.status === "active")
    .map((target) => target.id);
  if (!sameIds(activeBrands, CANONICAL_ACTIVE_BRAND_IDS)) {
    throw new Error(`Active brand coverage drifted: ${activeBrands.slice().sort(compareAscii).join(", ")}`);
  }
  if (!sameIds(incubators, CANONICAL_INCUBATOR_IDS)) {
    throw new Error(`Incubator coverage drifted: ${incubators.slice().sort(compareAscii).join(", ")}`);
  }
  if (!sameIds(foundations, CANONICAL_FOUNDATION_IDS)) {
    throw new Error(`Foundation coverage drifted: ${foundations.slice().sort(compareAscii).join(", ")}`);
  }

  const packs = new Map<string, EvaluatorPack>();
  const packDigests = new Map<string, string>();
  for (const packId of [...new Set(registry.targets.map((target) => target.evaluatorPackId))].sort(compareAscii)) {
    const loaded = loadPack(trustedRoot, packId, registry.evaluatorPackVersions[packId]);
    packs.set(packId, loaded.pack);
    packDigests.set(packId, loaded.digest);
  }

  for (const target of registry.targets) {
    if (!policies.has(target.policyId)) throw new Error(`Target ${target.id} references unknown policy ${target.policyId}`);
    if (!packs.has(target.evaluatorPackId)) throw new Error(`Target ${target.id} references unknown pack ${target.evaluatorPackId}`);
    if (target.team.maker === target.team.checker) throw new Error(`Target ${target.id} uses the maker as checker`);
    for (const [role, agentId] of Object.entries(target.team)) {
      if (!existsSync(resolve(trustedRoot, "agents", `${agentId}.md`))) {
        throw new Error(`Target ${target.id} ${role} agent does not exist: ${agentId}`);
      }
    }
  }

  const warnings: string[] = [];
  if (registry.authority.upstreamState === "missing") {
    warnings.push("REGISTRY_UPSTREAM_SOURCE_MISSING");
  }
  if (registry.authority.state === "ratification-required") {
    warnings.push("REGISTRY_RATIFICATION_REQUIRED");
  }
  if (approvalKeys.size === 0) warnings.push("HUMAN_APPROVAL_KEYS_UNCONFIGURED");
  for (const [packId, pack] of packs) {
    if (pack.attestationKeys.length === 0) {
      warnings.push(`EVALUATOR_ATTESTATION_KEYS_UNCONFIGURED:${packId}`);
    }
  }
  const context: EvolutionContext = Object.freeze({
    root: trustedRoot,
    registry,
    registryDigest,
    targets: frozenMap(targets),
    policies: frozenMap(policies),
    packs: frozenMap(packs),
    packDigests: frozenMap(packDigests),
    approvalKeys: frozenMap(approvalKeys),
    warnings: Object.freeze(warnings.slice()),
  });
  trustedContexts.add(context);
  trustedClocks.set(context, clock);
  return context;
}

/** Load authority only from the installed package/repository that owns this code. */
export function loadEvolutionContext(...unexpected: unknown[]): EvolutionContext {
  if (unexpected.length > 0) throw new Error("EVOLUTION_AUTHORITY_ROOT_IS_PACKAGE_BOUND");
  return loadEvolutionContextAtRoot(PACKAGE_ROOT, Date.now);
}

/**
 * Internal test support. This function is deliberately excluded from the public
 * package export and lets tests exercise ephemeral signing keys and fixed clocks.
 */
export function loadEvolutionContextForTesting(root: string, nowMs: number): EvolutionContext {
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new Error("EVOLUTION_TEST_CLOCK_INVALID");
  return loadEvolutionContextAtRoot(root, () => nowMs);
}

export function trustedNowMs(context: EvolutionContext): number {
  assertTrustedEvolutionContext(context);
  const clock = trustedClocks.get(context);
  if (!clock) throw new Error("EVOLUTION_CONTEXT_CLOCK_UNAVAILABLE");
  const nowMs = clock();
  if (!Number.isSafeInteger(nowMs) || nowMs < 0) throw new Error("EVOLUTION_CONTEXT_CLOCK_INVALID");
  return nowMs;
}

export function getPack(context: EvolutionContext, packId: string, version: string): { pack: EvaluatorPack; digest: string } {
  assertTrustedEvolutionContext(context);
  const cached = context.packs.get(packId);
  const cachedDigest = context.packDigests.get(packId);
  if (cached && cachedDigest && cached.version === version) return { pack: cached, digest: cachedDigest };
  throw new Error(`Evaluator pack is not authorized by the registry: ${packId}@${version}`);
}
