// 역명판 띠 색은 지역을 뜻한다.
export const REGIONS = {
  hokkaido: { name: '홋카이도', color: '#4c8f2f' },
  east: { name: '도호쿠·간토', color: '#14735a' },
  central: { name: '주부', color: '#c4600c' },
  west: { name: '간사이·주고쿠', color: '#1b62ad' },
  shikoku: { name: '시코쿠', color: '#0f7f9c' },
  kyushu: { name: '규슈·오키나와', color: '#c5302b' },
};

const list = [
  // id, 이름, 일본어, 로마자, 지역, 위도, 경도 (북쪽에서 남쪽 순서로 이동한다)
  ['asahikawa', '아사히카와', '旭川', 'Asahikawa', 'hokkaido', 43.7706, 142.365],
  ['otaru', '오타루', '小樽', 'Otaru', 'hokkaido', 43.1907, 140.9947],
  ['sapporo', '삿포로', '札幌', 'Sapporo', 'hokkaido', 43.0618, 141.3545],
  ['hakodate', '하코다테', '函館', 'Hakodate', 'hokkaido', 41.7687, 140.7288],
  ['aomori', '아오모리', '青森', 'Aomori', 'east', 40.8246, 140.74],
  ['sendai', '센다이', '仙台', 'Sendai', 'east', 38.2682, 140.8694],
  ['nikko', '닛코', '日光', 'Nikko', 'east', 36.7199, 139.6982],
  ['tokyo', '도쿄', '東京', 'Tokyo', 'east', 35.6812, 139.7671],
  ['yokohama', '요코하마', '横浜', 'Yokohama', 'east', 35.4437, 139.638],
  ['kamakura', '가마쿠라', '鎌倉', 'Kamakura', 'east', 35.3192, 139.5467],
  ['hakone', '하코네', '箱根', 'Hakone', 'east', 35.2324, 139.1069],
  ['kawaguchiko', '가와구치코', '河口湖', 'Kawaguchiko', 'central', 35.4983, 138.7689],
  ['shizuoka', '시즈오카', '静岡', 'Shizuoka', 'central', 34.9756, 138.3828],
  ['karuizawa', '가루이자와', '軽井沢', 'Karuizawa', 'central', 36.3485, 138.597],
  ['niigata', '니가타', '新潟', 'Niigata', 'central', 37.9161, 139.0364],
  ['matsumoto', '마쓰모토', '松本', 'Matsumoto', 'central', 36.238, 137.972],
  ['takayama', '다카야마', '高山', 'Takayama', 'central', 36.1461, 137.2522],
  ['kanazawa', '가나자와', '金沢', 'Kanazawa', 'central', 36.5613, 136.6562],
  ['nagoya', '나고야', '名古屋', 'Nagoya', 'central', 35.1815, 136.9066],
  ['kyoto', '교토', '京都', 'Kyoto', 'west', 35.0116, 135.7681],
  ['nara', '나라', '奈良', 'Nara', 'west', 34.6851, 135.8048],
  ['osaka', '오사카', '大阪', 'Osaka', 'west', 34.6937, 135.5023],
  ['kobe', '고베', '神戸', 'Kobe', 'west', 34.6901, 135.1955],
  ['himeji', '히메지', '姫路', 'Himeji', 'west', 34.8151, 134.6853],
  ['okayama', '오카야마', '岡山', 'Okayama', 'west', 34.6555, 133.9198],
  ['tottori', '돗토리', '鳥取', 'Tottori', 'west', 35.5011, 134.2351],
  ['matsue', '마쓰에', '松江', 'Matsue', 'west', 35.4681, 133.0484],
  ['hiroshima', '히로시마', '広島', 'Hiroshima', 'west', 34.3853, 132.4553],
  ['takamatsu', '다카마쓰', '高松', 'Takamatsu', 'shikoku', 34.3428, 134.0466],
  ['tokushima', '도쿠시마', '徳島', 'Tokushima', 'shikoku', 34.0703, 134.5548],
  ['kochi', '고치', '高知', 'Kochi', 'shikoku', 33.5597, 133.5311],
  ['matsuyama', '마쓰야마', '松山', 'Matsuyama', 'shikoku', 33.8392, 132.7657],
  ['kitakyushu', '기타큐슈', '北九州', 'Kitakyushu', 'kyushu', 33.8834, 130.8752],
  ['fukuoka', '후쿠오카', '福岡', 'Fukuoka', 'kyushu', 33.5902, 130.4017],
  ['beppu', '벳푸', '別府', 'Beppu', 'kyushu', 33.2846, 131.4914],
  ['yufuin', '유후인', '由布院', 'Yufuin', 'kyushu', 33.2634, 131.355],
  ['saga', '사가', '佐賀', 'Saga', 'kyushu', 33.2635, 130.3009],
  ['nagasaki', '나가사키', '長崎', 'Nagasaki', 'kyushu', 32.7503, 129.8777],
  ['kumamoto', '구마모토', '熊本', 'Kumamoto', 'kyushu', 32.8031, 130.7079],
  ['miyazaki', '미야자키', '宮崎', 'Miyazaki', 'kyushu', 31.9077, 131.4202],
  ['kagoshima', '가고시마', '鹿児島', 'Kagoshima', 'kyushu', 31.5966, 130.5571],
  ['okinawa', '오키나와', '沖縄', 'Okinawa', 'kyushu', 26.3344, 127.8056],
  ['miyakojima', '미야코지마', '宮古島', 'Miyakojima', 'kyushu', 24.8055, 125.2811],
  ['ishigaki', '이시가키', '石垣', 'Ishigaki', 'kyushu', 24.3448, 124.1572],
];

export const CITIES = list.map(([id, name, ja, en, region, lat, lng]) => ({ id, name, ja, en, region, lat, lng }));
const byId = new Map(CITIES.map(c => [c.id, c]));
export const cityById = id => byId.get(id);

const MAX_KM = 60;
export function distanceKm(aLat, aLng, bLat, bLng) {
  const rad = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * rad) / 2) ** 2 +
    Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(((bLng - aLng) * rad) / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function nearestCity(lat, lng) {
  let best = null;
  let min = MAX_KM;
  for (const c of CITIES) {
    const d = distanceKm(lat, lng, c.lat, c.lng);
    if (d < min) { min = d; best = c; }
  }
  return best;
}
