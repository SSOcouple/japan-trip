// types: 구글 장소 종류, words: 이름에 들어 있으면 그 음식으로 본다.
const s = (name, icon, types = [], words = null) => ({ name, icon, types, words });

export const CATEGORIES = [
  {
    id: 'food', name: '식당', icon: '🍽️', color: '#c0392b',
    subs: [
      s('아부라소바', '🍜', [], /油そば|まぜそば|아부라\s?소바|마제\s?소바|(abura|maze)\s?soba/i),
      s('라멘', '🍜', ['ramen_restaurant'], /ラーメン|らーめん|拉麺|中華そば|中華蕎麦|つけ麺|라멘|츠케멘|ramen/i),
      s('우동', '🍜', ['udon_noodle_restaurant', 'udon_restaurant'], /うどん|우동|udon/i),
      s('소바', '🍜', ['soba_noodle_restaurant', 'soba_restaurant'], /そば|蕎麦|소바/),
      s('스시', '🍣', ['sushi_restaurant', 'conveyor_belt_sushi_restaurant'], /寿司|鮨|すし|스시|초밥|sushi/i),
      s('해산물', '🐟', ['seafood_restaurant', 'oyster_bar_restaurant'], /海鮮|해산물/),
      s('돈까스', '🐷', ['tonkatsu_restaurant'], /とんかつ|豚カツ|돈까스|돈카츠|tonkatsu/i),
      s('규카츠', '🥩', [], /牛カツ|牛かつ|규카츠/),
      s('튀김', '🍤', ['tempura_restaurant'], /天ぷら|天麩羅|텐푸라|덴푸라/),
      s('야키토리', '🍢', ['yakitori_restaurant'], /焼き鳥|焼鳥|やきとり|야키토리/),
      s('야키니쿠', '🥩', ['yakiniku_restaurant', 'barbecue_restaurant'], /焼肉|야키니쿠/),
      s('스키야키·샤브샤브', '🍲', ['sukiyaki_restaurant', 'shabu_shabu_restaurant', 'hot_pot_restaurant'], /すき焼|しゃぶ|스키야키|샤브/),
      s('오코노미야키', '🥞', ['okonomiyaki_restaurant'], /お好み焼|오코노미야키|もんじゃ|몬자/),
      s('타코야키', '🐙', ['takoyaki_restaurant'], /たこ焼|타코야키/),
      s('장어', '🍱', ['unagi_restaurant'], /うなぎ|鰻|우나기/),
      s('덮밥', '🍚', ['gyudon_restaurant'], /丼|규동|텐동/),
      s('카레', '🍛', ['japanese_curry_restaurant'], /カレー|카레|curry/i),
      s('이자카야', '🍶', ['japanese_izakaya_restaurant'], /居酒屋|이자카야/),
      s('파스타', '🍝', ['italian_restaurant'], /パスタ|파스타|스파게티/),
      s('피자', '🍕', ['pizza_restaurant'], /ピザ|피자/),
      s('햄버거', '🍔', ['hamburger_restaurant'], /バーガー|버거/),
      s('스테이크', '🥩', ['steak_house'], /ステーキ|스테이크/),
      s('중식', '🥟', ['chinese_restaurant', 'dumpling_restaurant', 'gyoza_restaurant'], /餃子|교자/),
      s('한식', '🍲', ['korean_restaurant'], null),
      s('카페', '☕', ['cafe', 'coffee_shop', 'tea_house', 'coffee_roastery'], /喫茶|珈琲|카페|커피/),
      s('빵집', '🥐', ['bakery'], /ベーカリー|베이커리/),
      s('디저트', '🍰', ['dessert_shop', 'dessert_restaurant', 'ice_cream_shop', 'confectionery', 'cake_shop', 'patisserie', 'candy_store', 'japanese_sweets_store'], /スイーツ|디저트|파르페|빙수/),
      s('바', '🍸', ['bar', 'pub', 'wine_bar', 'cocktail_bar'], null),
    ],
    general: /restaurant$|^restaurant|^meal_|^food|_house$/,
  },
  {
    id: 'shop', name: '상점', icon: '🛍️', color: '#22589c',
    subs: [
      s('편의점', '🏪', ['convenience_store']),
      s('할인점', '🛒', ['discount_store', 'discount_supermarket', 'warehouse_store']),
      s('드럭스토어', '💊', ['drugstore', 'pharmacy']),
      s('백화점', '🏬', ['department_store']),
      s('쇼핑몰', '🏬', ['shopping_mall']),
      s('슈퍼·시장', '🧺', ['supermarket', 'grocery_store', 'market', 'farmers_market', 'food_store']),
      s('옷·신발', '👕', ['clothing_store', 'shoe_store', 'womens_clothing_store', 'thrift_store', 'sportswear_store']),
      s('화장품', '💄', ['cosmetics_store']),
      s('문구·잡화', '✏️', ['home_goods_store', 'stationery_store', 'general_store', 'variety_store']),
      s('캐릭터·장난감', '🧸', ['toy_store', 'hobby_shop']),
      s('책방', '📚', ['book_store']),
      s('전자제품', '🎧', ['electronics_store', 'cell_phone_store']),
      s('기념품', '🎁', ['gift_shop']),
    ],
    general: /store$|_shop$/,
  },
  {
    id: 'sight', name: '명소', icon: '📍', color: '#2c7a43',
    subs: [
      s('신사', '⛩️', ['shinto_shrine']),
      s('절', '🛕', ['buddhist_temple']),
      s('성', '🏯', ['castle']),
      s('전망대', '🗼', ['observation_deck']),
      s('박물관·미술관', '🏛️', ['museum', 'art_gallery', 'art_museum', 'history_museum']),
      s('공원', '🌳', ['park', 'garden', 'botanical_garden', 'national_park', 'city_park']),
      s('온천', '♨️', ['public_bath', 'spa', 'sauna', 'hot_spring', 'onsen']),
      s('테마파크', '🎡', ['amusement_park', 'water_park', 'amusement_center']),
      s('동물원·수족관', '🐧', ['zoo', 'aquarium', 'wildlife_park']),
      s('역사 유적', '🏯', ['historical_landmark', 'historical_place', 'cultural_landmark', 'monument']),
      s('자연', '⛰️', ['beach', 'hiking_area', 'mountain_peak', 'lake', 'waterfall', 'scenic_spot', 'island']),
      s('거리', '🏮', ['plaza', 'neighborhood']),
    ],
    general: /^tourist_attraction$|^place_of_worship$|^visitor_center$|landmark$/,
  },
];

export const categoryById = id => CATEGORIES.find(c => c.id === id);

export function iconFor(category, sub) {
  const c = categoryById(category);
  if (!c) return '📍';
  return c.subs.find(x => x.name === sub)?.icon ?? c.icon;
}

function byType(type) {
  if (!type) return null;
  for (const c of CATEGORIES) {
    const hit = c.subs.find(x => x.types.includes(type));
    if (hit) return { category: c.id, sub: hit.name };
  }
  const c = CATEGORIES.find(x => x.general.test(type));
  return c ? { category: c.id, sub: '' } : null;
}

const byWord = text => text && CATEGORIES[0].subs.find(x => x.words?.test(text))?.name;

/** 확실하지 않은 세부 종류는 빈칸으로 둔다. */
export function guessCategory({ primaryType, types = [], typeLabel = '', name = '' } = {}) {
  let found = byType(primaryType);
  if (!found) {
    const all = types.map(byType).filter(Boolean);
    found = all.find(x => x.sub) ?? all[0] ?? null;
  }
  if (!found) {
    const dish = byWord(name) || byWord(typeLabel);
    return dish ? { category: 'food', sub: dish } : { category: '', sub: '' };
  }
  if (found.category === 'food') {
    return { category: 'food', sub: byWord(name) || found.sub || byWord(typeLabel) || '' };
  }
  return found;
}
