import test from 'node:test';
import assert from 'node:assert/strict';
import { inTurn, parseNames } from '../js/names.js';

test('a list copied from notes becomes clean names', () => {
  const { items } = parseNames('1. 바카라테이 에비스\n\n- 아부라소바 히로오\n•  후카가와   카마쇼\n바카라테이 에비스');
  assert.deepEqual(items.map(x => x.name), ['바카라테이 에비스', '아부라소바 히로오', '후카가와 카마쇼']);
});

test('names that start with a number are kept', () => {
  assert.deepEqual(parseNames('551 호라이\n7-Eleven\n21_21 디자인 사이트').items.map(x => x.name), ['551 호라이', '7-Eleven', '21_21 디자인 사이트']);
});

test('links go to the name on the same or neighbouring line', () => {
  assert.deepEqual(parseNames('가 https://a.test/1\n나\nhttps://a.test/2\nhttps://a.test/3\n다').items,
    [{ name: '가', link: 'https://a.test/1' }, { name: '나', link: 'https://a.test/2' }, { name: '다', link: 'https://a.test/3' }]);
  assert.deepEqual(parseNames('https://a.test/1'), { items: [], loose: 'https://a.test/1' });
});

test('work runs a few at a time and reaches every item', async () => {
  let now = 0, most = 0; const seen = [];
  await inTurn([1, 2, 3, 4, 5, 6, 7], 3, async x => { most = Math.max(most, ++now); await new Promise(r => setTimeout(r, 2)); seen.push(x); now--; });
  assert.equal(seen.length, 7); assert.equal(most, 3);
});
