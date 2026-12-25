import { StoreError } from './store.js';
import { pin } from './pins.js';

// 구글 등록 전에 화면을 보기 위한 예시. 위치는 대략적이다.
const now = () => new Date().toISOString();
const D = (id, name, official, address, city, category, sub, lat, lng, more = {}) => ({ id, name, official, address, city, category, sub, lat, lng, link: '', chain: false, brand: '', ...more });
const CATALOG = [
  D('d1', '쿠시야 바카라테이', '串や 馬加羅亭', '도쿄도 시부야구 에비스 3-4-3 1층', 'tokyo', 'food', '야키토리', 35.6453, 139.7165),
  D('d2', '도쿄 아부라소바 히로오점', '東京油組総本店 広尾組', '도쿄도 시부야구 히로오 5-3-12', 'tokyo', 'food', '아부라소바', 35.6506, 139.7214, { chain: true, brand: '도쿄 아부라소바' }),
  D('d3', '후카가와 카마쇼', '深川釜匠', '도쿄도 고토구 시라카와 2-1-13', 'tokyo', 'food', '바지락밥', 35.6815, 139.801),
  D('d4', '센소지', '浅草寺', '도쿄도 다이토구 아사쿠사 2-3-1', 'tokyo', 'sight', '절', 35.7148, 139.7967),
  D('d5', '이치란 도톤보리점 별관', '一蘭 道頓堀店 別館', '오사카부 오사카시 주오구 도톤보리 1-4-16', 'osaka', 'food', '라멘', 34.6685, 135.503, { chain: true, brand: '이치란' }),
  D('d6', '돈키호테 도톤보리점', 'ドン・キホーテ 道頓堀店', '오사카부 오사카시 주오구 소에몬초', 'osaka', 'shop', '할인점', 34.6693, 135.5027, { chain: true, brand: '돈키호테' }),
  D('d7', '오사카성', '大阪城', '오사카부 오사카시 주오구 오사카조 1-1', 'osaka', 'sight', '성', 34.6873, 135.5262),
  D('d8', '후시미 이나리 신사', '伏見稲荷大社', '교토부 교토시 후시미구 후카쿠사 야부노우치초 68', 'kyoto', 'sight', '신사', 34.9671, 135.7727),
  D('d9', '오호리 공원', '大濠公園', '후쿠오카현 후쿠오카시 주오구 오호리코엔', 'fukuoka', 'sight', '공원', 33.5861, 130.3764),
  D('d10', '삿포로 맥주박물관', 'サッポロビール博物館', '홋카이도 삿포로시 히가시구 기타7조히가시 9-1-1', 'sapporo', 'sight', '박물관·미술관', 43.0715, 141.369),
];
const EXTRA = [
  D('e1', '이치란 도톤보리점 본관', '一蘭 道頓堀店 本館', '오사카부 오사카시 주오구 소에몬초', 'osaka', 'food', '라멘', 34.6695, 135.5033),
  D('e2', '이치란 시부야점', '一蘭 渋谷店', '도쿄도 시부야구 진난', 'tokyo', 'food', '라멘', 35.6612, 139.7008),
  D('e3', '도쿄 타워', '東京タワー', '도쿄도 미나토구 시바코엔 4-2-8', 'tokyo', 'sight', '전망대', 35.6586, 139.7454),
];
const TYPES = { 라멘: 'ramen_restaurant', 야키토리: 'yakitori_restaurant', 전망대: 'observation_deck', 신사: 'shinto_shrine', 절: 'buddhist_temple', 성: 'castle', 공원: 'park', 할인점: 'discount_store', '박물관·미술관': 'museum' };

export function createDemo() {
  const toPlace = ({ official, address, ...p }) => ({ ...p, placeId: `demo-${p.id}`, coordAt: now(), addedAt: now() });
  let places = CATALOG.map(toPlace);
  const all = [...CATALOG, ...EXTRA];
  const source = placeId => all.find(d => `demo-${d.id}` === placeId);
  const index = id => {
    const i = places.findIndex(p => p.id === id);
    if (i < 0) throw new StoreError('not_found');
    return i;
  };
  let n = 0;

  const store = {
    hasPasscode: true,
    list: async () => ({ places: [...places], stale: false }),
    signIn: async () => {},
    signOut() {},
    async add(place) {
      if (places.some(p => p.placeId === place.placeId)) throw new StoreError('duplicate');
      const saved = { ...place, id: `new${++n}`, addedAt: now() };
      places = [...places, saved];
      return saved;
    },
    async update(id, place) { const i = index(id); places = places.with(i, { ...place, id }); return places[i]; },
    async remove(id) { index(id); places = places.filter(p => p.id !== id); },
    saveCoords: async () => {},
  };

  const google = {
    async search(query) {
      const words = query.toLowerCase().split(/\s+/).filter(Boolean);
      const score = d => words.filter(w => `${d.name} ${d.official}`.toLowerCase().includes(w)).length;
      return all.filter(score).sort((a, b) => score(b) - score(a))
        .map(d => ({ placeId: `demo-${d.id}`, name: d.name, address: d.address, lat: d.lat, lng: d.lng, primaryType: TYPES[d.sub] ?? 'restaurant', types: [], typeLabel: '' }));
    },
    async details(placeId) {
      const d = source(placeId);
      return { name: d?.official ?? '', address: d?.address ?? '', url: '', photo: null };
    },
    async location(placeId) { const d = source(placeId); return { lat: d.lat, lng: d.lng }; },
    async createMap(el, onSelect) {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'vendor/leaflet/leaflet.css';
      await new Promise(done => { css.onload = css.onerror = done; document.head.prepend(css); });
      const L = await import('../vendor/leaflet/leaflet-src.esm.js');
      const map = L.map(el, { zoomControl: false }).setView([35.68, 139.76], 12);
      map.attributionControl.setPrefix(false);
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(map);
      let pins = new Map();
      return {
        show(list, city) {
          map.invalidateSize();
          for (const p of pins.values()) p.marker.remove();
          pins = new Map(list.map(place => {
            const button = pin(place, onSelect);
            const marker = L.marker([place.lat, place.lng], { icon: L.divIcon({ html: button, className: 'pin-holder', iconSize: [0, 0] }), keyboard: false }).addTo(map);
            return [place.id, { marker, button }];
          }));
          if (list.length > 1) map.fitBounds(list.map(p => [p.lat, p.lng]), { padding: [52, 52], animate: false });
          else map.setView([list[0]?.lat ?? city.lat, list[0]?.lng ?? city.lng], list.length ? 15 : 12, { animate: false });
        },
        select(id, cover = { x: 0, y: 0 }) {
          for (const [k, p] of pins) { p.button.classList.toggle('selected', k === id); p.marker.setZIndexOffset(k === id ? 1000 : 0); }
          const p = pins.get(id);
          if (p) map.setView(p.marker.getLatLng(), map.getZoom(), { animate: false }).panBy([cover.x, cover.y], { animate: false });
        },
      };
    },
  };
  return { store, google };
}
