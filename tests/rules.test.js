import test from 'node:test';
import assert from 'node:assert/strict';
import { CITIES, cityById, nearestCity } from '../js/cities.js';
import { PREFECTURES } from '../js/japan-shape.js';
import { CATEGORIES, guessCategory, iconFor } from '../js/categories.js';
import { guessBrand, findSameBrand, looksLikeChain } from '../js/franchise.js';

test('places land in the right city', () => {
  assert.equal(nearestCity(35.6506, 139.7214).id, 'tokyo');     // Hiroo
  assert.equal(nearestCity(34.6690, 135.5016).id, 'osaka');     // Dotonbori
  assert.equal(nearestCity(34.9671, 135.7727).id, 'kyoto');     // Fushimi Inari
  assert.equal(nearestCity(35.6329, 139.8804).id, 'tokyo');     // Disneyland
  assert.equal(nearestCity(30, 160), null);
});

test('each city takes the colour of its prefecture', () => {
  assert.equal(PREFECTURES.length, 47);
  const pref = id => PREFECTURES[cityById(id).pref - 1].name;
  assert.deepEqual(['sapporo', 'hakone', 'karuizawa', 'kobe', 'beppu', 'ishigaki'].map(pref), ['홋카이도', '가나가와현', '나가노현', '효고현', '오이타현', '오키나와현']);
  const bands = ['kyoto', 'osaka', 'nara', 'kobe'].map(id => cityById(id).band);
  assert.equal(new Set(bands).size, 4, 'neighbours differ');
  for (const c of CITIES) assert.match(c.band, /^#[0-9a-f]{6}$/);
});

test('city ids are unique and resolvable', () => {
  assert.equal(new Set(CITIES.map(c => c.id)).size, CITIES.length);
  for (const c of CITIES) assert.equal(cityById(c.id), c);
  assert.equal(cityById('nope'), undefined);
});

test('category is guessed from Google type, dish in the name, or label', () => {
  assert.deepEqual(guessCategory({ primaryType: 'yakitori_restaurant', name: '바카라테이' }), { category: 'food', sub: '야키토리' });
  assert.deepEqual(guessCategory({ primaryType: 'japanese_restaurant', name: 'うどん 慎' }), { category: 'food', sub: '우동' });
  assert.deepEqual(guessCategory({ primaryType: 'ramen_restaurant', name: '油そば 東京油組総本店' }), { category: 'food', sub: '아부라소바' });
  assert.deepEqual(guessCategory({ primaryType: 'restaurant', name: '신', typeLabel: '우동 전문점' }), { category: 'food', sub: '우동' });
  assert.deepEqual(guessCategory({ primaryType: 'shinto_shrine', name: '후시미 이나리' }), { category: 'sight', sub: '신사' });
  assert.deepEqual(guessCategory({ primaryType: 'discount_store', name: '돈키호테' }), { category: 'shop', sub: '할인점' });
});

test('names as Google really returns them', () => {
  assert.equal(guessCategory({ primaryType: 'ramen_restaurant', name: 'Tokyo Abura Soba Hiroo Branch' }).sub, '아부라소바');
  assert.equal(guessCategory({ primaryType: 'ramen_restaurant', name: '아부라 소바 시부야구미' }).sub, '아부라소바');
});

test('中華そば is ramen, not soba', () => {
  assert.equal(guessCategory({ primaryType: 'japanese_restaurant', name: '中華そば 青葉' }).sub, '라멘');
});

test('an unknown dish stays blank instead of being invented', () => {
  assert.deepEqual(guessCategory({ primaryType: 'japanese_restaurant', name: '深川釜匠' }), { category: 'food', sub: '' });
  assert.deepEqual(guessCategory({}), { category: '', sub: '' });
});

test('a dish word in a shop or sight name does not turn it into a restaurant', () => {
  assert.equal(guessCategory({ primaryType: 'museum', name: '컵누들 라멘 박물관' }).category, 'sight');
});

test('every category and dish has an icon', () => {
  for (const c of CATEGORIES) {
    assert.ok(iconFor(c.id, ''));
    for (const s of c.subs) assert.ok(iconFor(c.id, s.name));
  }
  assert.equal(iconFor('food', '바지락밥'), iconFor('food', ''));
});

test('brand is the name without its branch', () => {
  assert.equal(guessBrand('이치란 도톤보리점'), '이치란');
  assert.equal(guessBrand('一蘭 道頓堀店 本館'), '一蘭');
  assert.equal(guessBrand('Tokyo Abura Soba Hiroo Branch'), 'Tokyo Abura Soba');
  assert.equal(guessBrand('본점'), '본점');
  assert.equal(guessBrand('  오사카성 '), '오사카성');
});

test('one branch per city', () => {
  const places = [
    { id: '1', city: 'osaka', brand: '이치란' },
    { id: '2', city: 'tokyo', brand: '스타벅스' },
    { id: '3', city: 'tokyo', brand: '' },
  ];
  assert.equal(findSameBrand(places, { city: 'osaka', brand: ' 이치란 ' }).id, '1');
  assert.equal(findSameBrand(places, { city: 'tokyo', brand: '스타벅스 커피' }).id, '2');
  assert.equal(findSameBrand(places, { city: 'tokyo', brand: '이치란' }), undefined);
  assert.equal(findSameBrand(places, { city: 'osaka', brand: '이치란', exceptId: '1' }), undefined);
  assert.equal(findSameBrand(places, { city: 'tokyo', brand: '' }), undefined);
});

test('chains are spotted from branch names or sibling results', () => {
  const c = [{ name: '이치란 도톤보리점' }, { name: '바카라테이' }, { name: '후카가와 카마쇼' }];
  assert.equal(looksLikeChain(c, 0), true);
  assert.equal(looksLikeChain(c, 1), false);
  assert.equal(looksLikeChain([{ name: '스타벅스 시부야' }, { name: '스타벅스 신주쿠' }], 0), true);
});
