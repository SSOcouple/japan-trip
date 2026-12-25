import { h } from './dom.js';
import { TONES } from './cities.js';
import { PREFECTURES, projectMain, projectInset } from './japan-shape.js';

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

const land = key => PREFECTURES.filter(p => p[key]).map(p => s('path', { d: p[key], class: 'jp-land', fill: TONES[p.tone].land }));

const hit = (a, b, m = 0) => a.x < b.x + b.w + m && b.x < a.x + a.w + m && a.y < b.y + b.h + m && b.y < a.y + a.h + m;
const nearest = (r, [x, y]) => [Math.min(Math.max(x, r.x), r.x + r.w), Math.min(Math.max(y, r.y), r.y + r.h)];
const side = (a, b, c) => Math.sign((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]));
const cross = (a, b, c, d) => side(a, b, c) * side(a, b, d) < 0 && side(c, d, a) * side(c, d, b) < 0;
const through = (a, b, r) => {
  const p = [[r.x, r.y], [r.x + r.w, r.y], [r.x + r.w, r.y + r.h], [r.x, r.y + r.h]];
  return p.some((c, i) => cross(a, b, c, p[(i + 1) % 4]));
};

// 이름표가 땅을 얼마나 가리는지(0~1) 재는 작은 그림. 바다 쪽 자리를 고르는 데 쓴다.
let mask = null;
function landMask() {
  if (mask) return mask;
  const c = document.createElement('canvas');
  c.width = W / 8; c.height = Math.ceil(H / 8);
  const g = c.getContext('2d');
  g.scale(1 / 8, 1 / 8);
  for (const p of PREFECTURES) if (p.d) g.fill(new Path2D(p.d));
  const { data } = g.getImageData(0, 0, c.width, c.height);
  return (mask = (x, y) => data[(Math.floor(y / 8) * c.width + Math.floor(x / 8)) * 4 + 3] > 127);
}

/**
 * 이름표 자리를 정한다. 서로 겹치거나 다른 도시의 점을 가리지 않고, 이어주는 선이 짧고 엇갈리지 않는 자리를 고른다.
 * 끝까지 겹치는 이름표는 뺀다. 저장한 장소가 있는 도시(keep)는 빼지 않는다.
 */
export function placeSigns(dots, sizes, keep, width, height, landUnder = () => 0) {
  const spots = dots.map(([x, y], i) => {
    const [w, h] = sizes[i], out = [];
    for (const gap of [9, 18, 30, 44, 60, 80, 104]) {
      for (let t = 0; t < 16; t++) {
        const cos = Math.cos(t * Math.PI / 8), sin = Math.sin(t * Math.PI / 8);
        const r = { x: x + cos * gap + (Math.abs(cos) < 0.1 ? -w / 2 : cos < 0 ? -w : 0), y: y + sin * gap + (Math.abs(sin) < 0.1 ? -h / 2 : sin < 0 ? -h : 0), w, h };
        r.x = Math.min(Math.max(r.x, 6), width - w - 6);
        if (r.y < 2 || r.y + h > height - 2 || hit(r, { x: x - 6, y: y - 6, w: 12, h: 12 })) continue;
        r.end = nearest(r, dots[i]);
        r.cost = Math.hypot(r.end[0] - x, r.end[1] - y) + landUnder(r) * 26;
        dots.forEach((d, j) => {
          if (j === i) return;
          if (hit(r, { x: d[0] - 6, y: d[1] - 6, w: 12, h: 12 })) r.cost += 400;
          if (through(dots[i], r.end, { x: d[0] - 6, y: d[1] - 6, w: 12, h: 12 })) r.cost += 60;
        });
        out.push(r);
      }
    }
    return out.sort((a, b) => a.cost - b.cost);
  });
  const pick = spots.map(list => list[0]);
  const clash = (a, i, b, j) => (hit(a, b, 3) ? 1000 : 0) + (cross(dots[i], a.end, dots[j], b.end) ? 80 : 0) +
    (through(dots[i], a.end, b) ? 120 : 0) + (through(dots[j], b.end, a) ? 120 : 0);
  const total = (r, i) => pick.reduce((sum, o, j) => (o && j !== i ? sum + clash(r, i, o, j) : sum), r.cost);
  const settle = () => {
    for (let round = 0; round < 12; round++) {
      let moved = false;
      pick.forEach((now, i) => {
        if (!now) return;
        let best = now, min = total(now, i) - 0.01;
        for (const r of spots[i]) {
          if (r.cost >= min) break;
          const c = total(r, i);
          if (c < min) { min = c; best = r; }
        }
        if (best !== now) { pick[i] = best; moved = true; }
      });
      if (!moved) break;
    }
  };
  settle();
  for (;;) {
    let worst = -1, max = 399;
    pick.forEach((r, i) => { if (r && !keep[i] && total(r, i) > max) { max = total(r, i); worst = i; } });
    if (worst < 0) return pick;
    pick[worst] = null;
    settle();
  }
}

/** 도(현)마다 색이 다른 일본 지도 위에 도시를 작은 역명판으로 보여준다 */
export function japanMap(entries) {
  const lines = s('g', { class: 'jp-lines' });
  const svg = s('svg', { viewBox: `0 0 ${W} ${H}`, 'aria-hidden': 'true' },
    ...land('d'),
    s('rect', { ...INSET, width: INSET.w, height: INSET.h, rx: 6, class: 'jp-inset' }),
    s('g', { transform: `translate(${INSET.x + 8} ${INSET.y + 4})` }, ...land('inset')),
    lines);
  const signs = entries.map(({ city, count }) => h('a', {
    class: count ? 'sign-mini has' : 'sign-mini', href: `#/city/${city.id}`, style: { '--band': city.band }, 'aria-label': count ? `${city.name}, 장소 ${count}곳` : city.name,
  }, h('span', {}, city.name), count > 0 && h('b', {}, String(count))));
  const root = h('div', { class: 'jp' }, svg, signs);

  function layout() {
    const box = root.getBoundingClientRect();
    if (!box.width) return;
    const k = box.width / W;
    const isLand = landMask();
    lines.replaceChildren();
    const dots = entries.map(e => locate(e.city).map(v => v * k));
    const boxes = placeSigns(dots, signs.map(el => [el.offsetWidth, el.offsetHeight]), entries.map(e => e.count > 0), box.width, box.height, r => {
      let n = 0;
      for (const fx of [0.1, 0.37, 0.63, 0.9]) for (const fy of [0.15, 0.5, 0.85]) if (isLand((r.x + r.w * fx) / k, (r.y + r.h * fy) / k)) n++;
      return n / 12;
    });
    boxes.forEach((r, i) => {
      signs[i].style.visibility = r ? '' : 'hidden'; // 아래 도시 목록에는 그대로 있다
      if (!r) return;
      signs[i].style.left = `${r.x}px`;
      signs[i].style.top = `${r.y}px`;
      const [x, y] = dots[i], [tx, ty] = nearest(r, dots[i]);
      const color = entries[i].city.band;
      lines.append(s('line', { x1: x / k, y1: y / k, x2: tx / k, y2: ty / k, stroke: color, 'stroke-width': 2 / k }),
        s('circle', { cx: x / k, cy: y / k, r: 5 / k, fill: '#fff', stroke: color, 'stroke-width': 3 / k }));
    });
  }
  new ResizeObserver(layout).observe(root);
  document.fonts?.ready.then(layout);
  return root;
}
