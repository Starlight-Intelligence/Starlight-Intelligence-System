/**
 * STELLAR method — public surface.
 *
 * Context engineering and hybrid memory: compile budgeted, attested context
 * packets and audit the footprint that produces them.
 */

export {
  compileStellarPacket,
  estimateTokens,
  parseIsoTimestamp,
  DEFAULT_SEPARATOR,
  TURN0_SPINE_LIMIT_BYTES,
} from "./compiler.js";
export { auditContextFootprint } from "./audit.js";
export type {
  AuditFinding,
  AuditFindingCode,
  AuditSeverity,
  AuditStatus,
  ContextFootprintInput,
  ContextFootprintReport,
  ExcludedAtom,
  ExclusionReason,
  ForgetPropagationFootprint,
  IncludedAtom,
  McpServerFootprint,
  PrivacyClass,
  StellarAtom,
  StellarCompileOptions,
  StellarPacket,
  TargetBoundary,
  TrustLevel,
  UntrustedSourceFootprint,
  VaultFootprint,
} from "./types.js";
