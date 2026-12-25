import { CITIES } from './cities.js';
import { CATEGORIES } from './categories.js';
import { guessBrand } from './franchise.js';
import { h, safeLink } from './dom.js';

const CUSTOM = '__custom';

/** 저장하기 전에 채워야 할 것이 있으면 알려준다. */
export const problemOf = v => (!v.name ? '목록에 보일 이름을 넣어주세요.' : !v.category ? '식당, 상점, 명소 중에서 골라주세요.' : !v.city ? '도시를 골라주세요.'
  : v.link && !safeLink(v.link) ? '링크는 https://로 시작해야 합니다.' : '');

/** 자동으로 채운 내용을 고치는 칸 */
export function placeForm(v) {
  const name = h('input', { id: 'f-name', value: v.name, maxLength: 80 });
  const link = h('input', { type: 'url', id: 'f-link', inputMode: 'url', placeholder: 'https://', value: v.link ?? '' });
  const citySelect = h('select', { id: 'f-city' }, h('option', { value: '' }, '도시를 골라주세요'), CITIES.map(c => h('option', { value: c.id }, c.name)));
  citySelect.value = v.city;
  let category = v.category;
  const sub = h('select', { id: 'f-sub' });
  const custom = h('input', { 'aria-label': '세부 종류 직접 입력', maxLength: 30, placeholder: '예: 바지락밥' });
  const fillSubs = selected => {
    const subs = CATEGORIES.find(c => c.id === category)?.subs ?? [];
    sub.replaceChildren(h('option', { value: '' }, '세부 종류를 골라주세요'), ...subs.map(s => h('option', { value: s.name }, s.name)), h('option', { value: CUSTOM }, '직접 입력'));
    const known = !selected || subs.some(s => s.name === selected);
    sub.value = known ? selected : CUSTOM;
    custom.value = known ? '' : selected;
    custom.hidden = known;
  };
  sub.addEventListener('change', () => { custom.hidden = sub.value !== CUSTOM; if (!custom.hidden) custom.focus(); });
  fillSubs(v.sub);
  const kinds = h('fieldset', { class: 'kinds' }, h('legend', {}, '종류'), CATEGORIES.map(c => h('label', { style: { '--c': c.color } },
    h('input', { type: 'radio', name: 'category', value: c.id, checked: c.id === category, onchange: () => { category = c.id; fillSubs(''); } }),
    h('span', {}, `${c.icon} ${c.name}`))));
  const brand = h('input', { id: 'f-brand', value: v.brand, maxLength: 60, placeholder: '예: 이치란' });
  const brandField = h('div', { class: 'field', hidden: !v.chain }, h('label', { for: 'f-brand' }, '프랜차이즈 이름'), brand);
  const chain = h('input', { type: 'checkbox', checked: v.chain, onchange: () => { brandField.hidden = !chain.checked; if (chain.checked && !brand.value) brand.value = guessBrand(name.value); } });
  const el = h('div', { class: 'place-form' },
    h('div', { class: 'field' }, h('label', { for: 'f-name' }, '목록에 보일 이름'), name),
    kinds,
    h('div', { class: 'field' }, h('label', { for: 'f-sub' }, '세부 종류'), sub, custom),
    h('div', { class: 'field' }, h('label', { for: 'f-city' }, '도시'), citySelect),
    h('label', { class: 'check' }, chain, '지점이 여러 곳인 프랜차이즈'), brandField,
    h('div', { class: 'field' }, h('label', { for: 'f-link' }, '원본 링크 (선택)'), link));
  return {
    el,
    value: () => ({
      placeId: v.placeId, name: name.value.trim(), city: citySelect.value, category,
      sub: (sub.value === CUSTOM ? custom.value : sub.value).trim(), link: link.value.trim(),
      chain: chain.checked, brand: chain.checked ? brand.value.trim() : '', lat: v.lat, lng: v.lng, coordAt: v.coordAt,
    }),
  };
}
