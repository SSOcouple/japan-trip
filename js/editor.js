import { cityById } from './cities.js';
import { findSameBrand } from './franchise.js';
import { h } from './dom.js';
import { openShell } from './shell.js';
import { placeForm, problemOf } from './place-form.js';

/** 저장한 장소를 지운다. */
export function openRemover({ place, store, onRemoved }) {
  const ui = openShell('장소 삭제', store);
  const button = h('button', { type: 'button', class: 'primary danger' }, '삭제');
  button.onclick = () => ui.run(button, async () => { await ui.signIn(); await store.remove(place.id); ui.close(); onRemoved(place); });
  ui.open(h('p', {}, `'${place.name}' 장소를 목록에서 지웁니다. 함께 쓰는 모두에게서 사라집니다.`), button);
}

/** 저장한 장소를 고친다. */
export function openEditor({ place, places, store, onSaved }) {
  const ui = openShell('장소 수정', store);
  const form = placeForm(place);
  const save = h('button', { type: 'button', class: 'primary' }, '저장');

  async function submit(button, { replace, separate } = {}) {
    const v = form.value();
    const problem = problemOf(v);
    if (problem) { ui.fail(problem); return; }
    const same = !replace && !separate && v.chain && findSameBrand(places(), { city: v.city, brand: v.brand, exceptId: place.id });
    if (same) { askBranch(same, v); return; }
    await ui.run(button, async () => {
      await ui.signIn();
      const saved = await store.update(place.id, v);
      if (replace) await store.remove(replace.id);
      ui.close();
      onSaved(saved, replace?.id);
    });
  }

  function askBranch(same, v) {
    const swap = h('button', { type: 'button', class: 'primary' }, '이 지점으로 바꾸기');
    const other = h('button', { type: 'button' }, '다른 가게로 저장');
    swap.onclick = () => submit(swap, { replace: same });
    other.onclick = () => submit(other, { separate: true });
    ui.error.textContent = '';
    ui.dialog.querySelector('.conflict')?.remove();
    const box = h('div', { class: 'conflict', role: 'alert' },
      h('p', {}, `${cityById(v.city).name}에 같은 프랜차이즈가 이미 있습니다: ${same.name}. 프랜차이즈는 도시마다 한 곳만 표시합니다.`), h('div', {}, swap, other));
    ui.error.before(box);
    box.scrollIntoView({ block: 'nearest' });
  }

  save.onclick = () => submit(save);
  ui.open(form.el, save);
}
