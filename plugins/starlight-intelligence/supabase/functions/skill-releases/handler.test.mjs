import test from 'node:test';
import assert from 'node:assert/strict';
import { gamingReleases, handle, releases, verify, verifyGamingRelease } from './handler.mjs';

const endpoint = 'https://example.test/skill-releases';
const rpc = (method, params, headers = {}) => new Request(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
const noFetch = () => { throw new Error('Unexpected request'); };

test('public discovery keeps the original release list and adds separate gaming tools', async () => {
  const catalog = await (await handle(new Request(endpoint), noFetch)).json();
  assert.deepEqual(catalog.releases.map(x => x.version), ['0.1.1', '0.1.0']);
  const message = await (await handle(rpc('tools/list', {}), noFetch)).json();
  assert.deepEqual(message.result.tools.map(x => x.name), catalog.tools);
  assert.deepEqual(catalog.tools, ['list_skill_releases', 'verify_skill_release', 'list_gaming_releases', 'verify_gaming_release']);
  assert(message.result.tools.every(x => x.annotations.readOnlyHint));
  const list = await (await handle(rpc('tools/call', { name: 'list_skill_releases', arguments: {} }), noFetch)).json();
  assert.deepEqual(JSON.parse(list.result.content[0].text).releases, catalog.releases);
  const games = await (await handle(rpc('tools/call', { name: 'list_gaming_releases', arguments: {} }), noFetch)).json();
  assert.deepEqual(JSON.parse(games.result.content[0].text).releases, gamingReleases);
  for (const release of gamingReleases) {
    assert(release.bytes > 0);
    assert.match(release.sha256, /^[a-f0-9]{64}$/);
    assert.match(release.source, /\/tree\/[a-f0-9]{40}$/);
  }
});
test('initialization negotiates the documented protocol', async () => {
  const x = await (await handle(rpc('initialize', {protocolVersion: '2025-06-18'}))).json();
  assert.equal(x.result.protocolVersion, '2025-06-18');
  assert.deepEqual(x.result.capabilities, {tools: { listChanged: false }});
});
test('extra payload fields, user URLs and unknown versions never initiate a fetch', async () => {
  let fetchCount=0;
  for (const args of [{ url:'https://example.test' }, {version:'0.1.1',prompt:'private'}, {version:'unknown'}]) {
    const r=await handle(rpc('tools/call',{name:'verify_skill_release',arguments:args}), ()=>{fetchCount++;throw Error();});
    assert.equal((await r.json()).error.code,-32602);
  }
  assert.equal(fetchCount,0);
});
test('checked bytes, status and digest must all agree', async () => {
  const fixture={version:'test',download:'https://example.test/pinned.zip',bytes:3,sha256:'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad'};
  const result=await verify(fixture,async (url,options)=>{assert.equal(url,fixture.download);assert.equal(options.redirect,'error');return new Response('abc');});
  assert.equal(JSON.parse(result.content[0].text).verified,true);
  for (const response of [new Response('abd'),new Response('a'),new Response('abcd'),new Response('abc',{status:403})]) {
    const result=await verify(fixture,async()=>response);
    assert.equal(result.isError,true);assert.equal(JSON.parse(result.content[0].text).verified,false);
  }
});
test('oversized requests, unsupported protocols, cross-origin posts and event streams have explicit HTTP signals', async () => {
  for (const [req,expected] of [[rpc('ping',{x:'x'.repeat(9000)}),413],[rpc('ping',{}, {'mcp-protocol-version':'bogus'}),400],[rpc('ping',{}, {origin:'https://unknown.example'}),403],[new Request(endpoint,{headers:{accept:'text/event-stream'}}),405]]) {
    assert.equal((await handle(req,noFetch)).status,expected);
  }
});

const gameFixture = {
  ...gamingReleases[0], bytes: 3,
  sha256: 'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
};
const catalogEntry = {
  version: gameFixture.version, skills: [...gameFixture.skills].reverse(),
  archive: { url: new URL(gameFixture.download).pathname, sha256: gameFixture.sha256 },
};

test('pinned Vercel catalog and independent Cloudflare archive must both agree', async () => {
  const seen = [];
  const result = await verifyGamingRelease(gameFixture, async (url, options) => {
    seen.push(url);
    assert.equal(options.redirect, 'error');
    assert(options.signal instanceof AbortSignal);
    return url === gameFixture.catalog ? Response.json({ gaming: catalogEntry }) : new Response('abc');
  });
  assert.equal(JSON.parse(result.content[0].text).observed_sha256, gameFixture.sha256);
  assert.deepEqual(seen, [gameFixture.catalog, gameFixture.download]);
  const mismatch = await verifyGamingRelease(gameFixture, async url =>
    url === gameFixture.catalog ? Response.json({ gaming: catalogEntry }) : new Response('xyz'));
  assert.equal(mismatch.isError, true);
  assert.equal(JSON.parse(mismatch.content[0].text).reason, 'digest_mismatch');
});

test('malformed, mismatched, oversize and unavailable catalogs stop before downloading', async () => {
  for (const candidate of [null, {}, { ...catalogEntry, version: 'bogus' }, { ...catalogEntry, skills: ['other'] },
      { ...catalogEntry, archive: { ...catalogEntry.archive, sha256: 'bogus' } },
      { ...catalogEntry, archive: { ...catalogEntry.archive, url: 'https://elsewhere.example/swap' } },
      new Response('{'), new Response('x'.repeat(65537)), new Response('', { status: 503 })]) {
    const seen = [];
    const result = await verifyGamingRelease(gameFixture, async url => {
      seen.push(url);
      return candidate instanceof Response ? candidate : Response.json({ gaming: candidate });
    });
    assert.deepEqual(seen, [gameFixture.catalog]);
    assert.equal(result.isError, true);
    assert.equal(JSON.parse(result.content[0].text).verified, false);
  }
});

test('gaming tools accept only known versions and never forward player data or arbitrary URLs', async () => {
  for (const [name, args] of [
    ['list_gaming_releases', { logs: ['player'] }],
    ['verify_gaming_release', { version: 'unknown' }],
    ['verify_gaming_release', { version: '0.1.0', url: 'https://elsewhere.example' }],
    ['verify_gaming_release', { url: gameFixture.catalog }],
  ]) {
    const response = await handle(rpc('tools/call', { name, arguments: args }), noFetch);
    assert.equal((await response.json()).error.code, -32602);
  }
  const seen = [];
  const response = await handle(rpc('tools/call', {
    name: 'verify_gaming_release', arguments: { version: '0.1.0' },
  }), async url => { seen.push(url); return new Response('', { status: 503 }); });
  assert.deepEqual(seen, [gamingReleases[0].catalog]);
  assert.equal((await response.json()).result.isError, true);
});
