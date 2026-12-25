import { pin } from './pins.js';

const JAPAN = { north: 45.8, south: 24, west: 122.8, east: 146 };
const inJapan = (lat, lng) => lat > JAPAN.south && lat < JAPAN.north && lng > JAPAN.west && lng < JAPAN.east;

export class GoogleError extends Error {
  constructor(code, cause) { super(code, { cause }); this.code = code; }
}

function toError(err) {
  const text = `${err?.code ?? ''} ${err?.name ?? ''} ${err?.message ?? err}`;
  return new GoogleError(/QUOTA|EXHAUSTED|OVER_QUERY|429/i.test(text) ? 'quota' : /DENIED|KEY|403|REFERER|REFERRER/i.test(text) ? 'key' : 'google', err);
}

/** 구글 지도: 가게 검색, 상세 정보와 사진, 도시 지도 */
export function createGoogle(key) {
  let loading;
  function load() {
    loading ??= new Promise((resolve, reject) => {
      window.__googleReady = () => resolve(window.google.maps);
      window.gm_authFailure = () => window.dispatchEvent(new Event('google-key-refused'));
      const script = document.createElement('script');
      const q = new URLSearchParams({ key, v: 'weekly', language: 'ko', region: 'JP', loading: 'async', callback: '__googleReady' });
      script.src = `https://maps.googleapis.com/maps/api/js?${q}`;
      script.onerror = () => { loading = undefined; script.remove(); reject(new GoogleError('network')); };
      document.head.append(script);
    });
    return loading;
  }
  const places = async () => (await load()).importLibrary('places');

  async function fetchPlace(placeId, fields) {
    const { Place } = await places();
    const place = new Place({ id: placeId, requestedLanguage: 'ko' });
    try { await place.fetchFields({ fields }); } catch (err) { throw toError(err); }
    return place;
  }

  return {
    /** near 를 주면 그 도시에 가까운 곳을 먼저 찾는다. */
    async search(query, near) {
      const { Place } = await places();
      let found;
      try {
        ({ places: found } = await Place.searchByText({
          textQuery: query, language: 'ko', region: 'jp', maxResultCount: 6,
          ...(near ? { locationBias: { center: { lat: near.lat, lng: near.lng }, radius: 30000 } } : { locationRestriction: JAPAN }),
          fields: ['id', 'displayName', 'formattedAddress', 'location', 'primaryType', 'primaryTypeDisplayName', 'types'],
        }));
      } catch (err) { throw toError(err); }
      return (found ?? [])
        .filter(p => p.location && inJapan(p.location.lat(), p.location.lng()) && !/대한민국|South Korea/.test(p.formattedAddress ?? ''))
        .map(p => ({
          placeId: p.id, name: p.displayName ?? '', address: (p.formattedAddress ?? '').replace(/^일본\s*/, ''),
          lat: p.location.lat(), lng: p.location.lng(),
          primaryType: p.primaryType ?? '', types: p.types ?? [], typeLabel: p.primaryTypeDisplayName ?? '',
        }));
    },

    async details(placeId) {
      const p = await fetchPlace(placeId, ['displayName', 'formattedAddress', 'googleMapsURI', 'photos']);
      const photo = p.photos?.[0];
      const by = photo?.authorAttributions?.[0];
      return {
        name: p.displayName ?? '', address: (p.formattedAddress ?? '').replace(/^일본\s*/, ''), url: p.googleMapsURI ?? '',
        photo: photo ? { src: photo.getURI({ maxWidth: 900, maxHeight: 700 }), by: by?.displayName ?? '', byUrl: by?.uri ?? '' } : null,
      };
    },

    async location(placeId) {
      const p = await fetchPlace(placeId, ['location']);
      return { lat: p.location.lat(), lng: p.location.lng() };
    },

    async createMap(el, onSelect) {
      const maps = await load();
      const [{ Map: GoogleMap, OverlayView }, { LatLngBounds, LatLng }] = await Promise.all([maps.importLibrary('maps'), maps.importLibrary('core')]);
      const map = new GoogleMap(el, {
        center: { lat: 35.68, lng: 139.76 }, zoom: 12, gestureHandling: 'greedy', clickableIcons: false,
        mapTypeControl: false, streetViewControl: false, fullscreenControl: false, cameraControl: false, zoomControl: false,
      });

      class Pin extends OverlayView {
        constructor(place) { super(); this.at = new LatLng(place.lat, place.lng); this.el = pin(place, onSelect); }
        onAdd() { OverlayView.preventMapHitsFrom?.(this.el); this.getPanes().overlayMouseTarget.append(this.el); }
        draw() {
          const p = this.getProjection()?.fromLatLngToDivPixel(this.at);
          if (p) { this.el.style.left = `${p.x}px`; this.el.style.top = `${p.y}px`; }
        }
        onRemove() { this.el.remove(); }
      }

      let pins = new Map();
      return {
        show(list, city) {
          for (const p of pins.values()) p.setMap(null);
          pins = new Map(list.map(place => [place.id, new Pin(place)]));
          for (const p of pins.values()) p.setMap(map);
          if (list.length > 1) {
            const b = new LatLngBounds();
            list.forEach(p => b.extend({ lat: p.lat, lng: p.lng }));
            map.fitBounds(b, 52);
          } else {
            map.setCenter(list[0] ?? city);
            map.setZoom(list.length ? 15 : 12);
          }
        },
        select(id, cover = { x: 0, y: 0 }) {
          for (const [k, p] of pins) p.el.classList.toggle('selected', k === id);
          const p = pins.get(id);
          if (p) { map.setCenter(p.at); map.panBy(cover.x, cover.y); }
        },
      };
    },
  };
}
