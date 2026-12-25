import { cityById, nearestCity } from './cities.js';
import { categoryById, guessCategory, iconFor } from './categories.js';
import { findSameBrand, guessBrand, looksLikeChain } from './franchise.js';
import { h } from './dom.js';
import { messageFor } from './messages.js';
import { MAX_NAMES, inTurn, parseNames } from './names.js';
import { openShell } from './shell.js';
import { placeForm, problemOf } from './place-form.js';

/** 이름만 적으면 찾아서 채운다. 여러 줄이면 여러 곳을 한꺼번에 저장한다. */
export function openAdder({ city, places, store, google, demo, onSaved, onDone, onClose }) {
  const ui = openShell('장소 추가', store, onClose);
  let rows = [], opened = null, key = 0, looseLink = '';

  const names = h('textarea', { id: 'f-query', rows: 3, autocomplete: 'off', placeholder: '바카라테이 에비스\n아부라소바 히로오' });
  const find = h('button', { type: 'submit' }, '찾기');
  const hint = h('p', { class: 'hint', role: 'status' });
  const search = h('form', { class: 'field search', onsubmit: e => { e.preventDefault(); lookUp(); } },
    h('label', { for: 'f-query' }, '가게나 명소 이름'), names,
    h('p', { class: 'hint' }, demo ? '예시 화면에서는 이치란, 도쿄 타워만 새로 추가해 볼 수 있습니다.' : '여러 곳은 한 줄에 하나씩 적으세요. 동네 이름을 같이 적으면 더 정확합니다.'), find, hint);
  const list = h('ul', { class: 'found' });
  const save = h('button', { type: 'button', class: 'primary', onclick: submit }, '저장');

  /* ---------- 찾기 ---------- */

  async function lookUp() {
    ui.error.textContent = '';
    hint.textContent = '';
    const { items, loose } = parseNames(names.value);
    if (loose) looseLink = loose;
    if (!items.length) {
      if (loose) { names.value = ''; hint.textContent = '링크만으로는 어떤 가게인지 알 수 없습니다. 링크는 보관했으니 가게 이름을 적어주세요.'; }
      names.focus();
      return;
    }
    if (looseLink && !items[0].link) { items[0].link = looseLink; looseLink = ''; }
    const now = items.slice(0, MAX_NAMES), later = items.slice(MAX_NAMES);
    names.value = later.map(x => `${x.name} ${x.link}`.trim()).join('\n');
    if (later.length) hint.textContent = `한 번에 ${MAX_NAMES}곳까지 찾습니다. 나머지는 칸에 남겨두었습니다.`;
    names.blur(); // 휴대폰 자판을 내려 결과가 보이게 한다
    const added = now.map(({ name, link }) => ({ key: ++key, typed: name, link, found: null, v: null, choice: '' }));
    rows.push(...added);
    find.disabled = true;
    update();
    let stop = null;
    await inTurn(added, 4, async row => {
      if (stop) return;
      try { row.found = await google.search(row.typed, cityById(city)); } catch (err) { stop = err; return; }
      const here = city ? row.found.findIndex(c => nearestCity(c.lat, c.lng)?.id === city) : 0;
      if (row.found.length) pick(row, Math.max(here, 0));
      update();
    });
    find.disabled = false;
    if (stop) { // 못 찾아본 이름은 다시 적지 않아도 되게 돌려놓는다
      const left = added.filter(r => !r.found);
      rows = rows.filter(r => !left.includes(r));
      names.value = [...left.map(r => `${r.typed} ${r.link}`.trim()), names.value].filter(Boolean).join('\n');
      ui.fail(stop);
    }
    update();
  }

  function pick(row, i) {
    const c = row.found[i];
    const chain = looksLikeChain(row.found, i);
    row.index = i;
    row.choice = '';
    row.v = {
      placeId: c.placeId, name: row.v?.name || row.typed, link: row.v?.link ?? row.link, city: nearestCity(c.lat, c.lng)?.id ?? city ?? '',
      ...guessCategory({ ...c, name: `${c.name} ${row.typed}` }),
      chain, brand: chain ? guessBrand(c.name) : '', lat: c.lat, lng: c.lng, coordAt: new Date().toISOString(),
    };
  }

  /* ---------- 찾은 목록 ---------- */

  function judge(row, before) {
    if (!row.found) return { kind: 'wait' };
    if (!row.v) return { kind: 'none' };
    const { v } = row;
    if (places().some(p => p.placeId === v.placeId)) return { kind: 'skip', text: '이미 저장된 장소라서 넘어갑니다.' };
    if (before.some(p => p.placeId === v.placeId)) return { kind: 'skip', text: '위에 있는 곳과 같아서 넘어갑니다.' };
    const text = problemOf(v);
    if (text) return { kind: 'need', text };
    if (v.chain && row.choice !== 'separate') {
      const same = findSameBrand(places(), v);
      if (same && row.choice === 'replace') return { kind: 'ready', replace: same };
      const other = same ?? findSameBrand(before, v);
      if (other) return { kind: 'brand', same, text: `${cityById(v.city).name}에 같은 프랜차이즈가 이미 있습니다: ${other.name}. 도시마다 한 곳만 표시하므로 넘어갑니다.` };
    }
    return { kind: 'ready' };
  }

  function update() {
    const before = [];
    for (const row of rows) {
      row.status = judge(row, before);
      if (row.status.kind === 'ready') before.push({ ...row.v, id: `row${row.key}` });
      row.el ??= h('li', {}, row.head = h('div', { class: 'found-head' }), row.panel = h('div', { class: 'found-panel', hidden: true }));
      row.head.replaceChildren(...headOf(row));
    }
    const els = rows.map(r => r.el);
    if (els.length !== list.children.length || els.some((el, i) => list.children[i] !== el)) list.replaceChildren(...els);
    const n = rows.filter(r => ['ready', 'need'].includes(r.status.kind)).length;
    save.textContent = n > 1 ? `${n}곳 저장` : '저장';
    save.disabled = !n || rows.some(r => r.status.kind === 'wait');
    ui.passBox.hidden = store.hasPasscode || !n;
  }

  function headOf(row) {
    const { v, status } = row;
    const drop = h('button', { type: 'button', class: 'drop', 'aria-label': `${row.typed} 빼기`, onclick: () => { rows = rows.filter(r => r !== row); if (opened === row) opened = null; update(); } }, '×');
    const say = (text, cls = 'found-note') => h('p', { class: cls }, text);
    if (status.kind === 'wait') return [h('span', { class: 'chip' }), h('div', {}, h('b', {}, row.typed), say('찾는 중입니다', 'hint')), drop];
    if (status.kind === 'none') {
      return [h('span', { class: 'chip', 'aria-hidden': 'true' }, '?'), h('div', {}, h('b', {}, row.typed), say('찾지 못했습니다. 동네 이름을 붙이거나 일본어로 적어보세요.'),
        h('div', { class: 'found-actions' }, h('button', { type: 'button', onclick: () => { rows = rows.filter(r => r !== row); names.value = [names.value, `${row.typed} ${row.link}`.trim()].filter(Boolean).join('\n'); update(); names.focus(); } }, '다시 적기'))), drop];
    }
    const c = row.found[row.index];
    const choose = (choice, label) => h('button', { type: 'button', onclick: () => { row.choice = choice; update(); } }, label);
    return [
      h('span', { class: 'chip', 'aria-hidden': 'true', style: { '--c': categoryById(v.category)?.color ?? '#8a97a8' } }, iconFor(v.category, v.sub)),
      h('div', {}, h('b', {}, v.name || row.typed),
        kindLine(v.city, v.category, v.sub),
        !v.sub && v.category && opened !== row && subPicker(row),
        h('p', { class: 'hint' }, `${c.name}, ${c.address}`),
        status.text && say(status.text), row.failed && say(row.failed, 'error'),
        status.replace && say(`'${status.replace.name}' 대신 저장합니다.`),
        h('div', { class: 'found-actions' },
          status.kind === 'brand' && [status.same && choose('replace', '이 지점으로 바꾸기'), choose('separate', '다른 가게로 추가')].filter(Boolean),
          h('button', { type: 'button', 'aria-expanded': String(opened === row), onclick: () => toggle(row) }, opened === row ? '접기' : row.found.length > 1 ? `고치기 (다른 후보 ${row.found.length - 1}곳)` : '고치기'))),
      drop];
  }

  const kindLine = (cityId, category, sub) => h('p', { class: 'found-kind' },
    h('span', { class: 'kind-cat', style: { '--c': categoryById(category)?.color ?? '#55637a' } }, categoryById(category)?.name ?? '종류 모름'),
    [sub, cityById(cityId)?.name ?? '도시 모름'].filter(Boolean).join(' · '));

  function candidateKind(c, typed) {
    const { category, sub } = guessCategory({ ...c, name: `${c.name} ${typed}` });
    return kindLine(nearestCity(c.lat, c.lng)?.id, category, sub);
  }

  // 구글이 세부 종류를 모르는 곳은 펼치지 않고 바로 고를 수 있게 한다.
  function subPicker(row) {
    const select = h('select', { 'aria-label': `${row.typed} 세부 종류` }, h('option', { value: '' }, '세부 종류 고르기 (선택)'),
      categoryById(row.v.category).subs.map(s => h('option', { value: s.name }, `${s.icon} ${s.name}`)));
    select.onchange = () => { row.v.sub = select.value; update(); };
    return select;
  }

  function toggle(row, open = opened !== row) {
    if (opened) { opened.panel.replaceChildren(); opened.panel.hidden = true; }
    opened = open ? row : null;
    if (opened) fillPanel(row);
    update();
  }

  function fillPanel(row) {
    const form = placeForm(row.v);
    const changed = () => { row.v = form.value(); update(); };
    form.el.addEventListener('input', changed);
    form.el.addEventListener('change', changed);
    row.panel.hidden = false;
    row.panel.replaceChildren(...[row.found.length > 1 && h('fieldset', { class: 'candidates' }, h('legend', {}, '맞는 곳을 골라주세요'), row.found.map((c, i) => h('label', {},
      h('input', { type: 'radio', name: 'candidate', checked: i === row.index, onchange: () => { pick(row, i); fillPanel(row); update(); } }),
      h('span', {}, h('b', {}, c.name), candidateKind(c, row.typed), h('small', {}, c.address))))), form.el].filter(Boolean));
  }

  /* ---------- 저장 ---------- */

  async function submit() {
    if (names.value.trim()) {
      await lookUp();
      if (!ui.error.textContent && rows.length) ui.fail('방금 적은 곳을 찾았습니다. 확인하고 저장을 다시 눌러주세요.');
      return;
    }
    const need = rows.find(r => r.status.kind === 'need');
    if (need) { toggle(need, true); ui.fail(`${need.v.name || need.typed}: ${need.status.text}`); return; }
    const todo = rows.filter(r => r.status.kind === 'ready');
    if (!todo.length) return;
    await ui.run(save, async () => {
      await ui.signIn();
      const done = new Map();
      let stop = null, n = 0;
      if (todo.length > 1) save.textContent = `저장하는 중 0/${todo.length}`;
      await inTurn(todo, 3, async row => {
        if (stop) return;
        const old = row.status.replace;
        row.failed = '';
        try { done.set(row, { place: old ? await store.update(old.id, row.v) : await store.add(row.v), replaced: old?.id }); } catch (err) {
          if (['passcode', 'locked', 'setup'].includes(err.code)) { stop = err; return; } // 어느 곳이든 똑같이 막힌다
          row.failed = messageFor(err);
        }
        if (todo.length > 1) save.textContent = `저장하는 중 ${++n}/${todo.length}`;
      });
      const saved = todo.filter(r => done.has(r)).map(r => done.get(r));
      rows = rows.filter(r => !done.has(r));
      if (saved.length) onSaved(saved);
      if (stop) throw stop;
      const failed = rows.filter(r => r.failed);
      if (failed.length) throw Object.assign(new Error(), { code: 'partial' });
      ui.close();
      onDone(saved);
    });
    update();
  }

  ui.open([search, list], save);
  update();
  names.focus();
}
