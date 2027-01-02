# Cloudflare build

The site builds two ways from the same source: `next build` and `pnpm run build:cloudflare`, which makes a Worker with [vinext](https://github.com/cloudflare/vinext).

| File | Purpose |
| --- | --- |
| `vite.config.mts` | Points `node:fs` imports in `src/` at the bundled files, and sets the two build values the pages read |
| `cloudflare/files.ts` | The markdown, `SIP.md` and public vault files, bundled because a Worker has no repository on disk |
| `cloudflare/worker.ts` | Answers resized pictures, adds Strict-Transport-Security, and returns 404 for `/api/teammates/sandbox`, which needs a real machine |
| `cloudflare/after-build.mjs` | Repeats the `next.config.ts` headers for static files and resizes the pictures |
| `wrangler.jsonc` | The Worker's name and settings |

## Check it locally

```sh
pnpm install --frozen-lockfile
pnpm run build:cloudflare
npx wrangler@4.176.1 dev -c dist/server/wrangler.json
```

## Differences from the Next.js build

- `src/app/loading.tsx` is gone from both builds. With it, vinext streams every page, so titles land outside `<head>` and unknown pages answer 200 instead of 404.
- `/api/teammates/sandbox` answers 404.
- Pages that read live data refetch it on the same schedule, in the Worker's memory.

## Switching the domain

One Worker route, `starlightintelligence.org/*`, serves the site. `starlightintelligence.org/api/*` has a route without a Worker, so those requests keep going to the existing host, which holds the model keys that `/api/desk/run` needs. DNS does not change. To go back, delete both routes.

The Content-Security-Policy blocks Cloudflare's visit counter. That is intended until the site has a privacy page that names it.
