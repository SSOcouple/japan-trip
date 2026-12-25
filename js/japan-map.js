import { h } from './dom.js';
import { REGIONS } from './cities.js';
import { MAIN_PATH, INSET_PATH, projectMain, projectInset } from './japan-shape.js';

const NS = 'http://www.w3.org/2000/svg';
const s = (tag, attrs, ...kids) => {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  el.append(...kids);
  return el;
};

const W = 704, H = 804;
const INSET = { x: 470, y: 652, w: 224, h: 144 };

function locate(city) {
  if (city.lat < 28) {
    const [x, y] = projectInset(city.lat, city.lng);
    return [INSET.x + 8 + x, INSET.y + 4 + y];
  }
  return projectMain(city.lat, city.lng);
}

/** 장소가 있는 도시만 작은 역명판으로 보여주는 일본 지도 */
export function japanMap(entries) {
  const lines = s('g', { class: 'jp-lines' });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' },
    s('path', { d: MAIN_PATH, class: 'jp-land' }),
    s('rect', { ...INSET, width: INSET.w, height: INSET.h, rx: 6, class: 'jp-inset' }),
    s('g', { transform: `translate(${INSET.x + 8} ${INSET.y + 4})` }, s('path', { d: INSET_PATH, class: 'jp-land' })),
    lines);
  const signs = entries.map(({ city, count }) => h('a', {
    class: 'sign-mini', href: `#/city/${city.id}`, style: { '--band': REGIONS[city.region].color }, 'aria-label': `${city.name}, 장소 ${count}곳`,
  }, h('span', {}, city.name), h('b', {}, String(count))));
  const root = h('div', { class: 'jp' }, svg, signs);

  function layout() {
    const box = root.getBoundingClientRect();
    if (!box.width) return;
    const k = box.width / W;
    lines.replaceChildren();
    const dots = entries.map(e => locate(e.city).map(v => v * k));
    const placed = [];
    const hit = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
    signs.forEach((sign, i) => {
      const [x, y] = dots[i];
      const w = sign.offsetWidth, hgt = sign.offsetHeight;
      const spots = [];
      for (const gap of [10, 30, 54, 80, 110]) {
        spots.push([x + gap, y - hgt / 2], [x - gap - w, y - hgt / 2], [x + gap * 0.7, y + gap * 0.8], [x + gap * 0.7, y - gap * 0.8 - hgt],
          [x - w - gap * 0.7, y - gap * 0.8 - hgt], [x - w - gap * 0.7, y + gap * 0.8], [x - w / 2, y + gap], [x - w / 2, y - gap - hgt]);
      }
      const free = spots.map(([sx, sy]) => ({ x: sx, y: sy, w, h: hgt })).find(r =>
        r.x >= 8 && r.y >= 0 && r.x + w <= box.width - 8 && r.y + hgt <= box.height &&
        !placed.some(p => hit(p, { x: r.x - 4, y: r.y - 4, w: w + 8, h: hgt + 8 })) &&
        !dots.some(([dx, dy]) => hit({ x: dx - 6, y: dy - 6, w: 12, h: 12 }, r)));
      const r = free ?? { x: Math.min(Math.max(x + 10, 8), box.width - w - 8), y: y - hgt / 2, w, h: hgt };
      placed.push(r);
      sign.style.left = `${r.x}px`;
      sign.style.top = `${r.y}px`;
      const color = REGIONS[entries[i].city.region].color;
      const tx = Math.min(Math.max(x, r.x), r.x + w), ty = Math.min(Math.max(y, r.y), r.y + hgt);
      lines.append(s('line', { x1: x / k, y1: y / k, x2: tx / k, y2: ty / k, stroke: color, 'stroke-width': 2 / k }),
        s('circle', { cx: x / k, cy: y / k, r: 5 / k, fill: '#fff', stroke: color, 'stroke-width': 3 / k }));
    });
  }
  new ResizeObserver(layout).observe(root);
  document.fonts?.ready.then(layout);
  return root;
}
