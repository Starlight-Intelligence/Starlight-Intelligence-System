import { createHash, createPublicKey, verify as verifySignature } from "node:crypto";
import { readFileSync, statSync } from "node:fs";
import { assertExperimentResult } from "./contracts.js";
import {
  assertExistingPathInside,
  canonicalJson,
  compareAscii,
  sha256Canonical,
} from "./canonical-json.js";
import { compileEvolutionPlan } from "./admission.js";
import { EVOLUTION_ENGINE_DIGEST } from "./integrity.js";
import {
  assertTrustedEvolutionContext,
  getPack,
  trustedNowMs,
  type EvolutionContext,
} from "./registry.js";
import type {
  CompiledEvolutionPlan,
  EvidenceReference,
  EvaluationDecision,
  ExperimentResult,
  PromotionProposal,
} from "./types.js";

function sorted(values: Iterable<string>): string[] {
  return [...values].sort(compareAscii);
}

export function experimentResultSigningPayload(resultValue: ExperimentResult): string {
  assertExperimentResult(resultValue);
  const { signature: _signature, ...attestation } = resultValue.checkerAttestation;
  return canonicalJson({ ...resultValue, checkerAttestation: attestation });
}

function checkerAttestationValid(
  result: ExperimentResult,
  pack: ReturnType<typeof getPack>["pack"],
  nowMs: number,
): boolean {
  const key = pack.attestationKeys.find(
    (candidate) => candidate.keyId === result.checkerAttestation.keyId,
  );
  if (
    !key ||
    key.status !== "active" ||
    key.algorithm !== result.checkerAttestation.algorithm ||
    nowMs < Date.parse(key.validFrom) ||
    nowMs > Date.parse(key.validUntil) ||
    Date.parse(result.observedAt) < Date.parse(key.validFrom) ||
    Date.parse(result.evaluatedAt) > Date.parse(key.validUntil)
  ) {
    return false;
  }
  try {
    const publicKey = createPublicKey({
      key: Buffer.from(key.publicKeySpkiBase64, "base64"),
      format: "der",
      type: "spki",
    });
    return verifySignature(
      null,
      Buffer.from(experimentResultSigningPayload(result), "utf8"),
      publicKey,
      Buffer.from(result.checkerAttestation.signature, "base64url"),
    );
  } catch {
    return false;
  }
}

function sha256File(path: string): string {
  return createHash("sha256").update(readFileSync(path)).digest("hex");
}

function verifyReference(
  root: string,
  reference: EvidenceReference,
  seen: Map<string, string>,
  reason: string,
  failures: Set<string>,
): number {
  try {
    const resolved = assertExistingPathInside(root, reference.path);
    const priorDigest = seen.get(resolved);
    if (priorDigest && priorDigest !== reference.sha256) {
      failures.add(`EVIDENCE_REFERENCE_DIGEST_CONFLICT:${reason}`);
      return 0;
    }
    const stats = statSync(resolved);
    if (!stats.isFile()) {
      failures.add(`EVIDENCE_REFERENCE_NOT_FILE:${reason}`);
      return 0;
    }
    if (sha256File(resolved) !== reference.sha256) {
      failures.add(`EVIDENCE_DIGEST_MISMATCH:${reason}`);
      return 0;
    }
    seen.set(resolved, reference.sha256);
    return stats.size;
  } catch {
    failures.add(`EVIDENCE_UNAVAILABLE_OR_UNSAFE:${reason}`);
    return 0;
  }
}

function budgetReasons(plan: CompiledEvolutionPlan, result: ExperimentResult): string[] {
  const used = result.budgetUsed;
  const budget = plan.admission.effectiveBudget;
  const reasons: string[] = [];
  if (used.candidates > budget.maxCandidates) reasons.push("BUDGET_EXHAUSTED:maxCandidates");
  if (used.checkerRuns > budget.maxCheckerRuns) reasons.push("BUDGET_EXHAUSTED:maxCheckerRuns");
  if (used.toolCalls > budget.maxToolCalls) reasons.push("BUDGET_EXHAUSTED:maxToolCalls");
  if (used.durationMs > budget.maxDurationMs) reasons.push("BUDGET_EXHAUSTED:maxDurationMs");
  if (used.artifactBytes > budget.maxArtifactBytes) reasons.push("BUDGET_EXHAUSTED:maxArtifactBytes");
  if (used.costUsdMicros > budget.maxCostUsdMicros) reasons.push("BUDGET_EXHAUSTED:maxCostUsdMicros");
  if (used.peakParallelWorkers > budget.maxParallelWorkers) reasons.push("BUDGET_EXHAUSTED:maxParallelWorkers");
  return reasons;
}

export function evaluateExperiment(
  planValue: CompiledEvolutionPlan,
  resultValue: unknown,
  context: EvolutionContext,
  evidenceRoot: string,
): EvaluationDecision {
  assertTrustedEvolutionContext(context);
  assertExperimentResult(resultValue);
  const result = resultValue;
  const nowMs = trustedNowMs(context);
  const expectedPlan = compileEvolutionPlan(planValue.mission, context);
  if (sha256Canonical(expectedPlan) !== sha256Canonical(planValue)) {
    throw new Error("Compiled evolution plan is not the deterministic plan for its mission");
  }

  const loaded = getPack(context, planValue.mission.evaluator.packId, planValue.mission.evaluator.version);
  const bindingFailures = new Set<string>();
  const evaluationFailures = new Set<string>();
  if (result.planId !== planValue.planId) bindingFailures.add("PLAN_ID_MISMATCH");
  if (result.missionDigest !== planValue.admission.missionDigest) bindingFailures.add("MISSION_DIGEST_MISMATCH");
  if (result.evaluatorPackDigest !== loaded.digest) bindingFailures.add("EVALUATOR_PACK_DIGEST_MISMATCH");
  if (result.engineDigest !== EVOLUTION_ENGINE_DIGEST) bindingFailures.add("ENGINE_IMPLEMENTATION_DIGEST_MISMATCH");
  if (result.engineDigest !== planValue.frozen.engineDigest) bindingFailures.add("RESULT_ENGINE_PLAN_DIGEST_MISMATCH");
  if (result.producerActorId !== planValue.mission.producer.actorId) bindingFailures.add("PRODUCER_ACTOR_MISMATCH");
  if (result.producerRunId !== planValue.mission.producer.runId) bindingFailures.add("PRODUCER_RUN_MISMATCH");
  if (result.checkerActorId !== planValue.mission.checker.actorId) bindingFailures.add("CHECKER_ACTOR_MISMATCH");
  if (result.checkerRunId !== planValue.mission.checker.runId) bindingFailures.add("CHECKER_RUN_MISMATCH");
  if (result.checkerSourceDigest !== loaded.pack.checkerSourceDigest) bindingFailures.add("CHECKER_SOURCE_DIGEST_MISMATCH");
  if (!checkerAttestationValid(result, loaded.pack, nowMs)) bindingFailures.add("CHECKER_ATTESTATION_INVALID");
  if (result.producerActorId === result.checkerActorId) bindingFailures.add("MAKER_CHECKER_ACTOR_COLLISION");
  if (result.producerRunId === result.checkerRunId) bindingFailures.add("MAKER_CHECKER_RUN_COLLISION");
  if (result.independentJudgeIds.length < planValue.mission.checker.minimumIndependentJudges) {
    bindingFailures.add("INDEPENDENT_JUDGE_COUNT_TOO_LOW");
  }
  if (result.independentJudgeIds.includes(result.producerActorId)) {
    bindingFailures.add("PRODUCER_LISTED_AS_INDEPENDENT_JUDGE");
  }
  if (result.independentJudgeIds.includes(result.checkerActorId)) {
    bindingFailures.add("CHECKER_LISTED_AS_INDEPENDENT_JUDGE");
  }
  const expectedEvidenceLanes = planValue.mission.successCriteria.requiredEvidenceLanes
    .slice()
    .sort(compareAscii);
  const observedEvidenceLanes = result.evidenceByLane
    .map((evidence) => evidence.lane)
    .sort(compareAscii);
  if (observedEvidenceLanes.join("\n") !== expectedEvidenceLanes.join("\n")) {
    bindingFailures.add("RESULT_EVIDENCE_LANE_SET_MISMATCH");
  }
  if (result.trialCount < loaded.pack.minimumTrials) evaluationFailures.add("TRIAL_COUNT_TOO_LOW");
  if (result.trialCount > planValue.admission.effectiveBudget.maxCandidates) evaluationFailures.add("TRIAL_COUNT_EXCEEDS_CANDIDATE_BUDGET");
  if (result.trialCount > result.budgetUsed.checkerRuns) {
    evaluationFailures.add("TRIAL_COUNT_EXCEEDS_RECORDED_CHECKER_RUNS");
  }

  const observedMs = Date.parse(result.observedAt);
  const evaluatedMs = Date.parse(result.evaluatedAt);
  if (evaluatedMs < observedMs) bindingFailures.add("EVIDENCE_TIME_REVERSED");
  if (evaluatedMs > nowMs + 5 * 60 * 1000) bindingFailures.add("EVIDENCE_FROM_FUTURE");
  if (evaluatedMs - observedMs > loaded.pack.maxEvidenceAgeHours * 60 * 60 * 1000) {
    bindingFailures.add("EVIDENCE_STALE");
  }
  if (nowMs - evaluatedMs > loaded.pack.maxEvidenceAgeHours * 60 * 60 * 1000) {
    bindingFailures.add("EVIDENCE_STALE");
  }
  for (const reason of budgetReasons(planValue, result)) evaluationFailures.add(reason);
  const verifiedReferences = new Map<string, string>();
  let candidateArtifactBytes = 0;
  for (const artifact of result.candidateArtifacts) {
    candidateArtifactBytes += verifyReference(
      evidenceRoot,
      artifact,
      verifiedReferences,
      "candidate-artifact",
      bindingFailures,
    );
  }
  if (candidateArtifactBytes !== result.budgetUsed.artifactBytes) {
    bindingFailures.add("ARTIFACT_BYTES_MISMATCH");
  }
  for (const metric of result.metrics) {
    for (const evidenceRef of metric.evidenceRefs) {
      verifyReference(
        evidenceRoot,
        evidenceRef,
        verifiedReferences,
        `metric-${metric.id}`,
        bindingFailures,
      );
    }
  }
  for (const evidence of result.evidenceByLane) {
    for (const evidenceRef of evidence.evidenceRefs) {
      verifyReference(
        evidenceRoot,
        evidenceRef,
        verifiedReferences,
        `lane-${evidence.lane}`,
        bindingFailures,
      );
    }
  }

  const resultsById = new Map(result.metrics.map((metric) => [metric.id, metric]));
  const expectedIds = loaded.pack.metrics.map((metric) => metric.id).sort(compareAscii);
  if (result.metrics.map((metric) => metric.id).sort(compareAscii).join("\n") !== expectedIds.join("\n")) {
    bindingFailures.add("RESULT_METRIC_SET_MISMATCH");
  }

  let scoreDeltaMillionths = 0;
  const metricDeltas = loaded.pack.metrics.map((metric) => {
    const observed = resultsById.get(metric.id);
    if (!observed) {
      return {
        id: metric.id,
        directionalDeltaMillionths: -1_000_000,
        hardGatePassed: false,
        regressionPassed: false,
      };
    }
    const directionalDeltaMillionths = metric.direction === "maximize"
      ? observed.candidateMillionths - observed.baselineMillionths
      : observed.baselineMillionths - observed.candidateMillionths;
    const boundaryPassed = metric.direction === "maximize"
      ? observed.candidateMillionths >= metric.boundaryMillionths
      : observed.candidateMillionths <= metric.boundaryMillionths;
    const hardGatePassed = !metric.hardGate || boundaryPassed;
    const regressionPassed = directionalDeltaMillionths >= -metric.maxRegressionMillionths;
    scoreDeltaMillionths += Math.trunc(directionalDeltaMillionths * metric.weightBasisPoints / 10_000);
    if (!hardGatePassed) evaluationFailures.add(`HARD_GATE_FAILED:${metric.id}`);
    if (
      planValue.mission.successCriteria.nonRegressionMetricIds.includes(metric.id) &&
      !regressionPassed
    ) {
      evaluationFailures.add(`NON_REGRESSION_FAILED:${metric.id}`);
    }
    return { id: metric.id, directionalDeltaMillionths, hardGatePassed, regressionPassed };
  });
  if (scoreDeltaMillionths < loaded.pack.minimumScoreDeltaMillionths) {
    evaluationFailures.add("MINIMUM_SCORE_DELTA_NOT_MET");
  }

  let verdict: EvaluationDecision["verdict"];
  const reasons = new Set<string>();
  if (bindingFailures.size > 0 || planValue.admission.status === "rejected") {
    verdict = "blocked";
    bindingFailures.forEach((reason) => reasons.add(reason));
    if (planValue.admission.status === "rejected") reasons.add("PLAN_ADMISSION_REJECTED");
  } else if (evaluationFailures.size > 0) {
    verdict = "discard";
    evaluationFailures.forEach((reason) => reasons.add(reason));
  } else if (planValue.admission.status === "requires-human") {
    verdict = "requires-human";
    planValue.admission.reasonCodes.forEach((reason) => reasons.add(reason));
  } else {
    verdict = "keep";
  }

  const resultDigest = sha256Canonical(result);
  const decisionId = `decision-${sha256Canonical({
    planId: planValue.planId,
    resultDigest,
    evaluatorPackDigest: loaded.digest,
    verdict,
    reasons: sorted(reasons),
  }).slice(0, 32)}`;
  return {
    schemaVersion: "1.0.0",
    decisionId,
    experimentId: result.experimentId,
    planId: planValue.planId,
    missionDigest: planValue.admission.missionDigest,
    evaluatorPackDigest: loaded.digest,
    verdict,
    reasonCodes: sorted(reasons),
    scoreDeltaMillionths,
    metricDeltas,
    promotionEligible: verdict === "keep" && planValue.admission.dispatchable,
    apply: false,
  };
}

export function proposePromotion(
  plan: CompiledEvolutionPlan,
  result: unknown,
  context: EvolutionContext,
  evidenceRoot: string,
): PromotionProposal {
  const decision = evaluateExperiment(plan, result, context, evidenceRoot);
  assertExperimentResult(result);
  const eligible = decision.verdict === "keep" && decision.promotionEligible;
  const reasonCodes = eligible
    ? []
    : sorted(new Set(["DECISION_NOT_PROMOTION_ELIGIBLE", ...decision.reasonCodes]));
  return {
    schemaVersion: "1.0.0",
    proposalId: `promotion-${sha256Canonical({ decisionId: decision.decisionId, artifacts: result.candidateArtifacts }).slice(0, 32)}`,
    decisionId: decision.decisionId,
    experimentId: decision.experimentId,
    planId: decision.planId,
    status: eligible ? "proposed" : "blocked",
    reasonCodes,
    candidateArtifacts: result.candidateArtifacts.map((artifact) => ({ ...artifact })),
    rollback: {
      baselineImmutable: true,
      onRegression: "discard-candidate",
    },
    apply: false,
  };
}
