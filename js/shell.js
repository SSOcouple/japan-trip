import { h } from './dom.js';
import { messageFor } from './messages.js';

/** 추가, 수정, 삭제 창이 함께 쓰는 틀: 닫기, 오류 문구, 비밀번호 */
export function openShell(title, store, onClose) {
  const dialog = h('dialog', { class: 'editor', 'aria-label': title, onclose: () => { dialog.remove(); onClose?.(); } });
  const error = h('p', { class: 'error', role: 'alert' });
  const passcode = h('input', { type: 'password', id: 'f-pass', autocomplete: 'current-password' });
  const passBox = h('div', { class: 'field', hidden: store.hasPasscode }, h('label', { for: 'f-pass' }, '비밀번호'), passcode,
    h('p', { class: 'hint' }, '처음 한 번만 넣으면 이 기기에서는 다시 묻지 않습니다.'));
  const ui = {
    dialog, error, passBox,
    close: () => dialog.close(),
    fail(err) { error.textContent = typeof err === 'string' ? err : messageFor(err); error.scrollIntoView({ block: 'nearest' }); },
    async signIn() {
      if (store.hasPasscode) return;
      if (!passcode.value.trim()) throw Object.assign(new Error(), { code: 'passcode_empty' });
      await store.signIn(passcode.value.trim());
      passBox.hidden = true;
    },
    async run(button, work) {
      error.textContent = '';
      const label = button.textContent;
      button.disabled = true;
      button.textContent = '저장하는 중';
      try { await work(); } catch (err) {
        if (err.code === 'passcode' && store.hasPasscode) store.signOut();
        if (!store.hasPasscode) passBox.hidden = false;
        ui.fail(err);
      } finally { button.disabled = false; button.textContent = label; }
    },
    open(body, button) {
      dialog.append(h('header', {}, h('h2', {}, title), h('button', { type: 'button', class: 'close', 'aria-label': '닫기', onclick: ui.close }, '×')),
        h('div', { class: 'editor-body' }, body, passBox, error),
        h('footer', {}, h('button', { type: 'button', onclick: ui.close }, '취소'), button));
      document.body.append(dialog);
      dialog.showModal();
    },
  };
  return ui;
}
