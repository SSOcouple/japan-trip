import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';

const code = readFileSync(new URL('../server/Code.gs', import.meta.url), 'utf8');
const DAY = 86400000;

function boot({ passcode = 'fuji77' } = {}) {
  let rows = [];
  let formats = 0;
  const sheet = {
    getLastRow: () => rows.length,
    getDataRange: () => ({ getValues: () => rows.map(r => [...r]) }),
    appendRow: r => { rows.push([...r]); },
    deleteRow: n => { rows.splice(n - 1, 1); },
    setFrozenRows() {},
    getMaxRows: () => 1000,
    getRange: (r, c, h = 1, w = 1) => ({
      setValues: v => { v.forEach((line, i) => { rows[r - 1 + i] = [...line]; }); },
      setNumberFormat() { formats++; },
    }),
  };
  let made = false;
  const cache = new Map();
  const ctx = vm.createContext({
    SpreadsheetApp: { getActiveSpreadsheet: () => ({
      getSheetByName: () => (made ? sheet : null),
      insertSheet: () => { made = true; return sheet; },
    }), flush() {} },
    ContentService: { MimeType: { JSON: 'json' }, createTextOutput: t => ({ setMimeType: () => t }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    CacheService: { getScriptCache: () => ({ get: k => cache.get(k) ?? null, put: (k, v) => cache.set(k, v), remove: k => cache.delete(k) }) },
    Utilities: { getUuid: () => 'id-' + Math.random().toString(36).slice(2) },
    console,
  });
  vm.runInContext(code.replace(/const PASSCODE = '.*?';/, `const PASSCODE = ${JSON.stringify(passcode)};`), ctx);
  return {
    rows: () => rows,
    formats: () => formats,
    get: () => JSON.parse(ctx.doGet()),
    post: body => JSON.parse(ctx.doPost({ postData: { contents: typeof body === 'string' ? body : JSON.stringify(body) } })),
  };
}

const place = (over = {}) => ({
  placeId: 'P1', name: '바카라테이', city: 'tokyo', category: 'food', sub: '야키토리', link: 'https://www.instagram.com/p/x/',
  chain: false, brand: '', lat: 35.64, lng: 139.72, coordAt: new Date().toISOString(), ...over,
});
const add = (s, over, passcode = 'fuji77') => s.post({ action: 'add', passcode, place: place(over) });

test('a saved place comes back in the list', () => {
  const s = boot();
  assert.deepEqual(s.get(), { ok: true, places: [] });
  const r = add(s);
  assert.equal(r.ok, true);
  const [p] = s.get().places;
  assert.equal(p.id, r.place.id);
  assert.equal(p.name, '바카라테이');
  assert.equal(p.chain, false);
  assert.equal(p.lat, 35.64);
  assert.ok(p.addedAt);
});

test('wrong passcode changes nothing', () => {
  const s = boot();
  assert.deepEqual(add(s, {}, 'nope'), { ok: false, error: 'passcode' });
  assert.equal(add(s).ok, true);
  assert.equal(s.get().places.length, 1);
  const { id } = s.get().places[0];
  assert.equal(s.post({ action: 'delete', passcode: 'x', id }).error, 'passcode');
  assert.equal(s.get().places.length, 1);
});

test('the default passcode is refused so nobody ships it', () => {
  const original = code.match(/const PASSCODE = '(.*?)';/)[1];
  const s = boot({ passcode: original });
  assert.equal(add(s, {}, original).error, 'setup');
});

test('repeated wrong passcodes lock writing for a while', () => {
  const s = boot();
  for (let i = 0; i < 10; i++) assert.equal(s.post({ action: 'check', passcode: 'bad' + i }).error, 'passcode');
  assert.equal(s.post({ action: 'check', passcode: 'fuji77' }).error, 'locked');
});

test('the same place cannot be added twice', () => {
  const s = boot();
  add(s);
  assert.equal(add(s, { name: '다른 이름' }).error, 'duplicate');
  assert.equal(s.get().places.length, 1);
});

test('formulas are kept as text', () => {
  const s = boot();
  add(s, { name: '=1+1' });
  assert.equal(s.get().places[0].name, '=1+1');
  assert.ok(s.formats() > 0, 'sheet columns are formatted as plain text');
  assert.equal(String(s.rows()[1].find(v => String(v).includes('1+1'))).startsWith('='), false);
});

test('bad input is refused', () => {
  const s = boot();
  assert.equal(add(s, { link: 'javascript:alert(1)' }).error, 'invalid');
  assert.equal(add(s, { name: '  ' }).error, 'invalid');
  assert.equal(add(s, { category: 'hotel' }).error, 'invalid');
  assert.equal(s.post('not json').error, 'invalid');
  assert.equal(s.post({ action: 'boom', passcode: 'fuji77' }).error, 'invalid');
});

test('update keeps id and date, delete removes, missing id is reported', () => {
  const s = boot();
  const { place: p } = add(s);
  const u = s.post({ action: 'update', passcode: 'fuji77', id: p.id, place: { ...p, name: '쿠시야', sub: '이자카야' } });
  assert.equal(u.place.name, '쿠시야');
  assert.equal(u.place.addedAt, p.addedAt);
  assert.equal(s.post({ action: 'update', passcode: 'fuji77', id: 'zzz', place: p }).error, 'not_found');
  assert.equal(s.post({ action: 'delete', passcode: 'fuji77', id: p.id }).ok, true);
  assert.deepEqual(s.get().places, []);
  assert.equal(s.post({ action: 'delete', passcode: 'fuji77', id: p.id }).error, 'not_found');
});

test('coordinates older than 29 days are erased, then can be refreshed', () => {
  const s = boot();
  const { place: p } = add(s, { coordAt: new Date(Date.now() - 30 * DAY).toISOString() });
  const [old] = s.get().places;
  assert.equal(old.lat, null);
  assert.equal(old.lng, null);
  assert.equal(s.rows()[1].includes(35.64), false, 'erased from the sheet too');
  s.post({ action: 'coords', passcode: 'fuji77', id: p.id, lat: 35.7, lng: 139.8 });
  assert.equal(s.get().places[0].lat, 35.7);
});

test('replacing every copy of the default text still gives a working passcode', () => {
  assert.equal(code.split('여기에-비밀번호').length - 1, 1);
});
