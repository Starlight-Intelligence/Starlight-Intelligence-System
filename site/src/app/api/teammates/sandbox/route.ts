// This retired endpoint must never load a runner or consume a request body.
export const dynamic = "force-dynamic";

function retired() {
  return Response.json(
    { error: "sandbox_retired", available: false },
    { status: 410, headers: { "Cache-Control": "no-store" } },
  );
}

export function GET() {
  return retired();
}

export function POST() {
  return retired();
}
