const downloadRoot = 'https://starlight-skill-passport.frankxai.workers.dev/downloads/';
export const releases = [
  {
    id: 'starlight-skill-passport', version: '0.1.1', license: 'MIT',
    sha256: '876ae5ae700b73188d37f7e6f809297ea10ae7439dcd8cce1fe329d1d12c144a',
    bytes: 42098,
    download: downloadRoot + 'starlight-skill-passport-0.1.1.zip',
    source: 'https://github.com/Starlight-Intelligence/starlight-agent-skills/tree/afa9eb36f3da46d1c4e81522be49881e1d10a148',
  },
  {
    id: 'starlight-skill-passport', version: '0.1.0', license: 'MIT',
    sha256: 'bf5bdfef81a7cd156389f17ccb2904a0c032c9527079a46b294017ce4254e2ff',
    bytes: 41304,
    download: downloadRoot + 'starlight-skill-passport-0.1.0.zip',
    source: 'https://github.com/Starlight-Intelligence/starlight-agent-skills/tree/e4685624c0a680709e964c338b5ad4ccb782b6d4',
  },
];
export const gamingReleases = [
  {
    id: 'starlight-gaming-practice', version: '0.1.0', license: 'MIT',
    skills: ['track-game-progression', 'evaluate-practice-evidence'],
    catalog: 'https://starlight-skill-passport.vercel.app/marketplace.json',
    download: 'https://starlight-skill-passport.frankxai.workers.dev/gaming/downloads/starlight-gaming-practice-0.1.0.zip',
    sha256: 'dc2c3a634403ae5b4a484ac11cc015ec498ba418f48a9b37f8196781df21794e',
    bytes: 61849,
    source: 'https://github.com/Starlight-Intelligence/starlight-agent-skills/tree/a570776b2bbf68b11a418f066a80c2ac6087e566',
  },
];
const serverInfo = { name: 'starlight-skill-releases', version: '1.1.0' };
const protocolVersions = ['2025-11-25', '2025-06-18', '2025-03-26'];
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true };
const tools = [
  { name: 'list_skill_releases', description: 'List the published Starlight Skill Passport editions and their expected archive hashes.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations },
  { name: 'verify_skill_release', description: 'Fetch a published edition from its fixed mirror and verify its bytes and SHA-256.', inputSchema: { type: 'object', properties: { version: { type: 'string', enum: releases.map(r => r.version) } }, required: ['version'], additionalProperties: false }, annotations },
  { name: 'list_gaming_releases', description: 'List Gaming Passport skill packs, their source revisions and expected archive hashes.', inputSchema: { type: 'object', properties: {}, additionalProperties: false }, annotations },
  { name: 'verify_gaming_release', description: 'Check the public gaming catalog entry and verify the complete archive against the pinned size and SHA-256.', inputSchema: { type: 'object', properties: { version: { type: 'string', enum: gamingReleases.map(r => r.version) } }, required: ['version'], additionalProperties: false }, annotations },
];
const trustedOrigins = new Set(['https://starlight-skill-passport.vercel.app', 'https://starlight-skill-passport.frankxai.workers.dev', 'https://starlightintelligence.ai']);
const cors = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Methods': 'GET, POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type, Accept, MCP-Protocol-Version', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-store' };
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const json = (body, status = 200) => Response.json(body, { status, headers: cors });
const fail = (id, code, message, status = 200) => json({ jsonrpc: '2.0', id, error: { code, message } }, status);
const toolResult = (data, isError = false) => ({ content: [{ type: 'text', text: JSON.stringify(data) }], ...(isError ? { isError: true } : {}) });

async function boundedBytes(message, limit) {
  if (Number(message.headers.get('content-length')) > limit || !message.body) throw new RangeError('unreadable size');
  const reader = message.body.getReader();
  const bytes = new Uint8Array(limit);
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value.length > limit - length) {
        await reader.cancel();
        throw new RangeError('size limit');
      }
      bytes.set(value, length);
      length += value.length;
    }
    return bytes.subarray(0, length);
  } finally {
    reader.releaseLock();
  }
}

export async function verify(release, fetcher) {
  try {
    const response = await fetcher(release.download, { redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (response.status !== 200) return toolResult({ verified: false, reason: 'mirror_unavailable' }, true);
    const bytes = await boundedBytes(response, release.bytes);
    if (bytes.length !== release.bytes) return toolResult({ verified: false, reason: 'size_mismatch' }, true);
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const sha256 = Array.from(digest, b => b.toString(16).padStart(2, '0')).join('');
    if (sha256 !== release.sha256) return toolResult({ verified: false, reason: 'digest_mismatch' }, true);
    return toolResult({ verified: true, ...release, observed_sha256: sha256, checked_at: new Date().toISOString() });
  } catch {
    return toolResult({ verified: false, reason: 'archive_could_not_be_verified' }, true);
  }
}

export async function handle(request, fetcher = fetch) {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method === 'GET' && !(request.headers.get('accept') || '').includes('text/event-stream')) {
    return json({ name: serverInfo.name, transport: 'streamable-http', method: 'POST', tools: tools.map(t => t.name), releases });
  }
  if (request.method !== 'POST') return new Response(null, { status: 405, headers: { ...cors, Allow: 'GET, POST, OPTIONS' } });
  const origin = request.headers.get('origin');
  if (origin && origin !== new URL(request.url).origin && !trustedOrigins.has(origin)) return fail(null, -32600, 'Untrusted browser origin', 403);
  if (request.headers.get('content-type')?.split(';')[0].trim() !== 'application/json') return fail(null, -32600, 'Use application/json', 415);
  const version = request.headers.get('mcp-protocol-version');
  if (version && !protocolVersions.includes(version)) return fail(null, -32600, 'Unsupported protocol version', 400);
  let rpc;
  try { rpc = JSON.parse(new TextDecoder().decode(await boundedBytes(request, 8192))); }
  catch (err) { return fail(null, -32700, 'Invalid or oversize JSON', err instanceof RangeError ? 413 : 400); }
  if (!isObject(rpc) || rpc.jsonrpc !== '2.0' || typeof rpc.method !== 'string') return fail(null, -32600, 'Invalid JSON-RPC request', 400);
  const { id, method, params = {} } = rpc;
  if (id === undefined && method.startsWith('notifications/')) return new Response(null, { status: 202, headers: cors });
  if (typeof id !== 'string' && !Number.isSafeInteger(id)) return fail(null, -32600, 'Invalid request ID', 400);
  if (!isObject(params)) return fail(id, -32602, 'Invalid parameters');
  const send = result => json({ jsonrpc: '2.0', id, result });
  if (method === 'initialize') {
    const protocolVersion = protocolVersions.includes(params.protocolVersion) ? params.protocolVersion : protocolVersions[0];
    return send({ protocolVersion, capabilities: { tools: { listChanged: false } }, serverInfo });
  }
  if (method === 'ping') return send({});
  if (method === 'tools/list') return send({ tools });
  if (method !== 'tools/call') return fail(id, -32601, 'Method not found');
  const args = params.arguments ?? {};
  if (!isObject(args)) return fail(id, -32602, 'Tool arguments must be an object');
  if (params.name === 'list_skill_releases' && !Object.keys(args).length) return send(toolResult({ releases }));
  if (params.name === 'verify_skill_release' && Object.keys(args).length === 1) {
    const release = releases.find(release => release.version === args.version);
    if (release) return send(await verify(release, fetcher));
  }
  if (params.name === 'list_gaming_releases' && !Object.keys(args).length) return send(toolResult({ releases: gamingReleases }));
  if (params.name === 'verify_gaming_release' && Object.keys(args).length === 1) {
    const release = gamingReleases.find(release => release.version === args.version);
    if (release) return send(await verifyGamingRelease(release, fetcher));
  }
  return fail(id, -32602, 'Unknown tool, unsupported version or unexpected arguments');
}

export async function verifyGamingRelease(release, fetcher) {
  try {
    const response = await fetcher(release.catalog, { redirect: 'error', signal: AbortSignal.timeout(6000) });
    if (response.status !== 200) return toolResult({ verified: false, reason: 'catalog_unavailable' }, true);
    const bytes = await boundedBytes(response, 64 * 1024);
    const { gaming } = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
    if (gaming?.version !== release.version || gaming.archive?.sha256 !== release.sha256 ||
        gaming.archive.url !== new URL(release.download).pathname ||
        !Array.isArray(gaming.skills) || gaming.skills.length !== release.skills.length ||
        !release.skills.every(skill => gaming.skills.includes(skill))) {
      return toolResult({ verified: false, reason: 'catalog_mismatch' }, true);
    }
  } catch {
    return toolResult({ verified: false, reason: 'catalog_could_not_be_verified' }, true);
  }
  return verify(release, fetcher);
}
