import test from 'node:test';
import assert from 'node:assert/strict';
import { handle, releases, verify } from './handler.mjs';

const endpoint = 'https://example.test/skill-releases';
const rpc = (method, params, headers = {}) => new Request(endpoint, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
const noFetch = () => { throw new Error('Unexpected request'); };

test('public discovery and tools/list advertise both read-only tools and two fixed releases', async () => {
  const catalog = await (await handle(new Request(endpoint), noFetch)).json();
  assert.deepEqual(catalog.releases.map(x => x.version), ['0.1.1', '0.1.0']);
  const message = await (await handle(rpc('tools/list', {}), noFetch)).json();
  assert.deepEqual(message.result.tools.map(x => x.name), catalog.tools);
  assert(message.result.tools.every(x => x.annotations.readOnlyHint));
  const list = await (await handle(rpc('tools/call', { name: 'list_skill_releases', arguments: {} }), noFetch)).json();
  assert.deepEqual(JSON.parse(list.result.content[0].text).releases, catalog.releases);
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
