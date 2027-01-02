// Cloudflare build only (`pnpm build:cloudflare`). Vercel runs `next build` and never reads this.
import { fileURLToPath } from "node:url";
import { cloudflare } from "@cloudflare/vite-plugin";
import vinext from "vinext";
import { defineConfig, type Plugin } from "vite";

const src = fileURLToPath(new URL("./src/", import.meta.url));
const files = fileURLToPath(new URL("./cloudflare/files.ts", import.meta.url));
const unavailable = fileURLToPath(new URL("./cloudflare/unavailable.ts", import.meta.url));

// A transform, because Vite leaves node: imports external before any plugin can resolve them.
const bundledFiles: Plugin = {
  name: "starlight:bundled-files",
  enforce: "pre",
  transform(code, id) {
    if (!id.startsWith(src)) return;
    // This route starts programs on the server's own machine. It has no place on Workers.
    const sandbox = id.includes("/api/teammates/sandbox/route.ts");
    const pattern = sandbox ? /(?<=\bfrom |\bimport\()(["'])node:(?:fs|child_process)\1/g : /(?<=\bfrom |\bimport\()(["'])(?:node:)?fs(?:\/promises)?\1/g;
    if (!pattern.test(code)) return;
    return { code: code.replace(pattern, JSON.stringify(sandbox ? unavailable : files)), map: null };
  },
};

export default defineConfig({
  // src/app/verify/page.tsx asks these whether it is the release site.
  define: {
    "process.env.VERCEL_ENV": JSON.stringify("production"),
    "process.env.VERCEL_GIT_COMMIT_REF": JSON.stringify(process.env.WORKERS_CI_BRANCH ?? ""),
  },
  plugins: [bundledFiles, vinext(), cloudflare({ viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] } })],
});
