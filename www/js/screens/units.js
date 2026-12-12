import { h, icon, clear, btn, progressBar, stars, toast, sample, shuffle, pic, fmtDate } from '../ui.js';
import * as store from '../store.js';
import * as C from '../content.js';
import * as P from '../progress.js';
import * as gen from '../gen.js';
import * as audio from '../audio.js';
import { runLesson } from '../lesson.js';
import { speakBtn, trLine } from '../exercises.js';
import { shell, go } from '../main.js';
import { timeUp } from './home.js';

const app = () => document.getElementById('app');

// ---------------- Levels and units list
export function levelsScreen(root, levelArg) {
  const p = store.active();
  const levelId = C.level(levelArg) ? levelArg : p.level;
  const tabs = h('div', { class: 'level-tabs', role: 'tablist' }, C.levels().map(l => {
    const unlocked = P.levelUnlocked(l.id);
    const a = h('a', { class: 'level-tab' + (l.id === levelId ? ' on' : '') + (unlocked ? '' : ' locked'), href: '#/levels/' + l.id, role: 'tab', 'aria-selected': String(l.id === levelId) },
      h('span', { class: 'lt-n', text: String(l.n) }), h('span', { class: 'lt-txt' }, h('b', { text: 'Level ' + l.n }), h('small', { text: l.short })), unlocked ? null : icon('lock', 18));
    return a;
  }));
  const l = C.level(levelId);
  const unlocked = P.levelUnlocked(levelId);
  const ls = P.levelState(levelId);
  let body;
  if (!unlocked) {
    const prev = P.LEVEL_ORDER[P.LEVEL_ORDER.indexOf(levelId) - 1];
    body = h('div', { class: 'card locked-level' }, icon('lock', 34),
      h('h2', { text: 'Level ' + l.n + ' is locked' }),
      h('p', { lang: 'tr', text: `Bu seviye, Level ${C.level(prev).n} seviye testini %85 ile geçince açılır. Her seviye bir öncekinin üzerine kurulur.` }),
      h('p', { class: 'muted', lang: 'tr', text: 'Çocuğunuz bu seviyeye hazırsa ebeveyn panelinden açabilirsiniz.' }));
  } else {
    if (p.level !== levelId) { p.level = levelId; store.save(); audio.loadIndex(levelId); }
    body = h('div', null,
      h('div', { class: 'level-head card' },
        h('div', null, h('h1', { text: 'Level ' + l.n + ' · ' + l.short }), h('p', { class: 'muted', text: l.book })),
        h('div', { class: 'lh-prog' }, h('span', { text: ls.passed + ' / ' + ls.units + ' units passed' }), progressBar(ls.frac))),
      h('div', { class: 'unit-grid' }, l.units.map(u => unitCard(u))),
      levelTestCard(levelId, ls));
  }
  clear(root).appendChild(shell('levels', h('div', { class: 'levels' }, tabs, body)));
}

function unitCard(u) {
  const lvl = C.levelOfUnit(u.id);
  const open = P.unitUnlocked(lvl, u.unit);
  const st = P.unitState(u);
  const lessonStars = P.lessonsFor(u).reduce((a, l) => a + (P.lessonRec(u.id, l.key)?.stars || 0), 0);
  const inner = [
    h('div', { class: 'uc-top' }, h('span', { class: 'uc-num', text: u.unit === 0 ? 'S' : String(u.unit) }),
      st.passed ? h('span', { class: 'uc-badge ok' }, icon('circle-check', 16), h('span', { text: 'Passed' })) : open ? null : h('span', { class: 'uc-badge' }, icon('lock', 15))),
    u.pic ? h('div', { class: 'uc-pic' }, pic({ pic: u.pic, en: u.title }, 'sm')) : null,
    h('b', { class: 'uc-title', text: u.title }),
    h('small', { class: 'uc-topic', lang: 'tr', text: u.topicTr || u.topic }),
    h('div', { class: 'uc-foot' }, progressBar(st.frac, 'thin'), h('span', { class: 'uc-stars' }, icon('star', 14), h('span', { text: String(lessonStars) }))),
  ];
  return open ? h('a', { class: 'unit-card' + (st.passed ? ' passed' : ''), href: '#/unit/' + u.id }, inner)
    : h('div', { class: 'unit-card locked', 'aria-disabled': 'true', title: 'Pass the previous unit test to open' }, inner);
}

function levelTestCard(levelId, ls) {
  const t = ls.test;
  const can = ls.allPassed;
  return h('div', { class: 'card level-test' },
    h('div', { class: 'lt-ic' }, icon('graduation-cap', 30)),
    h('div', { class: 'lt-body' }, h('b', { text: 'Level test' }), h('small', { lang: 'tr', text: can ? 'Tüm üniteleri geçtin! Bir sonraki seviyeyi açmak için seviye testini yap.' : 'Tüm üniteleri geçince açılır.' }),
      t ? h('span', { class: 'muted', text: 'Best: ' + Math.round(t.best * 100) + '%' + (t.passed ? ' · Passed' : '') }) : null),
    btn(t?.passed ? 'Try again' : 'Start', { icon: can ? 'play' : 'lock', disabled: !can, onClick: () => startLevelTest(levelId) }));
}

export async function startLevelTest(levelId) {
  if (P.overLimit()) return timeUp();
  const seq = await gen.buildLevelTest(levelId);
  runSession(seq, { title: 'Level ' + C.level(levelId).n + ' test', subtitle: 'Seviye testi', kind: 'levelTest', levelId });
}

// ---------------- Unit page
export async function unitScreen(root, unitId) {
  const u = C.unitMeta(unitId);
  if (!u) return go('levels');
  const lvl = C.levelOfUnit(unitId);
  if (!P.unitUnlocked(lvl, u.unit)) return go('levels/' + lvl);
  const unit = await C.loadUnit(unitId);
  await audio.loadIndex(lvl);
  const lessons = P.lessonsFor(u);
  const test = store.active().unitTests[unitId];
  const list = h('ol', { class: 'lesson-list' }, lessons.map((l, i) => {
    const rec = P.lessonRec(unitId, l.key);
    const open = P.lessonUnlocked(u, l.key);
    const done = l.key === 'test' ? !!test?.passed : !!rec?.done;
    const row = h(open ? 'button' : 'div', { class: 'lesson-row' + (done ? ' done' : '') + (open ? '' : ' locked'), type: open ? 'button' : null },
      h('span', { class: 'lr-ic' }, icon(done ? 'check' : open ? l.icon : 'lock', 22)),
      h('span', { class: 'lr-txt' }, h('b', { text: (i + 1) + '. ' + l.en }), h('small', { lang: 'tr', text: l.tr })),
      l.key === 'test' && test ? h('span', { class: 'lr-score', text: Math.round(test.best * 100) + '%' }) : rec ? stars(rec.stars || 0) : null,
      open ? icon('chevron-right', 20) : null);
    if (open) row.addEventListener('click', () => startUnitLesson(u, l.key));
    return h('li', null, row);
  }));
  const obj = h('ul', { class: 'objectives' }, (unit.objectives || []).map(o => h('li', null, icon('target', 18), h('span', null, h('span', { lang: 'en', text: o.en }), trLine(o.tr)))));
  const extras = (unit.extras || []).filter(x => (x.phrases || []).length);
  const extraCard = extras.length ? h('section', { class: 'card extras' }, h('h2', null, icon('message-circle', 20), h('span', { text: 'Everyday English' })),
    extras.map(x => h('div', { class: 'extra' }, h('h3', { text: x.title }), h('div', { class: 'phrase-list' }, x.phrases.map(ph => h('div', { class: 'phrase' }, h('span', { lang: 'en', text: ph.en }), speakBtn(ph.en, { level: lvl }), trLine(ph.tr))))))) : null;
  const cert = store.active().certificates[unitId] ? btn('Certificate', { kind: 'secondary', icon: 'award', onClick: () => certificate({ title: unit.title, sub: 'Level ' + C.level(lvl).n + (u.unit ? ' · Unit ' + u.unit : ' · Starter'), date: store.active().certificates[unitId] }) }) : null;
  const head = h('div', { class: 'unit-head card' },
    h('a', { class: 'back', href: '#/levels/' + lvl }, icon('arrow-left', 20), h('span', { text: 'Units' })),
    h('div', { class: 'uh-main' },
      h('span', { class: 'uc-num big', text: u.unit === 0 ? 'S' : String(u.unit) }),
      h('div', null, h('h1', { text: unit.title }), h('p', { class: 'muted', lang: 'tr', text: (unit.titleTr ? unit.titleTr + ' · ' : '') + (unit.topicTr || unit.topic) }),
        h('p', { class: 'book-ref', text: 'Book pages ' + unit.pages[0] + '–' + unit.pages[1] }))),
    cert);
  clear(root).appendChild(shell('levels', h('div', { class: 'unit-page' }, head,
    h('div', { class: 'unit-cols' },
      h('section', { class: 'card' }, h('h2', null, icon('list-checks', 20), h('span', { text: 'Lessons · Dersler' })), list),
      h('div', { class: 'unit-side' }, h('section', { class: 'card' }, h('h2', null, icon('target', 20), h('span', { text: 'I can… · Yapabilirim' })), obj),
        h('section', { class: 'card' }, h('h2', null, icon('book-open', 20), h('span', { text: 'Words · Kelimeler' })), h('div', { class: 'word-chips' }, unit.words.map(w => {
          const b = h('button', { class: 'chip', type: 'button' }, w.pic ? pic(w, 'xs') : null, h('span', { lang: 'en', text: w.en }));
          b.addEventListener('click', () => audio.play(w.en, { level: lvl, el: b }));
          return b;
        }))), extraCard)))));
}

// ---------------- Running lessons
export async function startUnitLesson(u, key, opts = {}) {
  if (P.overLimit() && !opts.force) return timeUp();
  const unit = await C.loadUnit(u.id);
  const lvl = C.levelOfUnit(u.id);
  await audio.loadIndex(lvl);
  const p = store.active();
  const isResume = !!opts.resumeAt && p.resume?.unit === u.id && p.resume?.key === key;
  // resume against the very same lesson that was saved, never a freshly shuffled one
  const saved = isResume ? store.loadResumeSeq() : null;
  const seq = saved && saved.length > opts.resumeAt ? saved : await gen.buildLesson(unit, key);
  const resumeAt = saved && saved.length > opts.resumeAt ? opts.resumeAt : 0;
  const L = C.LESSONS.find(l => l.key === key);
  if (key !== 'test') { p.resume = { unit: u.id, key, pos: resumeAt }; store.save(); store.saveResumeSeq(seq); }
  runLesson(app(), seq, {
    title: unit.title, subtitle: L.en + ' · ' + L.tr, level: lvl, resumeAt,
    onStep: (i, queue) => { if (key !== 'test' && p.resume) { p.resume.pos = i; store.save(); if (queue.length !== seq.length || i === 0) store.saveResumeSeq(queue); } },
    onExit: () => { store.flush(); go('unit/' + u.id); },
    onFinish: (res, root) => {
      p.resume = null; store.saveResumeSeq(null);
      let extra = null;
      if (key === 'test') {
        const j = P.recordUnitTest(u, res);
        extra = { test: true, passed: j.passed, weak: j.weak, unitMeta: u };
      } else P.completeLesson(u, key, res);
      const counted = key === 'test' ? extra.passed : (res.graded === 0 || res.acc >= 0.6);
      if (opts.fromPlan && counted) {
        const plan = P.todayPlan();
        if (plan.some(s => s.key === 'lesson')) P.markPlan('lesson');
      }
      store.flush();
      results(root, res, { ...extra, again: () => startUnitLesson(u, key, { fromPlan: opts.fromPlan }), back: () => go('unit/' + u.id), unit });
    },
  });
}

export function runSession(seq, opts) {
  runLesson(app(), seq, {
    title: opts.title, subtitle: opts.subtitle, level: store.active().level,
    onExit: () => { store.flush(); go(opts.backTo || 'home'); },
    onFinish: (res, root) => {
      let extra = {};
      if (opts.kind === 'review') { store.day().reviews++; }
      if (opts.kind === 'levelTest') { const j = P.recordLevelTest(opts.levelId, res); extra = { test: true, passed: j.passed, weak: j.weak, levelId: opts.levelId }; }
      opts.after && opts.after(res);
      store.flush();
      results(root, res, { ...extra, back: () => go(opts.backTo || 'home') });
    },
  });
}

// A short learning game from words the child has already met.
export async function quickGame(after) {
  const p = store.active();
  const lvl = p.level;
  const ctx = await gen.contextFor(lvl, (p.unlockedUnits[lvl] ?? 0));
  const met = ctx.pool.filter(w => store.item(C.wordKey(lvl, w)));
  const pool = met.length >= 6 ? met : ctx.pool;
  const withPic = pool.filter(w => w.pic);
  const seq = [];
  if (withPic.length >= 4) seq.push({ type: 'memory', level: lvl, skill: 'vocab', words: sample(withPic, Math.min(6, withPic.length)) });
  if (withPic.length >= 6) { const w = sample(withPic, 1)[0]; seq.push({ type: 'findInScene', level: lvl, skill: 'listening', key: C.wordKey(lvl, w), meta: { lvl, unit: w.unit, kind: 'w' }, word: w, scene: shuffle([w, ...sample(withPic.filter(x => x.en !== w.en), 8)]) }); }
  sample(pool, 3).forEach(w => seq.push(gen.wordExercise(w, ctx, 2)));
  seq.push({ type: 'matchPairs', mode: 'tr', level: lvl, skill: 'vocab', pairs: sample(pool, Math.min(5, pool.length)).map(w => ({ word: w })) });
  runSession(seq.filter(Boolean), { title: 'Word game', subtitle: 'Kelime oyunu', after });
}

// ---------------- Results
function results(root, res, o = {}) {
  const newBadges = P.checkBadges();
  const pct = Math.round(res.acc * 100);
  const head = o.test
    ? h('div', { class: 'res-head ' + (o.passed ? 'ok' : 'retry') }, icon(o.passed ? 'award' : 'rotate-ccw', 44),
        h('h1', { text: o.passed ? 'You passed!' : 'Almost there!' }),
        h('p', { lang: 'tr', text: o.passed ? 'Tebrikler! Bir sonraki bölüm açıldı.' : 'Geçmek için en az %85 ve her bölümde en az %70 gerekiyor. Tekrar yapıp yeniden dene!' }))
    : h('div', { class: 'res-head ok' }, icon('circle-check', 44), h('h1', { text: 'Lesson complete!' }), h('p', { lang: 'tr', text: 'Ders tamamlandı!' }));
  const statsRow = h('div', { class: 'res-stats' },
    res.graded ? h('div', { class: 'rs' }, h('b', { text: pct + '%' }), h('small', { text: 'correct · doğru' })) : null,
    o.test ? null : h('div', { class: 'rs' }, stars(res.stars), h('small', { text: 'stars · yıldız' })),
    h('div', { class: 'rs' }, h('b', { text: '+' + res.points }), h('small', { text: 'points · puan' })),
    res.mastered ? h('div', { class: 'rs' }, h('b', { text: String(res.mastered) }), h('small', { text: 'mastered · öğrenildi' })) : null);
  const catNames = { words: 'Words · Kelimeler', grammar: 'Grammar · Dil bilgisi', sentences: 'Sentences · Cümleler', phonics: 'Sounds · Sesler', reading: 'Reading · Okuma' };
  const cats = o.test ? h('div', { class: 'res-cats' }, Object.entries(res.byCat).map(([k, c]) => {
    const f = c.total ? c.right / c.total : 0;
    return h('div', { class: 'rc' + (f < P.CORE_MIN ? ' weak' : '') }, h('span', { text: catNames[k] || k }), progressBar(f, 'thin'), h('b', { text: Math.round(f * 100) + '%' }));
  })) : null;
  const wrong = res.wrongKeys.length ? h('p', { class: 'res-note', lang: 'tr' }, icon('repeat', 18), h('span', { text: res.wrongKeys.length + ' konu Günlük Tekrar listene eklendi. Onları yakında tekrar göreceğiz.' })) : null;
  const badges = newBadges.length ? h('div', { class: 'res-badges' }, newBadges.map(b => h('div', { class: 'badge new' }, h('span', { class: 'badge-ic' }, icon(b.icon, 26)), h('b', { text: b.en }), h('small', { lang: 'tr', text: b.tr })))) : null;
  const actions = h('div', { class: 'form-actions center' },
    o.again && !(o.test && o.passed) ? btn('Try again', { kind: 'secondary', icon: 'rotate-ccw', onClick: o.again }) : null,
    o.test && o.passed && o.unitMeta ? btn('Certificate', { kind: 'secondary', icon: 'award', onClick: () => certificate({ title: o.unit.title, sub: 'Level ' + C.level(C.levelOfUnit(o.unitMeta.id)).n + ' · ' + (o.unitMeta.unit ? 'Unit ' + o.unitMeta.unit : 'Starter'), date: Date.now() }) }) : null,
    o.test && o.passed && o.levelId ? btn('Certificate', { kind: 'secondary', icon: 'award', onClick: () => certificate({ title: 'Level ' + C.level(o.levelId).n, sub: C.level(o.levelId).short, date: Date.now() }) }) : null,
    btn('Continue', { icon: 'arrow-right', onClick: o.back }));
  clear(root).appendChild(h('div', { class: 'results-wrap' }, h('div', { class: 'results card' }, head, statsRow, cats, wrong, badges, actions)));
}

export function certificate({ title, sub, date }) {
  const name = store.activeMeta().name;
  const cert = h('div', { class: 'cert-overlay' },
    h('div', { class: 'cert' },
      h('div', { class: 'cert-border' },
        h('span', { class: 'brand-mark big' }, icon('award', 40)),
        h('p', { class: 'cert-kicker', text: 'Certificate of Achievement · Başarı Belgesi' }),
        h('p', { class: 'cert-to', text: 'This certificate is presented to' }),
        h('h1', { class: 'cert-name', text: name }),
        h('p', { class: 'cert-for', text: 'for completing' }),
        h('h2', { class: 'cert-title', text: title }),
        h('p', { class: 'cert-sub', text: sub }),
        h('p', { class: 'cert-date', text: fmtDate(date, 'tr') }),
        h('p', { class: 'cert-app', text: 'Bloom English' }))),
    h('div', { class: 'cert-actions no-print' }, btn('Print', { icon: 'printer', onClick: () => window.print() }), btn('Close', { kind: 'ghost', icon: 'x', onClick: () => cert.remove() })));
  document.body.appendChild(cert);
}
