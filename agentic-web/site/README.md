# Starlight reference site

A static site with no dependencies. It serves the Starlight manifest at `/.well-known/brand-context.json`, and its claims, permissions, offers and copy-gate results come from that manifest.

```bash
node agentic-web/site/build.mjs ./out --origin https://starlightintelligence.ai
node --test agentic-web/site/test/site.test.mjs
```

| Option | Use |
|---|---|
| `--origin` | Address written into canonical links, the sitemap and commands. Without it there is no sitemap |
| `--ref` | Git ref that source links point to (default `main`) |
| `--preview-host` | Adds a host to `brand.domains` in the built copy, so rule S1 passes there. Repeatable |

On Vercel, set the root directory to `agentic-web/site`, the build command to `node build.mjs dist` and the output directory to `dist`. Keep "Include files outside the root directory" on, because the build reads the manifest and `metrics/`. Preview builds add their own host to the built manifest. Production builds never do.

`vercel.json` holds the response headers: a content security policy with no inline code, CORS on the machine-readable files, and `application/schema+json` for the schema.

## What is in here

- `src/`: page templates, styles and browser script. `{{placeholders}}` are filled by `build.mjs`.
- `markdown.mjs`: renders the spec and quickstart from their Markdown sources. It throws on syntax it does not support.
- `assets/brand/`: copies of the published Starlight brand images (glass star, night scene, app icon). Do not redraw or recolor them; the source is [identity.json](https://starlightintelligence.ai/brand/identity.json). `share.jpg` is the link preview, composed from the same images.
- `assets/fonts/`: Instrument Sans and IBM Plex Mono, each with its OFL 1.1 license.

The quickstart page fails the copy gate on two phrases, "revolutionize" and "seamless". They belong to the sentence it tells readers to test the gate with. The site test allows those two and nothing else.
