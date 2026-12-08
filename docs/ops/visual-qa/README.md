# Visual QA Artifacts — Retired (Not Accepted Evidence)

All screenshots, HTML samples, and `30/30` QA receipts previously generated under `docs/ops/visual-qa/` by `tools/product-studio/visual-qa-loop.mjs` (`2026-12-08`) were **maker-scored** in the same builder session and are **not accepted verification evidence**:

1. **Violated `Maker != Checker`:** The session that built the Cloudflare Worker Hub pages also scored all 12 views `30/30` via a local ephemeral browser instance rather than the central CDP Hub (`127.0.0.1:9223`) or an independent cross-harness review (`tools/pr-gate.mjs`).
2. **Missed Real Defects:** The self-scored `30/30` receipts failed to catch an 877 KB inline-base64-font HTML payload, `0` D1/KV persistence bindings in production (`Waitlist`/`Community` writing to ephemeral Worker RAM), `404` waitlist links across multiple cataloged domains, and brand-pack font/palette collisions (`Manrope`/`Literata`/`JetBrains Mono` vs `starlight-design-intelligence`).

Use `frankxai/starlight-design-intelligence` brand-pack checks and independent cross-harness verification (`C:/Users/frank/starlight/tools/pr-gate.mjs`) for release evidence.
