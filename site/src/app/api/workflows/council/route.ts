import { NextResponse } from "next/server";
import { SIMULATION_NOTICE } from "../../../../components/teammates/simulation";

export const dynamic = "force-dynamic";

export interface CouncilModelViewpointDto {
  provider: "anthropic" | "google" | "openai";
  model: string;
  modelDisplayName: string;
  role: string;
  content: string;
}

const MEMBERS: Omit<CouncilModelViewpointDto, "content">[] = [
  {
    provider: "anthropic",
    model: "claude-sonnet-5-5",
    modelDisplayName: "Claude Sonnet 5.5",
    role: "Architecture and invariants",
  },
  {
    provider: "google",
    model: "gemini-4-argon",
    modelDisplayName: "Gemini 4 Argon",
    role: "Research and context",
  },
  {
    provider: "openai",
    model: "gpt-6-1-sol",
    modelDisplayName: "GPT-6.1 Sol",
    role: "Tools and error recovery",
  },
];

/**
 * Demo only: shows who would sit on the council. No model is called, so no
 * answer, agreement or score may appear under a model's name.
 */
export async function POST(req: Request) {
  const { prompt = "", stream = false } = await req.json().catch(() => ({}));

  const result = {
    success: true,
    simulated: true,
    prompt: String(prompt).trim(),
    timestamp: new Date().toISOString(),
    viewpoints: MEMBERS.map((member): CouncilModelViewpointDto => ({
      ...member,
      content: `${member.modelDisplayName} was not asked. Its answer would appear here once the council is connected.`,
    })),
    summary: `${SIMULATION_NOTICE} A connected council would put your question to each model and compare the answers.`,
  };

  if (stream || req.headers.get("accept")?.includes("text/event-stream")) {
    const event = (name: string, data: object) =>
      `event: ${name}\ndata: ${JSON.stringify({ ...data, simulated: true })}\n\n`;
    const body = [
      event("start", { prompt: result.prompt, timestamp: result.timestamp }),
      ...result.viewpoints.map((viewpoint) => event("viewpoint_complete", viewpoint)),
      event("done", { success: true, summary: result.summary }),
    ].join("");
    return new Response(body, {
      headers: { "Content-Type": "text/event-stream", "Cache-Control": "no-cache, no-transform" },
    });
  }

  return NextResponse.json(result);
}
