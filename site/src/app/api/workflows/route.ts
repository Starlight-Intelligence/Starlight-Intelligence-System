import { NextResponse } from "next/server";
import { randomUUID } from "node:crypto";
import { SIMULATION_NOTICE } from "../../../components/teammates/simulation";
import type { ExecutionStep } from "@/components/teammates/types";

export const dynamic = "force-dynamic";

export interface WorkflowDefinitionDto {
  id: string;
  name: string;
  category: "autonomous-development" | "code-intelligence" | "safety-governance";
  description: string;
  pipeline: string;
  stepCount: number;
  steps: Array<{
    id: string;
    name: string;
    agent: string;
    model: string;
    description: string;
  }>;
}

export const WORKFLOWS: WorkflowDefinitionDto[] = [
  {
    id: "product-sprint",
    name: "Autonomous Product Sprint",
    category: "autonomous-development",
    description:
      "End-to-end autonomous feature sprint: Search Manager (Gemini 4 Argon research) → Starlight Queen (Architecture & Refero UI specs) → Teammate Builder (Surgical code) → Isolated runner (tests) → GitHub Officer (Sentinel audit).",
    pipeline: "Search Manager → Starlight Queen → Teammate Builder → Test Runner → Sentinel",
    stepCount: 5,
    steps: [
      {
        id: "search-research",
        name: "Research & Benchmarking",
        agent: "search-manager",
        model: "Gemini 4 Argon",
        description: "Scans modern UI patterns, benchmark architectures, and competitive references.",
      },
      {
        id: "queen-architecture",
        name: "Architecture & Refero UI Specs",
        agent: "starlight-queen",
        model: "Claude Sonnet 5.5",
        description: "Synthesizes design tokens, component interfaces, and Refero layout patterns.",
      },
      {
        id: "builder-code",
        name: "Surgical Code Generation",
        agent: "teammate-builder",
        model: "Claude Opus 5.5",
        description: "Generates type-safe, minimal diff implementations honoring SIP invariants.",
      },
      {
        id: "sandbox-test",
        name: "Tests on an Isolated Runner",
        agent: "sandbox-router",
        model: "Test runner",
        description: "Runs unit and integration tests on a separate machine.",
      },
      {
        id: "sentinel-audit",
        name: "Sentinel Security & Attestation",
        agent: "github-officer",
        model: "Claude Sonnet 5.5",
        description: "Scans for leaked credentials, checks the approval gates, and records a SIP receipt.",
      },
    ],
  },
  {
    id: "autonomous-refactor",
    name: "Autonomous Codebase Refactor",
    category: "code-intelligence",
    description:
      "Automated codebase refactoring loop: Codebase file inspection → tests on an isolated runner → SAGE self-healing tsc gate → Operational vault ledger settlement.",
    pipeline: "AST Inspector → Test Runner → SAGE Healing → Operational Vault",
    stepCount: 4,
    steps: [
      {
        id: "inspect-files",
        name: "Codebase Inspection & Dependency Scan",
        agent: "github-officer",
        model: "Claude Sonnet 5.5",
        description: "Inspects target modules for type debt, dead exports, and anti-patterns.",
      },
      {
        id: "sandbox-validate",
        name: "Tests on an Isolated Runner",
        agent: "sandbox-router",
        model: "Test runner",
        description: "Tests proposed refactored modules against existing behavior and tests.",
      },
      {
        id: "sage-healing",
        name: "SAGE Self-Healing & Verification",
        agent: "starlight-queen",
        model: "Gemini 4 Argon",
        description: "Runs tsc compilation gate, tries to fix minor errors, and checks for regressions.",
      },
      {
        id: "vault-settlement",
        name: "Operational Vault Settlement",
        agent: "starlight-sage",
        model: "SIP Substrate",
        description: "Saves the reviewed diff and run record to operational.jsonl.",
      },
    ],
  },
  {
    id: "sentinel-audit",
    name: "Sentinel Security & Governance Audit",
    category: "safety-governance",
    description:
      "Comprehensive estate security audit: Worktree secret scanning → Non-waivable invariant governance gate → Cryptographic SIP attestation receipt.",
    pipeline: "The Veil → Governance Gate → SIP Attestation",
    stepCount: 3,
    steps: [
      {
        id: "secret-scan",
        name: "Worktree Secret & Credential Scan",
        agent: "the-veil",
        model: "Sanitization Gateway",
        description: "Deep regex audit for API keys, tokens, private keys, and credential leaks.",
      },
      {
        id: "governance-invariants",
        name: "Fail-Closed Invariant Verification",
        agent: "github-officer",
        model: "Claude Sonnet 5.5",
        description: "Verifies money fails closed, locks protected branches, and confirms authority boundaries.",
      },
      {
        id: "sip-attestation",
        name: "SIP Cryptographic Attestation",
        agent: "starlight-sentinel",
        model: "Attestation Engine",
        description: "Generates signed receipt and tags the commit with Built on SIP verification.",
      },
    ],
  },
];

export async function GET() {
  return NextResponse.json({
    success: true,
    simulated: true,
    workflows: WORKFLOWS,
    count: WORKFLOWS.length,
    timestamp: new Date().toISOString(),
  });
}

/** Demo only: lists the steps this workflow is designed to take. It runs none of them. */
export async function POST(req: Request) {
  const { workflowId = "product-sprint" } = await req.json().catch(() => ({}));
  const workflow = WORKFLOWS.find((w) => w.id === workflowId);
  if (!workflow) {
    return NextResponse.json(
      {
        success: false,
        error: `Workflow with id "${workflowId}" not found. Available: ${WORKFLOWS.map((w) => w.id).join(", ")}`,
      },
      { status: 404 },
    );
  }

  const runId = `wf-demo-${randomUUID()}`;
  const executionTree: ExecutionStep[] = workflow.steps.map((step) => ({
    id: `${step.id}-${runId}`,
    summary: step.name,
    durationMs: 0,
    status: "simulated",
    tool: step.agent,
    output: `Planned: ${step.description}\nPlanned model or tool: ${step.model}`,
  }));

  return NextResponse.json({
    success: true,
    simulated: true,
    runId,
    workflow,
    status: "simulated",
    stepsCount: executionTree.length,
    executionTree,
    summary: `${SIMULATION_NOTICE} These are the ${executionTree.length} steps "${workflow.name}" is designed to take.`,
    timestamp: new Date().toISOString(),
  });
}
