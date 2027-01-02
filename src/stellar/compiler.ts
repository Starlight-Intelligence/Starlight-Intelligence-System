/**
 * STELLAR context packet compiler.
 *
 * Pure, deterministic, zero-dependency. Implements the Scope, Tier, Evict,
 * Link, Localize, and Attest stages of docs/STELLAR_METHOD.md.
 *
 * The packet text is metered exactly as it is serialized: blank-line
 * separators and untrusted-data envelopes are part of the candidate string,
 * so the final token estimate can never exceed the caller's budget.
 */

import { createHash } from "node:crypto";
import type {
  ExcludedAtom,
  IncludedAtom,
  PrivacyClass,
  StellarAtom,
  StellarCompileOptions,
  StellarPacket,
  TargetBoundary,
  TrustLevel,
} from "./types.js";

export const DEFAULT_SEPARATOR = "\n\n";
export const TURN0_SPINE_LIMIT_BYTES = 8192;

const DEFAULT_SALIENCE = 0.5;
const DAY_MS = 86_400_000;
const RECENCY_SCALE_DAYS = 30;
const SALIENCE_WEIGHT = 0.5;
const OVERLAP_WEIGHT = 0.3;
const RECENCY_WEIGHT = 0.2;

const PRIVACY_CLASSES: readonly PrivacyClass[] = [
  "public",
  "internal",
  "private",
  "secret",
  "regulated",
];
const TRUST_LEVELS: readonly TrustLevel[] = ["sovereign", "trusted", "untrusted"];
const TARGET_BOUNDARIES: readonly TargetBoundary[] = ["local", "hybrid-cloud", "public-edge"];

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATE_TIME =
  /^(\d{4})-(\d{2})-(\d{2})[Tt](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?(?:([Zz])|([+-])(\d{2}):?(\d{2}))?$/;

/** Deterministic token estimate. Four UTF-16 code units per token. */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / 4);
}

function utcDateMs(year: number, month: number, day: number): number | null {
  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(0);
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCFullYear(year, month - 1, day);
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }
  return date.getTime();
}

/**
 * Strict ISO 8601 parser. Accepts YYYY-MM-DD and full datetimes with an
 * optional zone. Missing zones are read as UTC. Returns null for anything
 * unparseable, including impossible calendar dates such as 2026-02-30.
 */
export function parseIsoTimestamp(value: string): number | null {
  if (typeof value !== "string") return null;
  const text = value.trim();

  const dateOnly = ISO_DATE.exec(text);
  if (dateOnly) {
    return utcDateMs(Number(dateOnly[1]), Number(dateOnly[2]), Number(dateOnly[3]));
  }

  const match = ISO_DATE_TIME.exec(text);
  if (!match) return null;

  const hour = Number(match[4]);
  const minute = Number(match[5]);
  const second = match[6] === undefined ? 0 : Number(match[6]);
  if (hour > 23 || minute > 59 || second > 59) return null;

  const base = utcDateMs(Number(match[1]), Number(match[2]), Number(match[3]));
  if (base === null) return null;

  const fraction = match[7] ? Number((match[7] + "000").slice(0, 3)) : 0;
  let ms = base + (hour * 3600 + minute * 60 + second) * 1000 + fraction;

  if (match[8]) return ms;
  if (match[9]) {
    const offsetHour = Number(match[10]);
    const offsetMinute = Number(match[11]);
    if (offsetHour > 23 || offsetMinute > 59) return null;
    const offsetMs = (offsetHour * 60 + offsetMinute) * 60_000;
    ms += match[9] === "+" ? -offsetMs : offsetMs;
  }
  return ms;
}

interface NormalizedAtom {
  id: string;
  content: string;
  privacy: PrivacyClass;
  trustLevel: TrustLevel;
  source: string;
  salience: number;
  supersedes: string | null;
  validFromMs: number | null;
  validToMs: number | null;
  validFromInvalid: boolean;
  validToInvalid: boolean;
  recencyMs: number | null;
}

function compareText(a: string, b: string): number {
  if (a < b) return -1;
  if (a > b) return 1;
  return 0;
}

function normalizePrivacy(value: PrivacyClass | undefined): PrivacyClass {
  if (value === undefined) return "private";
  return PRIVACY_CLASSES.includes(value) ? value : "secret";
}

function normalizeTrust(value: TrustLevel | undefined): TrustLevel {
  if (value === undefined) return "trusted";
  return TRUST_LEVELS.includes(value) ? value : "untrusted";
}

function normalizeSalience(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_SALIENCE;
  return Math.min(1, Math.max(0, value));
}

function normalizeAtom(atom: StellarAtom): NormalizedAtom {
  const id = typeof atom?.id === "string" ? atom.id : "";
  const content = typeof atom?.content === "string" ? atom.content : "";
  const source =
    typeof atom?.source === "string" && atom.source.length > 0 ? atom.source : "unknown";

  let validFromMs: number | null = null;
  let validFromInvalid = false;
  if (atom?.validFrom !== undefined) {
    validFromMs = typeof atom.validFrom === "string" ? parseIsoTimestamp(atom.validFrom) : null;
    validFromInvalid = validFromMs === null;
  }

  let validToMs: number | null = null;
  let validToInvalid = false;
  if (atom?.validTo !== undefined) {
    validToMs = typeof atom.validTo === "string" ? parseIsoTimestamp(atom.validTo) : null;
    validToInvalid = validToMs === null;
  }

  let recencyMs: number | null = null;
  for (const candidate of [atom?.createdAt, atom?.updatedAt, atom?.validFrom]) {
    if (typeof candidate !== "string") continue;
    const parsed = parseIsoTimestamp(candidate);
    if (parsed !== null) {
      recencyMs = parsed;
      break;
    }
  }

  return {
    id,
    content,
    privacy: normalizePrivacy(atom?.privacy),
    trustLevel: normalizeTrust(atom?.trustLevel),
    source,
    salience: normalizeSalience(atom?.salience),
    supersedes:
      typeof atom?.supersedes === "string" && atom.supersedes.length > 0 ? atom.supersedes : null,
    validFromMs,
    validToMs,
    validFromInvalid,
    validToInvalid,
    recencyMs,
  };
}

function normalizeTargetBoundary(value: unknown): TargetBoundary {
  if (typeof value === "string") {
    for (const boundary of TARGET_BOUNDARIES) {
      if (boundary === value) return boundary;
    }
  }
  throw new RangeError(
    `targetBoundary must be one of: ${TARGET_BOUNDARIES.join(", ")}; missing or unknown values fail closed.`,
  );
}

function normalizeBudget(value: number | undefined): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.floor(value);
}

function resolveNow(value: string | Date | undefined): number {
  if (value === undefined) return Date.now();
  if (value instanceof Date) {
    const ms = value.getTime();
    if (Number.isFinite(ms)) return ms;
    throw new RangeError("now must be a valid Date instant.");
  }
  if (typeof value === "string") {
    const parsed = parseIsoTimestamp(value);
    if (parsed !== null) return parsed;
    throw new RangeError("now must be a valid ISO 8601 instant.");
  }
  throw new RangeError("now must be an ISO 8601 string or a valid Date.");
}

/** Privacy lattice: a class may only travel to boundaries that accept it. */
function isPrivacyAllowed(privacy: PrivacyClass, target: TargetBoundary): boolean {
  if (target === "local") return true;
  if (target === "hybrid-cloud") return privacy !== "secret" && privacy !== "regulated";
  return privacy === "public" || privacy === "internal";
}

function tokenize(text: string): string[] {
  return text.toLowerCase().match(/[a-z0-9]+/g) ?? [];
}

function lexicalOverlap(queryTokens: ReadonlySet<string>, content: string): number {
  if (queryTokens.size === 0) return 0;
  const contentTokens = new Set(tokenize(content));
  let hits = 0;
  for (const token of queryTokens) {
    if (contentTokens.has(token)) hits += 1;
  }
  return hits / queryTokens.size;
}

function recencyScore(recencyMs: number | null, nowMs: number): number {
  if (recencyMs === null) return 0;
  const ageDays = Math.max(0, nowMs - recencyMs) / DAY_MS;
  return 1 / (1 + ageDays / RECENCY_SCALE_DAYS);
}

function scoreAtom(atom: NormalizedAtom, queryTokens: ReadonlySet<string>, nowMs: number): number {
  return (
    SALIENCE_WEIGHT * atom.salience +
    OVERLAP_WEIGHT * lexicalOverlap(queryTokens, atom.content) +
    RECENCY_WEIGHT * recencyScore(atom.recencyMs, nowMs)
  );
}

function escapeAttribute(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

/**
 * Neutralize closing tags so a passage cannot break out of its envelope.
 * Case-insensitive and prefix-based, so attributes or whitespace after the
 * tag name cannot smuggle a real closing tag through.
 */
function escapeUntrustedContent(content: string): string {
  return content.replace(/<\/untrusted_data/gi, "&lt;/untrusted_data");
}

function serializeAtom(atom: NormalizedAtom): string {
  if (atom.trustLevel !== "untrusted") return atom.content;
  return `<untrusted_data source="${escapeAttribute(atom.source)}" id="${escapeAttribute(atom.id)}">${escapeUntrustedContent(atom.content)}</untrusted_data>`;
}

/**
 * Find atoms that sit on a supersession cycle. The graph has out-degree <= 1,
 * so a visited-path walk is sufficient and terminates on every input.
 */
function findSupersessionCycles(edges: ReadonlyMap<string, string>): Set<string> {
  const cycleIds = new Set<string>();
  const settled = new Set<string>();

  for (const start of edges.keys()) {
    if (settled.has(start)) continue;
    const path: string[] = [];
    const pathIndex = new Map<string, number>();
    let current: string | undefined = start;

    while (current !== undefined && edges.has(current) && !settled.has(current)) {
      const seenAt = pathIndex.get(current);
      if (seenAt !== undefined) {
        for (const id of path.slice(seenAt)) cycleIds.add(id);
        break;
      }
      pathIndex.set(current, path.length);
      path.push(current);
      current = edges.get(current);
    }

    for (const id of path) settled.add(id);
  }

  return cycleIds;
}

function sortExcluded(a: ExcludedAtom, b: ExcludedAtom): number {
  return (
    compareText(a.id, b.id) ||
    compareText(a.reason, b.reason) ||
    compareText(a.detail ?? "", b.detail ?? "")
  );
}

/**
 * Compile atoms into a budgeted, attested context packet.
 *
 * Fail-closed rules:
 * - a missing or unknown targetBoundary is rejected before serialization;
 *   it never falls back to the more permissive local boundary.
 * - an invalid explicitly supplied `now` is rejected. Only an omitted `now`
 *   uses the wall clock.
 * - duplicate atom ids are rejected before eligibility or supersession.
 * - secret and regulated atoms never leave local; private atoms never reach
 *   a public edge.
 * - an unparseable validFrom is treated as not yet valid; an unparseable
 *   validTo is treated as expired. Neither is ever treated as permanent.
 * - supersession cycles are excluded instead of looped over.
 * - the serialized packet, including separators and envelopes, must fit the
 *   token budget before an atom is admitted.
 */
export function compileStellarPacket(
  atoms: readonly StellarAtom[],
  options: StellarCompileOptions,
): StellarPacket {
  const targetBoundary = normalizeTargetBoundary(options?.targetBoundary);
  const budgetTokens = normalizeBudget(options?.budgetTokens);
  const separator = typeof options?.separator === "string" ? options.separator : DEFAULT_SEPARATOR;
  const query = typeof options?.query === "string" ? options.query.trim() : "";
  const nowMs = resolveNow(options?.now);

  const excluded: ExcludedAtom[] = [];
  const eligible: NormalizedAtom[] = [];
  const input = Array.isArray(atoms) ? atoms : [];
  const normalizedInput = input.map((atom) => normalizeAtom(atom));
  const seenAtomIds = new Set<string>();

  for (const atom of normalizedInput) {
    if (seenAtomIds.has(atom.id)) {
      throw new RangeError(
        `Duplicate atom id ${JSON.stringify(atom.id)}; atom ids must be unique.`,
      );
    }
    seenAtomIds.add(atom.id);
  }

  for (const atom of normalizedInput) {
    if (atom.content.trim().length === 0) {
      excluded.push({ id: atom.id, reason: "empty-content" });
      continue;
    }
    if (!isPrivacyAllowed(atom.privacy, targetBoundary)) {
      excluded.push({
        id: atom.id,
        reason: "privacy-boundary",
        detail: `${atom.privacy} is not allowed on ${targetBoundary}`,
      });
      continue;
    }
    if (atom.validFromInvalid) {
      excluded.push({
        id: atom.id,
        reason: "not-yet-valid",
        detail: "validFrom is not a parseable ISO date; failing closed",
      });
      continue;
    }
    if (atom.validToInvalid) {
      excluded.push({
        id: atom.id,
        reason: "expired",
        detail: "validTo is not a parseable ISO date; failing closed",
      });
      continue;
    }
    if (atom.validFromMs !== null && nowMs < atom.validFromMs) {
      excluded.push({
        id: atom.id,
        reason: "not-yet-valid",
        detail: "validFrom is in the future",
      });
      continue;
    }
    if (atom.validToMs !== null && nowMs >= atom.validToMs) {
      excluded.push({
        id: atom.id,
        reason: "expired",
        detail: "validTo has passed",
      });
      continue;
    }

    eligible.push(atom);
  }

  const eligibleIds = new Set(eligible.map((atom) => atom.id));
  const supersessionEdges = new Map<string, string>();
  for (const atom of eligible) {
    if (atom.supersedes !== null && eligibleIds.has(atom.supersedes)) {
      if (!supersessionEdges.has(atom.id)) supersessionEdges.set(atom.id, atom.supersedes);
    }
  }

  const cycleIds = findSupersessionCycles(supersessionEdges);
  const supersededIds = new Set<string>();
  for (const [from, to] of supersessionEdges) {
    if (cycleIds.has(from)) continue;
    supersededIds.add(to);
  }

  const survivors: NormalizedAtom[] = [];
  for (const atom of eligible) {
    if (cycleIds.has(atom.id)) {
      excluded.push({
        id: atom.id,
        reason: "supersession-cycle",
        detail: "supersession chain loops back to this atom; failing closed",
      });
      continue;
    }
    if (supersededIds.has(atom.id)) {
      excluded.push({
        id: atom.id,
        reason: "superseded",
        detail: "replaced by a newer atom in the same packet",
      });
      continue;
    }
    survivors.push(atom);
  }

  const queryTokens = new Set(tokenize(query));
  const ranked = survivors
    .map((atom) => ({ atom, score: scoreAtom(atom, queryTokens, nowMs) }))
    .sort(
      (a, b) =>
        b.score - a.score ||
        compareText(a.atom.id, b.atom.id) ||
        compareText(a.atom.content, b.atom.content) ||
        compareText(a.atom.source, b.atom.source),
    );

  const included: IncludedAtom[] = [];
  const blocks: string[] = [];

  for (const { atom, score } of ranked) {
    const block = serializeAtom(atom);
    const candidate = blocks.length === 0 ? block : `${blocks.join(separator)}${separator}${block}`;
    if (estimateTokens(candidate) > budgetTokens) {
      excluded.push({
        id: atom.id,
        reason: "over-budget",
        detail: `serialized packet would need ${estimateTokens(candidate)} tokens; budget is ${budgetTokens}`,
      });
      continue;
    }
    blocks.push(block);
    included.push({
      id: atom.id,
      source: atom.source,
      trustLevel: atom.trustLevel,
      privacy: atom.privacy,
      salience: atom.salience,
      score,
      tokens: estimateTokens(block),
    });
  }

  const text = blocks.join(separator);
  excluded.sort(sortExcluded);

  const canonical = JSON.stringify({
    version: 1,
    targetBoundary,
    budgetTokens,
    separator,
    query,
    included: included.map((atom) => ({
      id: atom.id,
      source: atom.source,
      trustLevel: atom.trustLevel,
      privacy: atom.privacy,
      salience: atom.salience,
      tokens: atom.tokens,
    })),
    excluded: excluded.map((atom) => ({
      id: atom.id,
      reason: atom.reason,
      detail: atom.detail ?? null,
    })),
    text,
  });

  const packetSha256 = createHash("sha256").update(canonical, "utf8").digest("hex");

  return {
    version: 1,
    targetBoundary,
    budgetTokens,
    query,
    text,
    tokenEstimate: estimateTokens(text),
    included,
    excluded,
    packetSha256,
  };
}
