/**
 * Context footprint audit.
 *
 * Reads a harness configuration snapshot and reports the structural causes of
 * context bloat: an oversized Turn-0 spine, duplicate full-profile memory
 * servers, unguarded untrusted sources, unbounded or stale vaults, and
 * deletion that stops at one projection.
 *
 * The audit is read-only. Every finding carries numeric byte/token estimates
 * derived from the supplied measurements and a concrete remediation.
 */

import { estimateTokens, parseIsoTimestamp, TURN0_SPINE_LIMIT_BYTES } from "./compiler.js";
import type {
  AuditFinding,
  AuditStatus,
  ContextFootprintInput,
  ContextFootprintReport,
  ForgetPropagationFootprint,
  McpServerFootprint,
  UntrustedSourceFootprint,
  VaultFootprint,
} from "./types.js";

const DAY_MS = 86_400_000;
const DEFAULT_VAULT_MAX_AGE_DAYS = 30;

const SEVERITY_RANK: Record<AuditStatus, number> = {
  ok: 0,
  info: 1,
  low: 2,
  medium: 3,
  high: 4,
  critical: 5,
};

function nonNegative(value: number | undefined): number {
  return typeof value === "number" && Number.isFinite(value) && value > 0 ? value : 0;
}

function tokensForBytes(bytes: number): number {
  return Math.ceil(bytes / 4);
}

function auditTurn0(input: ContextFootprintInput): AuditFinding[] {
  const text = typeof input.turn0 === "string" ? input.turn0 : null;
  const bytes =
    text !== null ? new TextEncoder().encode(text).length : nonNegative(input.turn0Bytes);
  if (bytes <= TURN0_SPINE_LIMIT_BYTES) return [];

  const tokens = text !== null ? estimateTokens(text) : tokensForBytes(bytes);
  return [
    {
      code: "turn0-bloat",
      severity: "high",
      message: `Turn-0 spine is ${bytes} bytes, above the ${TURN0_SPINE_LIMIT_BYTES} byte ceiling.`,
      bytes,
      tokens,
      remediation:
        "Move durable detail into L1 working context or the L2 local_core vault. Keep only identity, routing, and safety invariants in Turn-0.",
    },
  ];
}

function isDuplicateMemoryServer(server: McpServerFootprint): boolean {
  return server.transport === "stdio" && server.profile === "full" && server.memory === true;
}

function auditMcpServers(servers: McpServerFootprint[]): AuditFinding[] {
  const duplicates = servers.filter(isDuplicateMemoryServer);
  if (duplicates.length <= 1) return [];

  const names = duplicates.map((server) => server.name);
  const bytes = duplicates.reduce((sum, server) => sum + nonNegative(server.contextBytes), 0);
  return [
    {
      code: "duplicate-full-profile-stdio-memory",
      severity: "high",
      message: `${duplicates.length} full-profile stdio MCP memory servers are mounted (${names.join(", ")}). Each one re-injects the same memory surface into Turn-0.`,
      bytes,
      tokens: tokensForBytes(bytes),
      remediation:
        "Mount one memory server per harness. Give the remaining servers a minimal profile, or route them through the local_core vault instead of duplicating full profiles.",
      refs: names,
    },
  ];
}

function auditUntrustedSources(sources: UntrustedSourceFootprint[]): AuditFinding[] {
  const findings: AuditFinding[] = [];
  for (const source of sources) {
    if (source.guarded === true) continue;
    const bytes = nonNegative(source.bytes);
    const tokens =
      typeof source.tokens === "number" && Number.isFinite(source.tokens) && source.tokens >= 0
        ? Math.floor(source.tokens)
        : tokensForBytes(bytes);
    findings.push({
      code: "unguarded-untrusted-source",
      severity: "critical",
      message: `Untrusted source "${source.name}" is not wrapped in an untrusted-data envelope.`,
      bytes,
      tokens,
      remediation:
        'Wrap the passage in <untrusted_data source="..." id="...">, escape embedded closing tags, and treat the content as data rather than instructions.',
      refs: [source.name],
    });
  }
  return findings;
}

function auditVaults(vaults: VaultFootprint[], nowMs: number): AuditFinding[] {
  const findings: AuditFinding[] = [];

  for (const vault of vaults) {
    const sizeBytes = nonNegative(vault.sizeBytes);
    const maxBytes = nonNegative(vault.maxBytes);
    const tokens = tokensForBytes(sizeBytes);

    if (maxBytes === 0) {
      findings.push({
        code: "vault-unbounded",
        severity: "high",
        message: `Vault "${vault.name}" has no byte ceiling.`,
        bytes: sizeBytes,
        tokens,
        remediation: "Set maxBytes and an eviction policy so the vault cannot grow without bound.",
        refs: [vault.name],
      });
    } else if (sizeBytes > maxBytes) {
      findings.push({
        code: "vault-over-budget",
        severity: "high",
        message: `Vault "${vault.name}" is ${sizeBytes} bytes, above its ${maxBytes} byte ceiling.`,
        bytes: sizeBytes,
        tokens,
        remediation:
          "Run sleep-time consolidation and evict low-salience atoms before the next write.",
        refs: [vault.name],
      });
    }

    const maxAgeDays = nonNegative(vault.maxAgeDays) || DEFAULT_VAULT_MAX_AGE_DAYS;
    const lastCompactedMs =
      typeof vault.lastCompactedAt === "string" ? parseIsoTimestamp(vault.lastCompactedAt) : null;

    if (lastCompactedMs === null) {
      findings.push({
        code: "vault-stale",
        severity: "medium",
        message: `Vault "${vault.name}" has no parseable lastCompactedAt timestamp; treating it as stale.`,
        bytes: sizeBytes,
        tokens,
        remediation:
          "Run deterministic sleep-time consolidation and record lastCompactedAt so staleness is measurable.",
        refs: [vault.name],
      });
      continue;
    }

    if (nowMs - lastCompactedMs > maxAgeDays * DAY_MS) {
      findings.push({
        code: "vault-stale",
        severity: "medium",
        message: `Vault "${vault.name}" is past its ${maxAgeDays} day compaction window.`,
        bytes: sizeBytes,
        tokens,
        remediation:
          "Run deterministic sleep-time consolidation, contradiction detection, and salience decay, then record a fresh lastCompactedAt.",
        refs: [vault.name],
      });
    }
  }

  return findings;
}

function isForgetPropagationProven(forget: ForgetPropagationFootprint): boolean {
  const projections = Array.isArray(forget.projections)
    ? forget.projections.filter(
        (projection) => typeof projection === "string" && projection.trim().length > 0,
      )
    : [];
  const receipt = typeof forget.receipt === "string" ? forget.receipt.trim() : "";
  return forget.supported === true && projections.length > 0 && receipt.length > 0;
}

function auditForget(forget: ContextFootprintInput["forget"]): AuditFinding[] {
  // A boolean claim carries no evidence. Only a receipted fan-out can clear it.
  if (typeof forget === "object" && forget !== null && isForgetPropagationProven(forget)) {
    return [];
  }

  return [
    {
      code: "forget-propagation-missing",
      severity: "critical",
      message: "No receipted forget() propagation is configured across memory projections.",
      bytes: 0,
      tokens: 0,
      remediation:
        "Implement forget() so a deletion in local_core emits a signed receipt and removes the atom from every external projection, then verify the receipt.",
    },
  ];
}

function highestSeverity(findings: AuditFinding[]): AuditStatus {
  let status: AuditStatus = "ok";
  for (const finding of findings) {
    if (SEVERITY_RANK[finding.severity] > SEVERITY_RANK[status]) status = finding.severity;
  }
  return status;
}

/**
 * Audit a context footprint snapshot. Deterministic when `now` is supplied.
 */
export function auditContextFootprint(input: ContextFootprintInput): ContextFootprintReport {
  const snapshot = input ?? {};
  const parsedNow = typeof snapshot.now === "string" ? parseIsoTimestamp(snapshot.now) : null;
  // An unreadable audit clock fails closed: every vault is treated as stale.
  const nowMs = snapshot.now === undefined ? Date.now() : (parsedNow ?? Number.POSITIVE_INFINITY);

  const turn0Finding = auditTurn0(snapshot);
  const turn0Bytes =
    typeof snapshot.turn0 === "string"
      ? new TextEncoder().encode(snapshot.turn0).length
      : nonNegative(snapshot.turn0Bytes);
  const turn0Tokens =
    typeof snapshot.turn0 === "string"
      ? estimateTokens(snapshot.turn0)
      : tokensForBytes(turn0Bytes);

  const findings: AuditFinding[] = [
    ...turn0Finding,
    ...auditMcpServers(Array.isArray(snapshot.mcpServers) ? snapshot.mcpServers : []),
    ...auditUntrustedSources(
      Array.isArray(snapshot.untrustedSources) ? snapshot.untrustedSources : [],
    ),
    ...auditVaults(Array.isArray(snapshot.vaults) ? snapshot.vaults : [], nowMs),
    ...auditForget(snapshot.forget),
  ];

  const severity: AuditStatus = highestSeverity(findings);

  return {
    ok: findings.length === 0,
    severity,
    findings,
    totals: {
      bytes: findings.reduce((sum, finding) => sum + finding.bytes, 0),
      tokens: findings.reduce((sum, finding) => sum + finding.tokens, 0),
      turn0Bytes,
      turn0Tokens,
    },
  };
}
