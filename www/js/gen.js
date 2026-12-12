// Builds exercise sequences from unit content. One engine for every unit, level and book.
import { shuffle, sample, pick, uniqBy } from './ui.js';
import * as C from './content.js';
import * as store from './store.js';

const hasPic = w => !!w.pic;
const MAXLEN_SPELL = 9;

// --- distractor helpers
function otherWords(word, pool, n, filter = () => true) {
  const base = pool.filter(w => w.en.toLowerCase() !== word.en.toLowerCase() && filter(w));
  // prefer words that do not share the same picture and are not near-identical
  const cand = uniqBy(uniqBy(base, w => w.en.toLowerCase()).filter(w => !w.pic || w.pic !== word.pic), w => w.pic || ('t:' + w.en.toLowerCase()));
  return sample(cand, n);
}
function withOptions(word, pool, n, needPic) {
  const others = otherWords(word, pool, n - 1, needPic ? hasPic : undefined);
  return shuffle([word, ...others]);
}

function blanksFor(word, count) {
  const letters = [...word.en].map((c, i) => [c, i]).filter(([c]) => /[a-z]/i.test(c));
  const vowels = letters.filter(([c]) => /[aeiou]/i.test(c));
  const src = vowels.length >= count ? vowels : letters;
  return sample(src, Math.min(count, Math.max(1, letters.length - 1))).map(([, i]) => i).sort((a, b) => a - b);
}
const ALPHA = 'abcdefghijklmnopqrstuvwxyz';
function distractLetters(word, blanks, n = 3) {
  const used = new Set(blanks.map(i => word.en[i].toLowerCase()));
  return sample([...ALPHA].filter(c => !used.has(c)), n);
}

// --- word exercises by difficulty (0 easiest .. 3 hardest)
export function wordExercise(word, ctx, difficulty, preferType, avoidType) {
  const { level, pool } = ctx;
  const key = C.wordKey(level, word);
  const base = { key, level, word, skill: 'vocab', meta: { lvl: level, unit: word.unit, kind: 'w' } };
  const single = !/\s/.test(word.en);
  const types = [];
  if (difficulty <= 0) {
    if (hasPic(word)) types.push(() => ({ ...base, type: 'pickPic', options: withOptions(word, pool, 2, true) }));
    else types.push(() => ({ ...base, type: 'listenPick', pics: false, skill: 'listening', options: withOptions(word, pool, 2, false) }));
  } else if (difficulty === 1) {
    if (hasPic(word)) {
      types.push(() => ({ ...base, type: 'pickWord', options: withOptions(word, pool, 3, false) }));
      types.push(() => ({ ...base, type: 'pickPic', options: withOptions(word, pool, 4, true) }));
      types.push(() => ({ ...base, type: 'listenPick', pics: true, skill: 'listening', options: withOptions(word, pool, 4, true) }));
    }
    types.push(() => ({ ...base, type: 'listenPick', pics: false, skill: 'listening', options: withOptions(word, pool, 3, false) }));
  } else if (difficulty === 2) {
    if (single && word.en.length >= 3) types.push(() => { const b = blanksFor(word, word.en.length > 5 ? 2 : 1); return { ...base, type: 'missingLetters', skill: 'writing', blanks: b, distract: distractLetters(word, b) }; });
    if (single && word.en.length <= 8) types.push(() => ({ ...base, type: 'letters', skill: 'writing' }));
    types.push(() => ({ ...base, type: 'listenPick', pics: false, skill: 'listening', options: withOptions(word, pool, 4, false) }));
    if (word.ex) types.push(() => exampleGap(word, ctx) || ({ ...base, type: 'listenPick', pics: false, skill: 'listening', options: withOptions(word, pool, 4, false) }));
  } else {
    if (word.en.length <= MAXLEN_SPELL + 4) {
      types.push(() => ({ ...base, type: 'typeAnswer', skill: 'writing', answer: word.en, listen: word.en, showPic: hasPic(word), title: 'Listen and write', titleTr: 'Dinle ve yaz', hint: word.en.length + ' letters · harf' }));
      if (hasPic(word)) types.push(() => ({ ...base, type: 'typeAnswer', skill: 'writing', answer: word.en, showPic: true, title: 'Write the word', titleTr: 'Resimdekini yaz', hint: 'Türkçesi: ' + word.tr }));
    }
    if (word.ex) types.push(() => exampleGap(word, ctx) || ({ ...base, type: 'listenPick', options: withOptions(word, pool, 4, false) }));
  }
  if (preferType) { const f = types.find(t => t().type === preferType); if (f) return f(); }
  if (avoidType) {
    const built = shuffle(types).map(t => t()).filter(Boolean);
    return built.find(x => x.type !== avoidType) || built[0];
  }
  return pick(types)();
}

// "This is a ___." from the word's example sentence
function exampleGap(word, ctx) {
  const ex = word.ex; if (!ex) return null;
  const re = new RegExp('\\b' + word.en.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\b', 'i');
  const m = ex.match(re); if (!m) return null;
  const q = ex.replace(re, '___');
  const others = otherWords(word, ctx.pool, 2, w => !/\s/.test(w.en) === !/\s/.test(word.en)).map(w => w.en);
  if (others.length < 2) return null;
  return { type: 'choose', key: C.wordKey(ctx.level, word), level: ctx.level, skill: 'vocab', meta: { lvl: ctx.level, unit: word.unit, kind: 'w' },
    title: 'Complete the sentence', titleTr: 'Cümleyi tamamla', q, qTr: word.exTr, options: shuffle([m[0], ...others]), answer: m[0], picWord: hasPic(word) ? word : null };
}

// --- sentence exercises
export function sentenceExercise(unit, idx, ctx, difficulty) {
  const s = unit.sentences[idx];
  const key = C.sentKey(unit.id, idx);
  const base = { key, level: ctx.level, skill: 'listening', tr: s.tr, meta: { lvl: ctx.level, unit: unit.id, kind: 's' } };
  const words = s.en.split(/\s+/).length;
  const nk = t => t.toLowerCase().replace(/[^a-z' ]/g, '').trim();
  const others = uniqBy(shuffle(ctx.sentences.filter(x => nk(x.en) !== nk(s.en))), x => nk(x.en)).slice(0, 2).map(x => x.en);
  if (difficulty <= 1 && others.length >= 2) return { ...base, type: 'listenSentence', answer: s.en, options: shuffle([s.en, ...others]) };
  if (difficulty >= 3 && words <= 6) return { ...base, type: 'typeAnswer', skill: 'writing', answer: s.en, listen: s.en, title: 'Listen and write the sentence', titleTr: 'Dinle ve cümleyi yaz' };
  if (words >= 2) return { ...base, type: 'wordOrder', skill: 'grammar', answer: s.en, listen: difficulty <= 2 };
  return { ...base, type: 'listenSentence', answer: s.en, options: shuffle([s.en, ...others]) };
}

// --- grammar items from content
export function grammarItem(unit, g, it, ctx) {
  const key = C.gramKey(g);
  const base = { key, level: ctx.level, skill: 'grammar', meta: { lvl: ctx.level, unit: unit.id, kind: 'g' }, explain: g.explainTr, example: (g.examples || [])[0] };
  if (it.type === 'order') return { ...base, type: 'wordOrder', answer: it.answer, words: it.words, tr: it.tr };
  const picWord = it.pic ? { pic: it.pic, en: '', count: it.count || 1 } : null;
  if (it.type === 'tf') return { ...base, type: 'trueFalse', q: it.q, answer: !!it.answer, picWord, tr: it.tr };
  return { ...base, type: 'choose', q: it.q, qTr: it.tr, picWord, options: shuffle(it.options), answer: it.answer, title: 'Choose the right word', titleTr: 'Doğru kelimeyi seç' };
}
export function grammarExercise(unit, g, ctx, avoid) {
  const items = (g.items || []).filter(it => it !== avoid);
  if (!items.length) return null;
  const it = pick(items);
  const ex = grammarItem(unit, g, it, ctx);
  ex._src = it;
  return ex;
}

// --- phonics
export function phonicsExercise(unit, f, ctx, avoidWord) {
  const ph = unit.phonics;
  const key = C.phonKey(unit.id, f.g);
  const word = typeof avoidWord === 'string' && f.words.length > 1 ? pick(f.words.filter(w => w !== avoidWord)) : pick(f.words);
  const lw = word.toLowerCase();
  const initial = ph.type === 'initial';
  // a wrong option must not be found in the word (or, for first sounds, must not be its first letter group)
  const okOpt = x => x !== f.g && (initial && f.pos !== 'final' ? !lw.startsWith(x.toLowerCase()) && !lw.includes(x.toLowerCase()) : !lw.includes(x.toLowerCase()));
  const others = ph.focus.map(x => x.g).filter(okOpt);
  const earlier = [...new Set(ctx.phonicsSeen || [])].filter(okOpt).filter(x => !others.includes(x));
  const pad = ['b', 'd', 'm', 's', 't', 'p', 'n', 'k', 'f', 'l', 'h', 'g', 'w', 'r'].filter(okOpt).filter(x => !others.includes(x) && !earlier.includes(x));
  const wrong = [...sample(others, 2), ...sample(earlier, 2), ...sample(pad, 2)].slice(0, 2);
  const opts = shuffle([f.g, ...wrong]);
  return { type: 'soundPick', key, level: ctx.level, skill: 'phonics', meta: { lvl: ctx.level, unit: unit.id, kind: 'p' }, word, options: opts, answer: f.g,
    explain: f.tip,
    title: f.pos === 'final' ? 'Which letter do you hear at the end?' : ph.type === 'initial' ? 'Which letter does it start with?' : 'Which letters make the sound?',
    titleTr: f.pos === 'final' ? 'Sondaki harf hangisi?' : ph.type === 'initial' ? 'Hangi harfle başlıyor?' : 'Hangi harfler bu sesi veriyor?' };
}

// --- resolve SRS key to an exercise (used by reviews and adaptive retries)
export async function exerciseForKey(key, difficulty, ctxCache, avoid = {}) {
  const ref = await C.resolveKey(key);
  if (!ref) return null;
  const lvl = C.levelOfUnit(ref.unit.id);
  const ctx = await contextFor(lvl, ref.unit.unit, ctxCache);
  if (ref.kind === 'word') return wordExercise({ ...ref.word, unit: ref.unit.id }, ctx, difficulty, null, avoid.type);
  if (ref.kind === 'sent') { const x = sentenceExercise(ref.unit, ref.idx, ctx, difficulty); return x && x.type === avoid.type ? (sentenceExercise(ref.unit, ref.idx, ctx, difficulty <= 1 ? 2 : 1) || x) : x; }
  if (ref.kind === 'gram') return grammarExercise(ref.unit, ref.gram, ctx, avoid.src);
  if (ref.kind === 'phon') return phonicsExercise(ref.unit, ref.focus, ctx, avoid.word);
  return null;
}

export function difficultyFor(key) {
  const it = store.item(key);
  if (!it) return 1;
  if (it.wrong > it.right) return 1;
  if (it.box >= 4) return 3;
  if (it.box >= 2) return 2;
  return 1;
}

// Words/sentences known so far in this level (for distractors and cumulative reviews).
export async function contextFor(level, uptoUnit, cache = {}) {
  const ck = level + ':' + uptoUnit;
  if (cache[ck]) return cache[ck];
  const units = await C.loadLevelUnits(level);
  // Only units the child has reached: never words from later units or later levels.
  const upto = units.filter(u => u.unit <= uptoUnit);
  let pool = upto.flatMap(u => u.words.map(w => ({ ...w, unit: u.id })));
  let sentences = upto.flatMap(u => u.sentences);
  const order = ['b1', 'b2', 'b3'];
  const earlierLevels = order.slice(0, order.indexOf(level));
  if (pool.length < 12 || sentences.length < 4) {
    for (const l of earlierLevels.reverse()) {
      const eu = await C.loadLevelUnits(l);
      if (pool.length < 12) pool = pool.concat(eu.flatMap(u => u.words.map(w => ({ ...w, unit: u.id }))));
      if (sentences.length < 4) sentences = sentences.concat(eu.flatMap(u => u.sentences));
    }
  }
  sentences = uniqBy(sentences, x => x.en.toLowerCase().replace(/[^a-z' ]/g, '').trim());
  const phonicsSeen = upto.filter(u => u.unit < uptoUnit && u.phonics).flatMap(u => u.phonics.focus.map(f => f.g));
  const ctx = { level, pool, sentences, units, upto, phonicsSeen };
  cache[ck] = ctx;
  return ctx;
}

export const wordParts = n => Math.min(4, Math.max(1, Math.ceil(n / 14)));

// ================= LESSON BUILDERS =================
const teach = (type, extra) => ({ type, teach: true, ...extra });

async function warmUp(unit, ctx, n = 4) {
  // review from earlier units: due items first, then recent mistakes
  const keys = [...store.dueItems(ctx.level), ...store.recentMistakes(6)];
  const seen = new Set(); const out = [];
  for (const k of keys) {
    if (seen.has(k) || out.length >= n) continue; seen.add(k);
    const it = store.item(k);
    if (k.includes(unit.id) || it?.unit === unit.id) continue;
    if (it?.lvl && ['b1', 'b2', 'b3'].indexOf(it.lvl) > ['b1', 'b2', 'b3'].indexOf(ctx.level)) continue;
    const ex = await exerciseForKey(k, Math.max(1, difficultyFor(k) - 1));
    if (ex) { ex.warm = true; out.push(ex); }
  }
  if (out.length) out.unshift(teach('banner', { en: 'Warm-up: let’s remember!', tr: 'Isınma: hatırlayalım!', icon: 'repeat' }));
  return out;
}

export async function buildLesson(unit, lessonKey) {
  const level = C.levelOfUnit(unit.id);
  const ctx = await contextFor(level, unit.unit);
  const ALLW = unit.words.map(w => ({ ...w, unit: unit.id }));
  // big units are taught in two word lessons
  // big units are taught in parts of about 12-14 words (words, words2, words3, words4)
  const parts = wordParts(ALLW.length);
  const pi = { words: 0, words2: 1, words3: 2, words4: 3 }[lessonKey];
  const size = Math.ceil(ALLW.length / parts);
  const W = pi !== undefined && parts > 1 ? ALLW.slice(pi * size, (pi + 1) * size) : ALLW;
  const seq = [];
  const add = x => { if (x) seq.push(x); };

  if (/^words[234]?$/.test(lessonKey)) {
    seq.push(...await warmUp(unit, ctx));
    const groups = [];
    for (let i = 0; i < W.length; i += 4) groups.push(W.slice(i, i + 4));
    groups.forEach((g, gi) => {
      add(teach('banner', { en: 'New words ' + (gi + 1) + ' / ' + groups.length, tr: 'Yeni kelimeler', icon: 'book-open' }));
      g.forEach(w => add({ type: 'introWord', teach: true, word: w, level }));
      shuffle(g).forEach((w, k) => add(wordExercise(w, ctx, k % 2 ? 0 : 1)));
      const gp = uniqBy(g.filter(hasPic), w => w.pic);
      if (gp.length >= 3) add({ type: 'matchPairs', mode: 'pic', level, skill: 'vocab', pairs: gp.slice(0, 4).map(w => ({ word: w })) });
    });
    // consolidation
    const picW = uniqBy(W.filter(hasPic), w => w.pic);
    if (picW.length >= 4) add({ type: 'memory', level, skill: 'vocab', words: sample(picW, Math.min(4, picW.length)) });
    if (picW.length >= 4) { const w = pick(picW); add({ type: 'findInScene', level, skill: 'listening', key: C.wordKey(level, w), meta: { lvl: level, unit: unit.id, kind: 'w' }, word: w, scene: shuffle([w, ...otherWords(w, ctx.pool.filter(hasPic), 8)]) }); }
    sample(W, Math.min(3, W.length)).forEach(w => add(wordExercise(w, ctx, 2)));
    add(oddOneOut(unit, ctx));
    const trU = uniqBy(uniqBy(W, w => (w.tr || '').toLocaleLowerCase('tr')), w => w.en.toLowerCase());
    add({ type: 'matchPairs', mode: 'tr', level, skill: 'vocab', pairs: sample(trU, Math.min(5, trU.length)).map(w => ({ word: w })) });
  }

  if (lessonKey === 'story') {
    seq.push(...await warmUp(unit, ctx, 3));
    if (unit.dialogue) add(teach('dialogue', { dialogue: unit.dialogue, level }));
    unit.sentences.slice(0, 8).forEach(s => add({ type: 'introSentence', teach: true, sent: s, level, picWord: picInSentence(s.en, W) }));
    (unit.dialogue?.questions || []).forEach(q => add(questionToEx(q, level, 'listening', unit.dialogue.title)));
    add(dialogueGap(unit, level)); add(dialogueGap(unit, level));
    sample(unit.sentences.map((_, i) => i), Math.min(3, unit.sentences.length)).forEach((i, k) => add(sentenceExercise(unit, i, ctx, k === 2 ? 2 : 1)));
  }

  if (lessonKey === 'grammar') {
    seq.push(...await warmUp(unit, ctx, 3));
    for (const g of unit.grammar) {
      add({ type: 'grammarExplain', teach: true, gram: g, level });
      const items = g.items || [];
      sample(items, Math.min(items.length, unit.grammar.length > 1 ? 7 : 10)).forEach(it => add(grammarItem(unit, g, it, ctx)));
      (g.examples || []).slice(0, 2).forEach(e => { if (e.en.split(' ').length >= 3) add({ type: 'wordOrder', key: C.gramKey(g), level, skill: 'grammar', meta: { lvl: level, unit: unit.id, kind: 'g' }, answer: e.en, tr: e.tr }); });
    }
  }

  if (lessonKey === 'phonics' && unit.phonics) {
    const ph = unit.phonics;
    seq.push(...await warmUp(unit, ctx, 2));
    add(teach('phonicsIntro', { phonics: ph, level }));
    const fx = ph.focus.length > 6 ? sample(ph.focus, 6) : ph.focus;
    fx.forEach(f => add(phonicsExercise(unit, f, ctx)));
    shuffle(fx).forEach(f => add(phonicsExercise(unit, f, ctx)));
    (ph.minimalPairs || []).slice(0, 3).forEach(pair => {
      const ans = pick(pair);
      add({ type: 'soundPick', level, skill: 'phonics', word: ans, options: shuffle(pair.slice()), answer: ans, title: 'Which word do you hear?', titleTr: 'Hangi kelimeyi duyuyorsun?' });
    });
    if (ph.focus.length >= 2) {
      const gs = sample(ph.focus, Math.min(3, ph.focus.length));
      add({ type: 'sortGroups', level, skill: 'phonics', title: 'Sort by sound', titleTr: 'Seslerine göre ayır',
        groups: gs.map(f => ({ label: f.g })), items: gs.flatMap((f, gi) => f.words.slice(0, 2).map(w => ({ text: w, g: gi }))) });
    }
    ph.focus.slice(0, 3).forEach(f => {
      const w = pick(f.words);
      if (w.length <= 9) add({ type: 'typeAnswer', key: C.phonKey(unit.id, f.g), meta: { lvl: level, unit: unit.id, kind: 'p' }, level, skill: 'phonics', answer: w, listen: w, title: 'Listen and spell', titleTr: 'Dinle ve harf harf yaz', hint: 'Sound: ' + f.g });
    });
  }

  if (lessonKey === 'reading' && unit.reading) {
    seq.push(...await warmUp(unit, ctx, 2));
    add(teach('reading', { reading: unit.reading, level }));
    unit.reading.questions.forEach(q => add(questionToEx(q, level, 'reading', unit.reading.title)));
    add(teach('readingReview', { reading: unit.reading, level }));
  }

  if (lessonKey === 'writing') {
    seq.push(...await warmUp(unit, ctx, 2));
    const singles = W.filter(w => !/\s/.test(w.en) && w.en.length >= 3);
    sample(singles, Math.min(2, singles.length)).forEach(w => { const b = blanksFor(w, w.en.length > 5 ? 2 : 1); add({ type: 'missingLetters', key: C.wordKey(level, w), meta: { lvl: level, unit: unit.id, kind: 'w' }, level, skill: 'writing', word: w, blanks: b, distract: distractLetters(w, b) }); });
    sample(singles.filter(w => w.en.length <= 8), 2).forEach(w => add({ type: 'letters', key: C.wordKey(level, w), meta: { lvl: level, unit: unit.id, kind: 'w' }, level, skill: 'writing', word: w }));
    sample(W.filter(w => w.en.length <= 12), 3).forEach(w => add(wordExercise(w, ctx, 3)));
    sample(unit.sentences.map((_, i) => i), Math.min(2, unit.sentences.length)).forEach(i => add(sentenceExercise(unit, i, ctx, 2)));
    const shortS = unit.sentences.map((s, i) => [s, i]).filter(([s]) => s.en.split(' ').length <= 6);
    if (shortS.length && level !== 'b1') add(sentenceExercise(unit, pick(shortS)[1], ctx, 3));
    (unit.writing || []).forEach(t => add({ type: 'guidedWriting', level, skill: 'writing', task: t }));
  }

  if (lessonKey === 'test') return buildUnitTest(unit, ctx);

  return seq.filter(Boolean);
}

// a picture for a sentence: a unit word that appears in it
function picInSentence(text, words) {
  const t = ' ' + text.toLowerCase().replace(/[^a-z' ]/g, ' ') + ' ';
  const hit = words.filter(w => w.pic).sort((a, b) => b.en.length - a.en.length).find(w => t.includes(' ' + w.en.toLowerCase() + ' '));
  return hit || null;
}

function oddOneOut(unit, ctx) {
  const W0 = unit.words.filter(hasPic);
  const other = ctx.pool.filter(w => hasPic(w) && w.unit !== unit.id && !unit.words.some(x => x.en === w.en || x.pic === w.pic) && !(unit.oddAvoid || []).includes(w.unit));
  if (W0.length < 3 || !other.length) return null;
  const three = sample(uniqBy(W0, w => w.pic), 3); if (three.length < 3) return null; const odd = pick(other);
  return { type: 'oddOne', level: ctx.level, skill: 'vocab', options: shuffle([...three, odd]), odd, explain: 'Diğerleri bu ünitenin konusu: ' + (unit.topicTr || unit.topic) };
}

function dialogueGap(unit, level) {
  const d = unit.dialogue; if (!d || d.lines.length < 3) return null;
  const i = 1 + Math.floor(Math.random() * (d.lines.length - 1));
  const line = d.lines[i];
  const wrong = shuffle(d.lines.filter((l, k) => k !== i && k !== i - 1 && l.en !== line.en)).slice(0, 2).map(l => l.en);
  if (wrong.length < 2) return null;
  return { type: 'choose', level, skill: 'listening', title: 'Complete the conversation', titleTr: 'Konuşmayı tamamla',
    context: d.lines[i - 1].who + ': ' + d.lines[i - 1].en, q: line.who + ': …', options: shuffle([line.en, ...wrong]), answer: line.en, noSpeak: true };
}

function questionToEx(q, level, skill, title) {
  if (!q) return null;
  if (q.type === 'tf') return { type: 'trueFalse', level, skill, q: q.q, answer: !!q.answer, title: 'True or false?', titleTr: 'Doğru mu, yanlış mı?' };
  if (q.type === 'order') return { type: 'orderEvents', level, skill, items: q.items };
  if (['mcq', 'who', 'complete'].includes(q.type) && q.options && q.options.includes(q.answer))
    return { type: 'choose', level, skill, q: q.q, options: shuffle(q.options), answer: q.answer, title: q.type === 'who' ? 'Who is it?' : (title || 'Choose the answer'), titleTr: q.type === 'who' ? 'Kim?' : 'Doğru cevabı seç', noSpeak: true };
  return null;
}

export async function buildUnitTest(unit, ctx) {
  const level = ctx.level;
  const W = unit.words.map(w => ({ ...w, unit: unit.id }));
  const seq = [teach('banner', { en: 'Unit test', tr: 'Ünite testi — yardım yok, elinden geleni yap!', icon: 'clipboard-check' })];
  const tag = (x, cat) => { if (x) { x.cat = cat; x.test = true; seq.push(x); } };
  sample(W, Math.min(6, W.length)).forEach((w, k) => tag(wordExercise(w, ctx, [1, 1, 2, 2, 3, 1][k]), 'words'));
  for (const g of unit.grammar) { const items = sample(g.items || [], Math.min(3, (g.items || []).length)); items.forEach(it => tag(grammarItem(unit, g, it, ctx), 'grammar')); }
  sample(unit.sentences.map((_, i) => i), Math.min(3, unit.sentences.length)).forEach((i, k) => tag(sentenceExercise(unit, i, ctx, k ? 2 : 1), 'sentences'));
  if (unit.phonics) { const fs = unit.phonics.focus; for (let k = 0; k < 3; k++) tag(phonicsExercise(unit, fs[k % fs.length], ctx), 'phonics'); }
  const main = [seq[0], ...shuffle(seq.slice(1))];
  // reading questions come last, right after the text, so they can actually be answered
  const rq = unit.reading ? sample(unit.reading.questions.filter(q => q.type !== 'order'), 3).map(q => questionToEx(q, level, 'reading')).filter(Boolean) : [];
  if (rq.length) {
    main.push(teach('reading', { reading: unit.reading, level, inTest: true }));
    rq.forEach(x => { x.cat = 'reading'; x.test = true; main.push(x); });
  }
  return main;
}

// Level test (cumulative): samples every unit of the level.
export async function buildLevelTest(level) {
  const ctx = await contextFor(level, 99);
  const seq = [teach('banner', { en: 'Level test', tr: 'Seviye testi', icon: 'graduation-cap' })];
  for (const u of ctx.units) {
    const W = u.words.map(w => ({ ...w, unit: u.id }));
    sample(W, 2).forEach(w => { const x = wordExercise(w, ctx, 2); x.cat = 'words'; x.test = true; seq.push(x); });
    const g = pick(u.grammar || []); if (g) { const x = grammarExercise(u, g, ctx); if (x) { x.cat = 'grammar'; x.test = true; seq.push(x); } }
    if (u.unit % 2 === 1 && u.sentences.length) { const x = sentenceExercise(u, pick(u.sentences.map((_, i) => i)), ctx, 1); if (x) { x.cat = 'listening'; x.test = true; seq.push(x); } }
  }
  return [seq[0], ...shuffle(seq.slice(1))];
}

// Daily review: due items across levels already studied + weak items.
export async function buildReview(max = 12, focusUnit = null) {
  const keys = [...store.dueItems(), ...store.weakItems(6)];
  if (focusUnit) {
    const u = await C.loadUnit(focusUnit);
    const lvl = C.levelOfUnit(u.id);
    const fk = shuffle([...u.words.map(w => C.wordKey(lvl, w)), ...u.sentences.map((_, i) => C.sentKey(u.id, i)), ...u.grammar.map(g => C.gramKey(g))]);
    const room = Math.max(Math.ceil(max / 2), max - keys.length);
    keys.splice(Math.min(keys.length, max - room), 0, ...fk.slice(0, room));
  }
  const uniq = [...new Set(keys)].slice(0, max);
  const out = [];
  const cache = {};
  for (const k of uniq) { const ex = await exerciseForKey(k, difficultyFor(k), cache); if (ex) out.push(ex); }
  return out;
}
