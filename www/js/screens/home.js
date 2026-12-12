import { h, icon, clear, btn, progressBar, modal } from '../ui.js';
import * as store from '../store.js';
import * as C from '../content.js';
import * as P from '../progress.js';
import * as gen from '../gen.js';
import { shell, go } from '../main.js';
import { startUnitLesson, runSession, quickGame, startLevelTest } from './units.js';

export function homeScreen(app) {
  const p = store.active();
  const meta = store.activeMeta();
  const lvl = C.level(p.level);
  const ls = P.levelState(p.level);
  const next = P.nextLesson();
  const plan = P.todayPlan();
  const allDone = plan.every(s => s.done);
  const mins = P.minutesToday();
  const goal = p.settings.dailyMin || 20;

  const startBtn = btn(allDone ? 'Practise more' : 'Start today’s lesson', { icon: 'play', cls: 'start-btn', iconSize: 26 });
  startBtn.addEventListener('click', () => startToday());

  const today = h('section', { class: 'today card hero' },
    h('div', { class: 'today-main' },
      h('p', { class: 'eyebrow', text: greeting() + ', ' + meta.name }),
      h('h1', { text: allDone ? 'Today’s plan is done!' : 'Today’s lesson' }),
      h('p', { class: 'sub', lang: 'tr', text: allDone ? 'Bugünkü planı bitirdin. İstersen biraz daha çalışabilirsin.' : 'Bugünkü ders · yaklaşık 15–25 dakika' }),
      startBtn,
      h('div', { class: 'time-line' }, icon('timer', 18), h('span', { text: mins + ' / ' + goal + ' min today' }), progressBar(mins / goal, 'thin'))),
    h('ol', { class: 'plan' }, plan.map((s, i) => h('li', { class: 'plan-step' + (s.done ? ' done' : '') },
      h('span', { class: 'plan-ic' }, icon(s.done ? 'check' : s.icon, 20)),
      h('span', { class: 'plan-txt' }, h('b', { text: s.en }), h('small', { lang: 'tr', text: s.key === 'lesson' && next ? next.unit.title + ' · ' + next.lesson.en : s.key === 'review' ? (s.count || 0) + ' items · öğe' : s.tr }))))));

  const cont = next ? h('a', { class: 'card continue', href: '#/unit/' + next.unit.id },
    h('div', { class: 'cont-ic' }, icon(next.lesson.icon, 26)),
    h('div', { class: 'cont-body' }, h('small', { text: 'Continue · Devam et' }), h('b', { text: next.unit.title }), h('span', { class: 'muted', text: next.lesson.en + ' · ' + next.lesson.tr })),
    icon('chevron-right', 22)) : h('a', { class: 'card continue', href: '#/levels/' + p.level }, h('div', { class: 'cont-ic' }, icon('trophy', 26)),
      ls.test?.passed
        ? h('div', { class: 'cont-body' }, h('b', { text: p.level === 'b3' ? 'You finished all three levels!' : 'Level complete!' }), h('span', { class: 'muted', lang: 'tr', text: p.level === 'b3' ? 'Tebrikler! Tekrar ve oyunlarla öğrendiklerini taze tut.' : 'Tebrikler! Sonraki seviye açıldı.' }))
        : h('div', { class: 'cont-body' }, h('b', { text: ls.allPassed ? 'Time for the level test!' : 'Pass the unit test to go on' }), h('span', { class: 'muted', lang: 'tr', text: ls.allPassed ? 'Tüm üniteleri geçtin. Seviye testini yap.' : 'Devam etmek için ünite testini geç.' })), icon('chevron-right', 22));

  const dueN = store.dueItems().length;
  const tiles = [
    { r: 'levels', icon: 'layers', en: 'Book units', tr: 'Ünitelerim', meta: Math.round(ls.frac * 100) + '%' },
    { r: 'review', icon: 'repeat', en: 'Daily Review', tr: 'Günlük Tekrar', meta: dueN ? String(dueN) : '—', hot: dueN > 0 },
    { r: 'words', icon: 'book-open', en: 'Words', tr: 'Kelimeler' },
    { r: 'listen', icon: 'headphones', en: 'Listen & speak', tr: 'Dinle ve konuş' },
    { r: 'games', icon: 'gamepad-2', en: 'Games', tr: 'Oyunlar' },
    { r: 'tests', icon: 'clipboard-check', en: 'Tests', tr: 'Testler' },
    { r: 'progress', icon: 'trophy', en: 'My progress', tr: 'İlerlemem', meta: String(Object.keys(p.badges).length) },
  ];
  const grid = h('section', { class: 'tiles', 'aria-label': 'Sections' }, tiles.map(t => h('a', { class: 'tile-link' + (t.hot ? ' hot' : ''), href: '#/' + t.r },
    h('span', { class: 'tile-ic' }, icon(t.icon, 24)), h('span', { class: 'tile-txt' }, h('b', { text: t.en }), h('small', { lang: 'tr', text: t.tr })), t.meta ? h('span', { class: 'tile-meta', text: t.meta }) : null)));

  const lvlCard = h('a', { class: 'card level-mini', href: '#/levels' },
    h('div', { class: 'lm-head' }, h('b', { text: 'Level ' + lvl.n + ' · ' + lvl.short }), h('span', { class: 'muted', text: ls.passed + ' / ' + ls.units + ' units' })),
    progressBar(ls.frac),
    h('div', { class: 'lm-foot' }, h('span', { class: 'muted', text: P.masteredCount(p.level) + ' words mastered · öğrenilen kelime' })));

  clear(app).appendChild(shell('home', h('div', { class: 'home' }, h('div', { class: 'home-top' }, today, h('div', { class: 'home-side' }, cont, lvlCard)), grid)));
}

function greeting() { const h = new Date().getHours(); return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening'; }

export async function startToday() {
  if (P.overLimit()) return timeUp(() => startToday());
  const p = store.active();
  // resume an unfinished lesson first
  if (p.resume) {
    const u = C.unitMeta(p.resume.unit);
    if (u) return startUnitLesson(u, p.resume.key, { resumeAt: p.resume.pos, fromPlan: true });
  }
  const plan = P.todayPlan();
  const step = plan.find(s => !s.done) || { key: 'lesson' };
  if (step.key === 'review') {
    const seq = await gen.buildReview(10);
    if (!seq.length) { P.markPlan('review'); return startToday(); }
    return runSession(seq, { title: 'Daily Review', subtitle: 'Günlük Tekrar', kind: 'review', after: () => { P.markPlan('review'); } });
  }
  if (step.key === 'levelTest') return startLevelTest(p.level);
  if (step.key === 'lesson') {
    const n = P.nextLesson();
    if (!n) { P.markPlan('lesson'); return quickGame(() => P.markPlan('game')); }
    return startUnitLesson(n.unit, n.lesson.key, { fromPlan: true });
  }
  return quickGame(() => P.markPlan('game'));
}

export function timeUp(onParentContinue) {
  let close;
  close = modal(h('div', { class: 'timeup' },
    h('div', { class: 'banner-ic' }, icon('sun', 40)),
    h('h2', { text: 'Great work today!' }),
    h('p', { lang: 'tr', text: 'Bugünkü çalışma süren doldu. Yarın görüşmek üzere! Öğrendiklerin yarınki tekrarda seni bekliyor.' }),
    h('div', { class: 'form-actions' },
      btn('OK', { icon: 'check', onClick: () => close() }),
      btn('Parent: continue', { kind: 'ghost', icon: 'shield-check', onClick: () => { close(); location.hash = '#/parent/extend'; } }))));
}
