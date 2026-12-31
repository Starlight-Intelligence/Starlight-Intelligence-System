import { NextResponse } from "next/server";
import { simulateRun } from "./simulate";

export interface TeammateDto {
  id: string;
  name: string;
  role: string;
  domain: string;
  voice: string;
  status: "idle" | "running" | "waiting_approval";
  unreadCount: number;
  lastActive: string;
  defaultTier: "light" | "standard" | "frontier";
  activeModels: string[];
  connectedTools: string[];
  activeVaults: string[];
}

export const TEAMMATES: TeammateDto[] = [
  {
    id: "starlight-queen",
    name: "Starlight Queen",
    role: "Autonomous Ecosystem Operator & CIO",
    domain: "orchestration",
    voice: "queen",
    status: "idle",
    unreadCount: 0,
    lastActive: "Just now",
    defaultTier: "standard",
    activeModels: ["claude-sonnet-5-5", "claude-opus-5-5", "gemini-4-argon", "gpt-6-1-sol"],
    connectedTools: ["starlight-memory", "github", "vercel", "refero", "browseros-neo"],
    activeVaults: ["operational", "wisdom", "strategic", "technical"],
  },
  {
    id: "search-manager",
    name: "Search Manager",
    role: "Market & AI Lab Intelligence Analyst",
    domain: "intelligence",
    voice: "architect",
    status: "idle",
    unreadCount: 0,
    lastActive: "10m ago",
    defaultTier: "light",
    activeModels: ["gemini-4-argon", "gpt-6-1-sol", "glm-5-3"],
    connectedTools: ["perplexity-api", "browseros-neo", "starlight-memory"],
    activeVaults: ["strategic", "wisdom"],
  },
  {
    id: "github-officer",
    name: "GitHub Officer",
    role: "Code Quality, CI/CD & Sentinel Guardian",
    domain: "safety",
    voice: "sentinel",
    status: "idle",
    unreadCount: 0,
    lastActive: "Active now",
    defaultTier: "standard",
    activeModels: ["claude-sonnet-5-5", "gpt-6-1-sol"],
    connectedTools: ["github", "starlight-memory", "sentinel-audit"],
    activeVaults: ["technical", "operational"],
  },
  {
    id: "community-lead",
    name: "Community Lead",
    role: "Member Engagement & Signal Synthesizer",
    domain: "relational",
    voice: "weaver",
    status: "idle",
    unreadCount: 0,
    lastActive: "1h ago",
    defaultTier: "light",
    activeModels: ["gemini-4-argon", "glm-5-3"],
    connectedTools: ["discord", "starlight-memory"],
    activeVaults: ["creative", "wisdom"],
  },
  {
    id: "teammate-builder",
    name: "Teammate Builder",
    role: "Swarm Node & Skill Compiler Studio",
    domain: "foundry",
    voice: "architect",
    status: "idle",
    unreadCount: 0,
    lastActive: "Yesterday",
    defaultTier: "frontier",
    activeModels: ["claude-opus-5-5", "gpt-6-astra", "claude-sonnet-5-5"],
    connectedTools: ["foundry-compiler", "starlight-memory"],
    activeVaults: ["technical", "wisdom"],
  },
];

export async function GET() {
  return NextResponse.json({
    simulated: true,
    teammates: TEAMMATES,
    count: TEAMMATES.length,
    substrate: "SIP v8.3",
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: Request) {
  try {
    const { teammateId, prompt = "", tier, model } = await req.json();
    const teammate = TEAMMATES.find((t) => t.id === teammateId) ?? TEAMMATES[0];
    const run = simulateRun({ teammate, prompt: String(prompt), tier, model });

    return NextResponse.json({
      success: true,
      simulated: true,
      message: {
        id: `msg-${Date.now()}`,
        sender: "teammate",
        content: run.content,
        timestamp: "Just now",
        executionTree: run.steps,
        approvalRequest: run.approvalRequest,
      },
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 400 });
  }
}
