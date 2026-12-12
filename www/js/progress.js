// Progress rules: what is unlocked, what is next, mastery per unit and level.
import * as store from './store.js';
import * as C from './content.js';
import { today } from './ui.js';

export const LEVEL_ORDER = ['b1', 'b2', 'b3'];
export const CORE_MIN = 0.7; // every core part of a test must be at least 70% (and the total >= 85%)

export function lessonsFor(unitMeta) {
  return C.LESSONS.filter(l => (l.key !== 'phonics' || unitMeta.has.phonics) && (l.key !== 'reading' || unitMeta.has.reading) && (l.key !== 'story' || unitMeta.has.story) && (l.key !== 'words2' || unitMeta.has.words2) && (l.key !== 'words3' || unitMeta.has.words3) && (l.key !== 'words4' || unitMeta.has.words4));
}
export function lessonId(unitId, key) { return unitId + ':' + key; }
export function lessonRec(unitId, key) { return store.active().lessons[lessonId(unitId, key)]; }

export function unitUnlocked(level, unitIdx) {
  const p = store.active();
  if (!p.unlockedLevels.includes(level)) return false;
  return unitIdx <= (p.unlockedUnits[level] ?? 0);
}
export function levelUnlocked(level) { return store.active().unlockedLevels.includes(level); }

export function lessonUnlocked(unitMeta, key) {
  const ls = lessonsFor(unitMeta);
  const i = ls.findIndex(l => l.key === key);
  if (i <= 0) return true;
  if (key === 'test') return ls.slice(0, -1).every(l => lessonRec(unitMeta.id, l.key)?.done);
  return !!lessonRec(unitMeta.id, ls[i - 1].key)?.done;
}

export function unitState(unitMeta) {
  const ls = lessonsFor(unitMeta);
  const done = ls.filter(l => lessonRec(unitMeta.id, l.key)?.done).length;
  const test = store.active().unitTests[unitMeta.id];
  return { done, total: ls.length, passed: !!test?.passed, best: test?.best || 0, frac: done / ls.length };
}

export function levelState(levelId) {
  const l = C.level(levelId);
  const states = l.units.map(u => unitState(u));
  const passed = states.filter(s => s.passed).length;
  const lessons = states.reduce((a, s) => a + s.done, 0);
  const totalLessons = states.reduce((a, s) => a + s.total, 0);
  return { passed, units: l.units.length, frac: totalLessons ? lessons / totalLessons : 0, allPassed: passed === l.units.length, test: store.active().levelTests[levelId] };
}

export function completeLesson(unitMeta, key, result) {
  const p = store.active();
  const id = lessonId(unitMeta.id, key);
  const rec = p.lessons[id] = p.lessons[id] || { attempts: 0, best: 0, stars: 0 };
  rec.attempts++;
  // a lesson counts as done only with at least 60% right (teaching-only lessons have no graded items)
  if (result.graded === 0 || result.acc >= 0.6 || key === 'test') rec.done = true;
  rec.best = Math.max(rec.best, result.acc);
  rec.stars = Math.max(rec.stars || 0, result.stars);
  rec.last = Date.now();
  store.day().lessons++;
  if (p.resume && p.resume.lesson === id) p.resume = null;
  store.save();
}

// Test pass rule: total >= 85% AND each core part >= 70%.
export function judgeTest(result) {
  const cats = Object.entries(result.byCat || {});
  // a part fails when it is under 70%; one single slip in a very small part is tolerated
  const weak = cats.filter(([, c]) => c.total && c.right / c.total < CORE_MIN && c.total - c.right >= 2).map(([k]) => k);
  return { passed: result.acc >= store.PASS && weak.length === 0, weak };
}

export function recordUnitTest(unitMeta, result) {
  const p = store.active();
  const j = judgeTest(result);
  const t = p.unitTests[unitMeta.id] = p.unitTests[unitMeta.id] || { best: 0, passed: false, history: [] };
  t.best = Math.max(t.best, result.acc);
  t.history.push({ ts: Date.now(), score: Math.round(result.acc * 100), passed: j.passed });
  t.history = t.history.slice(-10);
  const lvl = C.levelOfUnit(unitMeta.id);
  if (j.passed) {
    t.passed = true;
    p.unlockedUnits[lvl] = Math.max(p.unlockedUnits[lvl] ?? 0, unitMeta.unit + 1);
    p.certificates[unitMeta.id] = p.certificates[unitMeta.id] || Date.now();
    completeLesson(unitMeta, 'test', result);
  }
  store.save();
  return j;
}

export function recordLevelTest(levelId, result) {
  const p = store.active();
  const j = judgeTest(result);
  const t = p.levelTests[levelId] = p.levelTests[levelId] || { best: 0, passed: false, history: [] };
  t.best = Math.max(t.best, result.acc);
  t.history.push({ ts: Date.now(), score: Math.round(result.acc * 100), passed: j.passed });
  t.history = t.history.slice(-10);
  if (j.passed) {
    t.passed = true;
    p.certificates[levelId] = p.certificates[levelId] || Date.now();
    const next = LEVEL_ORDER[LEVEL_ORDER.indexOf(levelId) + 1];
    if (next && !p.unlockedLevels.includes(next)) p.unlockedLevels.push(next);
    if (next && p.level === levelId) { p.level = next; p.focusUnit = null; }
  }
  store.save();
  return j;
}

// The next thing to learn in the active level.
export function nextLesson(levelId = store.active().level) {
  const l = C.level(levelId);
  for (const u of l.units) {
    if (!unitUnlocked(levelId, u.unit)) return null;
    for (const ls of lessonsFor(u)) {
      if (!lessonRec(u.id, ls.key)?.done || (ls.key === 'test' && !store.active().unitTests[u.id]?.passed)) return { unit: u, lesson: ls };
    }
  }
  return null;
}

// Today's plan: review -> next lesson -> game. Stored per day.
export function todayPlan() {
  const p = store.active();
  if (!p.plan || p.plan.date !== today()) {
    p.plan = { date: today(), done: {} };
    store.save();
  }
  const due = store.dueItems().length + Math.min(3, store.recentMistakes(3).length);
  const steps = [];
  if (due > 0 || p.plan.done.review) steps.push({ key: 'review', en: 'Review', tr: 'Tekrar', icon: 'repeat', count: due });
  const ls = levelState(p.level);
  if (ls.allPassed && !ls.test?.passed) steps.push({ key: 'levelTest', en: 'Level test', tr: 'Seviye testi', icon: 'graduation-cap' });
  else if (nextLesson()) steps.push({ key: 'lesson', en: 'New lesson', tr: 'Yeni ders', icon: 'book-open' });
  steps.push({ key: 'game', en: 'Game', tr: 'Oyun', icon: 'gamepad-2' });
  steps.forEach(s => { s.done = !!p.plan.done[s.key]; });
  return steps;
}
export function markPlan(key) { const p = store.active(); todayPlan(); p.plan.done[key] = true; store.save(); }

export function minutesToday() { return Math.round((store.active().days[today()]?.sec || 0) / 60); }
export function overLimit() { return minutesToday() >= (store.active().settings.dailyMin || 20) && !store.active().extendedDay?.includes?.(today()); }

// ---- badges
export const BADGES = [
  { id: 'first-lesson', icon: 'sprout', en: 'First lesson', tr: 'İlk ders' },
  { id: 'first-unit', icon: 'flag', en: 'First unit passed', tr: 'İlk ünite tamam' },
  { id: 'perfect', icon: 'star', en: 'Three stars', tr: 'Üç yıldız' },
  { id: 'words-25', icon: 'book-open', en: '25 words mastered', tr: '25 kelime öğrendin' },
  { id: 'words-100', icon: 'book-text', en: '100 words mastered', tr: '100 kelime öğrendin' },
  { id: 'words-250', icon: 'graduation-cap', en: '250 words mastered', tr: '250 kelime öğrendin' },
  { id: 'reviewer', icon: 'repeat', en: '5 review days', tr: '5 gün tekrar' },
  { id: 'days-10', icon: 'calendar', en: 'Studied on 10 days', tr: '10 gün çalıştın' },
  { id: 'comeback', icon: 'rotate-ccw', en: 'Fixed 10 mistakes', tr: '10 hatayı düzelttin' },
  { id: 'level-b1', icon: 'medal', en: 'Level 1 complete', tr: 'Seviye 1 bitti' },
  { id: 'level-b2', icon: 'medal', en: 'Level 2 complete', tr: 'Seviye 2 bitti' },
  { id: 'level-b3', icon: 'trophy', en: 'Level 3 complete', tr: 'Seviye 3 bitti' },
];

export function masteredCount(levelId) {
  return Object.entries(store.active().items).filter(([k, it]) => k.startsWith('w:') && (!levelId || it.lvl === levelId) && store.itemStatus(it) === 'mastered').length;
}

export function checkBadges() {
  const p = store.active();
  const got = [];
  const give = id => { if (store.award(id)) got.push(BADGES.find(b => b.id === id)); };
  if (Object.values(p.lessons).some(l => l.done)) give('first-lesson');
  if (Object.values(p.unitTests).some(t => t.passed)) give('first-unit');
  if (Object.values(p.lessons).some(l => l.stars >= 3)) give('perfect');
  const m = masteredCount();
  if (m >= 25) give('words-25'); if (m >= 100) give('words-100'); if (m >= 250) give('words-250');
  if (Object.values(p.days).filter(d => d.reviews > 0).length >= 5) give('reviewer');
  if (Object.values(p.days).filter(d => d.sec >= 120).length >= 10) give('days-10');
  const fixed = Object.values(p.items).filter(it => it.wrong > 0 && it.box >= 3).length;
  if (fixed >= 10) give('comeback');
  for (const l of LEVEL_ORDER) if (p.levelTests[l]?.passed) give('level-' + l);
  return got.filter(Boolean);
}
