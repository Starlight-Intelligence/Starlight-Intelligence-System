import { createHash } from "node:crypto";
import { realpathSync } from "node:fs";
import { relative, resolve, sep } from "node:path";

function normalize(value: unknown, seen = new WeakSet<object>()): unknown {
  if (value === null || typeof value === "string" || typeof value === "boolean") return value;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Canonical JSON rejects non-finite numbers");
    return value;
  }
  if (typeof value !== "object") {
    throw new Error(`Canonical JSON rejects unsupported value type: ${typeof value}`);
  }
  if (seen.has(value)) throw new Error("Canonical JSON rejects cyclic values");
  seen.add(value);
  try {
    if (Array.isArray(value)) return value.map((item) => normalize(item, seen));
    const prototype = Object.getPrototypeOf(value);
    if (prototype !== Object.prototype && prototype !== null) {
      throw new Error("Canonical JSON accepts only arrays and plain objects");
    }
    const record = value as Record<string, unknown>;
    return Object.fromEntries(
      Object.keys(record)
        .sort((left, right) => left < right ? -1 : left > right ? 1 : 0)
        .map((key) => [key, normalize(record[key], seen)]),
    );
  } finally {
    seen.delete(value);
  }
}

export function canonicalJson(value: unknown): string {
  return JSON.stringify(normalize(value));
}

export function sha256Canonical(value: unknown): string {
  return createHash("sha256").update(canonicalJson(value), "utf8").digest("hex");
}

export function assertSafeRelativePath(candidate: string, label = "path"): string {
  const normalized = candidate.replaceAll("\\", "/");
  if (
    normalized.length === 0 ||
    normalized.startsWith("/") ||
    /^[A-Za-z]:/.test(normalized) ||
    normalized.split("/").some((segment) => segment === "" || segment === "..")
  ) {
    throw new Error(`${label} must stay inside the declared repository: ${candidate}`);
  }
  return normalized;
}

export function assertExistingPathInside(root: string, candidate: string): string {
  const realRoot = realpathSync(root);
  const realCandidate = realpathSync(resolve(realRoot, assertSafeRelativePath(candidate)));
  const relation = relative(realRoot, realCandidate);
  if (relation === ".." || relation.startsWith(`..${sep}`) || resolve(realCandidate) === resolve(realRoot)) {
    throw new Error(`Artifact path escapes its declared root: ${candidate}`);
  }
  return realCandidate;
}

export function compareAscii(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}
