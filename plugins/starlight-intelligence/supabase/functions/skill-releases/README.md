# Public skill releases

This stateless Supabase Edge Function serves the public Starlight Skill Passport editions. GET returns a catalog. Streamable HTTP clients POST JSON-RPC to the [public endpoint](https://gfrfcqyprekhazzugdkr.supabase.co/functions/v1/skill-releases).

`list_skill_releases` accepts `{}`. `verify_skill_release` accepts an exact published `version`; it fetches the fixed edition URL, checks the complete byte length and compares the observed SHA-256 with the published digest. A tool result with `isError: true` means verification failed. Catalog presence is independent of a successful live check.

`list_gaming_releases` accepts `{}`. `verify_gaming_release` accepts an exact Gaming Passport `version`. It checks that the public Vercel catalog publishes the expected version, skill IDs, archive path and digest. It then compares the Cloudflare ZIP's size and SHA-256 with the pinned record. Inputs from games and player accounts stay outside this API. A match establishes byte integrity. Publisher signatures and player identities are outside the verification scope.

Release new editions by appending a record with an immutable source revision, a version-specific ZIP URL, the measured size and SHA-256. Keep previous version records. The current Vercel gaming catalog has one edition. Publish an edition-specific catalog entry before rotating that field so historical gaming checks can continue. Run `node --test handler.test.mjs` in this directory. Deploy `index.ts` and `handler.mjs` as `skill-releases` with JWT verification disabled for this public function. The function reads no environment variables, credentials, customer data or databases. No deployment setting for another function changes.
