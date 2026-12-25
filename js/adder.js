import { cityById, nearestCity } from './cities.js';
import { categoryById, guessCategory, iconFor } from './categories.js';
import { findSameBrand, guessBrand, looksLikeChain } from './franchise.js';
import { h } from './dom.js';
import { openShell } from './shell.js';
import { placeForm, problemOf } from './place-form.js';

/** 이름만 적으면 찾아서 채운다. 한 번에 한 곳씩 저장한다. */
export function openAdder({ city, places, store, google, demo, onSaved }) {
  const ui = openShell('장소 추가', store);
  let link = '';      // 이름과 함께, 또는 이름보다 먼저 붙여넣은 링크
  let typed = '';     // 지금 결과를 찾은 이름
  let found = [], index = 0, v = null, choice = '', opened = false;

  const query = h('input', { type: 'search', id: 'f-query', enterKeyHint: 'search', autocomplete: 'off', placeholder: '예: 바카라테이 에비스', oninput: clear });
  const find = h('button', { type: 'submit' }, '찾기');
  const hint = h('p', { class: 'hint', role: 'status' });
  const search = h('form', { class: 'field', onsubmit: e => { e.preventDefault(); lookUp(); } },
    h('label', { for: 'f-query' }, '가게나 명소 이름'), h('div', { class: 'search' }, query, find),
    h('p', { class: 'hint' }, demo ? '예시 화면에서는 이치란, 도쿄 타워만 새로 추가해 볼 수 있습니다.' : '동네 이름을 같이 적으면 더 정확합니다.'), hint);
  const head = h('div', { class: 'found-head' });
  const panel = h('div', { class: 'found-panel', hidden: true });
  const result = h('div', { class: 'found', hidden: true }, head, panel);
  const save = h('button', { type: 'button', class: 'primary', onclick: submit }, '저장');

  /* ---------- 찾기 ---------- */

  function clear() { // 이름을 고치면 앞서 찾은 곳이 저장되지 않게 한다
    hint.textContent = '';
    ui.error.textContent = '';
    found = [];
    v = null;
    toggle(false);
  }

  async function lookUp() {
    clear();
    const text = query.value;
    link = text.match(/https?:\/\/\S+/i)?.[0] ?? link;
    typed = text.replace(/https?:\/\/\S+/gi, ' ').replace(/\s+/g, ' ').trim();
    if (!typed) {
      if (text.trim()) { query.value = ''; hint.textContent = '링크만으로는 어떤 가게인지 알 수 없습니다. 링크는 보관했으니 가게 이름을 적어주세요.'; }
      query.focus();
      return;
    }
    query.value = typed;
    query.blur(); // 휴대폰 자판을 내려 결과가 보이게 한다
    find.disabled = true;
    hint.textContent = '찾는 중입니다';
    const name = typed;
    try {
      const list = await google.search(name, cityById(city));
      if (query.value !== name) return; // 찾는 동안 이름을 고쳤다
      hint.textContent = list.length ? '' : '찾지 못했습니다. 동네 이름을 붙이거나 일본어로 적어보세요.';
      found = list;
      const here = city ? found.findIndex(c => nearestCity(c.lat, c.lng)?.id === city) : 0;
      if (found.length) pick(Math.max(here, 0));
      update();
    } catch (err) {
      hint.textContent = '';
      ui.fail(err);
    } finally { find.disabled = false; }
  }

  function pick(i) {
    const c = found[i];
    const chain = looksLikeChain(found, i);
    index = i;
    choice = '';
    v = {
      placeId: c.placeId, name: v?.name || typed, link: v?.link ?? link, city: nearestCity(c.lat, c.lng)?.id ?? city ?? '',
      ...guessCategory({ ...c, name: `${c.name} ${typed}` }),
      chain, brand: chain ? guessBrand(c.name) : '', lat: c.lat, lng: c.lng, coordAt: new Date().toISOString(),
    };
  }

  /* ---------- 찾은 곳 ---------- */

  function judge() {
    if (!v) return { kind: 'none' };
    if (places().some(p => p.placeId === v.placeId)) return { kind: 'saved', text: '이미 저장된 장소입니다.' };
    const same = v.chain && v.city && choice !== 'separate' && findSameBrand(places(), v);
    if (same && choice === 'replace') return { kind: 'ready', replace: same, text: `'${same.name}' 대신 저장합니다.` };
    if (same) return { kind: 'brand', text: `${cityById(v.city).name}에 같은 프랜차이즈가 이미 있습니다: ${same.name}. 프랜차이즈는 도시마다 한 곳만 표시합니다.` };
    return { kind: 'ready' };
  }

  function update() {
    const status = judge();
    result.hidden = !v;
    save.disabled = status.kind !== 'ready';
    ui.passBox.hidden = store.hasPasscode || !v;
    if (!v) return;
    const c = found[index];
    const choose = (next, label) => h('button', { type: 'button', onclick: () => { choice = next; update(); } }, label);
    head.replaceChildren(
      h('span', { class: 'chip', 'aria-hidden': 'true', style: { '--c': categoryById(v.category)?.color ?? '#8a97a8' } }, iconFor(v.category, v.sub)),
      h('div', {}, h('b', {}, v.name || typed),
        kindLine(v.city, v.category, v.sub),
        !v.sub && v.category && !opened && subPicker(),
        h('p', { class: 'hint' }, `${c.name}, ${c.address}`),
        status.text && h('p', { class: 'found-note' }, status.text),
        h('div', { class: 'found-actions' },
          status.kind === 'brand' && choose('replace', '이 지점으로 바꾸기'),
          status.kind === 'brand' && choose('separate', '다른 가게로 추가'),
          h('button', { type: 'button', 'aria-expanded': String(opened), onclick: () => toggle(!opened) }, opened ? '접기' : found.length > 1 ? `고치기 (다른 후보 ${found.length - 1}곳)` : '고치기'))));
  }

  const kindLine = (cityId, category, sub) => h('p', { class: 'found-kind' },
    h('span', { class: 'kind-cat', style: { '--c': categoryById(category)?.color ?? '#55637a' } }, categoryById(category)?.name ?? '종류 모름'),
    [sub, cityById(cityId)?.name ?? '도시 모름'].filter(Boolean).join(' · '));

  function candidateKind(c) {
    const { category, sub } = guessCategory({ ...c, name: `${c.name} ${typed}` });
    return kindLine(nearestCity(c.lat, c.lng)?.id, category, sub);
  }

  // 구글이 세부 종류를 모르는 곳은 펼치지 않고 바로 고를 수 있게 한다.
  function subPicker() {
    const select = h('select', { 'aria-label': '세부 종류' }, h('option', { value: '' }, '세부 종류 고르기 (선택)'),
      categoryById(v.category).subs.map(s => h('option', { value: s.name }, `${s.icon} ${s.name}`)));
    select.onchange = () => { v.sub = select.value; update(); };
    return select;
  }

  function toggle(open) {
    opened = open;
    panel.hidden = !open;
    panel.replaceChildren();
    if (open) fillPanel();
    update();
  }

  function fillPanel() {
    const form = placeForm(v);
    const changed = () => { v = form.value(); update(); };
    form.el.addEventListener('input', changed);
    form.el.addEventListener('change', changed);
    panel.replaceChildren(...[found.length > 1 && h('fieldset', { class: 'candidates' }, h('legend', {}, '맞는 곳을 골라주세요'), found.map((c, i) => h('label', {},
      h('input', { type: 'radio', name: 'candidate', checked: i === index, onchange: () => { pick(i); fillPanel(); update(); } }),
      h('span', {}, h('b', {}, c.name), candidateKind(c), h('small', {}, c.address))))), form.el].filter(Boolean));
  }

  /* ---------- 저장 ---------- */

  async function submit() {
    const { kind, replace } = judge();
    if (kind !== 'ready') return;
    const problem = problemOf(v);
    if (problem) { if (!opened) toggle(true); ui.fail(problem); return; }
    await ui.run(save, async () => {
      await ui.signIn();
      const saved = replace ? await store.update(replace.id, v) : await store.add(v);
      ui.close();
      onSaved(saved, replace?.id);
    });
  }

  ui.open([search, result], save);
  update();
  query.focus();
}
