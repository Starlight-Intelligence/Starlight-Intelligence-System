/**
 * What the Teammates demo answers. No model is called, no tool runs and nothing
 * is saved, so each step says what a connected teammate would do and none
 * reports a result. Replace this module when a real runner is connected.
 */
import { SIMULATION_NOTICE } from "../../../components/teammates/simulation";
import type { ApprovalRequest, ExecutionStep, ModelTier } from "@/components/teammates/types";

const MODEL_NAMES: Record<string, string> = {
  "claude-sonnet-5-5": "Claude Sonnet 5.5",
  "gemini-4-argon": "Gemini 4 Argon",
  "claude-opus-5-5": "Claude Opus 5.5",
  "gpt-6-1-sol": "GPT-6.1 Sol",
};

const TIER_MODELS: Record<ModelTier, string> = {
  light: "Gemini 4 Argon",
  standard: "Claude Sonnet 5.5",
  frontier: "Claude Opus 5.5",
};

export interface SimulatedRun {
  steps: ExecutionStep[];
  content: string;
  approvalRequest?: ApprovalRequest;
}

interface SimulateInput {
  teammate: { name: string; activeVaults: string[]; connectedTools: string[] };
  prompt: string;
  tier?: ModelTier;
  model?: string;
}

export function simulateRun({ teammate, prompt, tier = "standard", model }: SimulateInput): SimulatedRun {
  const now = Date.now();
  const modelName = (model && MODEL_NAMES[model]) || TIER_MODELS[tier] || TIER_MODELS.standard;
  const step = (id: string, tool: string, summary: string): ExecutionStep => ({
    id: `step-${id}-${now}`,
    tool,
    summary,
    durationMs: 0,
    status: "simulated",
  });
  const approval = (
    request: Pick<ApprovalRequest, "type" | "title" | "consequences">,
  ): ApprovalRequest => ({
    ...request,
    id: `gate-${now}`,
    description: prompt,
    details: { "Requested by": teammate.name, Model: `${modelName} (not called)` },
    status: "pending",
  });

  const opening = [
    step("route", "intent-router", `Would route this request to ${modelName}`),
    step("veil", "the-veil", "Would remove credentials and personal data from the prompt"),
  ];

  if (/pay|invoice|spend|buy|purchase|credit/i.test(prompt)) {
    return {
      steps: [...opening, step("gate", "governance-gate", "Would stop here: payments always need your approval")],
      content: `${SIMULATION_NOTICE} A connected teammate would stop here and wait for you to approve the payment.`,
      approvalRequest: approval({
        type: "FINANCIAL",
        title: "Approve a payment (demo)",
        consequences: "Nothing happens in this demo. With a connected account, this would move money.",
      }),
    };
  }

  if (/deploy|merge\s*to\s*main|release|publish/i.test(prompt)) {
    return {
      steps: [
        ...opening,
        step("test", "test-runner", "Would test the change on a separate machine"),
        step("review", "sentinel-audit", "Would review the diff and scan it for secrets"),
      ],
      content: `${SIMULATION_NOTICE} A connected teammate would test and review the change, then wait for you to approve the release.`,
      approvalRequest: approval({
        type: "GIT_MERGE",
        title: "Approve a release (demo)",
        consequences: "Nothing happens in this demo. With a connected repository, this would merge and deploy.",
      }),
    };
  }

  return {
    steps: [
      ...opening,
      step("run", teammate.connectedTools[0] ?? "starlight-memory", "Would carry out the task with its tools"),
      step("save", "starlight-memory", `Would save the outcome to these vaults: ${teammate.activeVaults.join(", ")}`),
    ],
    content: `${SIMULATION_NOTICE} The steps show how a connected teammate would handle this request.`,
  };
}
