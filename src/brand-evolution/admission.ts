import { createPublicKey, verify as verifySignature } from "node:crypto";
import { assertHumanGateDecision, assertMission, impactRank } from "./contracts.js";
import { assertSafeRelativePath, canonicalJson, compareAscii, sha256Canonical } from "./canonical-json.js";
import {
  assertTrustedEvolutionContext,
  getPack,
  trustedNowMs,
  type EvolutionContext,
} from "./registry.js";
export {
  EVOLUTION_ENGINE_DIGEST,
  EVOLUTION_ENGINE_ID,
  EVOLUTION_ENGINE_VERSION,
} from "./integrity.js";
import {
  EVOLUTION_ENGINE_DIGEST,
  EVOLUTION_ENGINE_ID,
} from "./integrity.js";
import type {
  AdmissionDecision,
  CompiledEvolutionPlan,
  EvolutionAction,
  EvolutionBudget,
  EvolutionPolicy,
  HumanGateDecision,
} from "./types.js";

const EXTERNAL_ACTIONS = new Set<EvolutionAction>([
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
]);

const BUDGET_KEYS = [
  "maxCandidates",
  "maxCheckerRuns",
  "maxToolCalls",
  "maxDurationMs",
  "maxArtifactBytes",
  "maxCostUsdMicros",
  "maxParallelWorkers",
] as const satisfies readonly (keyof EvolutionBudget)[];

export function missionDigest(missionValue: unknown): string {
  assertMission(missionValue);
  return sha256Canonical({ ...missionValue, approvals: [] });
}

export function gateIdFor(missionHash: string, action: EvolutionAction): string {
  return `gate-${sha256Canonical({ missionDigest: missionHash, action }).slice(0, 24)}`;
}

export function humanGateSigningPayload(gateValue: HumanGateDecision): string {
  assertHumanGateDecision(gateValue);
  const { signature: _signature, ...signedFields } = gateValue;
  return canonicalJson(signedFields);
}

function checkBudget(requested: EvolutionBudget, policy: EvolutionPolicy, reasons: Set<string>): void {
  for (const key of BUDGET_KEYS) {
    if (requested[key] > policy.budget[key]) reasons.add(`BUDGET_EXCEEDS_POLICY:${key}`);
  }
}

function gateValid(
  gate: HumanGateDecision,
  expectedGateId: string,
  action: EvolutionAction,
  missionHash: string,
  producerId: string,
  checkerId: string,
  targetId: string,
  context: EvolutionContext,
): boolean {
  const nowMs = trustedNowMs(context);
  const decidedAtMs = Date.parse(gate.decidedAt);
  const expiresAtMs = Date.parse(gate.expiresAt);
  const key = context.approvalKeys.get(gate.approvalKeyId);
  if (
    !key ||
    key.status !== "active" ||
    key.algorithm !== gate.signatureAlgorithm ||
    key.approverId !== gate.approverId ||
    !key.allowedTargetIds.includes(targetId) ||
    !key.allowedActions.includes(action) ||
    nowMs < Date.parse(key.validFrom) ||
    nowMs > Date.parse(key.validUntil) ||
    decidedAtMs < Date.parse(key.validFrom) ||
    expiresAtMs > Date.parse(key.validUntil) ||
    decidedAtMs > expiresAtMs
  ) {
    return false;
  }
  let signatureValid = false;
  try {
    const publicKey = createPublicKey({
      key: Buffer.from(key.publicKeySpkiBase64, "base64"),
      format: "der",
      type: "spki",
    });
    signatureValid = verifySignature(
      null,
      Buffer.from(humanGateSigningPayload(gate), "utf8"),
      publicKey,
      Buffer.from(gate.signature, "base64url"),
    );
  } catch {
    return false;
  }
  return signatureValid && (
    gate.gateId === expectedGateId &&
    gate.action === action &&
    gate.missionDigest === missionHash &&
    gate.decision === "approved" &&
    gate.approverId !== producerId &&
    gate.approverId !== checkerId &&
    decidedAtMs <= nowMs &&
    expiresAtMs >= nowMs
  );
}

function sorted(values: Iterable<string>): string[] {
  return [...values].sort(compareAscii);
}

export function admitMission(missionValue: unknown, context: EvolutionContext): AdmissionDecision {
  assertTrustedEvolutionContext(context);
  assertMission(missionValue);
  const mission = missionValue;
  const missionHash = missionDigest(mission);
  const rejected = new Set<string>();
  const human = new Set<string>();
  const acceptedGateIds = new Set<string>();
  const requiredGateIds = new Set<string>();

  if (mission.registry.id !== context.registry.registryId) rejected.add("REGISTRY_ID_MISMATCH");
  if (mission.registry.version !== context.registry.registryVersion) rejected.add("REGISTRY_VERSION_MISMATCH");
  if (mission.registry.digest !== context.registryDigest) rejected.add("REGISTRY_DIGEST_MISMATCH");
  if (context.registry.authority.state === "ratification-required") human.add("REGISTRY_RATIFICATION_REQUIRED");

  const target = context.targets.get(mission.target.id);
  if (!target) rejected.add("TARGET_UNKNOWN");
  if (target && target.targetType !== mission.target.type) rejected.add("TARGET_TYPE_MISMATCH");
  if (target?.status === "incubator") rejected.add("TARGET_INCUBATOR_NOT_ACTIVATED");
  const policy = target ? context.policies.get(target.policyId) : undefined;
  if (!policy) rejected.add("POLICY_UNKNOWN");

  let evaluatorPackDigest = mission.evaluator.digest;
  if (target) {
    if (mission.evaluator.packId !== target.evaluatorPackId) rejected.add("EVALUATOR_PACK_NOT_AUTHORIZED_FOR_TARGET");
    try {
      const loaded = getPack(context, mission.evaluator.packId, mission.evaluator.version);
      evaluatorPackDigest = loaded.digest;
      if (loaded.digest !== mission.evaluator.digest) rejected.add("EVALUATOR_PACK_DIGEST_MISMATCH");
      const expectedMetrics = loaded.pack.metrics.map((metric) => metric.id).sort(compareAscii);
      if (mission.successCriteria.metricIds.slice().sort(compareAscii).join("\n") !== expectedMetrics.join("\n")) {
        rejected.add("METRIC_SET_MISMATCH");
      }
      const hardGateIds = loaded.pack.metrics.filter((metric) => metric.hardGate).map((metric) => metric.id);
      if (hardGateIds.some((id) => !mission.successCriteria.nonRegressionMetricIds.includes(id))) {
        rejected.add("HARD_GATE_NOT_DECLARED_NON_REGRESSION");
      }
      if (mission.successCriteria.nonRegressionMetricIds.some((id) => !expectedMetrics.includes(id))) {
        rejected.add("NON_REGRESSION_METRIC_UNKNOWN");
      }
      if (loaded.pack.requiredEvidenceLanes.some((lane) => !mission.successCriteria.requiredEvidenceLanes.includes(lane))) {
        rejected.add("EVALUATOR_EVIDENCE_LANE_MISSING");
      }
      const nowMs = trustedNowMs(context);
      const hasUsableAttestationKey = loaded.pack.attestationKeys.some((key) => (
        key.status === "active" &&
        Date.parse(key.validFrom) <= nowMs &&
        Date.parse(key.validUntil) >= nowMs
      ));
      if (!hasUsableAttestationKey) {
        human.add("EVALUATOR_ATTESTATION_KEY_PROVISIONING_REQUIRED");
      }
      if (mission.checker.actorId !== loaded.pack.checkerId) rejected.add("CHECKER_DOES_NOT_MATCH_FROZEN_PACK");
    } catch {
      rejected.add("EVALUATOR_PACK_UNAVAILABLE_OR_TAMPERED");
    }
  }

  if (target) {
    if (!target.primaryRepos.includes(mission.editableSurface.repo)) rejected.add("REPO_NOT_AUTHORIZED_FOR_TARGET");
    if (mission.producer.actorId !== target.team.maker) rejected.add("PRODUCER_NOT_TARGET_MAKER");
    if (mission.checker.actorId !== target.team.checker) rejected.add("CHECKER_NOT_TARGET_CHECKER");
  }
  if (mission.producer.actorId === mission.checker.actorId) rejected.add("MAKER_CHECKER_ACTOR_COLLISION");
  if (mission.producer.runId === mission.checker.runId) rejected.add("MAKER_CHECKER_RUN_COLLISION");
  if (mission.checker.minimumIndependentJudges < 1 && mission.successCriteria.requiredEvidenceLanes.includes("taste")) {
    rejected.add("INDEPENDENT_JUDGE_REQUIRED_FOR_TASTE");
  }

  for (const [index, path] of mission.editableSurface.paths.entries()) {
    try {
      assertSafeRelativePath(path, `mission.editableSurface.paths[${index}]`);
    } catch {
      rejected.add("EDITABLE_PATH_UNSAFE");
    }
  }
  const changeOverlap = mission.editableSurface.allowedChanges.filter((item) => mission.editableSurface.forbiddenChanges.includes(item));
  if (changeOverlap.length > 0) rejected.add("CHANGE_CLASS_ALLOWED_AND_FORBIDDEN");
  const toolOverlap = mission.permissions.tools.allow.filter((tool) => mission.permissions.tools.deny.includes(tool));
  if (toolOverlap.length > 0) rejected.add("TOOL_ALLOWED_AND_DENIED");

  if (policy) {
    checkBudget(mission.budget, policy, rejected);
    if (impactRank(mission.stakes.impact) > impactRank(policy.maxImpact)) rejected.add("IMPACT_EXCEEDS_POLICY");
    if (policy.requiredEvidenceLanes.some((lane) => !mission.successCriteria.requiredEvidenceLanes.includes(lane))) {
      rejected.add("POLICY_EVIDENCE_LANE_MISSING");
    }
    for (const action of mission.actions) {
      if (!policy.allowedActions.includes(action)) rejected.add(`ACTION_NOT_ALLOWED:${action}`);
      if (!policy.autoActions.includes(action) && !policy.humanGatedActions.includes(action)) {
        rejected.add(`ACTION_POLICY_UNCLASSIFIED:${action}`);
      }
      if (policy.humanGatedActions.includes(action)) human.add(`HUMAN_GATE_REQUIRED:${action}`);
    }
    for (const tool of mission.permissions.tools.allow) {
      if (!policy.allowedTools.includes(tool)) rejected.add(`TOOL_NOT_ALLOWED:${tool}`);
      if (policy.deniedTools.includes(tool)) rejected.add(`TOOL_EXPLICITLY_DENIED:${tool}`);
    }
    for (const deniedTool of policy.deniedTools) {
      if (!mission.permissions.tools.deny.includes(deniedTool)) rejected.add(`POLICY_DENY_NOT_BOUND:${deniedTool}`);
    }
  }

  if (mission.permissions.destructiveActions) rejected.add("DESTRUCTIVE_ACTIONS_FORBIDDEN");
  const hasExternalAction = mission.actions.some((action) => EXTERNAL_ACTIONS.has(action));
  if (mission.permissions.externalWrites !== hasExternalAction) rejected.add("EXTERNAL_WRITE_ACTION_MISMATCH");
  if (mission.stakes.reversibility === "irreversible") {
    for (const action of mission.actions) human.add(`HUMAN_GATE_REQUIRED:${action}`);
  }

  const duplicateGateIds = mission.approvals
    .map((gate) => gate.gateId)
    .filter((gateId, index, all) => all.indexOf(gateId) !== index);
  if (duplicateGateIds.length > 0) rejected.add("DUPLICATE_HUMAN_GATE");
  for (const action of mission.actions.filter((item) => (
    policy?.humanGatedActions.includes(item) || mission.stakes.reversibility === "irreversible"
  ))) {
    const gateId = gateIdFor(missionHash, action);
    requiredGateIds.add(gateId);
    const matching = mission.approvals.find((gate) => gate.gateId === gateId);
    if (matching && gateValid(
      matching,
      gateId,
      action,
      missionHash,
      mission.producer.actorId,
      mission.checker.actorId,
      mission.target.id,
      context,
    )) {
      acceptedGateIds.add(gateId);
      human.delete(`HUMAN_GATE_REQUIRED:${action}`);
    } else if (matching) {
      rejected.add(`HUMAN_GATE_INVALID:${action}`);
    }
  }
  for (const gate of mission.approvals) {
    if (!requiredGateIds.has(gate.gateId)) rejected.add("UNBOUND_OR_REPLAYED_HUMAN_GATE");
  }

  const status = rejected.size > 0 ? "rejected" : human.size > 0 ? "requires-human" : "admitted";
  const targetProfileDigest = target ? sha256Canonical(target) : sha256Canonical(null);
  const policyDigest = policy ? sha256Canonical(policy) : sha256Canonical(null);
  return {
    schemaVersion: "1.0.0",
    engineId: EVOLUTION_ENGINE_ID,
    engineDigest: EVOLUTION_ENGINE_DIGEST,
    missionId: mission.missionId,
    missionDigest: missionHash,
    registryDigest: context.registryDigest,
    evaluatorPackDigest,
    targetProfileDigest,
    policyDigest,
    status,
    reasonCodes: sorted(status === "rejected" ? rejected : human),
    requiredGateIds: sorted(requiredGateIds),
    acceptedGateIds: sorted(acceptedGateIds),
    effectiveBudget: { ...mission.budget },
    dispatchable: status === "admitted",
  };
}

export function compileEvolutionPlan(missionValue: unknown, context: EvolutionContext): CompiledEvolutionPlan {
  assertMission(missionValue);
  const admission = admitMission(missionValue, context);
  const mission = missionValue;
  const target = context.targets.get(mission.target.id);
  if (!target) throw new Error("Cannot compile a plan for an unknown target");
  const planId = `plan-${sha256Canonical({
    missionDigest: admission.missionDigest,
    registryDigest: admission.registryDigest,
    evaluatorPackDigest: admission.evaluatorPackDigest,
    engineDigest: admission.engineDigest,
  }).slice(0, 32)}`;
  return {
    schemaVersion: "1.0.0",
    planId,
    mission,
    admission,
    frozen: {
      registryDigest: admission.registryDigest,
      targetProfileDigest: admission.targetProfileDigest,
      policyDigest: admission.policyDigest,
      evaluatorPackDigest: admission.evaluatorPackDigest,
      engineDigest: admission.engineDigest,
    },
    team: { ...target.team },
    stages: [
      { id: "baseline", actorId: target.team.checker, dependsOn: [], mutatesCandidate: false },
      { id: "propose", actorId: target.team.coordinator, dependsOn: ["baseline"], mutatesCandidate: false },
      { id: "mutate", actorId: target.team.maker, dependsOn: ["propose"], mutatesCandidate: true },
      { id: "measure", actorId: target.team.checker, dependsOn: ["mutate"], mutatesCandidate: false },
      { id: "check", actorId: target.team.sentinel, dependsOn: ["measure"], mutatesCandidate: false },
      { id: "decide", actorId: target.team.checker, dependsOn: ["check"], mutatesCandidate: false },
      { id: "ledger", actorId: target.team.steward, dependsOn: ["decide"], mutatesCandidate: false },
    ],
    rollback: {
      baselineImmutable: true,
      candidatePromotedInPlace: false,
      onFailure: "discard-candidate",
    },
  };
}
