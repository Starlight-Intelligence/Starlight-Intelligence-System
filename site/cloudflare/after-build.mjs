// Runs after `vinext build`.
import { appendFileSync, mkdirSync, readFileSync, readdirSync } from "node:fs";
import { dirname } from "node:path";
import sharp from "sharp";
import config from "../next.config.ts";

// 1. Static assets are answered without the Worker, so headers() in next.config.ts does not
// reach them. Repeat it in the _headers file that vinext writes.
const [rule, ...rest] = await config.headers();
if (rule?.source !== "/:path*" || rest.length) throw new Error("next.config.ts headers changed; update cloudflare/after-build.mjs");
const lines = rule.headers.map(({ key, value }) => `  ${key}: ${value}`);
appendFileSync("dist/client/_headers", ["", "/*", ...lines, "  Strict-Transport-Security: max-age=63072000", ""].join("\n"));

// 2. vinext serves pictures unresized without a paid optimizer. Make the WebP copies next/image
// asks for; cloudflare/worker.ts answers /_next/image with them. Pages also take paths from data
// files and build them from an id, so read every source file and match `${id}` as a wildcard.
const widths = [32, 48, 64, 96, 128, 256, 384, 640, 750, 828, 1080, 1200, 1920, 2048, 3840];
const source = readdirSync("src", { recursive: true })
  .filter((file) => /\.tsx?$/.test(file))
  .map((file) => readFileSync(`src/${file}`, "utf8"))
  .join("\n");
const named = (source.match(/(?<=["'`])\/(?:[\w./-]|\$\{[^}]+\})+\.(?:jpe?g|png|webp)(?=["'`])/gi) ?? []).map(
  (path) => new RegExp(`^${path.replace(/\$\{[^}]+\}/g, "*").replace(/[.+?^()|[\]\\]/g, "\\$&").replace(/\*/g, "[^/]+")}$`),
);
const pictures = readdirSync("public", { recursive: true })
  .map((file) => `/${file.replaceAll("\\", "/")}`)
  .filter((file) => named.some((path) => path.test(file)));
for (const picture of pictures) {
  for (const width of widths) {
    const out = `dist/client/_resized${picture}.${width}.webp`;
    mkdirSync(dirname(out), { recursive: true });
    await sharp(`public${picture}`).resize({ width, withoutEnlargement: true }).webp({ quality: 75 }).toFile(out);
  }
}
console.log(`resized ${pictures.length} pictures`);
