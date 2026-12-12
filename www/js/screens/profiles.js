import { h, icon, clear, btn, modal } from '../ui.js';
import * as store from '../store.js';
import { go, render } from '../main.js';

export const AVATARS = ['sprout', 'star', 'sun', 'music', 'puzzle', 'trophy', 'medal', 'flag', 'brain', 'target'];
const LEVELS = [
  { id: 'b1', en: 'Level 1', tr: 'Başlangıç · 1. yıl' },
  { id: 'b2', en: 'Level 2', tr: '2. yıl' },
  { id: 'b3', en: 'Level 3', tr: '3. yıl' },
];

export function profileForm(onDone, { cancel } = {}) {
  let avatar = AVATARS[0]; let level = 'b1';
  const name = h('input', { class: 'field', type: 'text', maxlength: 24, autocomplete: 'off', 'aria-label': 'Name', placeholder: 'Name · Adın' });
  const avs = h('div', { class: 'avatar-pick', role: 'radiogroup', 'aria-label': 'Picture' }, AVATARS.map(a => {
    const b = h('button', { class: 'av-opt' + (a === avatar ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String(a === avatar), 'aria-label': a }, icon(a, 26));
    b.addEventListener('click', () => { avatar = a; avs.querySelectorAll('.av-opt').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); });
    return b;
  }));
  const lv = h('div', { class: 'level-pick', role: 'radiogroup' }, LEVELS.map(l => {
    const b = h('button', { class: 'lv-opt' + (l.id === level ? ' on' : ''), type: 'button', role: 'radio', 'aria-checked': String(l.id === level) }, h('b', { text: l.en }), h('small', { lang: 'tr', text: l.tr }));
    b.addEventListener('click', () => { level = l.id; lv.querySelectorAll('.lv-opt').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); }); });
    return b;
  }));
  const ok = btn('Start', { icon: 'arrow-right', disabled: true });
  name.addEventListener('input', () => { ok.disabled = !name.value.trim(); });
  ok.addEventListener('click', () => { store.createProfile(name.value, avatar, level); onDone(); });
  name.addEventListener('keydown', e => { if (e.key === 'Enter' && name.value.trim()) ok.click(); });
  return h('div', { class: 'form' },
    h('label', { class: 'lbl' }, h('span', { text: 'What is your name?' }), h('small', { lang: 'tr', text: 'Adın ne?' })), name,
    h('label', { class: 'lbl' }, h('span', { text: 'Choose a picture' }), h('small', { lang: 'tr', text: 'Bir simge seç' })), avs,
    h('label', { class: 'lbl' }, h('span', { text: 'Where do you start?' }), h('small', { lang: 'tr', text: 'Hangi seviyeden başlıyorsun? (Emin değilsen Level 1)' })), lv,
    h('div', { class: 'form-actions' }, cancel ? btn('Cancel', { kind: 'ghost', onClick: cancel }) : null, ok));
}

export function onboarding(app) {
  clear(app).appendChild(h('div', { class: 'onboard' },
    h('div', { class: 'onboard-card' },
      h('div', { class: 'onboard-head' }, h('span', { class: 'brand-mark big' }, icon('sprout', 36)),
        h('div', null, h('h1', { text: 'Bloom English' }), h('p', { lang: 'tr', text: 'İngilizceyi adım adım, oynayarak öğren.' }))),
      profileForm(() => go('home')))));
}

export function profilePicker() {
  const list = store.profiles();
  let close;
  const content = h('div', { class: 'picker' },
    h('h2', { text: 'Who is learning?' }), h('p', { class: 'sub', lang: 'tr', text: 'Kim çalışıyor?' }),
    h('div', { class: 'picker-list' }, list.map(p => {
      const b = h('button', { class: 'picker-item' + (p.id === store.rootData().activeId ? ' on' : ''), type: 'button' }, h('span', { class: 'avatar-ic big' }, icon(p.avatar, 26)), h('span', { text: p.name }));
      b.addEventListener('click', () => { store.switchProfile(p.id); close(); go('home'); render(); });
      return b;
    })),
    // adding a learner (and choosing a start level) is a parent task: it goes through the parent gate
    h('button', { class: 'picker-item add', type: 'button', onclick: () => { close(); go('parent'); } }, h('span', { class: 'avatar-ic big' }, icon('plus', 26)), h('span', { text: 'Add a child · Çocuk ekle' })));
  close = modal(content);
}
