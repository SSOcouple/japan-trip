import test from 'node:test';
import assert from 'node:assert/strict';
import { createStore } from '../js/store.js';

const memory = () => {
  const m = new Map();
  return { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: k => m.delete(k) };
};
const reply = data => async () => ({ json: async () => data });

test('the last list is shown when the network is down', async () => {
  const storage = memory();
  const places = [{ id: '1', name: '바카라테이' }];
  await createStore({ apiUrl: 'x', storage, fetch: reply({ ok: true, places }) }).list();
  const offline = createStore({ apiUrl: 'x', storage, fetch: async () => { throw new TypeError('offline'); } });
  assert.deepEqual(await offline.list(), { places, stale: true });
});

test('no saved list and no network is an error, not an empty map', async () => {
  const s = createStore({ apiUrl: 'x', storage: memory(), fetch: async () => { throw new TypeError(); } });
  await assert.rejects(s.list(), { code: 'network' });
});

test('a login page instead of data is reported', async () => {
  const s = createStore({ apiUrl: 'x', storage: memory(), fetch: async () => ({ json: async () => JSON.parse('<html>') }) });
  await assert.rejects(s.list(), { code: 'response' });
});

test('a wrong passcode is not remembered', async () => {
  const s = createStore({ apiUrl: 'x', storage: memory(), fetch: reply({ ok: false, error: 'passcode' }) });
  await assert.rejects(s.signIn('nope'), { code: 'passcode' });
  assert.equal(s.hasPasscode, false);
});

test('the passcode goes with every write, without a custom header', async () => {
  const sent = [];
  const s = createStore({ apiUrl: 'x', storage: memory(), fetch: async (u, o) => { sent.push(o); return { json: async () => ({ ok: true, place: { id: '9' } }) }; } });
  await s.signIn('fuji77');
  assert.equal((await s.add({ name: 'a' })).id, '9');
  assert.equal(JSON.parse(sent[1].body).passcode, 'fuji77');
  assert.equal(sent[1].headers, undefined);
});
