import { TEAMMATES } from "../route";
import { simulateRun } from "../simulate";
import type { ExecutionStep, ModelTier, StreamChunk } from "@/components/teammates/types";

export const dynamic = "force-dynamic";

/** Time between steps, so the page shows them arriving one at a time. */
const STEP_DELAY_MS = 150;

export async function POST(req: Request) {
  const {
    teammateId,
    prompt = "",
    tier,
    model,
  }: { teammateId?: string; prompt?: string; tier?: ModelTier; model?: string } = await req
    .json()
    .catch(() => ({}));

  const teammate = TEAMMATES.find((t) => t.id === teammateId) ?? TEAMMATES[0];
  const run = simulateRun({ teammate, prompt: String(prompt), tier, model });
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (chunk: StreamChunk) =>
        controller.enqueue(encoder.encode(`data: ${JSON.stringify({ ...chunk, simulated: true })}\n\n`));
      const pause = () => new Promise((resolve) => setTimeout(resolve, STEP_DELAY_MS));

      try {
        send({ type: "status", status: "running" });
        for (const step of run.steps) {
          const running: ExecutionStep = { ...step, status: "running" };
          send({ type: "step", step: running });
          await pause();
          send({ type: "step_update", step });
        }

        const status = run.approvalRequest ? "waiting_approval" : "idle";
        if (run.approvalRequest) send({ type: "approval", status, approvalRequest: run.approvalRequest });
        else send({ type: "message_chunk", contentChunk: run.content });

        send({
          type: "done",
          status,
          message: {
            id: `msg-${Date.now()}`,
            sender: "teammate",
            content: run.content,
            timestamp: "Just now",
            executionTree: run.steps,
            approvalRequest: run.approvalRequest,
          },
        });
        controller.close();
      } catch {
        // The reader went away; there is nobody left to tell.
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
