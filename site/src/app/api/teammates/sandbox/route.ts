/**
 * Code execution for Teammates: turned off.
 *
 * This site has no isolated runner. Running a submitted script here would run
 * it on the web server, with the server's files, network and secrets, so the
 * route refuses every request and never reads the body. A login would not fix
 * that; it would only choose who gets the server.
 *
 * To turn it on, send the code to a runner on a separate machine that holds
 * none of this site's secrets, and put authentication and a run limit in front.
 */
export const dynamic = "force-dynamic";

const NOT_AVAILABLE =
  "Code execution is turned off: this site has no isolated runner. Nothing was run.";

export async function GET() {
  return Response.json({
    status: "disabled",
    service: "Starlight Empirical Sandbox Router",
    reason: NOT_AVAILABLE,
    supportedLanguages: [],
    supportedProviders: [],
    timestamp: new Date().toISOString(),
  });
}

export async function POST() {
  return Response.json(
    {
      success: false,
      output: NOT_AVAILABLE,
      durationMs: 0,
      providerUsed: "none",
      error: "sandbox_disabled",
    },
    { status: 503 },
  );
}
