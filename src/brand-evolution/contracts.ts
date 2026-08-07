import type {
  BrandEvolutionMission,
  EvaluatorPack,
  EvolutionAction,
  EvolutionBudget,
  EvolutionPolicy,
  EvolutionRegistrySnapshot,
  EvolutionTargetProfile,
  ExperimentResult,
  HumanGateDecision,
  Impact,
} from "./types.js";

export const EVOLUTION_ACTIONS = [
  "read-local",
  "write-workspace",
  "run-tests",
  "web-research",
  "generate-draft",
  "generate-media-draft",
  "external-send",
  "publish",
  "schedule",
  "deploy-preview",
  "deploy-production",
  "spend",
  "checkout-change",
  "customer-data-write",
  "credential-change",
  "legal-commitment",
  "financial-transaction",
] as const satisfies readonly EvolutionAction[];

export const IMPACTS = ["low", "medium", "high", "critical"] as const;
export const EVIDENCE_LANES = [
  "static",
  "behavioral",
  "factual",
  "artifact",
  "taste",
  "security",
  "economic",
  "drift",
] as const;

function fail(label: string, message: string): never {
  throw new Error(`${label}: ${message}`);
}

function asObject(value: unknown, label: string): Record<string, unknown> {
  if (value === null || typeof value !== "object" || Array.isArray(value)) {
    return fail(label, "expected an object");
  }
  return value as Record<string, unknown>;
}

function exactObject(value: unknown, label: string, keys: readonly string[]): Record<string, unknown> {
  const record = asObject(value, label);
  const missing = keys.filter((key) => !Object.prototype.hasOwnProperty.call(record, key));
  const extras = Object.keys(record).filter((key) => !keys.includes(key));
  if (missing.length > 0) fail(label, `missing keys: ${missing.join(", ")}`);
  if (extras.length > 0) fail(label, `unknown keys: ${extras.join(", ")}`);
  return record;
}

function stringValue(value: unknown, label: string, pattern?: RegExp): string {
  if (typeof value !== "string" || value.length === 0) fail(label, "expected a non-empty string");
  if (pattern && !pattern.test(value)) fail(label, `value does not match ${pattern.source}`);
  return value;
}

function booleanValue(value: unknown, label: string): boolean {
  if (typeof value !== "boolean") fail(label, "expected a boolean");
  return value;
}

function integerValue(value: unknown, label: string, minimum = 0, maximum = Number.MAX_SAFE_INTEGER): number {
  if (!Number.isSafeInteger(value) || (value as number) < minimum || (value as number) > maximum) {
    fail(label, `expected a safe integer between ${minimum} and ${maximum}`);
  }
  return value as number;
}

function enumValue<T extends string>(value: unknown, allowed: readonly T[], label: string): T {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    fail(label, `expected one of: ${allowed.join(", ")}`);
  }
  return value as T;
}

function stringArray(value: unknown, label: string, pattern?: RegExp, allowEmpty = false): string[] {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0)) fail(label, "expected a non-empty array");
  const items = value.map((item, index) => stringValue(item, `${label}[${index}]`, pattern));
  if (new Set(items).size !== items.length) fail(label, "duplicate values are not allowed");
  return items;
}

function enumArray<T extends string>(value: unknown, allowed: readonly T[], label: string, allowEmpty = false): T[] {
  if (!Array.isArray(value) || (!allowEmpty && value.length === 0)) fail(label, "expected a non-empty array");
  const items = value.map((item, index) => enumValue(item, allowed, `${label}[${index}]`));
  if (new Set(items).size !== items.length) fail(label, "duplicate values are not allowed");
  return items;
}

function isoDateTime(value: unknown, label: string): string {
  const text = stringValue(value, label);
  if (
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?Z$/.test(text) ||
    Number.isNaN(Date.parse(text))
  ) {
    fail(label, "expected an ISO-8601 UTC date-time");
  }
  return text;
}

function sha256(value: unknown, label: string): string {
  return stringValue(value, label, /^[a-f0-9]{64}$/);
}

function id(value: unknown, label: string): string {
  return stringValue(value, label, /^[a-z0-9][a-z0-9-]{2,95}$/);
}

function evidenceReferences(value: unknown, label: string): void {
  if (!Array.isArray(value) || value.length === 0) fail(label, "expected at least one evidence reference");
  const paths: string[] = [];
  value.forEach((referenceValue, index) => {
    const referenceLabel = `${label}[${index}]`;
    const reference = exactObject(referenceValue, referenceLabel, ["path", "sha256"]);
    paths.push(stringValue(reference.path, `${referenceLabel}.path`));
    sha256(reference.sha256, `${referenceLabel}.sha256`);
  });
  if (new Set(paths).size !== paths.length) fail(label, "duplicate evidence paths are not allowed");
}

const SIGNING_KEY_KEYS = [
  "keyId",
  "algorithm",
  "publicKeySpkiBase64",
  "status",
  "validFrom",
  "validUntil",
] as const;

function validateSigningKeyFields(key: Record<string, unknown>, label: string): void {
  id(key.keyId, `${label}.keyId`);
  if (key.algorithm !== "ed25519") fail(`${label}.algorithm`, "expected ed25519");
  stringValue(
    key.publicKeySpkiBase64,
    `${label}.publicKeySpkiBase64`,
    /^[A-Za-z0-9+/]{59}=$/,
  );
  enumValue(key.status, ["active", "revoked"], `${label}.status`);
  const validFrom = isoDateTime(key.validFrom, `${label}.validFrom`);
  const validUntil = isoDateTime(key.validUntil, `${label}.validUntil`);
  if (Date.parse(validFrom) >= Date.parse(validUntil)) fail(label, "validFrom must precede validUntil");
}

function runId(value: unknown, label: string): string {
  return stringValue(value, label, /^[A-Za-z0-9][A-Za-z0-9._:-]{2,127}$/);
}

function assertBudget(value: unknown, label: string): asserts value is EvolutionBudget {
  const budget = exactObject(value, label, [
    "maxCandidates",
    "maxCheckerRuns",
    "maxToolCalls",
    "maxDurationMs",
    "maxArtifactBytes",
    "maxCostUsdMicros",
    "maxParallelWorkers",
  ]);
  integerValue(budget.maxCandidates, `${label}.maxCandidates`, 1);
  integerValue(budget.maxCheckerRuns, `${label}.maxCheckerRuns`, 1);
  integerValue(budget.maxToolCalls, `${label}.maxToolCalls`, 1);
  integerValue(budget.maxDurationMs, `${label}.maxDurationMs`, 1);
  integerValue(budget.maxArtifactBytes, `${label}.maxArtifactBytes`, 1);
  integerValue(budget.maxCostUsdMicros, `${label}.maxCostUsdMicros`);
  integerValue(budget.maxParallelWorkers, `${label}.maxParallelWorkers`, 1);
}

function assertPolicy(value: unknown, label: string): asserts value is EvolutionPolicy {
  const policy = exactObject(value, label, [
    "id",
    "allowedActions",
    "autoActions",
    "humanGatedActions",
    "allowedTools",
    "deniedTools",
    "maxImpact",
    "budget",
    "requiredEvidenceLanes",
  ]);
  id(policy.id, `${label}.id`);
  const allowed = enumArray(policy.allowedActions, EVOLUTION_ACTIONS, `${label}.allowedActions`);
  const automatic = enumArray(policy.autoActions, EVOLUTION_ACTIONS, `${label}.autoActions`);
  const gated = enumArray(policy.humanGatedActions, EVOLUTION_ACTIONS, `${label}.humanGatedActions`, true);
  const allowedTools = stringArray(policy.allowedTools, `${label}.allowedTools`, /^[a-z0-9][a-z0-9-]{1,63}$/);
  const deniedTools = stringArray(policy.deniedTools, `${label}.deniedTools`, /^[a-z0-9][a-z0-9-]{1,63}$/);
  enumValue(policy.maxImpact, IMPACTS, `${label}.maxImpact`);
  assertBudget(policy.budget, `${label}.budget`);
  enumArray(policy.requiredEvidenceLanes, EVIDENCE_LANES, `${label}.requiredEvidenceLanes`);
  const outsideAllowed = [...automatic, ...gated].filter((action) => !allowed.includes(action));
  if (outsideAllowed.length > 0) fail(label, `policy actions are not in allowedActions: ${outsideAllowed.join(", ")}`);
  const overlap = automatic.filter((action) => gated.includes(action));
  if (overlap.length > 0) fail(label, `actions cannot be both automatic and human-gated: ${overlap.join(", ")}`);
  const unclassified = allowed.filter((action) => !automatic.includes(action) && !gated.includes(action));
  if (unclassified.length > 0) fail(label, `allowedActions must be classified: ${unclassified.join(", ")}`);
  const toolOverlap = allowedTools.filter((tool) => deniedTools.includes(tool));
  if (toolOverlap.length > 0) fail(label, `tools cannot be both allowed and denied: ${toolOverlap.join(", ")}`);
}

function assertTarget(value: unknown, label: string): asserts value is EvolutionTargetProfile {
  const target = exactObject(value, label, [
    "id",
    "name",
    "targetType",
    "status",
    "primaryRepos",
    "sourceRefs",
    "voice",
    "guardrails",
    "team",
    "policyId",
    "evaluatorPackId",
  ]);
  id(target.id, `${label}.id`);
  stringValue(target.name, `${label}.name`);
  enumValue(target.targetType, ["brand", "foundation"], `${label}.targetType`);
  enumValue(target.status, ["active", "incubator"], `${label}.status`);
  stringArray(target.primaryRepos, `${label}.primaryRepos`);
  stringArray(target.sourceRefs, `${label}.sourceRefs`);
  stringValue(target.voice, `${label}.voice`);
  stringArray(target.guardrails, `${label}.guardrails`);
  const team = exactObject(target.team, `${label}.team`, ["coordinator", "maker", "checker", "sentinel", "steward"]);
  for (const role of Object.keys(team)) id(team[role], `${label}.team.${role}`);
  id(target.policyId, `${label}.policyId`);
  id(target.evaluatorPackId, `${label}.evaluatorPackId`);
}

export function assertRegistrySnapshot(value: unknown): asserts value is EvolutionRegistrySnapshot {
  const registry = exactObject(value, "registry", [
    "schemaVersion",
    "registryId",
    "registryVersion",
    "authority",
    "sourceRefs",
    "evaluatorPackVersions",
    "targets",
    "policies",
  ]);
  if (registry.schemaVersion !== "1.0.0") fail("registry.schemaVersion", "expected 1.0.0");
  id(registry.registryId, "registry.registryId");
  stringValue(registry.registryVersion, "registry.registryVersion", /^\d{4}-\d{2}-\d{2}$/);
  const authority = exactObject(registry.authority, "registry.authority", [
    "state",
    "basis",
    "upstreamSource",
    "upstreamState",
    "approvalKeys",
  ]);
  enumValue(authority.state, ["estate-contract-authoritative", "ratification-required"], "registry.authority.state");
  stringValue(authority.basis, "registry.authority.basis");
  stringValue(authority.upstreamSource, "registry.authority.upstreamSource");
  enumValue(authority.upstreamState, ["available", "missing"], "registry.authority.upstreamState");
  if (!Array.isArray(authority.approvalKeys)) fail("registry.authority.approvalKeys", "expected an array");
  const approvalKeyIds: string[] = [];
  const approvalTargetIds: string[] = [];
  authority.approvalKeys.forEach((keyValue, index) => {
    const label = `registry.authority.approvalKeys[${index}]`;
    const key = exactObject(keyValue, label, [
      ...SIGNING_KEY_KEYS,
      "approverId",
      "allowedTargetIds",
      "allowedActions",
    ]);
    validateSigningKeyFields(key, label);
    approvalKeyIds.push(key.keyId as string);
    id(key.approverId, `${label}.approverId`);
    approvalTargetIds.push(...stringArray(key.allowedTargetIds, `${label}.allowedTargetIds`, /^[a-z0-9][a-z0-9-]{2,95}$/));
    enumArray(key.allowedActions, EVOLUTION_ACTIONS, `${label}.allowedActions`);
  });
  if (new Set(approvalKeyIds).size !== approvalKeyIds.length) {
    fail("registry.authority.approvalKeys", "duplicate key ids are not allowed");
  }
  stringArray(registry.sourceRefs, "registry.sourceRefs");
  const packVersions = asObject(registry.evaluatorPackVersions, "registry.evaluatorPackVersions");
  if (Object.keys(packVersions).length === 0) {
    fail("registry.evaluatorPackVersions", "expected at least one authorized pack version");
  }
  for (const [packId, version] of Object.entries(packVersions)) {
    id(packId, `registry.evaluatorPackVersions.${packId}`);
    stringValue(version, `registry.evaluatorPackVersions.${packId}`, /^\d+\.\d+\.\d+$/);
  }
  if (!Array.isArray(registry.targets) || registry.targets.length === 0) fail("registry.targets", "expected targets");
  registry.targets.forEach((target, index) => assertTarget(target, `registry.targets[${index}]`));
  const referencedPackIds = [...new Set(
    (registry.targets as EvolutionTargetProfile[]).map((target) => target.evaluatorPackId),
  )].sort();
  const authorizedPackIds = Object.keys(packVersions).sort();
  if (referencedPackIds.join("\n") !== authorizedPackIds.join("\n")) {
    fail(
      "registry.evaluatorPackVersions",
      `must exactly cover referenced packs: ${referencedPackIds.join(", ")}`,
    );
  }
  const targetIds = new Set((registry.targets as EvolutionTargetProfile[]).map((target) => target.id));
  const unknownApprovalTargets = approvalTargetIds.filter((targetId) => !targetIds.has(targetId));
  if (unknownApprovalTargets.length > 0) {
    fail("registry.authority.approvalKeys", `unknown target ids: ${[...new Set(unknownApprovalTargets)].join(", ")}`);
  }
  if (!Array.isArray(registry.policies) || registry.policies.length === 0) fail("registry.policies", "expected policies");
  registry.policies.forEach((policy, index) => assertPolicy(policy, `registry.policies[${index}]`));
  const snapshot = registry as unknown as EvolutionRegistrySnapshot;
  const targetById = new Map(snapshot.targets.map((target) => [target.id, target]));
  const policyById = new Map(snapshot.policies.map((policy) => [policy.id, policy]));
  for (const approvalKey of snapshot.authority.approvalKeys) {
    for (const targetId of approvalKey.allowedTargetIds) {
      const target = targetById.get(targetId)!;
      if (Object.values(target.team).includes(approvalKey.approverId)) {
        fail(
          "registry.authority.approvalKeys",
          `approver ${approvalKey.approverId} is an agent role for target ${targetId}`,
        );
      }
      const policy = policyById.get(target.policyId);
      const invalidActions = approvalKey.allowedActions.filter(
        (action) => !policy?.allowedActions.includes(action),
      );
      if (invalidActions.length > 0) {
        fail(
          "registry.authority.approvalKeys",
          `key ${approvalKey.keyId} scopes disallowed actions for ${targetId}: ${invalidActions.join(", ")}`,
        );
      }
    }
  }
}

export function assertEvaluatorPack(value: unknown): asserts value is EvaluatorPack {
  const pack = exactObject(value, "evaluatorPack", [
    "schemaVersion",
    "packId",
    "version",
    "checkerId",
    "checkerSourceDigest",
    "description",
    "minimumTrials",
    "minimumScoreDeltaMillionths",
    "maxEvidenceAgeHours",
    "antiGoodhart",
    "requiredEvidenceLanes",
    "attestationKeys",
    "metrics",
  ]);
  if (pack.schemaVersion !== "1.0.0") fail("evaluatorPack.schemaVersion", "expected 1.0.0");
  id(pack.packId, "evaluatorPack.packId");
  stringValue(pack.version, "evaluatorPack.version", /^\d+\.\d+\.\d+$/);
  id(pack.checkerId, "evaluatorPack.checkerId");
  sha256(pack.checkerSourceDigest, "evaluatorPack.checkerSourceDigest");
  stringValue(pack.description, "evaluatorPack.description");
  integerValue(pack.minimumTrials, "evaluatorPack.minimumTrials", 2);
  integerValue(pack.minimumScoreDeltaMillionths, "evaluatorPack.minimumScoreDeltaMillionths");
  integerValue(pack.maxEvidenceAgeHours, "evaluatorPack.maxEvidenceAgeHours", 1);
  stringValue(pack.antiGoodhart, "evaluatorPack.antiGoodhart");
  enumArray(pack.requiredEvidenceLanes, EVIDENCE_LANES, "evaluatorPack.requiredEvidenceLanes");
  if (!Array.isArray(pack.attestationKeys)) fail("evaluatorPack.attestationKeys", "expected an array");
  const attestationKeyIds: string[] = [];
  pack.attestationKeys.forEach((keyValue, index) => {
    const label = `evaluatorPack.attestationKeys[${index}]`;
    const key = exactObject(keyValue, label, SIGNING_KEY_KEYS);
    validateSigningKeyFields(key, label);
    attestationKeyIds.push(key.keyId as string);
  });
  if (new Set(attestationKeyIds).size !== attestationKeyIds.length) {
    fail("evaluatorPack.attestationKeys", "duplicate key ids are not allowed");
  }
  if (!Array.isArray(pack.metrics) || pack.metrics.length < 3) fail("evaluatorPack.metrics", "expected at least three metrics");
  let totalWeight = 0;
  const metricIds: string[] = [];
  pack.metrics.forEach((metricValue, index) => {
    const label = `evaluatorPack.metrics[${index}]`;
    const metric = exactObject(metricValue, label, [
      "id",
      "direction",
      "weightBasisPoints",
      "boundaryMillionths",
      "maxRegressionMillionths",
      "hardGate",
    ]);
    metricIds.push(id(metric.id, `${label}.id`));
    enumValue(metric.direction, ["maximize", "minimize"], `${label}.direction`);
    totalWeight += integerValue(metric.weightBasisPoints, `${label}.weightBasisPoints`);
    const boundary = integerValue(metric.boundaryMillionths, `${label}.boundaryMillionths`);
    const regression = integerValue(metric.maxRegressionMillionths, `${label}.maxRegressionMillionths`);
    if (boundary > 1_000_000 || regression > 1_000_000) fail(label, "millionth values must be <= 1000000");
    booleanValue(metric.hardGate, `${label}.hardGate`);
  });
  if (new Set(metricIds).size !== metricIds.length) fail("evaluatorPack.metrics", "duplicate metric ids are not allowed");
  if (totalWeight !== 10_000) fail("evaluatorPack.metrics", `weights must total 10000 basis points; received ${totalWeight}`);
}

export function assertHumanGateDecision(
  value: unknown,
  label = "humanGate",
): asserts value is HumanGateDecision {
  const gate = exactObject(value, label, [
    "schemaVersion",
    "gateId",
    "missionDigest",
    "action",
    "approverId",
    "decision",
    "decidedAt",
    "expiresAt",
    "approvalKeyId",
    "signatureAlgorithm",
    "signature",
  ]);
  if (gate.schemaVersion !== "1.0.0") fail(`${label}.schemaVersion`, "expected 1.0.0");
  stringValue(gate.gateId, `${label}.gateId`, /^gate-[a-f0-9]{24}$/);
  sha256(gate.missionDigest, `${label}.missionDigest`);
  enumValue(gate.action, EVOLUTION_ACTIONS, `${label}.action`);
  id(gate.approverId, `${label}.approverId`);
  enumValue(gate.decision, ["approved", "denied"], `${label}.decision`);
  isoDateTime(gate.decidedAt, `${label}.decidedAt`);
  isoDateTime(gate.expiresAt, `${label}.expiresAt`);
  id(gate.approvalKeyId, `${label}.approvalKeyId`);
  if (gate.signatureAlgorithm !== "ed25519") {
    fail(`${label}.signatureAlgorithm`, "expected ed25519");
  }
  stringValue(gate.signature, `${label}.signature`, /^[A-Za-z0-9_-]{86}$/);
}

export function assertMission(value: unknown): asserts value is BrandEvolutionMission {
  const mission = exactObject(value, "mission", [
    "schemaVersion",
    "missionId",
    "clock",
    "seed",
    "registry",
    "target",
    "hypothesis",
    "editableSurface",
    "evaluator",
    "producer",
    "checker",
    "stakes",
    "actions",
    "permissions",
    "budget",
    "successCriteria",
    "approvals",
  ]);
  if (mission.schemaVersion !== "1.0.0") fail("mission.schemaVersion", "expected 1.0.0");
  id(mission.missionId, "mission.missionId");
  isoDateTime(mission.clock, "mission.clock");
  integerValue(mission.seed, "mission.seed");
  const registry = exactObject(mission.registry, "mission.registry", ["id", "version", "digest"]);
  id(registry.id, "mission.registry.id");
  stringValue(registry.version, "mission.registry.version");
  sha256(registry.digest, "mission.registry.digest");
  const target = exactObject(mission.target, "mission.target", ["type", "id"]);
  enumValue(target.type, ["brand", "foundation"], "mission.target.type");
  id(target.id, "mission.target.id");
  const hypothesis = exactObject(mission.hypothesis, "mission.hypothesis", ["baseline", "intervention", "expectedOutcome"]);
  for (const key of ["baseline", "intervention", "expectedOutcome"] as const) {
    if (stringValue(hypothesis[key], `mission.hypothesis.${key}`).length < 10) {
      fail(`mission.hypothesis.${key}`, "expected at least 10 characters");
    }
  }
  const surface = exactObject(mission.editableSurface, "mission.editableSurface", ["repo", "paths", "allowedChanges", "forbiddenChanges"]);
  stringValue(surface.repo, "mission.editableSurface.repo");
  stringArray(surface.paths, "mission.editableSurface.paths");
  stringArray(surface.allowedChanges, "mission.editableSurface.allowedChanges");
  stringArray(surface.forbiddenChanges, "mission.editableSurface.forbiddenChanges");
  const evaluator = exactObject(mission.evaluator, "mission.evaluator", ["packId", "version", "digest"]);
  id(evaluator.packId, "mission.evaluator.packId");
  stringValue(evaluator.version, "mission.evaluator.version", /^\d+\.\d+\.\d+$/);
  sha256(evaluator.digest, "mission.evaluator.digest");
  const producer = exactObject(mission.producer, "mission.producer", ["actorId", "runId"]);
  id(producer.actorId, "mission.producer.actorId");
  runId(producer.runId, "mission.producer.runId");
  const checker = exactObject(mission.checker, "mission.checker", ["actorId", "runId", "minimumIndependentJudges"]);
  id(checker.actorId, "mission.checker.actorId");
  runId(checker.runId, "mission.checker.runId");
  integerValue(checker.minimumIndependentJudges, "mission.checker.minimumIndependentJudges", 0, 20);
  const stakes = exactObject(mission.stakes, "mission.stakes", ["impact", "reversibility", "rationale"]);
  enumValue(stakes.impact, IMPACTS, "mission.stakes.impact");
  enumValue(stakes.reversibility, ["reversible", "costly", "irreversible"], "mission.stakes.reversibility");
  if (stringValue(stakes.rationale, "mission.stakes.rationale").length < 10) {
    fail("mission.stakes.rationale", "expected at least 10 characters");
  }
  enumArray(mission.actions, EVOLUTION_ACTIONS, "mission.actions");
  const permissions = exactObject(mission.permissions, "mission.permissions", ["tools", "externalWrites", "destructiveActions"]);
  const tools = exactObject(permissions.tools, "mission.permissions.tools", ["allow", "deny"]);
  stringArray(tools.allow, "mission.permissions.tools.allow", /^[a-z0-9][a-z0-9-]{1,63}$/);
  stringArray(tools.deny, "mission.permissions.tools.deny", /^[a-z0-9][a-z0-9-]{1,63}$/, true);
  booleanValue(permissions.externalWrites, "mission.permissions.externalWrites");
  booleanValue(permissions.destructiveActions, "mission.permissions.destructiveActions");
  assertBudget(mission.budget, "mission.budget");
  const criteria = exactObject(mission.successCriteria, "mission.successCriteria", ["metricIds", "nonRegressionMetricIds", "requiredEvidenceLanes"]);
  stringArray(criteria.metricIds, "mission.successCriteria.metricIds", /^[a-z0-9][a-z0-9-]{2,63}$/);
  stringArray(criteria.nonRegressionMetricIds, "mission.successCriteria.nonRegressionMetricIds", /^[a-z0-9][a-z0-9-]{2,63}$/);
  enumArray(criteria.requiredEvidenceLanes, EVIDENCE_LANES, "mission.successCriteria.requiredEvidenceLanes");
  if (!Array.isArray(mission.approvals)) fail("mission.approvals", "expected an array");
  mission.approvals.forEach((gate, index) => assertHumanGateDecision(gate, `mission.approvals[${index}]`));
}

export function assertExperimentResult(value: unknown): asserts value is ExperimentResult {
  const result = exactObject(value, "result", [
    "schemaVersion",
    "experimentId",
    "planId",
    "missionDigest",
    "evaluatorPackDigest",
    "engineDigest",
    "observedAt",
    "evaluatedAt",
    "producerActorId",
    "producerRunId",
    "checkerActorId",
    "checkerRunId",
    "checkerSourceDigest",
    "checkerAttestation",
    "evidenceByLane",
    "independentJudgeIds",
    "trialCount",
    "budgetUsed",
    "metrics",
    "candidateArtifacts",
  ]);
  if (result.schemaVersion !== "1.0.0") fail("result.schemaVersion", "expected 1.0.0");
  id(result.experimentId, "result.experimentId");
  stringValue(result.planId, "result.planId", /^plan-[a-f0-9]{32}$/);
  sha256(result.missionDigest, "result.missionDigest");
  sha256(result.evaluatorPackDigest, "result.evaluatorPackDigest");
  sha256(result.engineDigest, "result.engineDigest");
  isoDateTime(result.observedAt, "result.observedAt");
  isoDateTime(result.evaluatedAt, "result.evaluatedAt");
  id(result.producerActorId, "result.producerActorId");
  runId(result.producerRunId, "result.producerRunId");
  id(result.checkerActorId, "result.checkerActorId");
  runId(result.checkerRunId, "result.checkerRunId");
  sha256(result.checkerSourceDigest, "result.checkerSourceDigest");
  const attestation = exactObject(result.checkerAttestation, "result.checkerAttestation", [
    "keyId",
    "algorithm",
    "signature",
  ]);
  id(attestation.keyId, "result.checkerAttestation.keyId");
  if (attestation.algorithm !== "ed25519") {
    fail("result.checkerAttestation.algorithm", "expected ed25519");
  }
  stringValue(attestation.signature, "result.checkerAttestation.signature", /^[A-Za-z0-9_-]{86}$/);
  if (!Array.isArray(result.evidenceByLane) || result.evidenceByLane.length === 0) {
    fail("result.evidenceByLane", "expected evidence for at least one lane");
  }
  const evidenceLanes: string[] = [];
  result.evidenceByLane.forEach((laneValue, index) => {
    const label = `result.evidenceByLane[${index}]`;
    const evidence = exactObject(laneValue, label, ["lane", "evidenceRefs"]);
    evidenceLanes.push(enumValue(evidence.lane, EVIDENCE_LANES, `${label}.lane`));
    evidenceReferences(evidence.evidenceRefs, `${label}.evidenceRefs`);
  });
  if (new Set(evidenceLanes).size !== evidenceLanes.length) {
    fail("result.evidenceByLane", "duplicate evidence lanes are not allowed");
  }
  stringArray(result.independentJudgeIds, "result.independentJudgeIds", /^[a-z0-9][a-z0-9-]{2,95}$/, true);
  integerValue(result.trialCount, "result.trialCount", 1);
  const used = exactObject(result.budgetUsed, "result.budgetUsed", [
    "candidates",
    "checkerRuns",
    "toolCalls",
    "durationMs",
    "artifactBytes",
    "costUsdMicros",
    "peakParallelWorkers",
  ]);
  for (const [key, value] of Object.entries(used)) integerValue(value, `result.budgetUsed.${key}`);
  if (!Array.isArray(result.metrics) || result.metrics.length === 0) fail("result.metrics", "expected metrics");
  const metricIds: string[] = [];
  result.metrics.forEach((metricValue, index) => {
    const label = `result.metrics[${index}]`;
    const metric = exactObject(metricValue, label, ["id", "baselineMillionths", "candidateMillionths", "evidenceRefs"]);
    metricIds.push(id(metric.id, `${label}.id`));
    const baseline = integerValue(metric.baselineMillionths, `${label}.baselineMillionths`);
    const candidate = integerValue(metric.candidateMillionths, `${label}.candidateMillionths`);
    if (baseline > 1_000_000 || candidate > 1_000_000) fail(label, "metric values must be <= 1000000");
    evidenceReferences(metric.evidenceRefs, `${label}.evidenceRefs`);
  });
  if (new Set(metricIds).size !== metricIds.length) fail("result.metrics", "duplicate metric ids are not allowed");
  if (!Array.isArray(result.candidateArtifacts) || result.candidateArtifacts.length === 0) {
    fail("result.candidateArtifacts", "expected at least one frozen artifact");
  }
  const artifactPaths: string[] = [];
  result.candidateArtifacts.forEach((artifactValue, index) => {
    const label = `result.candidateArtifacts[${index}]`;
    const artifact = exactObject(artifactValue, label, ["path", "sha256"]);
    artifactPaths.push(stringValue(artifact.path, `${label}.path`));
    sha256(artifact.sha256, `${label}.sha256`);
  });
  if (new Set(artifactPaths).size !== artifactPaths.length) {
    fail("result.candidateArtifacts", "duplicate artifact paths are not allowed");
  }
}

export function impactRank(impact: Impact): number {
  return IMPACTS.indexOf(impact);
}
