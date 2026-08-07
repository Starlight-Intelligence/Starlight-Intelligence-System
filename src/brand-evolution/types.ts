export type TargetType = "brand" | "foundation";
export type TargetStatus = "active" | "incubator";
export type Impact = "low" | "medium" | "high" | "critical";
export type Reversibility = "reversible" | "costly" | "irreversible";
export type AdmissionStatus = "admitted" | "rejected" | "requires-human";
export type EvaluationVerdict = "keep" | "discard" | "blocked" | "requires-human";

export type EvolutionAction =
  | "read-local"
  | "write-workspace"
  | "run-tests"
  | "web-research"
  | "generate-draft"
  | "generate-media-draft"
  | "external-send"
  | "publish"
  | "schedule"
  | "deploy-preview"
  | "deploy-production"
  | "spend"
  | "checkout-change"
  | "customer-data-write"
  | "credential-change"
  | "legal-commitment"
  | "financial-transaction";

export type EvidenceLane =
  | "static"
  | "behavioral"
  | "factual"
  | "artifact"
  | "taste"
  | "security"
  | "economic"
  | "drift";

export interface EvolutionBudget {
  maxCandidates: number;
  maxCheckerRuns: number;
  maxToolCalls: number;
  maxDurationMs: number;
  maxArtifactBytes: number;
  maxCostUsdMicros: number;
  maxParallelWorkers: number;
}

export interface EvolutionPolicy {
  id: string;
  allowedActions: EvolutionAction[];
  autoActions: EvolutionAction[];
  humanGatedActions: EvolutionAction[];
  allowedTools: string[];
  deniedTools: string[];
  maxImpact: Impact;
  budget: EvolutionBudget;
  requiredEvidenceLanes: EvidenceLane[];
}

export interface EvolutionTeam {
  coordinator: string;
  maker: string;
  checker: string;
  sentinel: string;
  steward: string;
}

export interface EvolutionTargetProfile {
  id: string;
  name: string;
  targetType: TargetType;
  status: TargetStatus;
  primaryRepos: string[];
  sourceRefs: string[];
  voice: string;
  guardrails: string[];
  team: EvolutionTeam;
  policyId: string;
  evaluatorPackId: string;
}

export interface SigningKeyMetadata {
  keyId: string;
  algorithm: "ed25519";
  publicKeySpkiBase64: string;
  status: "active" | "revoked";
  validFrom: string;
  validUntil: string;
}

export interface HumanApprovalKey extends SigningKeyMetadata {
  approverId: string;
  allowedTargetIds: string[];
  allowedActions: EvolutionAction[];
}

export interface EvaluatorAttestationKey extends SigningKeyMetadata {}

export interface RegistryAuthority {
  state: "estate-contract-authoritative" | "ratification-required";
  basis: string;
  upstreamSource: string;
  upstreamState: "available" | "missing";
  approvalKeys: HumanApprovalKey[];
}

export interface EvolutionRegistrySnapshot {
  schemaVersion: "1.0.0";
  registryId: string;
  registryVersion: string;
  authority: RegistryAuthority;
  sourceRefs: string[];
  evaluatorPackVersions: Record<string, string>;
  targets: EvolutionTargetProfile[];
  policies: EvolutionPolicy[];
}

export interface RegistryLock {
  schemaVersion: "1.0.0";
  registryId: string;
  registryVersion: string;
  algorithm: "sha256-canonical-json-v1";
  sha256: string;
}

export interface EvaluatorMetric {
  id: string;
  direction: "maximize" | "minimize";
  weightBasisPoints: number;
  boundaryMillionths: number;
  maxRegressionMillionths: number;
  hardGate: boolean;
}

export interface EvaluatorPack {
  schemaVersion: "1.0.0";
  packId: string;
  version: string;
  checkerId: string;
  checkerSourceDigest: string;
  description: string;
  minimumTrials: number;
  minimumScoreDeltaMillionths: number;
  maxEvidenceAgeHours: number;
  antiGoodhart: string;
  requiredEvidenceLanes: EvidenceLane[];
  attestationKeys: EvaluatorAttestationKey[];
  metrics: EvaluatorMetric[];
}

export interface EvaluatorPackLock {
  schemaVersion: "1.0.0";
  packId: string;
  version: string;
  algorithm: "sha256-canonical-json-v1";
  sha256: string;
}

export interface HumanGateDecision {
  schemaVersion: "1.0.0";
  gateId: string;
  missionDigest: string;
  action: EvolutionAction;
  approverId: string;
  decision: "approved" | "denied";
  decidedAt: string;
  expiresAt: string;
  approvalKeyId: string;
  signatureAlgorithm: "ed25519";
  signature: string;
}

export interface BrandEvolutionMission {
  schemaVersion: "1.0.0";
  missionId: string;
  clock: string;
  seed: number;
  registry: {
    id: string;
    version: string;
    digest: string;
  };
  target: {
    type: TargetType;
    id: string;
  };
  hypothesis: {
    baseline: string;
    intervention: string;
    expectedOutcome: string;
  };
  editableSurface: {
    repo: string;
    paths: string[];
    allowedChanges: string[];
    forbiddenChanges: string[];
  };
  evaluator: {
    packId: string;
    version: string;
    digest: string;
  };
  producer: {
    actorId: string;
    runId: string;
  };
  checker: {
    actorId: string;
    runId: string;
    minimumIndependentJudges: number;
  };
  stakes: {
    impact: Impact;
    reversibility: Reversibility;
    rationale: string;
  };
  actions: EvolutionAction[];
  permissions: {
    tools: {
      allow: string[];
      deny: string[];
    };
    externalWrites: boolean;
    destructiveActions: boolean;
  };
  budget: EvolutionBudget;
  successCriteria: {
    metricIds: string[];
    nonRegressionMetricIds: string[];
    requiredEvidenceLanes: EvidenceLane[];
  };
  approvals: HumanGateDecision[];
}

export interface AdmissionDecision {
  schemaVersion: "1.0.0";
  engineId: string;
  engineDigest: string;
  missionId: string;
  missionDigest: string;
  registryDigest: string;
  evaluatorPackDigest: string;
  targetProfileDigest: string;
  policyDigest: string;
  status: AdmissionStatus;
  reasonCodes: string[];
  requiredGateIds: string[];
  acceptedGateIds: string[];
  effectiveBudget: EvolutionBudget;
  dispatchable: boolean;
}

export interface CompiledEvolutionPlan {
  schemaVersion: "1.0.0";
  planId: string;
  mission: BrandEvolutionMission;
  admission: AdmissionDecision;
  frozen: {
    registryDigest: string;
    targetProfileDigest: string;
    policyDigest: string;
    evaluatorPackDigest: string;
    engineDigest: string;
  };
  team: EvolutionTeam;
  stages: Array<{
    id: "baseline" | "propose" | "mutate" | "measure" | "check" | "decide" | "ledger";
    actorId: string;
    dependsOn: string[];
    mutatesCandidate: boolean;
  }>;
  rollback: {
    baselineImmutable: true;
    candidatePromotedInPlace: false;
    onFailure: "discard-candidate";
  };
}

export interface ExperimentMetricResult {
  id: string;
  baselineMillionths: number;
  candidateMillionths: number;
  evidenceRefs: EvidenceReference[];
}

export interface EvidenceReference {
  path: string;
  sha256: string;
}

export interface ExperimentResult {
  schemaVersion: "1.0.0";
  experimentId: string;
  planId: string;
  missionDigest: string;
  evaluatorPackDigest: string;
  engineDigest: string;
  observedAt: string;
  evaluatedAt: string;
  producerActorId: string;
  producerRunId: string;
  checkerActorId: string;
  checkerRunId: string;
  checkerSourceDigest: string;
  checkerAttestation: {
    keyId: string;
    algorithm: "ed25519";
    signature: string;
  };
  evidenceByLane: Array<{
    lane: EvidenceLane;
    evidenceRefs: EvidenceReference[];
  }>;
  independentJudgeIds: string[];
  trialCount: number;
  budgetUsed: {
    candidates: number;
    checkerRuns: number;
    toolCalls: number;
    durationMs: number;
    artifactBytes: number;
    costUsdMicros: number;
    peakParallelWorkers: number;
  };
  metrics: ExperimentMetricResult[];
  candidateArtifacts: EvidenceReference[];
}

export interface EvaluationDecision {
  schemaVersion: "1.0.0";
  decisionId: string;
  experimentId: string;
  planId: string;
  missionDigest: string;
  evaluatorPackDigest: string;
  verdict: EvaluationVerdict;
  reasonCodes: string[];
  scoreDeltaMillionths: number;
  metricDeltas: Array<{
    id: string;
    directionalDeltaMillionths: number;
    hardGatePassed: boolean;
    regressionPassed: boolean;
  }>;
  promotionEligible: boolean;
  apply: false;
}

export interface PromotionProposal {
  schemaVersion: "1.0.0";
  proposalId: string;
  decisionId: string;
  experimentId: string;
  planId: string;
  status: "proposed" | "blocked";
  reasonCodes: string[];
  candidateArtifacts: Array<{ path: string; sha256: string }>;
  rollback: {
    baselineImmutable: true;
    onRegression: "discard-candidate";
  };
  apply: false;
}

export type EvolutionEventType =
  | "admission-requested"
  | "admission-decided"
  | "candidate-produced"
  | "budget-consumed"
  | "check-completed"
  | "gate-decided"
  | "experiment-closed";

interface EvolutionLedgerEventCommon {
  experimentId: string;
  sequence: number;
  clock: string;
  actorId: string;
  missionDigest: string;
  registryDigest: string;
  evaluatorPackDigest: string;
  engineDigest: string;
}

export type EvolutionLedgerEventInput = EvolutionLedgerEventCommon & (
  | {
      eventType: "admission-requested";
      payload: { missionId: string; team: EvolutionTeam };
    }
  | {
      eventType: "admission-decided";
      payload: {
        status: AdmissionStatus;
        dispatchable: boolean;
        reasonCodes: string[];
        admissionDigest: string;
      };
    }
  | {
      eventType: "candidate-produced";
      payload: { candidateId: string; artifactDigests: string[] };
    }
  | {
      eventType: "budget-consumed";
      payload: {
        candidates: number;
        checkerRuns: number;
        toolCalls: number;
        durationMs: number;
        artifactBytes: number;
        costUsdMicros: number;
        peakParallelWorkers: number;
      };
    }
  | {
      eventType: "check-completed";
      payload: {
        decisionId: string;
        verdict: "keep" | "discard" | "blocked" | "requires-human";
        resultDigest: string;
      };
    }
  | {
      eventType: "gate-decided";
      payload: {
        gateId: string;
        decision: "approved" | "denied";
        gateDigest: string;
      };
    }
  | {
      eventType: "experiment-closed";
      payload: {
        outcome: "kept" | "discarded" | "blocked" | "requires-human";
        decisionId: string | null;
      };
    }
);

export type EvolutionLedgerEvent = EvolutionLedgerEventInput & {
  previousReceiptHash: string | null;
  payloadHash: string;
  receiptHash: string;
};
