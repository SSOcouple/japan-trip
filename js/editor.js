import { CITIES, cityById } from './cities.js';
import { CATEGORIES, guessCategory } from './categories.js';
import { guessBrand, looksLikeChain } from './franchise.js';
import { h, safeLink } from './dom.js';
import { messageFor } from './messages.js';

const CUSTOM = '__custom';

/** 이름 검색 > 후보 선택 > 확인 > 저장. 수정과 삭제도 여기서 한다. */
export function openEditor({ place, remove, city, store, google, demo, sameBrand, nearestCity, onSaved, onRemoved }) {
  const dialog = h('dialog', { class: 'editor', 'aria-label': remove ? '장소 삭제' : place ? '장소 수정' : '장소 추가', onclose: () => dialog.remove() });
  const error = h('p', { class: 'error', role: 'alert' });
  const fail = err => { error.textContent = typeof err === 'string' ? err : messageFor(err); error.scrollIntoView({ block: 'nearest' }); };
  const head = title => h('header', {}, h('h2', {}, title), h('button', { type: 'button', class: 'close', 'aria-label': '닫기', onclick: () => dialog.close() }, '×'));

  const passcode = h('input', { type: 'password', id: 'f-pass', autocomplete: 'current-password' });
  const passcodeField = () => !store.hasPasscode && h('div', { class: 'field' }, h('label', { for: 'f-pass' }, '비밀번호'), passcode, h('p', { class: 'hint' }, '처음 한 번만 넣으면 이 기기에서는 다시 묻지 않습니다.'));

  async function signIn() {
    if (store.hasPasscode) return;
    if (!passcode.value) throw Object.assign(new Error(), { code: 'passcode' });
    await store.signIn(passcode.value.trim());
  }

  async function run(button, work) {
    error.textContent = '';
    const label = button.textContent;
    button.disabled = true;
    button.textContent = '저장하는 중';
    try { await work(); } catch (err) {
      if (err.code === 'passcode' && store.hasPasscode) { store.signOut(); showPasscode(); }
      fail(err);
    } finally { button.disabled = false; button.textContent = label; }
  }
  function showPasscode() {
    const field = passcodeField();
    if (field && !passcode.isConnected) error.before(field);
  }

  if (remove) {
    const button = h('button', { type: 'button', class: 'primary danger' }, '삭제');
    button.onclick = () => run(button, async () => { await signIn(); await store.remove(place.id); dialog.close(); onRemoved(place); });
    dialog.append(head('장소 삭제'), h('div', { class: 'editor-body' }, h('p', {}, `'${place.name}' 장소를 목록에서 지웁니다. 함께 쓰는 모두에게서 사라집니다.`), passcodeField(), error),
      h('footer', {}, h('button', { type: 'button', onclick: () => dialog.close() }, '취소'), button));
  } else {
    const link = h('input', { type: 'url', id: 'f-link', inputMode: 'url', placeholder: 'https://', value: place?.link ?? '' });
    const confirm = h('div', { class: 'confirm' });
    const save = h('button', { type: 'button', class: 'primary', disabled: !place }, '저장');
    let form = null;

    const query = h('input', { type: 'search', id: 'f-query', enterKeyHint: 'search', autocomplete: 'off', placeholder: '예: 바카라테이 에비스' });
    const results = h('div', { class: 'results', 'aria-live': 'polite' });
    const find = h('button', { type: 'submit' }, '찾기');
    const search = h('form', { class: 'field', onsubmit: onSearch },
      h('label', { for: 'f-query' }, '가게나 명소 이름'), h('div', { class: 'search' }, query, find),
      h('p', { class: 'hint' }, demo ? '예시 화면에서는 이치란, 도쿄 타워만 새로 추가해 볼 수 있습니다.' : '동네나 도시 이름을 같이 넣으면 더 정확합니다.'));

    async function onSearch(e) {
      e.preventDefault();
      error.textContent = '';
      const text = query.value.trim();
      if (!text) return;
      if (/^https?:\/\//i.test(text)) {
        link.value = text;
        query.value = '';
        results.replaceChildren(h('p', { class: 'hint' }, '링크만으로는 어떤 가게인지 알 수 없습니다. 링크는 보관했으니 가게 이름을 넣어주세요.'));
        query.focus();
        return;
      }
      find.disabled = true;
      confirm.replaceChildren();
      form = null;
      save.disabled = true;
      results.replaceChildren(h('p', { class: 'hint' }, '찾는 중입니다'));
      try {
        const found = await google.search(text);
        results.replaceChildren(found.length
          ? h('fieldset', { class: 'candidates' }, h('legend', {}, found.length > 1 ? '맞는 곳을 골라주세요' : '이곳이 맞는지 확인해 주세요'), found.map((c, i) => h('label', {},
              h('input', { type: 'radio', name: 'candidate', checked: found.length === 1, onchange: () => choose(found, i, text) }),
              h('span', {}, h('b', {}, c.name), h('small', {}, c.address)))))
          : h('p', { class: 'hint' }, '찾지 못했습니다. 동네 이름을 붙이거나 일본어 이름으로 찾아보세요.'));
        if (found.length === 1) choose(found, 0, text); // 한 곳뿐이면 바로 채운다
      } catch (err) {
        results.replaceChildren();
        fail(err);
      } finally { find.disabled = false; }
    }

    function choose(found, i, typed) {
      const c = found[i];
      const near = nearestCity(c.lat, c.lng);
      const chain = looksLikeChain(found, i);
      form = details({
        placeId: c.placeId, name: typed, city: near?.id ?? city ?? '', ...guessCategory({ ...c, name: `${c.name} ${typed}` }),
        chain, brand: chain ? guessBrand(c.name) : '', lat: c.lat, lng: c.lng, coordAt: new Date().toISOString(),
      });
      confirm.replaceChildren(form.el);
      save.disabled = false;
      form.el.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    }

    function details(v) {
      const name = h('input', { id: 'f-name', value: v.name, maxLength: 80 });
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
      sub.onchange = () => { custom.hidden = sub.value !== CUSTOM; if (!custom.hidden) custom.focus(); };
      fillSubs(v.sub);
      const kinds = h('fieldset', { class: 'kinds' }, h('legend', {}, '종류'), CATEGORIES.map(c => h('label', { style: { '--c': c.color } },
        h('input', { type: 'radio', name: 'category', value: c.id, checked: c.id === category, onchange: () => { category = c.id; fillSubs(''); } }),
        h('span', {}, `${c.icon} ${c.name}`))));
      const brand = h('input', { id: 'f-brand', value: v.brand, maxLength: 60, placeholder: '예: 이치란' });
      const brandField = h('div', { class: 'field', hidden: !v.chain }, h('label', { for: 'f-brand' }, '프랜차이즈 이름'), brand);
      const chain = h('input', { type: 'checkbox', checked: v.chain, onchange: () => { brandField.hidden = !chain.checked; if (chain.checked && !brand.value) brand.value = guessBrand(name.value); } });
      const el = h('div', {},
        h('div', { class: 'field' }, h('label', { for: 'f-name' }, '목록에 보일 이름'), name),
        kinds,
        h('div', { class: 'field' }, h('label', { for: 'f-sub' }, '세부 종류'), sub, custom),
        h('div', { class: 'field' }, h('label', { for: 'f-city' }, '도시'), citySelect),
        h('label', { class: 'check' }, chain, '지점이 여러 곳인 프랜차이즈'), brandField);
      return {
        el,
        value: () => ({
          placeId: v.placeId, name: name.value.trim(), city: citySelect.value, category,
          sub: (sub.value === CUSTOM ? custom.value : sub.value).trim(), link: link.value.trim(),
          chain: chain.checked, brand: chain.checked ? brand.value.trim() : '', lat: v.lat, lng: v.lng, coordAt: v.coordAt,
        }),
      };
    }

    async function submit(button, { replace, separate } = {}) {
      const v = form.value();
      const problem = !v.name ? '목록에 보일 이름을 넣어주세요.' : !v.category ? '식당, 상점, 명소 중에서 골라주세요.' : !v.city ? '도시를 골라주세요.'
        : v.link && !safeLink(v.link) ? '링크는 https://로 시작해야 합니다.' : '';
      if (problem) { fail(problem); return; }
      const same = !replace && !separate && v.chain && sameBrand({ city: v.city, brand: v.brand, exceptId: place?.id });
      if (same) { askBranch(same, v); return; }
      await run(button, async () => {
        await signIn();
        let saved;
        if (place) {
          saved = await store.update(place.id, v);
          if (replace) await store.remove(replace.id);
        } else saved = replace ? await store.update(replace.id, v) : await store.add(v);
        dialog.close();
        onSaved(saved, { replaced: replace?.id });
      });
    }

    function askBranch(same, v) {
      const swap = h('button', { type: 'button', class: 'primary' }, '이 지점으로 바꾸기');
      const other = h('button', { type: 'button' }, '다른 가게로 추가');
      swap.onclick = () => submit(swap, { replace: same });
      other.onclick = () => submit(other, { separate: true });
      error.textContent = '';
      dialog.querySelector('.conflict')?.remove();
      const box = h('div', { class: 'conflict', role: 'alert' },
        h('p', {}, `${cityById(v.city).name}에 같은 프랜차이즈가 이미 있습니다: ${same.name}. 프랜차이즈는 도시마다 한 곳만 표시합니다.`), h('div', {}, swap, other));
      error.before(box);
      box.scrollIntoView({ block: 'nearest' });
    }

    save.onclick = () => submit(save);
    if (place) { form = details(place); confirm.append(form.el); }
    dialog.append(head(place ? '장소 수정' : '장소 추가'),
      h('div', { class: 'editor-body' }, !place && search, !place && results, confirm,
        h('div', { class: 'field' }, h('label', { for: 'f-link' }, '원본 링크 (선택)'), link), passcodeField(), error),
      h('footer', {}, h('button', { type: 'button', onclick: () => dialog.close() }, '취소'), save));
  }
  document.body.append(dialog);
  dialog.showModal();
  dialog.querySelector('#f-query')?.focus();
}
