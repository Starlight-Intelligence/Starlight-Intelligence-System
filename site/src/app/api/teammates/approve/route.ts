import { NextResponse } from "next/server";
import { SIMULATION_NOTICE } from "../../../../components/teammates/simulation";

/** Demo only: echoes the decision. It is not recorded and triggers nothing. */
export async function POST(req: Request) {
  try {
    const { requestId, action } = await req.json(); // action: 'approve' | 'reject'

    return NextResponse.json({
      success: true,
      simulated: true,
      requestId,
      status: action === "approve" ? "approved" : "rejected",
      notice: SIMULATION_NOTICE,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return NextResponse.json({ success: false, error: (error as Error).message }, { status: 400 });
  }
}
