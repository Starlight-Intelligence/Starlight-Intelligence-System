import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const SERVER_START_TIME = Date.now();

/**
 * Reports that this server answers, and for how long it has been up. No
 * teammate, vault or runner is connected, so there is no other status to give.
 * The page measures the round trip itself.
 */
export async function GET() {
  const now = Date.now();
  const tick = Math.floor(now / 1000);

  return NextResponse.json(
    {
      success: true,
      simulated: true,
      tick,
      status: "demo",
      pulse: "active",
      lastHeartbeat: new Date(now).toISOString(),
      pendingApprovalsCount: 0,
      activeWorkflowsCount: 0,
      activeWorkflows: [],
      telemetry: { tick, uptimeSeconds: Math.floor((now - SERVER_START_TIME) / 1000) },
      subsystems: {
        memoryVaults: "Not connected",
        sandboxRouter: "Turned off",
        governanceGate: "Not connected",
        sentinelWatcher: "Not connected",
      },
    },
    { headers: { "Cache-Control": "no-store, max-age=0", "X-Starlight-Autonomic-Tick": String(tick) } },
  );
}
