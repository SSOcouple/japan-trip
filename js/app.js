import { MAPS_KEY, API_URL } from './config.js';
import { CITIES, REGIONS, cityById } from './cities.js';
import { CATEGORIES, categoryById, iconFor } from './categories.js';
import { h, safeLink } from './dom.js';
import { japanMap } from './japan-map.js';
import { openAdder } from './adder.js';
import { openEditor, openRemover } from './editor.js';
import { messageFor } from './messages.js';

const app = document.getElementById('app');
const demo = !MAPS_KEY || !API_URL;
const { store, google } = demo
  ? (await import('./demo.js')).createDemo()
  : {
      store: (await import('./store.js')).createStore({ apiUrl: API_URL, fetch: window.fetch.bind(window), storage: localStorage }),
      google: (await import('./google.js')).createGoogle(MAPS_KEY),
    };

const state = { places: [], loading: true, stale: false, filter: 'all', error: null };
const cityOrder = new Map(CITIES.map((c, i) => [c.id, i]));

export function toast(text) {
  const el = document.getElementById('toast');
  el.textContent = text;
  el.classList.add('on');
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove('on'), 3200);
}

/* ---------- 목록과 주소(뒤로 가기가 되도록 화면마다 주소를 둔다) ---------- */

function cities() {
  const groups = Map.groupBy ? Map.groupBy(state.places, p => p.city) : state.places.reduce((m, p) => m.set(p.city, [...(m.get(p.city) ?? []), p]), new Map());
  return [...groups].filter(([id]) => cityById(id))
    .map(([id, places]) => ({ city: cityById(id), places, count: places.length }))
    .sort((a, b) => cityOrder.get(a.city.id) - cityOrder.get(b.city.id));
}

// 지도와 앞뒤 도시: 주요 도시에 저장한 장소가 있는 도시를 더한 것
function shownCities(also) {
  const counts = new Map(cities().map(e => [e.city.id, e.count]));
  return CITIES.filter(c => c.major || counts.has(c.id) || c.id === also).map(city => ({ city, count: counts.get(city.id) ?? 0 }));
}

function route() {
  const [, page, city, place] = location.hash.split('/').map(decodeURIComponent);
  return page === 'city' && cityById(city) ? { city, place } : {};
}

function render() {
  const { city, place } = route();
  if (city) renderCity(city, place);
  else renderHome();
}

const notice = (home = true) => [
  demo && home && h('p', { class: 'notice' }, '예시 화면입니다. 구글 등록을 마치면 실제 장소를 검색하고 함께 저장할 수 있습니다.'),
  state.stale && h('p', { class: 'notice warn' }, '연결이 안 되어 마지막으로 본 목록을 보여줍니다.'),
];

const addButton = city => h('button', { type: 'button', class: 'add', disabled: state.loading, onclick: () => add(city) }, '장소 추가');

/* ---------- 일본 지도 ---------- */

function renderHome() {
  closeCard();
  cityView = null;
  document.title = '일본 여행 지도';
  const entries = cities();
  app.className = 'home';
  app.replaceChildren(
    h('section', { class: 'home-map' },
      h('header', { class: 'home-head' }, h('h1', {}, '일본 여행 지도')),
      japanMap(shownCities())),
    h('section', { class: 'line', 'aria-busy': state.loading && 'true' },
      ...notice(),
      state.error && h('div', { class: 'empty' }, h('p', {}, messageFor(state.error)), h('button', { type: 'button', class: 'plain', onclick: start }, '다시 불러오기')),
      !state.error && !entries.length && h('div', { class: 'empty' }, h('p', {}, state.loading ? '저장한 장소를 불러오는 중입니다.' : '아직 저장한 장소가 없습니다. 도시를 고르거나 가게 이름을 넣어보세요.')),
      h('ol', { class: 'stations' }, entries.map(({ city, places }) => h('li', { style: { '--band': city.band } },
        h('a', { href: `#/city/${city.id}` },
          h('span', { class: 'st-name' }, city.name), h('span', { class: 'st-ja', lang: 'ja' }, city.ja),
          h('span', { class: 'st-counts' }, CATEGORIES.map(c => {
            const n = places.filter(p => p.category === c.id).length;
            return n > 0 && h('span', {}, h('span', { role: 'img', 'aria-label': c.name }, c.icon), String(n));
          })))))),
      h('div', { class: 'all-cities' }, h('h2', {}, '모든 도시'),
        Object.entries(REGIONS).map(([region, name]) => h('section', {}, h('h3', {}, name),
          h('ul', {}, CITIES.filter(c => c.region === region).map(c => h('li', {}, h('a', { href: `#/city/${c.id}`, style: { '--band': c.band } }, c.name)))))))),
    h('div', { class: 'dock' }, addButton()));
}

/* ---------- 도시 지도 ---------- */

let cityView = null; // 도시를 옮겨 다녀도 지도는 한 번만 연다.
const mapHost = h('div', { class: 'map-canvas' });
let mapReady = null;
let mapError = null;

function openMap() {
  mapReady ??= google.createMap(mapHost, id => { location.hash = `#/city/${route().city}/${id}`; })
    .catch(err => { mapReady = null; throw err; });
  return mapReady;
}

function visible(city) {
  return state.places.filter(p => p.city === city && (state.filter === 'all' || p.category === state.filter));
}

function sign(city) {
  const line = shownCities(city.id).map(e => e.city);
  const i = line.indexOf(city);
  const side = (c, cls) => (c ? h('a', { href: `#/city/${c.id}`, class: cls }, c.name) : h('span', { class: cls }));
  return h('header', { class: 'sign', style: { '--band': city.band } },
    h('a', { class: 'back', href: '#/', 'aria-label': '일본 지도로 돌아가기' }, '일본 지도'),
    h('h1', {}, city.name),
    h('p', {}, h('span', { lang: 'ja' }, city.ja), h('span', { lang: 'en' }, city.en)),
    h('nav', { class: 'band', 'aria-label': '앞뒤 도시' }, side(line[i - 1], 'prev'), h('i', {}), side(line[i + 1], 'next')));
}

function renderCity(id, placeId) {
  const city = cityById(id);
  const changed = cityView?.id !== id;
  if (changed) state.filter = 'all';
  document.title = `${city.name} - 일본 여행 지도`;
  const inCity = state.places.filter(p => p.city === id);
  const list = visible(id);
  const scroll = changed ? 0 : app.querySelector('.places')?.scrollTop ?? 0;
  app.className = 'city';
  const status = h('p', { class: 'map-status', hidden: true });
  app.replaceChildren(sign(city),
    h('section', { class: 'map', 'aria-label': `${city.name} 지도` }, mapHost, status),
    h('section', { class: 'places' }, ...notice(false),
      h('div', { class: 'filters', role: 'group', 'aria-label': '종류' },
        [{ id: 'all', name: '전체' }, ...CATEGORIES].map(c => {
          const n = c.id === 'all' ? inCity.length : inCity.filter(p => p.category === c.id).length;
          return h('button', { type: 'button', 'aria-pressed': String(state.filter === c.id), disabled: n === 0 && c.id !== 'all', onclick: () => { state.filter = c.id; cityView = null; renderKeepingFilter(id); } }, c.name, h('b', {}, String(n)));
        })),
      list.length
        ? h('ul', { class: 'rows' }, list.map(p => h('li', {}, h('a', { href: `#/city/${id}/${encodeURIComponent(p.id)}`, style: { '--c': categoryById(p.category)?.color } },
            h('span', { class: 'chip', 'aria-hidden': 'true' }, iconFor(p.category, p.sub)),
            h('span', { class: 'row-name' }, p.name),
            h('span', { class: 'row-kind' }, p.sub || categoryById(p.category)?.name),
            p.chain && h('span', { class: 'tag' }, '지점 여러 곳')))))
        : h('p', { class: 'empty' }, state.loading ? '저장한 장소를 불러오는 중입니다.' : `${city.name}에 저장한 장소가 없습니다.`)),
    h('div', { class: 'dock' }, addButton(id)));
  app.querySelector('.places').scrollTop = scroll;

  const signature = JSON.stringify([id, state.filter, inCity.map(p => [p.id, p.name, p.category, p.sub, p.lat, p.lng])]);
  const redraw = cityView?.signature !== signature;
  cityView = { id, signature };
  drawMap(city, list, placeId, redraw, status);
  if (placeId) {
    const p = inCity.find(x => x.id === placeId);
    if (p) openCard(p); else closeCard();
  } else closeCard();
}

function renderKeepingFilter(id) {
  cityView = { id, signature: '' };
  renderCity(id, route().place);
}

// 카드가 덮는 만큼 비켜서 고른 핀이 보이게 한다.
function cover() {
  if (matchMedia('(min-width: 860px)').matches) return { x: 200, y: 0 };
  return { x: 0, y: Math.max(0, mapHost.getBoundingClientRect().bottom - innerHeight * 0.38) / 2 - 14 };
}

const asked = new Set();
async function drawMap(city, list, placeId, redraw, status) {
  try {
    if (mapError) throw mapError;
    const map = await openMap();
    if (route().city !== city.id) return;
    if (redraw) map.show(list.filter(p => p.lat != null), city);
    map.select(placeId, cover());
  } catch (err) {
    status.textContent = messageFor(err);
    status.hidden = false;
    if (cityView?.id === city.id) cityView.signature = ''; // 다음에 열 때 핀을 다시 그린다
  }
  // 30일이 지나 지워진 좌표는 다시 불러온다.
  const missing = list.filter(p => p.lat == null && !asked.has(p.id));
  if (!missing.length) return;
  await Promise.all(missing.map(async p => {
    asked.add(p.id);
    try {
      Object.assign(p, await google.location(p.placeId), { coordAt: new Date().toISOString() });
      if (store.hasPasscode) store.saveCoords(p.id, p.lat, p.lng).catch(() => {});
    } catch { /* 목록에는 그대로 남고 지도에만 표시되지 않는다 */ }
  }));
  if (route().city === city.id) render();
}

window.addEventListener('google-key-refused', () => {
  mapError = Object.assign(new Error('key'), { code: 'key' });
  if (route().city) render();
});

/* ---------- 장소 카드 ---------- */

let card = null;
const detailsCache = new Map(); // 같은 가게를 다시 열어도 사진 한도를 또 쓰지 않는다.
function details(placeId) {
  if (!detailsCache.has(placeId)) {
    const p = google.details(placeId);
    detailsCache.set(placeId, p);
    p.catch(() => detailsCache.delete(placeId));
  }
  return detailsCache.get(placeId);
}

function closeCard() {
  card?.el.remove();
  card = null;
}

const mapsSearch = (query, placeId) => `https://www.google.com/maps/search/?${new URLSearchParams({ api: 1, query, ...(placeId && !placeId.startsWith('demo-') ? { query_place_id: placeId } : {}) })}`;

function openCard(p) {
  if (card?.id === p.id && card.version === JSON.stringify(p)) { app.append(card.el); return; }
  closeCard();
  const city = cityById(p.city);
  const back = () => { location.hash = `#/city/${p.city}`; };
  const icon = () => h('div', { class: 'photo none', style: { '--c': categoryById(p.category)?.color } }, h('span', { 'aria-hidden': 'true' }, iconFor(p.category, p.sub)));
  let photo = icon();
  const official = h('p', { class: 'official' });
  const address = h('p', { class: 'address' }, '주소를 불러오는 중입니다');
  const mapLink = h('a', { class: 'primary', target: '_blank', rel: 'noopener', href: mapsSearch(`${p.name} ${city.name}`, p.placeId) }, '구글맵에서 열기');
  const link = safeLink(p.link);
  const el = h('article', { class: 'card', 'aria-label': p.name, tabIndex: -1 },
    h('button', { type: 'button', class: 'close', 'aria-label': '닫기', onclick: back }, '×'),
    photo,
    h('div', { class: 'card-body' },
      h('h2', {}, p.name), official,
      h('p', { class: 'kind' }, h('span', { class: 'kind-cat', style: { '--c': categoryById(p.category)?.color } }, categoryById(p.category)?.name), p.sub),
      address,
      h('div', { class: 'actions' }, mapLink, link && h('a', { target: '_blank', rel: 'noopener noreferrer', href: link }, '원본 링크')),
      p.chain && h('p', { class: 'branches' }, '지점이 여러 곳 있습니다. ',
        h('a', { target: '_blank', rel: 'noopener', href: mapsSearch(`${p.brand || p.name} ${city.name}`) }, `${city.name}의 다른 지점 찾기`)),
      h('div', { class: 'manage' },
        h('button', { type: 'button', onclick: () => edit(p) }, '수정'),
        h('button', { type: 'button', onclick: () => remove(p) }, '삭제'))));
  card = { id: p.id, version: JSON.stringify(p), el };
  app.append(el);
  el.focus({ preventScroll: true });

  details(p.placeId).then(d => {
    if (d.name && d.name !== p.name) official.textContent = d.name;
    address.textContent = d.address || '주소가 없습니다';
    if (d.url) mapLink.href = d.url;
    if (d.photo) {
      const img = h('img', { alt: `${p.name} 사진`, src: d.photo.src });
      const by = d.photo.by && h('figcaption', {}, '사진: ', safeLink(d.photo.byUrl) ? h('a', { target: '_blank', rel: 'noopener', href: d.photo.byUrl }, d.photo.by) : d.photo.by);
      const figure = h('figure', { class: 'photo' }, img, by);
      img.onerror = () => figure.replaceWith(icon());
      photo.replaceWith(figure);
      photo = figure;
    }
  }).catch(err => { address.textContent = messageFor(err); });
}

/* ---------- 추가, 수정, 삭제 ---------- */

const common = { store, google, demo, places: () => state.places };
const keep = (place, replaced) => { state.places = [...state.places.filter(p => p.id !== place.id && p.id !== replaced), place]; };

function add(city) {
  openAdder({
    ...common, city,
    onSaved(items) { for (const { place, replaced } of items) keep(place, replaced); },
    onDone(items) {
      const [first] = items.map(x => x.place);
      const oneCity = items.every(x => x.place.city === first.city);
      toast(items.length > 1 ? `${items.length}곳을 추가했습니다` : `${cityById(first.city).name}에 추가했습니다`);
      go(items.length === 1 ? `#/city/${first.city}/${encodeURIComponent(first.id)}` : oneCity ? `#/city/${first.city}` : '#/');
    },
    onClose: render, // 일부만 저장하고 닫아도 저장한 곳이 보이게 한다
  });
}

function edit(place) {
  openEditor({
    ...common, place,
    onSaved(saved, replaced) {
      keep(saved, replaced);
      toast('수정했습니다');
      go(`#/city/${saved.city}/${encodeURIComponent(saved.id)}`);
    },
  });
}

function remove(place) {
  openRemover({
    ...common, place,
    onRemoved() {
      state.places = state.places.filter(p => p.id !== place.id);
      toast('삭제했습니다');
      go(state.places.some(p => p.city === place.city) ? `#/city/${place.city}` : '#/');
    },
  });
}

function go(hash) {
  if (location.hash === hash) render(); else location.hash = hash;
}

async function start() {
  state.error = null;
  state.loading = true;
  render(); // 목록을 기다리는 동안에도 지도와 도시는 바로 보여준다
  try { Object.assign(state, await store.list()); } catch (err) { state.error = err; }
  state.loading = false;
  render();
}

window.addEventListener('hashchange', render);
window.addEventListener('keydown', e => {
  if (e.key === 'Escape' && card && !document.querySelector('dialog[open]')) location.hash = `#/city/${route().city}`;
});
start();
