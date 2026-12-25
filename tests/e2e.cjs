// 실제 브라우저로 휴대폰 크기에서 확인한다. 실행: npm run e2e
const { chromium } = require('playwright');
const http = require('node:http'), fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict');
const ROOT = path.join(__dirname, '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = http.createServer((req, res) => {
  const file = path.join(ROOT, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  fs.readFile(file, (err, body) => { res.writeHead(err ? 404 : 200, { 'content-type': TYPES[path.extname(file)] ?? 'text/plain' }); res.end(body); });
});

const FAKE_GOOGLE = `(() => {
  const calls = window.__calls = { search: 0, details: 0, location: 0, photo: 0, maps: 0 };
  const cat = {
    A: { displayName: '이치란 도톤보리점', formattedAddress: '일본 오사카', lat: 34.6693, lng: 135.5030, primaryType: 'ramen_restaurant' },
    B: { displayName: '이치란 난바점', formattedAddress: '일본 오사카 난바', lat: 34.6650, lng: 135.5010, primaryType: 'ramen_restaurant' },
    T: { displayName: '도쿄 타워', formattedAddress: '일본 도쿄', lat: 35.6586, lng: 139.7454, primaryType: 'observation_deck' },
    X: { displayName: '이름 모를 곳', formattedAddress: '일본 도쿄', lat: 35.66, lng: 139.74, primaryType: 'establishment' },
    K: { displayName: '이치란 서울', formattedAddress: '대한민국 서울', lat: 37.5, lng: 127, primaryType: 'ramen_restaurant' },
  };
  const pt = d => ({ lat: () => d.lat, lng: () => d.lng });
  class Place {
    constructor({ id }) { this.id = id; }
    static async searchByText({ textQuery }) {
      calls.search++;
      if (textQuery === 'quota') throw Object.assign(new Error('RESOURCE_EXHAUSTED'), { code: 'RESOURCE_EXHAUSTED' });
      const words = textQuery.split(' ');
      return { places: Object.entries(cat).filter(([, d]) => words.every(w => d.displayName.includes(w))).map(([id, d]) => ({ id, ...d, location: pt(d), types: [] })) };
    }
    async fetchFields({ fields }) {
      const d = cat[this.id] ?? cat.A;
      if (fields.includes('photos')) { calls.details++; this.photos = [{ authorAttributions: [{ displayName: 'Yuki', uri: 'https://maps.google.com/x' }], getURI: () => { calls.photo++; return this.id === 'B' ? 'https://photo.test/broken.png' : 'https://photo.test/ok.png'; } }]; }
      if (fields.includes('location')) calls.location++;
      Object.assign(this, { displayName: d.displayName, formattedAddress: d.formattedAddress, googleMapsURI: 'https://maps.google.com/?cid=1', location: pt(d) });
    }
  }
  class LatLng { constructor(a, b) { this.a = a; this.b = b; } }
  class LatLngBounds { extend() {} }
  class OverlayView {
    static preventMapHitsFrom() {}
    setMap(m) { if (m) { this.m = m; this.onAdd(); this.draw(); } else this.onRemove(); }
    getPanes() { return { overlayMouseTarget: this.m.el }; }
    getProjection() { return { fromLatLngToDivPixel: () => ({ x: 100, y: 100 }) }; }
  }
  class GMap { constructor(el) { calls.maps++; this.el = el; } fitBounds() {} setCenter() {} setZoom() {} panBy() {} }
  const libs = { places: { Place }, maps: { Map: GMap, OverlayView }, core: { LatLng, LatLngBounds } };
  window.google = { maps: { importLibrary: async n => libs[n] } };
  window.__googleReady();
})()`;
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

async function open(browser, base, { live, api, width = 390, height = 844, wait = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, isMobile: true, hasTouch: true });
  await ctx.route(/fonts\.g|tile\.openstreetmap/, r => r.abort());
  // 시험은 실제 시트와 구글을 건드리지 않는다.
  const [key, url] = live ? ['k', 'https://script.test/exec'] : ['', ''];
  await ctx.route('**/js/config.js*', r => r.fulfill({ contentType: 'text/javascript', body: `export const MAPS_KEY='${key}'; export const API_URL='${url}';` }));
  if (live) {
    await ctx.route('https://maps.googleapis.com/**', r => r.fulfill({ contentType: 'text/javascript', body: FAKE_GOOGLE }));
    await ctx.route('https://photo.test/ok.png', r => r.fulfill({ contentType: 'image/png', body: PNG }));
    await ctx.route('https://photo.test/broken.png', r => r.fulfill({ status: 429, body: '' }));
    await ctx.route('https://script.test/**', r => api(r));
  }
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.errors = [];
  page.plain = [];
  page.on('request', r => { if (r.url().startsWith(base) && /\.(js|css)$/.test(r.url()) && !r.url().includes('/vendor/')) page.plain.push(r.url()); });
  page.on('pageerror', e => page.errors.push(e.message));
  await page.goto(base);
  if (wait) await page.waitForSelector('.line:not([aria-busy])');
  return page;
}

function fakeSheet(places = []) {
  const s = { places, writes: [], down: false };
  s.handle = async route => {
    if (s.down) return route.abort();
    const reply = data => route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(data) });
    if (route.request().method() === 'GET') return reply({ ok: true, places: s.places });
    const b = JSON.parse(route.request().postData());
    s.writes.push(b);
    if (b.passcode !== 'fuji77') return reply({ ok: false, error: 'passcode' });
    if (b.action === 'add') { const p = { ...b.place, id: 'n' + s.places.length }; s.places = [...s.places, p]; return reply({ ok: true, place: p }); }
    if (b.action === 'update') { const p = { ...b.place, id: b.id }; s.places = s.places.map(x => (x.id === b.id ? p : x)); return reply({ ok: true, place: p }); }
    if (b.action === 'delete') s.places = s.places.filter(x => x.id !== b.id);
    return reply({ ok: true });
  };
  return s;
}
const saved = (over = {}) => ({ id: 's1', placeId: 'A', name: '이치란', city: 'osaka', category: 'food', sub: '라멘', link: '', chain: true, brand: '이치란', lat: 34.66, lng: 135.5, coordAt: new Date().toISOString(), addedAt: '', ...over });
const text = (p, sel) => p.locator(sel).innerText();
const look = async (p, names) => {
  await p.locator('.dock .add').tap();
  await p.fill('#f-query', names); await p.locator('.search button').tap();
  await p.waitForFunction(() => document.querySelector('.found li') && !document.querySelector('.search button').disabled);
};

const tests = {
  async 'major cities and coloured prefectures are there before anything is saved'(b, base) {
    const sheet = fakeSheet();
    const pages = await Promise.all([320, 390, 1280].map(async width => {
      const p = await open(b, base, { live: true, api: sheet.handle, width, height: 844 });
      const seen = await p.locator('.sign-mini').evaluateAll(els => els.filter(e => e.style.visibility !== 'hidden').map(e => ({ name: e.innerText, ...e.getBoundingClientRect().toJSON() })));
      for (const name of ['삿포로', '도쿄', '나고야', '교토', '오사카', '후쿠오카', '오키나와']) assert.ok(seen.some(s => s.name === name), `${name} missing at ${width}`);
      for (const [i, a] of seen.entries()) for (const c of seen.slice(i + 1)) assert.ok(a.right <= c.left || c.right <= a.left || a.bottom <= c.top || c.bottom <= a.top, `${a.name} covers ${c.name} at ${width}`);
      assert.ok(await p.evaluate(() => new Set([...document.querySelectorAll('.jp-land')].map(e => e.getAttribute('fill'))).size) >= 6);
      assert.equal(await p.locator('.all-cities li').count(), 44);
      return p;
    }));
    const p = pages[1];
    await p.locator('.all-cities a', { hasText: '유후인' }).tap();
    assert.equal(await text(p, '.sign h1'), '유후인');
    assert.match(await text(p, '.places .empty'), /유후인에 저장한 장소가 없습니다/);
    return p;
  },
  async 'cities show while the saved list is still loading'(b, base) {
    const sheet = fakeSheet([saved()]);
    let release; const gate = new Promise(r => { release = r; });
    const p = await open(b, base, { live: true, wait: false, api: async r => { await gate; return sheet.handle(r); } });
    await p.waitForSelector('.line[aria-busy]');
    assert.ok(await p.locator('.sign-mini').count() > 10);
    assert.ok(await p.locator('.dock .add').isDisabled());
    release();
    await p.waitForSelector('.stations a');
    assert.ok(await p.locator('.dock .add').isEnabled());
    return p;
  },
  async 'the Japan map counts saved places and opens a city'(b, base) {
    const p = await open(b, base);
    assert.deepEqual(await p.locator('.sign-mini.has span').allInnerTexts(), ['삿포로', '도쿄', '교토', '오사카', '후쿠오카']);
    await p.locator('.sign-mini', { hasText: '오사카' }).tap();
    assert.equal(await text(p, '.sign h1'), '오사카');
    await p.waitForSelector('.pin');
    assert.equal(await p.locator('.pin').count(), 3);
    await p.locator('.filters button', { hasText: '상점' }).tap();
    assert.deepEqual(await p.locator('.row-name').allInnerTexts(), ['돈키호테 도톤보리점']);
    await p.waitForFunction(() => document.querySelectorAll('.pin').length === 1);
    await p.locator('.band .next').tap();
    await p.waitForFunction(() => document.querySelector('.sign h1').textContent === '히로시마');
    assert.equal(await p.locator('.filters button[aria-pressed="true"]').innerText(), '전체0');
    return p;
  },
  async 'a card opens from the list and from a pin, and the back button closes it'(b, base) {
    const p = await open(b, base);
    await p.locator('.stations a', { hasText: '도쿄' }).tap();
    await p.locator('.rows a', { hasText: '후카가와' }).tap();
    assert.match(await text(p, '.card'), /深川釜匠[\s\S]*바지락밥[\s\S]*시라카와 2-1-13/);
    await p.goBack();
    await p.waitForSelector('.card', { state: 'detached' });
    await p.locator('.pin[aria-label="센소지"]').tap();
    assert.equal(await text(p, '.card h2'), '센소지');
    await p.goBack(); await p.goBack();
    await p.waitForSelector('.home');
    return p;
  },
  async 'nothing spills sideways and the chosen pin stays visible on small phones'(b, base) {
    const pages = await Promise.all([[320, 568], [360, 740], [430, 932]].map(async ([width, height]) => {
      const p = await open(b, base, { width, height });
      const spill = () => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.equal(await spill(), 0);
      const signs = await p.locator('.sign-mini').evaluateAll(els => els.map(e => { const r = e.getBoundingClientRect(); return [r.left, r.right, innerWidth]; }));
      for (const [l, r, w] of signs) assert.ok(l >= 0 && r <= w, `sign off screen at ${width}`);
      await p.locator('.stations a', { hasText: '도쿄' }).tap();
      await p.waitForSelector('.pin');
      await p.locator('.rows a', { hasText: '아부라소바' }).tap();
      await p.waitForSelector('.pin.selected');
      await p.waitForTimeout(400);
      assert.equal(await spill(), 0);
      const [pin, card, map] = await p.evaluate(() => ['.pin.selected .pin-icon', '.card', '.map'].map(s => document.querySelector(s).getBoundingClientRect().toJSON()));
      assert.ok(pin.bottom <= card.top && pin.top >= map.top, `pin hidden at ${width}: ${JSON.stringify([pin.top, pin.bottom, card.top])}`);
      return p;
    }));
    return pages[0];
  },
  async 'adding by name fills in the kind and city'(b, base) {
    const p = await open(b, base);
    await look(p, '도쿄 타워');
    assert.match(await text(p, '.found li'), /도쿄 타워[\s\S]*명소[\s\S]*전망대 · 도쿄/);
    assert.equal(await p.locator('#f-name').count(), 0, 'details stay folded');
    await p.locator('.found button', { hasText: '고치기' }).tap();
    assert.equal(await p.inputValue('#f-city'), 'tokyo');
    assert.equal(await p.inputValue('#f-sub'), '전망대');
    await p.fill('#f-name', '<img src=x onerror=alert(1)>');
    await p.locator('.editor .primary').tap();
    assert.equal(await text(p, '.card h2'), '<img src=x onerror=alert(1)>');
    assert.equal(await p.locator('.card h2 img').count(), 0);
    return p;
  },
  async 'a name and two taps are enough'(b, base) {
    const p = await open(b, base);
    await look(p, '타워');
    await p.locator('.editor .primary').tap();
    await p.waitForSelector('.card');
    assert.equal(await text(p, '.sign h1'), '도쿄');
    return p;
  },
  async 'a pasted link asks for the name and is kept as the source'(b, base) {
    const p = await open(b, base);
    await p.locator('.dock .add').tap();
    await p.fill('#f-query', 'https://www.instagram.com/p/abc/'); await p.locator('.search button').tap();
    assert.match(await text(p, '.search'), /가게 이름을 적어주세요/);
    await p.fill('#f-query', '타워'); await p.locator('.search button').tap();
    await p.locator('.found button', { hasText: '고치기' }).tap();
    assert.equal(await p.inputValue('#f-link'), 'https://www.instagram.com/p/abc/');
    return p;
  },
  async 'many names are saved at once, and only the unclear ones ask for anything'(b, base) {
    const sheet = fakeSheet([saved({ id: 's9', placeId: 'B', name: '난바', chain: false, brand: '' })]);
    const p = await open(b, base, { live: true, api: sheet.handle });
    await look(p, '1. 도쿄 타워 https://example.com/t\n- 이치란 도톤보리점\n없는 가게\n이치란 난바점\n이름 모를 곳');
    assert.equal(await p.locator('.found li').count(), 5);
    assert.match(await p.locator('.found li').nth(2).innerText(), /찾지 못했습니다/);
    assert.match(await p.locator('.found li').nth(3).innerText(), /이미 저장된 장소/);
    assert.equal(await text(p, '.editor .primary'), '3곳 저장');
    await p.fill('#f-pass', 'fuji77'); await p.locator('.editor .primary').tap();
    assert.match(await text(p, '.error'), /이름 모를 곳: 식당, 상점, 명소 중에서/);
    assert.equal(sheet.places.length, 1, 'nothing is saved before the gap is filled');
    await p.locator('.kinds label', { hasText: '명소' }).tap();
    await p.locator('.found button', { hasText: '접기' }).tap();
    await p.locator('.found-head select').selectOption('공원');
    await p.locator('.editor .primary').tap();
    await p.waitForSelector('dialog', { state: 'detached' });
    assert.deepEqual(sheet.places.map(x => x.name).sort(), ['난바', '도쿄 타워', '이름 모를 곳', '이치란 도톤보리점']);
    assert.equal(sheet.places.find(x => x.name === '도쿄 타워').link, 'https://example.com/t');
    assert.equal(sheet.places.find(x => x.name === '이름 모를 곳').sub, '공원');
    await p.waitForSelector('.home');
    assert.equal(await p.locator('.stations a').count(), 2);
    return p;
  },
  async 'the passcode is asked once per device'(b, base) {
    const sheet = fakeSheet();
    const p = await open(b, base, { live: true, api: sheet.handle });
    await p.locator('.dock .add').tap();
    assert.ok(await p.locator('#f-pass').isHidden(), 'not asked before there is something to save');
    await p.fill('#f-query', '도쿄 타워'); await p.locator('.search button').tap();
    await p.fill('#f-pass', 'fuji77'); await p.locator('.editor .primary').tap();
    await p.waitForSelector('.card');
    await p.reload(); await p.waitForSelector('.card');
    await p.goto(base); await p.waitForSelector('.stations a');
    await look(p, '이치란 난바');
    assert.ok(await p.locator('#f-pass').isHidden());
    await p.locator('.editor .primary').tap();
    await p.waitForSelector('dialog', { state: 'detached' });
    assert.equal(sheet.places.length, 2);
    return p;
  },
  async 'places that fail to save stay on the list to try again'(b, base) {
    const sheet = fakeSheet();
    let broken = true;
    const p = await open(b, base, { live: true, api: r => {
      const body = r.request().postData() ?? '';
      return broken && body.includes('"add"') && body.includes('도쿄 타워') ? r.abort() : sheet.handle(r);
    } });
    await look(p, '도쿄 타워\n이치란 난바');
    await p.fill('#f-pass', 'fuji77'); await p.locator('.editor .primary').tap();
    await p.waitForFunction(() => /일부를 저장하지 못했습니다/.test(document.querySelector('.editor-body > .error').textContent));
    assert.deepEqual(await p.locator('.found b').allInnerTexts(), ['도쿄 타워']);
    broken = false;
    await p.locator('.editor .primary').tap();
    await p.waitForSelector('.card');
    assert.deepEqual(sheet.places.map(x => x.name), ['이치란 난바', '도쿄 타워']);
    return p;
  },
  async 'wrong passcode keeps what was typed, the right one saves'(b, base) {
    const sheet = fakeSheet();
    const p = await open(b, base, { live: true, api: sheet.handle });
    assert.match(await text(p, '.empty'), /아직 저장한 장소가 없습니다/);
    await look(p, '이치란');
    await p.locator('.found button', { hasText: '다른 후보 1곳' }).tap();
    assert.equal(await p.locator('.candidates label').count(), 2, 'places in Korea are left out');
    assert.match(await text(p, '.candidates label >> nth=0'), /식당[\s\S]*라멘 · 오사카/);
    await p.locator('.candidates label', { hasText: '난바점' }).tap();
    await p.locator('.candidates label', { hasText: '도톤보리' }).tap();
    assert.equal(await p.inputValue('#f-brand'), '이치란');
    await p.fill('#f-name', '이치란 본관');
    await p.fill('#f-pass', 'wrong'); await p.locator('.editor .primary').tap();
    await p.waitForFunction(() => /비밀번호가 맞지 않습니다/.test(document.querySelector('.editor-body > .error').textContent));
    assert.equal(await p.inputValue('#f-name'), '이치란 본관');
    await p.fill('#f-link', 'javascript:alert(1)'); await p.fill('#f-pass', 'fuji77'); await p.locator('.editor .primary').tap();
    assert.match(await text(p, '.error'), /https/);
    await p.fill('#f-link', ''); await p.locator('.editor .primary').tap();
    await p.waitForSelector('.card img');
    assert.equal(sheet.places[0].name, '이치란 본관');
    const stored = JSON.stringify(sheet.places[0]);
    assert.ok(!stored.includes('도톤보리점') && !stored.includes('일본 오사카'), 'Google name and address are not stored');
    return p;
  },
  async 'a second branch in the same city is left out unless chosen'(b, base) {
    const sheet = fakeSheet([saved()]);
    const p = await open(b, base, { live: true, api: sheet.handle });
    await look(p, '이치란 난바');
    assert.match(await text(p, '.found-note'), /오사카에 같은 프랜차이즈가 이미 있습니다/);
    assert.ok(await p.locator('.editor .primary').isDisabled());
    await p.locator('.found button', { hasText: '이 지점으로 바꾸기' }).tap();
    await p.fill('#f-pass', 'fuji77'); await p.locator('.editor .primary').tap();
    await p.waitForSelector('.card');
    assert.deepEqual(sheet.places.map(x => x.placeId), ['B']);
    assert.equal(await p.locator('.row-name').count(), 1);
    return p;
  },
  async 'editing a saved place keeps one branch per city'(b, base) {
    const sheet = fakeSheet([saved(), saved({ id: 's2', placeId: 'B', name: '난바', brand: '', chain: false })]);
    const p = await open(b, base, { live: true, api: sheet.handle });
    await p.locator('.stations a').tap(); await p.locator('.rows a', { hasText: '난바' }).tap();
    await p.locator('.manage button', { hasText: '수정' }).tap();
    await p.locator('.check').tap(); await p.fill('#f-brand', '이치란');
    await p.fill('#f-pass', 'fuji77'); await p.locator('.editor > footer .primary').tap();
    assert.match(await text(p, '.conflict'), /오사카에 같은 프랜차이즈가 이미 있습니다/);
    await p.locator('.conflict .primary').tap();
    await p.waitForSelector('dialog', { state: 'detached' });
    assert.deepEqual(sheet.places.map(x => x.id), ['s2']);
    return p;
  },
  async 'photo is requested only when a card opens, once, with a fallback icon'(b, base) {
    const sheet = fakeSheet([saved(), saved({ id: 's2', placeId: 'B', name: '난바', brand: '', chain: false })]);
    const p = await open(b, base, { live: true, api: sheet.handle });
    await p.locator('.stations a').tap(); await p.waitForSelector('.pin');
    assert.deepEqual(await p.evaluate(() => [window.__calls.photo, window.__calls.details]), [0, 0]);
    await p.locator('.rows a').first().tap(); await p.waitForSelector('.card img');
    assert.match(await text(p, '.card figcaption'), /Yuki/);
    await p.locator('.card .close').tap(); await p.locator('.rows a').first().tap(); await p.waitForSelector('.card img');
    assert.equal(await p.evaluate(() => window.__calls.photo), 1);
    await p.locator('.card .close').tap(); await p.locator('.rows a').nth(1).tap();
    await p.waitForFunction(() => window.__calls.photo === 2 && document.querySelector('.card .photo.none'));
    assert.equal(await p.evaluate(() => window.__calls.maps), 1, 'one map load per visit');
    return p;
  },
  async 'expired coordinates are fetched again'(b, base) {
    const sheet = fakeSheet([saved({ lat: null, lng: null, coordAt: '' })]);
    const p = await open(b, base, { live: true, api: sheet.handle });
    await p.locator('.stations a').tap();
    await p.waitForSelector('.pin');
    assert.equal(await p.evaluate(() => window.__calls.location), 1);
    return p;
  },
  async 'offline shows the last list with a notice; used-up quota is explained'(b, base) {
    const sheet = fakeSheet([saved()]);
    const p = await open(b, base, { live: true, api: sheet.handle });
    sheet.down = true;
    await p.reload(); await p.waitForSelector('.notice.warn');
    assert.equal(await p.locator('.stations a').count(), 1);
    await p.locator('.dock .add').tap();
    await p.fill('#f-query', 'quota'); await p.locator('.search button').tap();
    await p.waitForFunction(() => /무료 사용량/.test(document.querySelector('.editor-body > .error').textContent));
    assert.equal(await p.inputValue('#f-query'), 'quota', 'the name is not lost');
    return p;
  },
  async 'deleting needs confirmation and removes the place'(b, base) {
    const sheet = fakeSheet([saved()]);
    const p = await open(b, base, { live: true, api: sheet.handle });
    await p.locator('.stations a').tap(); await p.locator('.rows a').tap();
    await p.locator('.manage button', { hasText: '삭제' }).tap();
    assert.equal(sheet.places.length, 1);
    await p.fill('#f-pass', 'fuji77'); await p.locator('.editor .danger').tap();
    await p.waitForSelector('.home');
    assert.equal(sheet.places.length, 0);
    return p;
  },
};

(async () => {
  await new Promise(r => server.listen(0, r));
  const base = `http://localhost:${server.address().port}/`;
  const browser = await chromium.launch();
  const results = await Promise.all(Object.entries(tests).map(async ([name, run]) => {
    try {
      const page = await run(browser, base);
      assert.deepEqual(page.errors, []);
      assert.deepEqual(page.plain, [], 'every file carries its version');
      return [true, name];
    } catch (err) { return [false, name, err.message.split('\n').slice(0, 6).join('\n    ')]; }
  }));
  for (const [ok, name, why] of results) console.log(`${ok ? 'ok    ' : 'FAIL  '}${name}${why ? `\n    ${why}` : ''}`);
  await browser.close();
  server.close();
  process.exit(results.every(r => r[0]) ? 0 : 1);
})();
