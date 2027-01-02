/**
 * STELLAR method contracts — context engineering and hybrid memory.
 *
 * Zero runtime dependencies. Timestamps are ISO 8601 strings; the compiler
 * parses them strictly and fails closed on anything it cannot read.
 */

/** Privacy lattice. Wider distribution requires an explicit, lower class. */
export type PrivacyClass = "public" | "internal" | "private" | "secret" | "regulated";

/** Where the compiled packet is allowed to travel. */
export type TargetBoundary = "local" | "hybrid-cloud" | "public-edge";

/** Provenance tier for a memory atom. */
export type TrustLevel = "sovereign" | "trusted" | "untrusted";

/** Why an atom did not make it into the packet. */
export type ExclusionReason =
  | "privacy-boundary"
  | "expired"
  | "not-yet-valid"
  | "superseded"
  | "supersession-cycle"
  | "over-budget"
  | "empty-content";

/** A single unit of memory presented to the compiler. */
export interface StellarAtom {
  id: string;
  content: string;
  /** Defaults to "private" so an unlabelled atom cannot reach a public edge. */
  privacy?: PrivacyClass;
  /** Defaults to "trusted". Only "untrusted" atoms are wrapped in an envelope. */
  trustLevel?: TrustLevel;
  /** Projection or document the atom came from. Used in receipts and envelopes. */
  source?: string;
  /** Ranking weight in [0, 1]. Defaults to 0.5. */
  salience?: number;
  /** Inclusive start of the validity window. Unparseable values fail closed. */
  validFrom?: string;
  /** Exclusive end of the validity window. Unparseable values fail closed. */
  validTo?: string;
  /** Id of the atom this one replaces. */
  supersedes?: string;
  /** Creation timestamp used for recency ranking. */
  createdAt?: string;
  /** Fallback recency timestamp when createdAt is absent. */
  updatedAt?: string;
  /** AST code-symbol references, for example "src/memory.ts#recall". */
  codeRefs?: string[];
}

export interface StellarCompileOptions {
  targetBoundary: TargetBoundary;
  budgetTokens: number;
  /** Lexical ranking signal. */
  query?: string;
  /** Evaluation time for bi-temporal checks. Pass a fixed value for reproducible packets. */
  now?: string | Date;
  /** Inter-atom separator. Defaults to a blank line ("\n\n"). */
  separator?: string;
}

export interface IncludedAtom {
  id: string;
  source: string;
  trustLevel: TrustLevel;
  privacy: PrivacyClass;
  salience: number;
  /** Composite ranking score. Not part of the packet digest. */
  score: number;
  /** Token estimate for the serialized block, excluding separators. */
  tokens: number;
}

export interface ExcludedAtom {
  id: string;
  reason: ExclusionReason;
  detail?: string;
}

export interface StellarPacket {
  version: 1;
  targetBoundary: TargetBoundary;
  budgetTokens: number;
  query: string;
  /** Exact serialized payload. Its token estimate never exceeds budgetTokens. */
  text: string;
  tokenEstimate: number;
  included: IncludedAtom[];
  excluded: ExcludedAtom[];
  /** SHA-256 over normalized included/excluded metadata and the rendered text. */
  packetSha256: string;
}

export type AuditSeverity = "info" | "low" | "medium" | "high" | "critical";
export type AuditStatus = "ok" | AuditSeverity;

export type AuditFindingCode =
  | "turn0-bloat"
  | "duplicate-full-profile-stdio-memory"
  | "unguarded-untrusted-source"
  | "vault-stale"
  | "vault-unbounded"
  | "vault-over-budget"
  | "forget-propagation-missing";

export interface AuditFinding {
  code: AuditFindingCode;
  severity: AuditSeverity;
  message: string;
  /** Byte estimate derived from the supplied measurements. */
  bytes: number;
  /** Token estimate derived from the same measurements. */
  tokens: number;
  remediation: string;
  refs?: string[];
}

export interface McpServerFootprint {
  name: string;
  transport?: string;
  profile?: string;
  /** True when the server exposes memory tools. */
  memory?: boolean;
  /** Measured Turn-0 cost of mounting this server, when known. */
  contextBytes?: number;
}

export interface UntrustedSourceFootprint {
  name: string;
  /** True when the source is wrapped in an untrusted-data envelope. */
  guarded?: boolean;
  bytes?: number;
  tokens?: number;
}

export interface VaultFootprint {
  name: string;
  sizeBytes?: number;
  maxBytes?: number;
  lastCompactedAt?: string;
  maxAgeDays?: number;
}

export interface ForgetPropagationFootprint {
  supported?: boolean;
  /** Projections that receive the deletion, for example "mem0" or "vectorize". */
  projections?: string[];
  /** Receipt id or timestamp proving the last propagated deletion. */
  receipt?: string;
}

export interface ContextFootprintInput {
  /** Raw Turn-0 text. Takes precedence over turn0Bytes when both are supplied. */
  turn0?: string;
  turn0Bytes?: number;
  mcpServers?: McpServerFootprint[];
  untrustedSources?: UntrustedSourceFootprint[];
  vaults?: VaultFootprint[];
  /**
   * A boolean is only a claim. The object form must prove supported fan-out
   * with nonblank projections and receipt evidence.
   */
  forget?: boolean | ForgetPropagationFootprint;
  /** Evaluation time for vault staleness. Defaults to the current clock. */
  now?: string;
}

export interface ContextFootprintReport {
  ok: boolean;
  severity: AuditStatus;
  findings: AuditFinding[];
  totals: {
    bytes: number;
    tokens: number;
    turn0Bytes: number;
    turn0Tokens: number;
  };
}
