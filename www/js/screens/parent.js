// Parent area (Arabic or Turkish). Protected by a PIN, or by a simple sum when no PIN is set.
import { h, icon, clear, btn, progressBar, toast, modal, fmtDate, today } from '../ui.js';
import * as store from '../store.js';
import * as C from '../content.js';
import * as P from '../progress.js';
import { pt, plang } from '../i18n.js';
import { go, render } from '../main.js';
import { profileForm } from './profiles.js';

let unlockedUntil = 0;
export function lockParent() { unlockedUntil = 0; }

export function parentScreen(app, arg) {
  setDir();
  if (Date.now() > unlockedUntil) return gate(app, arg);
  dashboard(app, arg);
}

function setDir() {
  const ar = plang() === 'ar';
  document.documentElement.dir = ar ? 'rtl' : 'ltr';
  document.documentElement.lang = ar ? 'ar' : 'tr';
}

function gate(app, arg) {
  const hasPin = store.hasPin();
  const a = 3 + Math.floor(Math.random() * 7), b = 4 + Math.floor(Math.random() * 6);
  const input = h('input', { class: 'field pin', type: 'password', inputmode: 'numeric', maxlength: hasPin ? 4 : 3, autocomplete: 'off', 'aria-label': hasPin ? pt('enterPin') : pt('solve') });
  const err = h('p', { class: 'err', role: 'alert' });
  const ok = btn(pt('ok'), { icon: 'lock-open' });
  const submit = async () => {
    const v = input.value.trim();
    const good = hasPin ? await store.checkPin(v) : Number(v) === a * b;
    if (good) { unlockedUntil = Date.now() + 10 * 60 * 1000; dashboard(app, arg); }
    else { err.textContent = hasPin ? pt('wrongPin') : '✗'; input.value = ''; input.focus(); }
  };
  ok.addEventListener('click', submit);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  clear(app).appendChild(h('div', { class: 'parent-gate' }, h('div', { class: 'card gate-card' },
    h('span', { class: 'brand-mark big' }, icon('shield-check', 32)),
    h('h1', { text: pt('parent') }),
    h('p', { text: hasPin ? pt('enterPin') : pt('solve') }),
    hasPin ? null : h('p', { class: 'sum', dir: 'ltr', text: a + ' × ' + b + ' = ?' }),
    input, err,
    h('div', { class: 'form-actions center' }, btn(pt('close'), { kind: 'ghost', icon: 'x', onClick: () => { unlockedUntil = 0; go('home'); } }), ok),
    langSwitch(() => gate(app, arg)))));
  setTimeout(() => input.focus(), 50);
}

function langSwitch(redraw) {
  const r = store.rootData();
  return h('div', { class: 'seg lang-seg', role: 'group', 'aria-label': 'Language' }, [['ar', 'العربية'], ['tr', 'Türkçe']].map(([k, t]) => {
    const b = h('button', { class: 'seg-b' + (plang() === k ? ' on' : ''), type: 'button', text: t });
    b.addEventListener('click', () => { r.parent.lang = k; store.saveRoot(); setDir(); redraw(); });
    return b;
  }));
}

function dashboard(app, arg) {
  setDir();
  const kids = store.profiles();
  const activeId = store.rootData().activeId;
  if (arg === 'extend') {
    const p = store.active();
    if (p) { p.extendedDay = [today()]; store.save(); toast(pt('unlocked')); }
    unlockedUntil = 0;
    document.documentElement.dir = 'ltr';
    return go('home');
  }
  const tabs = h('div', { class: 'kid-tabs' }, kids.map(k => {
    const b = h('button', { class: 'kid-tab' + (k.id === activeId ? ' on' : ''), type: 'button' }, h('span', { class: 'avatar-ic' }, icon(k.avatar, 18)), h('span', { text: k.name }));
    b.addEventListener('click', () => { store.switchProfile(k.id); dashboard(app); });
    return b;
  }), h('button', { class: 'kid-tab add', type: 'button', onclick: () => {
    let c; c = modal(h('div', { dir: 'ltr' }, h('h2', { text: pt('addChild') }), profileForm(() => { c(); dashboard(app); }, { cancel: () => c() })));
  } }, icon('plus', 18), h('span', { text: pt('addChild') })));

  const top = h('header', { class: 'parent-top' },
    h('div', { class: 'pt-title' }, icon('shield-check', 26), h('h1', { text: pt('parent') })),
    langSwitch(() => dashboard(app)),
    btn(pt('close'), { kind: 'ghost', icon: 'log-out', onClick: () => { unlockedUntil = 0; document.documentElement.dir = 'ltr'; go('home'); } }));

  const body = store.active() ? childReport() : h('p', { class: 'empty', text: pt('noData') });
  clear(app).appendChild(h('div', { class: 'parent' }, top, h('h2', { class: 'sec-title', text: pt('children') }), tabs, body, settingsCard(app), aboutCard()));
}

function childReport() {
  const p = store.active();
  const meta = store.activeMeta();
  const lvl = C.level(p.level);
  const ls = P.levelState(p.level);
  const lessonsDone = Object.values(p.lessons).filter(l => l.done).length;
  const mastered = P.masteredCount();
  const due = store.dueItems();
  const todayMin = Math.round((p.days[today()]?.sec || 0) / 60);
  let weekSec = 0; let weekAns = 0; let weekOk = 0;
  for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); const r = p.days[k]; if (r) { weekSec += r.sec; weekAns += r.answers; weekOk += r.correct; } }

  const kpis = h('div', { class: 'kpis' },
    kpi(pt('level'), lvl.short, null, 'ltr'),
    kpi(pt('progress'), Math.round(ls.frac * 100) + '%', progressBar(ls.frac, 'thin')),
    kpi(pt('lessonsDone'), String(lessonsDone)),
    kpi(pt('wordsMastered'), String(mastered)),
    kpi(pt('studyTime') + ' · ' + pt('today'), todayMin + ' ' + pt('minutes')),
    kpi(pt('studyTime') + ' · ' + pt('week'), Math.round(weekSec / 60) + ' ' + pt('minutes')));

  // words to review: due first, then the most-missed
  const reviewWords = [...new Set([...due.filter(k => k.startsWith('w:')), ...store.weakItems(20).filter(k => k.startsWith('w:'))])].slice(0, 18).map(k => k.split(':').slice(2).join(':'));
  // grammar difficulty
  const gram = Object.entries(p.items).filter(([k, it]) => k.startsWith('g:') && it.wrong > 0 && it.wrong >= it.right * 0.5).sort((a, b) => b[1].wrong - a[1].wrong).slice(0, 6);
  const gramRows = gram.length ? gram.map(([k, it]) => h('li', null, h('span', { dir: 'ltr', text: gramTitle(k.slice(2)) }), h('small', { class: 'muted', text: ` (${it.wrong}✗ / ${it.right}✓)` }))) : [h('li', { class: 'muted', text: pt('noData') })];

  const skillKeys = ['vocab', 'listening', 'reading', 'writing', 'grammar', 'phonics'];
  const skills = h('div', { class: 'skills' }, skillKeys.map(s => {
    const r = p.skills[s]; const rec = r?.recent || [];
    const f = rec.length ? rec.reduce((a, b) => a + b, 0) / rec.length : 0;
    return h('div', { class: 'skill' }, h('span', { text: pt(s) }), h('small', { text: r ? r.right + '/' + r.total : '' }), progressBar(f, 'thin'), h('b', { text: rec.length ? Math.round(f * 100) + '%' : '—' }));
  }));

  const tests = [];
  for (const l of C.levels()) for (const u of l.units) { const t = p.unitTests[u.id]; if (t) tests.push([u, t]); }
  const testTable = tests.length ? h('table', { class: 'tbl' }, h('thead', null, h('tr', null, h('th', { text: pt('unit') }), h('th', { text: pt('score') }), h('th', { text: pt('date') }), h('th', { text: '' }))),
    h('tbody', null, tests.map(([u, t]) => { const last = t.history[t.history.length - 1]; return h('tr', null, h('td', { dir: 'ltr', text: 'L' + C.levelOfUnit(u.id).slice(1) + ' · ' + u.title }), h('td', { text: Math.round(t.best * 100) + '%' }), h('td', { text: fmtDate(last.ts, plang()) }), h('td', null, h('span', { class: 'tag ' + (t.passed ? 'ok' : 'warn'), text: t.passed ? pt('passed') : pt('notPassed') }))); })))
    : h('p', { class: 'muted', text: pt('noData') });

  // recommendations
  const recs = [];
  if (due.length) recs.push(pt('recReview', due.length)); else recs.push(pt('recNoReview'));
  if (gram.length) recs.push(pt('recGrammar', gramTitle(gram[0][0].slice(2))));
  const sk = skillKeys.map(s => { const rec = p.skills[s]?.recent || []; return [s, rec.length >= 6 ? rec.reduce((a, b) => a + b, 0) / rec.length : null]; }).filter(x => x[1] !== null).sort((a, b) => a[1] - b[1]);
  if (sk.length >= 2 && sk[0][1] < 0.75) recs.push(pt('recSkill', pt(sk[0][0])));
  const next = P.nextLesson();
  if (next) recs.push(pt('recNext', '\u2066' + next.unit.title + ' — ' + next.lesson.en + '\u2069'));
  recs.push(pt('recTime'));

  // controls for this child
  const s = p.settings;
  const dailySel = h('select', { class: 'field' }, [10, 15, 20, 25, 30, 45].map(m => h('option', { value: m, selected: s.dailyMin === m, text: m + ' ' + pt('minutes') })));
  dailySel.addEventListener('change', () => { s.dailyMin = Number(dailySel.value); store.save(); toast('✓'); });
  const transSel = h('select', { class: 'field' }, [['show', pt('tShow')], ['tap', pt('tTap')], ['hide', pt('tHide')]].map(([v, t]) => h('option', { value: v, selected: s.trans === v, text: t })));
  transSel.addEventListener('change', () => { s.trans = transSel.value; store.save(); toast('✓'); });
  const sfxSel = h('select', { class: 'field' }, [['1', pt('on')], ['0', pt('off')]].map(([v, t]) => h('option', { value: v, selected: (s.sfx ? '1' : '0') === v, text: t })));
  sfxSel.addEventListener('change', () => { s.sfx = sfxSel.value === '1'; store.save(); toast('✓'); });
  const focusSel = h('select', { class: 'field' }, h('option', { value: '', text: pt('none') }),
    C.levels().filter(l => P.levelUnlocked(l.id)).flatMap(l => l.units.filter(u => P.unitUnlocked(l.id, u.unit)).map(u => h('option', { value: u.id, selected: p.focusUnit === u.id, text: 'L' + l.n + ' · ' + (u.unit ? u.unit + '. ' : '') + u.title }))));
  focusSel.addEventListener('change', () => { p.focusUnit = focusSel.value || null; store.save(); toast('✓'); });

  const lockedLevels = C.levels().filter(l => !P.levelUnlocked(l.id));
  const unlockLv = lockedLevels.length ? btn(pt('unlockLevel') + ': ' + lockedLevels[0].n, { kind: 'secondary', icon: 'lock-open', onClick: () => { p.unlockedLevels.push(lockedLevels[0].id); store.save(); toast(pt('unlocked')); dashboard(document.getElementById('app')); } }) : null;
  const curMax = p.unlockedUnits[p.level] ?? 0;
  const unlockUnit = curMax < lvl.units.length - 1 ? btn(pt('unlockUnit'), { kind: 'ghost', icon: 'lock-open', onClick: () => { p.unlockedUnits[p.level] = curMax + 1; store.save(); toast(pt('unlocked')); dashboard(document.getElementById('app')); } }) : null;
  const levelSel = h('select', { class: 'field' }, C.levels().filter(l => P.levelUnlocked(l.id)).map(l => h('option', { value: l.id, selected: p.level === l.id, text: 'Level ' + l.n + ' · ' + l.short })));
  levelSel.addEventListener('change', () => { p.level = levelSel.value; store.save(); toast('✓'); });

  const del = btn(pt('deleteChild'), { kind: 'danger', icon: 'trash-2', onClick: () => {
    let c; c = modal(h('div', null, h('p', { text: pt('confirmDelete') + ' (' + meta.name + ')' }), h('div', { class: 'form-actions' }, btn(pt('close'), { kind: 'ghost', onClick: () => c() }), btn(pt('deleteChild'), { kind: 'danger', icon: 'trash-2', onClick: () => { store.deleteProfile(meta.id); c(); dashboard(document.getElementById('app')); } }))));
  } });

  return h('div', { class: 'report' },
    h('section', { class: 'card' }, h('h2', null, icon('user', 20), h('span', { text: meta.name })), kpis),
    h('div', { class: 'two-col' },
      h('section', { class: 'card' }, h('h2', null, icon('brain', 20), h('span', { text: pt('skills') })), skills),
      h('section', { class: 'card' }, h('h2', null, icon('lightbulb', 20), h('span', { text: pt('recommendations') })), h('ul', { class: 'recs' }, recs.map(r => h('li', { text: r }))))),
    h('div', { class: 'two-col' },
      h('section', { class: 'card' }, h('h2', null, icon('repeat', 20), h('span', { text: pt('needReview') })), reviewWords.length ? h('div', { class: 'word-chips' }, reviewWords.map(w => h('span', { class: 'chip', dir: 'ltr', text: w }))) : h('p', { class: 'muted', text: pt('noData') })),
      h('section', { class: 'card' }, h('h2', null, icon('puzzle', 20), h('span', { text: pt('hardGrammar') })), h('ul', { class: 'plain' }, gramRows))),
    h('section', { class: 'card' }, h('h2', null, icon('clipboard-check', 20), h('span', { text: pt('tests') })), testTable),
    h('section', { class: 'card' }, h('h2', null, icon('settings', 20), h('span', { text: meta.name + ' · ' + pt('level') })),
      h('div', { class: 'form-grid' },
        field(pt('level'), levelSel), field(pt('dailyLimit'), dailySel), field(pt('translation'), transSel), field(pt('sounds'), sfxSel), field(pt('focusUnit'), focusSel)),
      h('div', { class: 'form-actions' }, unlockUnit, unlockLv, del)));
}

const gramCache = {};
function gramTitle(id) {
  if (gramCache[id]) return gramCache[id];
  const uid = id.split('-').slice(0, 2).join('-');
  C.loadUnit(uid).then(u => { const g = u.grammar.find(x => x.id === id); if (g) { gramCache[id] = g.title; document.querySelectorAll('[data-g="' + id + '"]').forEach(e => { e.textContent = g.title; }); } }).catch(() => {});
  return (C.unitMeta(uid)?.title || id);
}

function settingsCard(app) {
  const fileIn = h('input', { type: 'file', accept: 'application/json,.json', class: 'hidden', 'aria-hidden': 'true' });
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; if (!f) return;
    if (f.size > 5 * 1024 * 1024) { toast(pt('badFile')); return; }
    try { const n = store.importAll(JSON.parse(await f.text())); toast(pt('imported') + ' (' + n + ')'); dashboard(app); }
    catch { toast(pt('badFile')); }
  });
  const exp = btn(pt('exportBtn'), { kind: 'secondary', icon: 'download', onClick: () => {
    const blob = new Blob([JSON.stringify(store.exportAll())], { type: 'application/json' });
    const a = h('a', { href: URL.createObjectURL(blob), download: 'bloom-english-backup-' + today() + '.json' });
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    toast(pt('exported'));
  } });
  const imp = btn(pt('importBtn'), { kind: 'ghost', icon: 'upload', onClick: () => fileIn.click() });

  const pin = h('input', { class: 'field pin', type: 'password', inputmode: 'numeric', maxlength: 4, autocomplete: 'new-password', 'aria-label': pt('pin') });
  const setP = btn(store.hasPin() ? pt('changePin') : pt('setPin'), { kind: 'secondary', icon: 'lock', onClick: async () => {
    if (!/^\d{4}$/.test(pin.value)) { pin.focus(); return; }
    await store.setPin(pin.value); pin.value = ''; toast(pt('pinSet'));
  } });
  const clr = store.hasPin() ? btn(pt('resetPin'), { kind: 'ghost', onClick: () => { store.clearPin(); toast('✓'); dashboard(app); } }) : null;

  // offline audio
  const off = h('div', { class: 'offline-row' });
  offlineControls(off);

  return h('div', { class: 'two-col' },
    h('section', { class: 'card' }, h('h2', null, icon('download', 20), h('span', { text: pt('backup') })),
      h('div', { class: 'form-actions' }, exp, imp, fileIn),
      h('h3', { text: pt('pin') }), h('div', { class: 'form-actions' }, pin, setP, clr)),
    h('section', { class: 'card' }, h('h2', null, icon('wifi-off', 20), h('span', { text: pt('offline') })), off,
      h('h3', { text: pt('privacy') }), h('p', { class: 'muted', text: pt('privacyText') })));
}

async function offlineControls(box) {
  clear(box);
  const levels = C.levels();
  for (const l of levels) {
    const row = h('div', { class: 'off-item' }, h('b', { text: 'Level ' + l.n }));
    const status = h('span', { class: 'muted' });
    const b = btn(pt('offlineGet'), { kind: 'ghost', icon: 'download' });
    row.append(status, b);
    box.appendChild(row);
    const has = await levelCached(l.id);
    if (has) { status.textContent = '✓ ' + pt('offlineReady'); b.remove(); }
    b.addEventListener('click', async () => {
      b.disabled = true;
      try {
        await cacheLevel(l.id, f => { status.textContent = pt('downloading') + ' ' + Math.round(f * 100) + '%'; });
        status.textContent = '✓ ' + pt('offlineReady'); b.remove();
      } catch { status.textContent = '✗'; b.disabled = false; }
    });
  }
}

export async function levelCached(levelId) {
  if (!('caches' in window)) return false;
  try {
    const idx = await (await fetch('data/audio-' + levelId + '.json')).json();
    const files = [...new Set(Object.values(idx.clips))];
    const c = await caches.open('bloom-audio-v1');
    const probe = files.filter((_, i) => i % Math.max(1, Math.floor(files.length / 12)) === 0);
    for (const f of probe) if (!(await c.match('audio/' + levelId + '/' + f))) return false;
    return true;
  } catch { return false; }
}

export async function cacheLevel(levelId, onProgress) {
  const idx = await (await fetch('data/audio-' + levelId + '.json')).json();
  const files = [...new Set(Object.values(idx.clips))];
  const c = await caches.open('bloom-audio-v1');
  let done = 0;
  const queue = files.slice();
  const worker = async () => {
    while (queue.length) {
      const f = queue.shift();
      const url = 'audio/' + levelId + '/' + f;
      if (!(await c.match(url))) { const r = await fetch(url); if (r.ok) await c.put(url, r); }
      done++; if (done % 10 === 0 || done === files.length) onProgress(done / files.length);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
}

function aboutCard() {
  return h('section', { class: 'card about' }, h('h2', null, icon('info', 20), h('span', { text: pt('about') })), h('p', { class: 'muted', text: pt('aboutText') }), h('p', { class: 'muted' }, h('bdi', { dir: 'ltr', text: 'Bloom English · v1.0' })));
}

function kpi(label, value, extra, dir) { return h('div', { class: 'kpi' }, h('small', { text: label }), h('b', { text: value, dir: dir || null }), extra || null); }
function field(label, control) { return h('label', { class: 'fld' }, h('span', { text: label }), control); }
