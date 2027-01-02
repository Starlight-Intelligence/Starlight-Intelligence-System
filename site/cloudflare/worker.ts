import app from "vinext/server/fetch-handler";

type Env = { ASSETS: { fetch(url: URL): Promise<Response> } };
type Fetch = (request: Request, env: unknown, ctx: unknown) => Promise<Response>;

const worker = {
  async fetch(request: Request, env: Env, ctx: unknown) {
    const url = new URL(request.url);
    // The route runs submitted code on the server's own machine. Workers cannot, and must not pretend to.
    if (url.pathname.replace(/\/+$/, "") === "/api/teammates/sandbox") {
      return new Response("Not found", {
        status: 404,
        headers: { "Strict-Transport-Security": "max-age=63072000", "X-Content-Type-Options": "nosniff", "X-Frame-Options": "SAMEORIGIN" },
      });
    }

    const response = await (app as { fetch: Fetch }).fetch(request, env, ctx);
    let resized: Response | undefined;
    // vinext has validated the request and set the headers; only the bytes are swapped.
    if (url.pathname === "/_next/image" && response.ok && request.headers.get("accept")?.includes("image/webp")) {
      const copy = await env.ASSETS.fetch(new URL(`/_resized${url.searchParams.get("url")}.${url.searchParams.get("w")}.webp`, url));
      if (copy.ok) resized = copy;
      else await copy.body?.cancel();
    }
    if (resized) await response.body?.cancel();
    const out = new Response(resized ? resized.body : response.body, response);
    if (resized) {
      out.headers.set("Content-Type", "image/webp");
      out.headers.set("Vary", "Accept");
      out.headers.delete("Content-Length");
      out.headers.delete("ETag");
    }
    // Vercel adds this by itself; Cloudflare does not.
    out.headers.set("Strict-Transport-Security", "max-age=63072000");
    return out;
  },
};

export default worker;
