# Publish a Brand Context Manifest in five minutes

A Brand Context Manifest is one JSON file at `/.well-known/brand-context.json`. It tells any AI agent who your brand is, which claims are true, and what the agent may do in your name. You need Node 20 or newer and a site you can put a file on.

## 1. Get the CLI

One file, no install, MIT licence:

```sh
curl -fsSLO https://raw.githubusercontent.com/Starlight-Intelligence/starlight-intelligence-system/bcm-v0.1.0/agentic-web/bcm/dist/bcm.mjs
```

## 2. Write your manifest

```sh
node bcm.mjs init --name "Your Brand" --domain yourbrand.com
```

This writes `brand-context.json`. It starts honest: every claim is `unknown`, agents may describe and quote you, and everything else is denied. It already passes as **L1 Discoverable**.

Open it and change the two voice lines so they sound like you.

## 3. Put it on your site

Upload it so it is served at:

```
https://yourbrand.com/.well-known/brand-context.json
```

Serve it as `application/json`. For a static host, that usually means dropping the file into `public/.well-known/` (Next.js, Astro, Vite) or `static/.well-known/` (Hugo). On Vercel or Netlify no config is needed beyond the file. If the host lists the folder as hidden, check that dot-folders are deployed.

## 4. Check what you serve

```sh
node bcm.mjs check --url https://yourbrand.com
```

`PASS … conformance L1-discoverable` means an agent can find you and read you. A `T1` warning means the server sent the wrong content type. An `S1` error means the host you serve from is not in `brand.domains`.

That's it. You are published.

## Next: L2 Governed

L2 is where agents start to behave. Add three things, then run `check` again:

- **Claims.** In `claims.registry`, list what you say about yourself. Give each one a state: `verified_live` (true now, with evidence), `verified_preview` (true in a preview), `in_development`, `vision` or `unknown`. Anything not live needs a `qualifier` an agent must attach.
- **Words to avoid.** In `voice.lexicon.avoid`, list the phrases you never want in your name.
- **Content signals.** In `agentPolicy.contentSignals`, say yes or no to `search`, `ai-input` and `ai-train`, matching your `robots.txt`.

Before anyone publishes copy for you, they can gate it:

```sh
echo "Our seamless platform will revolutionize your mornings" | node bcm.mjs copy brand-context.json - --publish
```

## L3 Verifiable

Hash your design tokens with `bcm hash`, link an agent card or MCP server under `capabilities`, and sign the served bytes with `bcm sign`. See [SPEC.md](SPEC.md) §6 and §8.

## Prefer a browser?

[`validator/index.html`](../validator/index.html) is one self-contained page that runs the same checks. Download it, open it, paste your manifest, and see your level and every finding.

---

The full rules are in [SPEC.md](SPEC.md). This quickstart is run end to end in CI on every change (`test/quickstart.sh`), so if a step here breaks, the build breaks first.
