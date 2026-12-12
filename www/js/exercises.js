// Reusable exercise renderers. Each renderer gets (ex, api) and returns a DOM node.
// api.answer(correct, info) is called exactly once for graded exercises.
// api.next() is used by non-graded "teach" cards.
import { h, icon, pic, btn, iconBtn, shuffle, norm, clear } from './ui.js';
import * as audio from './audio.js';
import * as store from './store.js';

// ---------- shared pieces
export function trLine(tr, cls = '') {
  if (!tr) return null;
  const mode = store.active()?.settings.trans || 'tap';
  if (mode === 'hide') return null;
  const line = h('div', { class: 'tr ' + cls, lang: 'tr', text: tr });
  if (mode === 'show') return line;
  line.classList.add('tr-hidden');
  const b = h('button', { class: 'tr-toggle', type: 'button', 'aria-label': 'Türkçesini göster' }, icon('languages', 18), h('span', { text: 'TR' }));
  b.addEventListener('click', () => { line.classList.toggle('tr-hidden'); b.classList.toggle('on'); });
  return h('div', { class: 'tr-wrap ' + cls }, b, line);
}

export function speakBtn(text, opts = {}) {
  const b = h('button', { class: 'speak' + (opts.big ? ' big' : '') + (opts.cls ? ' ' + opts.cls : ''), type: 'button', 'aria-label': 'Listen: ' + text, title: 'Listen' }, icon('volume-2', opts.big ? 30 : 22));
  b.addEventListener('click', e => { e.stopPropagation(); audio.play(text, { level: opts.level, voice: opts.voice, el: b }); });
  return b;
}
export function slowBtn(text, opts = {}) {
  const b = h('button', { class: 'speak slow', type: 'button', 'aria-label': 'Listen slowly', title: 'Slowly' }, icon('turtle', 22));
  b.addEventListener('click', e => { e.stopPropagation(); audio.play(text, { level: opts.level, voice: opts.voice, slow: true, el: b }); });
  return b;
}

// A sentence whose words can be tapped to hear them (and see meaning if known).
export function tappable(text, opts = {}) {
  const wrap = h('p', { class: 'tapline' + (opts.cls ? ' ' + opts.cls : ''), lang: 'en' });
  const parts = String(text).split(/(\s+)/);
  for (const p of parts) {
    if (/^\s+$/.test(p)) { wrap.appendChild(document.createTextNode(' ')); continue; }
    const m = p.match(/^([^A-Za-z0-9']*)([A-Za-z0-9'’-]+)([^A-Za-z0-9']*)$/);
    if (!m) { wrap.appendChild(document.createTextNode(p)); continue; }
    if (m[1]) wrap.appendChild(document.createTextNode(m[1]));
    const word = m[2];
    const span = h('button', { class: 'tw', type: 'button', text: word });
    const hl = opts.hl && opts.hl.find(x => x[0].toLowerCase() === word.toLowerCase());
    if (hl) span.classList.add('hl-' + hl[1]);
    span.addEventListener('click', () => {
      audio.play(word.replace(/’/g, "'"), { level: opts.level, el: span });
      if (opts.onWord) opts.onWord(word, span);
    });
    wrap.appendChild(span);
    if (m[3]) wrap.appendChild(document.createTextNode(m[3]));
  }
  return wrap;
}

function optionGrid(options, render, onPick, cls = '') {
  const grid = h('div', { class: 'opts ' + cls + ' n' + options.length, role: 'group' });
  options.forEach(o => {
    const b = h('button', { class: 'opt', type: 'button' }, render(o));
    b.addEventListener('click', () => onPick(o, b, grid));
    grid.appendChild(b);
  });
  return grid;
}

function lockGrid(grid, correctFn, chosenBtn) {
  grid.querySelectorAll('.opt').forEach((b, i) => {
    b.disabled = true;
    if (correctFn(i, b)) b.classList.add('right');
  });
  if (chosenBtn && !chosenBtn.classList.contains('right')) chosenBtn.classList.add('wrong');
}

function prompt(en, tr) {
  return h('div', { class: 'prompt' }, h('h2', { class: 'prompt-en', text: en }), tr ? h('div', { class: 'prompt-tr', lang: 'tr', text: tr }) : null);
}

// ---------- TEACH CARDS (not graded)
export function introWord(ex, api) {
  const w = ex.word;
  const card = h('div', { class: 'teach-word' },
    h('div', { class: 'tw-pic' }, pic(w, 'xl')),
    h('div', { class: 'tw-body' },
      h('div', { class: 'tw-row' }, h('h2', { class: 'tw-en', lang: 'en', text: w.en }), speakBtn(w.en, { big: true, level: ex.level }), slowBtn(w.en, { level: ex.level })),
      trLine(w.tr, 'tw-tr'),
      w.ex ? h('div', { class: 'tw-ex' },
        h('div', { class: 'tw-row' }, tappable(w.ex, { level: ex.level, cls: 'ex-en' }), speakBtn(w.ex, { level: ex.level })),
        trLine(w.exTr)) : null));
  if (store.active()?.settings.autoplay) setTimeout(() => audio.play(w.en, { level: ex.level }), 250);
  api.setNext('Next', 'Devam');
  return card;
}

export function introSentence(ex, api) {
  const s = ex.sent;
  const words = s.en.split(/\s+/);
  const wordsRow = h('div', { class: 'chips' }, words.map(wd => {
    const clean = wd.replace(/[^A-Za-z0-9'’-]/g, '');
    const b = h('button', { class: 'chip', type: 'button', text: clean || wd });
    b.addEventListener('click', () => audio.play(clean, { level: ex.level, el: b }));
    return b;
  }));
  const node = h('div', { class: 'teach-sent' },
    ex.picWord ? h('div', { class: 'ts-pic' }, pic(ex.picWord, 'lg')) : null,
    h('div', { class: 'ts-main' },
      h('div', { class: 'tw-row' }, tappable(s.en, { level: ex.level, cls: 'big-sent' })),
      h('div', { class: 'tw-row tools' }, speakBtn(s.en, { big: true, level: ex.level }), slowBtn(s.en, { level: ex.level }), sayBtn(s.en, ex.level)),
      trLine(s.tr),
      h('div', { class: 'hint-small', text: 'Tap a word to hear it · Kelimeye dokun, dinle' }),
      wordsRow));
  if (store.active()?.settings.autoplay) setTimeout(() => audio.play(s.en, { level: ex.level }), 250);
  api.setNext('Next', 'Devam');
  return node;
}

// Record-and-compare. No automatic scoring is claimed.
export function sayBtn(text, level) {
  const b = h('button', { class: 'speak say', type: 'button', 'aria-label': 'Say it and listen to yourself', title: 'Say it' }, icon('mic', 22));
  let busy = false;
  b.addEventListener('click', async () => {
    if (busy) return;
    busy = true;
    try {
      b.classList.add('rec');
      const ctl = await audio.recordOnce(Math.min(7000, 1500 + text.length * 120));
      b.onclick = () => ctl.stop();
      const url = await ctl.result;
      b.classList.remove('rec');
      await audio.play(text, { level });
      const a = new Audio(url);
      a.onended = () => URL.revokeObjectURL(url);
      await a.play().catch(() => URL.revokeObjectURL(url));
    } catch {
      b.classList.remove('rec');
      b.disabled = true;
      b.title = 'Microphone not available';
    } finally { busy = false; }
  });
  return b;
}

export function grammarExplain(ex, api) {
  const g = ex.gram;
  const node = h('div', { class: 'grammar-card' },
    h('div', { class: 'g-head' }, icon('lightbulb', 26), h('h2', { text: g.title })),
    g.rule ? h('div', { class: 'g-rule', lang: 'en', text: g.rule }) : null,
    h('div', { class: 'g-examples' }, (g.examples || []).map(e => h('div', { class: 'g-ex' },
      h('div', { class: 'tw-row' }, tappable(e.en, { level: ex.level, hl: e.hl, cls: 'g-ex-en' }), speakBtn(e.en, { level: ex.level })),
      trLine(e.tr)))),
    g.explainTr ? h('div', { class: 'g-explain', lang: 'tr' }, icon('info', 18), h('span', { text: g.explainTr })) : null,
    legend(g.examples));
  api.setNext('I understand', 'Anladım');
  return node;
}

function legend(examples) {
  const used = new Set();
  (examples || []).forEach(e => (e.hl || []).forEach(x => used.add(x[1])));
  const names = { q: 'question word', pron: 'who / what', be: 'am · is · are', verb: 'action word', neg: 'not', key: 'key word' };
  if (!used.size) return null;
  return h('div', { class: 'legend' }, [...used].filter(k => names[k]).map(k => h('span', { class: 'lg hl-' + k, text: names[k] })));
}

// ---------- GRADED EXERCISES
export function pickWord(ex, api) { // picture -> word
  const node = h('div', { class: 'ex' },
    prompt('What is it?', 'Bu ne?'),
    h('div', { class: 'stage-pic' }, pic(ex.word, 'xl')));
  const grid = optionGrid(ex.options, o => h('span', { class: 'opt-word', lang: 'en', text: o.en }), (o, b, g) => {
    const ok = o.en === ex.word.en;
    lockGrid(g, i => ex.options[i].en === ex.word.en, b);
    audio.play(ex.word.en, { level: ex.level });
    api.answer(ok, { correct: ex.word.en, word: ex.word });
  });
  node.appendChild(grid);
  return node;
}

export function pickPic(ex, api) { // word -> picture
  const node = h('div', { class: 'ex' },
    prompt('Find the picture', 'Resmi bul'),
    h('div', { class: 'stage-word' }, h('span', { class: 'big-word', lang: 'en', text: ex.word.en }), speakBtn(ex.word.en, { level: ex.level })));
  const grid = optionGrid(ex.options, o => pic(o, 'md'), (o, b, g) => {
    const ok = o.en === ex.word.en;
    lockGrid(g, i => ex.options[i].en === ex.word.en, b);
    api.answer(ok, { correct: ex.word.en, word: ex.word });
  }, 'pics');
  node.appendChild(grid);
  return node;
}

export function listenPick(ex, api) { // audio -> word or picture
  const replay = h('button', { class: 'listen-big', type: 'button', 'aria-label': 'Listen again' }, icon('volume-2', 44));
  replay.addEventListener('click', () => audio.play(ex.word.en, { level: ex.level, el: replay }));
  const node = h('div', { class: 'ex' }, prompt('Listen and choose', 'Dinle ve seç'),
    h('div', { class: 'stage-listen' }, replay, h('button', { class: 'speak slow', type: 'button', 'aria-label': 'Listen slowly', onclick: () => audio.play(ex.word.en, { level: ex.level, slow: true }) }, icon('turtle', 22))));
  const usePics = ex.pics;
  const grid = optionGrid(ex.options, o => usePics ? pic(o, 'md') : h('span', { class: 'opt-word', lang: 'en', text: o.en }), (o, b, g) => {
    const ok = o.en === ex.word.en;
    lockGrid(g, i => ex.options[i].en === ex.word.en, b);
    api.answer(ok, { correct: ex.word.en, word: ex.word });
  }, usePics ? 'pics' : '');
  node.appendChild(grid);
  setTimeout(() => audio.play(ex.word.en, { level: ex.level, el: replay }), 300);
  return node;
}

export function listenSentence(ex, api) { // audio -> sentence
  const replay = h('button', { class: 'listen-big', type: 'button', 'aria-label': 'Listen again' }, icon('volume-2', 44));
  replay.addEventListener('click', () => audio.play(ex.answer, { level: ex.level, el: replay }));
  const node = h('div', { class: 'ex' }, prompt('Listen and choose the sentence', 'Dinle, doğru cümleyi seç'),
    h('div', { class: 'stage-listen' }, replay, h('button', { class: 'speak slow', type: 'button', 'aria-label': 'Listen slowly', onclick: () => audio.play(ex.answer, { level: ex.level, slow: true }) }, icon('turtle', 22))));
  const grid = optionGrid(ex.options, o => h('span', { class: 'opt-sent', lang: 'en', text: o }), (o, b, g) => {
    lockGrid(g, i => ex.options[i] === ex.answer, b);
    api.answer(o === ex.answer, { correct: ex.answer, tr: ex.tr });
  }, 'list');
  node.appendChild(grid);
  setTimeout(() => audio.play(ex.answer, { level: ex.level, el: replay }), 300);
  return node;
}

// generic multiple choice: {q, qTr, options:[str], answer, audio?, picWord?, explain?}
export function choose(ex, api) {
  const qNode = ex.q.includes('___')
    ? h('h2', { class: 'gap-q', lang: 'en' }, ...ex.q.split('___').flatMap((p, i, arr) => i < arr.length - 1 ? [p, h('span', { class: 'gap', text: '?' })] : [p]))
    : h('h2', { class: 'mcq-q', lang: 'en', text: ex.q });
  const node = h('div', { class: 'ex' },
    ex.title ? prompt(ex.title, ex.titleTr) : null,
    ex.picWord ? h('div', { class: 'stage-pic sm' }, pic(ex.picWord, 'lg')) : null,
    ex.context ? h('div', { class: 'context', lang: 'en', text: ex.context }) : null,
    h('div', { class: 'q-row' }, qNode, ex.audio ? speakBtn(ex.audio, { level: ex.level }) : null),
    ex.qTr ? trLine(ex.qTr) : null);
  const grid = optionGrid(ex.options, o => h('span', { class: 'opt-word', lang: 'en', text: o }), (o, b, g) => {
    lockGrid(g, i => ex.options[i] === ex.answer, b);
    const gap = node.querySelector('.gap');
    if (gap) {
      gap.textContent = ex.answer; gap.classList.add('filled');
      // contractions like "'s got" attach to the previous word
      if (/^['’]/.test(ex.answer) && gap.previousSibling && gap.previousSibling.nodeType === 3) gap.previousSibling.textContent = gap.previousSibling.textContent.replace(/\s+$/, '');
    }
    const spoken = ex.q.includes('___') ? ex.q.replace(/(\s*)___/, (m, sp) => (/^['’]/.test(ex.answer) ? '' : sp) + ex.answer).replace(/\s*\([^)]*\)/g, '').trim() : null;
    if (spoken && /[A-Za-z]/.test(spoken) && !ex.noSpeak) audio.play(spoken, { level: ex.level });
    api.answer(o === ex.answer, { correct: ex.answer, explain: ex.explain, example: ex.example, tr: ex.qTr });
  }, ex.options.some(o => o.length > 18) ? 'list' : '');
  node.appendChild(grid);
  return node;
}

export function trueFalse(ex, api) {
  const node = h('div', { class: 'ex' },
    prompt(ex.title || 'Yes or no?', ex.titleTr || 'Doğru mu, yanlış mı?'),
    ex.picWord ? h('div', { class: 'stage-pic sm' }, pic(ex.picWord, 'lg')) : null,
    h('div', { class: 'q-row' }, h('h2', { class: 'mcq-q', lang: 'en', text: ex.q }), speakBtn(ex.q, { level: ex.level })));
  const grid = h('div', { class: 'opts tf n2' });
  [[true, 'check', 'Yes', 'Doğru'], [false, 'x', 'No', 'Yanlış']].forEach(([v, ic, en, tr]) => {
    const b = h('button', { class: 'opt tf-' + (v ? 'yes' : 'no'), type: 'button' }, icon(ic, 30), h('span', { class: 'opt-word', text: en }), h('small', { lang: 'tr', text: tr }));
    b.addEventListener('click', () => {
      grid.querySelectorAll('.opt').forEach(x => { x.disabled = true; });
      const ok = v === ex.answer;
      (ok ? b : grid.querySelector(v ? '.tf-no' : '.tf-yes')).classList.add('right');
      if (!ok) b.classList.add('wrong');
      api.answer(ok, { correct: ex.answer ? 'Yes' : 'No', explain: ex.explain, tr: ex.tr });
    });
    grid.appendChild(b);
  });
  node.appendChild(grid);
  return node;
}

// Tap tiles to build an answer: letters -> word, or words -> sentence.
function tileBuilder(ex, api, { pieces, answer, joiner, title, titleTr, top, checkFn }) {
  const slots = h('div', { class: 'build-line' + (joiner === '' ? ' letters' : ''), 'aria-live': 'polite' });
  const bank = h('div', { class: 'bank' + (joiner === '' ? ' letters' : '') });
  const chosen = [];
  const tiles = shuffleUntilDifferent(pieces, answer, joiner).map((p, i) => {
    const b = h('button', { class: 'tile', type: 'button', text: p });
    b.addEventListener('click', () => {
      if (b.classList.contains('used') || done) return;
      b.classList.add('used');
      const s = h('button', { class: 'tile placed', type: 'button', text: p });
      s.addEventListener('click', () => {
        if (done) return;
        const k = chosen.indexOf(entry); if (k >= 0) chosen.splice(k, 1);
        s.remove(); b.classList.remove('used'); update();
      });
      const entry = { p, s, b, i };
      chosen.push(entry);
      slots.appendChild(s);
      audio.sfx('tap');
      update();
    });
    return b;
  });
  tiles.forEach(t => bank.appendChild(t));
  let done = false;
  const check = btn('Check', { icon: 'check', disabled: true, cls: 'check-btn' });
  const update = () => { check.disabled = chosen.length !== pieces.length; };
  check.addEventListener('click', () => {
    if (done) return;
    done = true;
    const built = chosen.map(c => c.p).join(joiner);
    const ok = checkFn ? checkFn(built) : norm(built) === norm(answer);
    slots.classList.add(ok ? 'right' : 'wrong');
    bank.querySelectorAll('button').forEach(b => { b.disabled = true; });
    check.disabled = true;
    api.answer(ok, { correct: answer, tr: ex.tr });
  });
  const reset = h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Start again', title: 'Start again' }, icon('rotate-ccw', 20));
  reset.addEventListener('click', () => {
    if (done) return;
    chosen.splice(0).forEach(c => { c.s.remove(); c.b.classList.remove('used'); });
    update();
  });
  return h('div', { class: 'ex' }, prompt(title, titleTr), top, h('div', { class: 'build-wrap' }, slots, reset), bank, h('div', { class: 'ex-actions' }, check));
}

function shuffleUntilDifferent(pieces, answer, joiner) {
  let s = shuffle(pieces);
  for (let k = 0; k < 6 && s.join(joiner) === pieces.join(joiner) && pieces.length > 1; k++) s = shuffle(pieces);
  return s;
}

export function letters(ex, api) {
  const w = ex.word;
  const pieces = w.en.replace(/\s+/g, '').split('');
  return tileBuilder(ex, api, {
    pieces, answer: w.en.replace(/\s+/g, ''), joiner: '', title: 'Make the word', titleTr: 'Harfleri sırala',
    top: h('div', { class: 'stage-pic sm with-speak' }, pic(w, 'lg'), speakBtn(w.en, { level: ex.level })),
  });
}

export function wordOrder(ex, api) {
  // punctuation travels with the word before it ("nose." not "nose" + ".")
  const words = (ex.words || ex.answer.split(/\s+/)).filter(Boolean).reduce((acc, w) => {
    if (/^[.?!,]+$/.test(w) && acc.length) acc[acc.length - 1] += w; else acc.push(w);
    return acc;
  }, []);
  const answer = ex.answer;
  return tileBuilder(ex, api, {
    pieces: words, answer, joiner: ' ', title: 'Make the sentence', titleTr: 'Cümleyi kur',
    top: h('div', { class: 'order-top' }, ex.listen ? h('div', { class: 'stage-word' }, speakBtn(answer, { level: ex.level, big: true })) : null, ex.tr ? trLine(ex.tr) : null),
    checkFn: built => norm(built.replace(/\s+([.?!,])/g, '$1')) === norm(answer),
  });
}

export function missingLetters(ex, api) {
  const w = ex.word.en;
  const idx = ex.blanks; // indexes of hidden letters
  const slots = [];
  const line = h('div', { class: 'missing-line', lang: 'en' });
  w.split('').forEach((c, i) => {
    if (idx.includes(i)) { const s = h('span', { class: 'mslot', text: '_' }); s.dataset.want = c.toLowerCase(); slots.push(s); line.appendChild(s); }
    else line.appendChild(h('span', { class: 'mfix', text: c === ' ' ? ' ' : c }));
  });
  let pos = 0; let done = false;
  const choices = shuffle([...new Set([...idx.map(i => w[i].toLowerCase()), ...ex.distract])]);
  const bank = h('div', { class: 'bank letters' }, choices.map(c => {
    const b = h('button', { class: 'tile', type: 'button', text: c });
    b.addEventListener('click', () => {
      if (done) return;
      const s = slots[pos];
      s.textContent = c; s.classList.add('filled');
      pos++;
      audio.sfx('tap');
      if (pos === slots.length) {
        done = true;
        const ok = slots.every(s => s.textContent === s.dataset.want);
        slots.forEach(s => { s.classList.add(s.textContent === s.dataset.want ? 'right' : 'wrong'); });
        bank.querySelectorAll('button').forEach(x => { x.disabled = true; });
        audio.play(w, { level: ex.level });
        api.answer(ok, { correct: w, word: ex.word });
      }
    });
    return b;
  }));
  const undo = h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Undo', title: 'Undo' }, icon('rotate-ccw', 20));
  undo.addEventListener('click', () => { if (done || pos === 0) return; pos--; slots[pos].textContent = '_'; slots[pos].classList.remove('filled'); });
  return h('div', { class: 'ex' }, prompt('Find the missing letters', 'Eksik harfleri bul'),
    h('div', { class: 'stage-pic sm with-speak' }, pic(ex.word, 'lg'), speakBtn(w, { level: ex.level })),
    h('div', { class: 'build-wrap' }, line, undo), bank);
}

// Typed answer (spelling, dictation, short answers)
export function typeAnswer(ex, api) {
  const input = h('input', { class: 'type-in', type: 'text', autocomplete: 'off', autocapitalize: 'none', spellcheck: 'false', lang: 'en', 'aria-label': 'Your answer', maxlength: 120, inputmode: 'text' });
  let done = false;
  const check = btn('Check', { icon: 'check', cls: 'check-btn', disabled: true });
  input.addEventListener('input', () => { check.disabled = !input.value.trim(); });
  const submit = () => {
    if (done || !input.value.trim()) return;
    done = true;
    const val = input.value;
    const answers = [ex.answer, ...(ex.accept || [])];
    const ok = answers.some(a => norm(a) === norm(val));
    input.disabled = true; check.disabled = true;
    input.classList.add(ok ? 'right' : 'wrong');
    api.answer(ok, { correct: ex.answer, given: val, word: ex.word, tr: ex.tr });
  };
  check.addEventListener('click', submit);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') submit(); });
  const top = [];
  if (ex.word && ex.showPic) top.push(h('div', { class: 'stage-pic sm' }, pic(ex.word, 'lg')));
  if (ex.listen) {
    const replay = h('button', { class: 'listen-big', type: 'button', 'aria-label': 'Listen again' }, icon('volume-2', 40));
    replay.addEventListener('click', () => audio.play(ex.listen, { level: ex.level, el: replay }));
    top.push(h('div', { class: 'stage-listen' }, replay, h('button', { class: 'speak slow', type: 'button', 'aria-label': 'Listen slowly', onclick: () => audio.play(ex.listen, { level: ex.level, slow: true }) }, icon('turtle', 22))));
    setTimeout(() => audio.play(ex.listen, { level: ex.level, el: replay }), 300);
  }
  if (ex.q) top.push(h('h2', { class: 'mcq-q', lang: 'en', text: ex.q }));
  if (ex.hint) top.push(h('div', { class: 'hint-small', text: ex.hint }));
  setTimeout(() => input.focus({ preventScroll: true }), 350);
  return h('div', { class: 'ex' }, prompt(ex.title || 'Write the word', ex.titleTr || 'Kelimeyi yaz'), ...top, h('div', { class: 'type-row' }, input), h('div', { class: 'ex-actions' }, check));
}

// Match pairs (left: picture or English, right: English or Turkish). Graded: <=1 mistake.
export function matchPairs(ex, api) {
  const left = shuffle(ex.pairs.map((p, i) => ({ i, side: 'l', p })));
  const right = shuffle(ex.pairs.map((p, i) => ({ i, side: 'r', p })));
  let sel = null; let mistakes = 0; let matched = 0;
  const L = h('div', { class: 'match-col' }); const R = h('div', { class: 'match-col' });
  const mk = (o) => {
    const content = o.side === 'l'
      ? (ex.mode === 'pic' ? pic(o.p.word, 'sm') : h('span', { lang: 'en', text: o.p.word.en }))
      : (ex.mode === 'tr' ? h('span', { lang: 'tr', text: o.p.word.tr }) : h('span', { lang: 'en', text: o.p.word.en }));
    const b = h('button', { class: 'mcard' + (ex.mode === 'pic' && o.side === 'l' ? ' has-pic' : ''), type: 'button' }, content);
    b.addEventListener('click', () => {
      if (b.classList.contains('done')) return;
      if (o.side === 'l' || ex.mode === 'pic') { if (o.side === 'r' || ex.mode !== 'pic') audio.play(o.p.word.en, { level: ex.level }); }
      if (!sel || sel.o.side === o.side) {
        if (sel) sel.b.classList.remove('sel');
        sel = { o, b }; b.classList.add('sel'); return;
      }
      if (sel.o.i === o.i) {
        sel.b.classList.remove('sel'); sel.b.classList.add('done'); b.classList.add('done');
        sel.b.disabled = true; b.disabled = true;
        audio.sfx('ok'); matched++;
        if (matched === ex.pairs.length) api.answer(mistakes <= 1, { correct: '', silentFeedback: mistakes <= 1, mistakes });
      } else {
        mistakes++; audio.sfx('no');
        const a = sel.b; a.classList.add('shake'); b.classList.add('shake');
        setTimeout(() => { a.classList.remove('shake', 'sel'); b.classList.remove('shake'); }, 450);
      }
      sel = null;
    });
    return b;
  };
  left.forEach(o => L.appendChild(mk(o))); right.forEach(o => R.appendChild(mk(o)));
  return h('div', { class: 'ex' }, prompt(ex.mode === 'tr' ? 'Match the English and Turkish' : 'Match the pairs', ex.mode === 'tr' ? 'İngilizce ve Türkçeyi eşleştir' : 'Eşleştir'), h('div', { class: 'match' }, L, R));
}

// Memory game with cards: picture card + word card.
export function memory(ex, api) {
  const cards = shuffle(ex.words.flatMap((w, i) => [{ i, w, face: 'pic' }, { i, w, face: 'word' }]));
  let open = []; let found = 0; let flips = 0; let lock = false;
  const grid = h('div', { class: 'memory n' + cards.length });
  cards.forEach(c => {
    const front = c.face === 'pic' ? pic(c.w, 'sm') : h('span', { class: 'mem-word', lang: 'en', text: c.w.en });
    const b = h('button', { class: 'mem', type: 'button', 'aria-label': 'Card' }, h('span', { class: 'mem-back' }, icon('sprout', 26)), h('span', { class: 'mem-front' }, front));
    b.addEventListener('click', () => {
      if (lock || b.classList.contains('open') || b.classList.contains('done')) return;
      b.classList.add('open'); open.push({ c, b });
      if (c.face === 'word') audio.play(c.w.en, { level: ex.level });
      if (open.length === 2) {
        flips++;
        const [a, d] = open;
        if (a.c.i === d.c.i) {
          a.b.classList.add('done'); d.b.classList.add('done'); open = []; found++;
          audio.sfx('ok');
          if (found === ex.words.length) setTimeout(() => api.answer(true, { silentFeedback: true }), 350);
        } else {
          lock = true;
          setTimeout(() => { a.b.classList.remove('open'); d.b.classList.remove('open'); open = []; lock = false; }, 900);
        }
      }
    });
    grid.appendChild(b);
  });
  return h('div', { class: 'ex' }, prompt('Memory game: find the pairs', 'Hafıza oyunu: eşleri bul'), grid);
}

// Sort words into two or three groups.
export function sortGroups(ex, api) {
  let mistakes = 0; let placed = 0; let sel = null;
  const total = ex.items.length;
  const pool = h('div', { class: 'sort-pool' });
  const bins = ex.groups.map((g, gi) => {
    const list = h('div', { class: 'bin-list' });
    const bin = h('button', { class: 'bin', type: 'button' }, h('span', { class: 'bin-title', text: g.label }), g.labelTr ? h('small', { lang: 'tr', text: g.labelTr }) : null, list);
    bin.addEventListener('click', () => {
      if (!sel) return;
      const { it, b } = sel;
      if (it.g === gi) {
        b.remove(); list.appendChild(h('span', { class: 'chip done', lang: 'en', text: it.text })); placed++; audio.sfx('ok');
        sel = null;
        if (placed === total) api.answer(mistakes <= 1, { silentFeedback: mistakes <= 1, correct: '', mistakes });
      } else { mistakes++; audio.sfx('no'); bin.classList.add('shake'); setTimeout(() => bin.classList.remove('shake'), 450); }
    });
    return bin;
  });
  shuffle(ex.items).forEach(it => {
    const b = h('button', { class: 'chip big', type: 'button' }, it.word && it.word.pic ? pic(it.word, 'xs') : null, h('span', { lang: 'en', text: it.text }));
    b.addEventListener('click', () => {
      pool.querySelectorAll('.sel').forEach(x => x.classList.remove('sel'));
      b.classList.add('sel'); sel = { it, b }; audio.play(it.text, { level: ex.level });
    });
    pool.appendChild(b);
  });
  return h('div', { class: 'ex' }, prompt(ex.title || 'Put the words in the right box', ex.titleTr || 'Kelimeleri doğru kutuya koy'),
    h('div', { class: 'hint-small', text: 'Tap a word, then tap a box · Önce kelimeye, sonra kutuya dokun' }), pool, h('div', { class: 'bins n' + bins.length }, bins));
}

export function oddOne(ex, api) {
  const node = h('div', { class: 'ex' }, prompt('Which one is different?', 'Hangisi farklı?'));
  const grid = optionGrid(ex.options, o => h('span', { class: 'odd-opt' }, o.pic ? pic(o, 'sm') : null, h('span', { lang: 'en', text: o.en })), (o, b, g) => {
    lockGrid(g, i => ex.options[i].en === ex.odd.en, b);
    api.answer(o.en === ex.odd.en, { correct: ex.odd.en, explain: ex.explain });
  }, 'odd');
  node.appendChild(grid);
  return node;
}

// Find the object in a "picture" (a scene of many objects).
export function findInScene(ex, api) {
  const replay = h('button', { class: 'speak big', type: 'button', 'aria-label': 'Listen again' }, icon('volume-2', 30));
  replay.addEventListener('click', () => audio.play(ex.word.en, { level: ex.level, el: replay }));
  const scene = h('div', { class: 'scene' });
  ex.scene.forEach(o => {
    const b = h('button', { class: 'scene-item', type: 'button', 'aria-label': 'picture', style: { '--r': (Math.random() * 16 - 8).toFixed(1) + 'deg' } }, pic(o, 'sm'));
    b.addEventListener('click', () => {
      scene.querySelectorAll('button').forEach(x => { x.disabled = true; if (x === b) return; });
      const ok = o.en === ex.word.en;
      b.classList.add(ok ? 'right' : 'wrong');
      if (!ok) [...scene.children][ex.scene.findIndex(s => s.en === ex.word.en)].classList.add('right');
      api.answer(ok, { correct: ex.word.en, word: ex.word });
    });
    scene.appendChild(b);
  });
  setTimeout(() => audio.play(ex.word.en, { level: ex.level, el: replay }), 300);
  return h('div', { class: 'ex' }, prompt('Listen and find it', 'Dinle ve resimde bul'), h('div', { class: 'stage-word' }, replay), scene);
}

// Put events in the right order.
export function orderEvents(ex, api) {
  const items = ex.items;
  const list = h('ol', { class: 'order-list' });
  const pool = h('div', { class: 'order-pool' });
  const chosen = [];
  let done = false;
  const check = btn('Check', { icon: 'check', cls: 'check-btn', disabled: true });
  shuffle(items.map((t, i) => ({ t, i }))).forEach(o => {
    const b = h('button', { class: 'order-item', type: 'button', lang: 'en', text: o.t });
    b.addEventListener('click', () => {
      if (done) return;
      if (b.parentNode === pool) { list.appendChild(h('li', null, b)); chosen.push(o); }
      else { const li = b.parentNode; pool.appendChild(b); li.remove(); chosen.splice(chosen.indexOf(o), 1); }
      check.disabled = chosen.length !== items.length;
    });
    pool.appendChild(b);
  });
  check.addEventListener('click', () => {
    done = true; check.disabled = true;
    const ok = chosen.every((o, k) => o.i === k);
    [...list.children].forEach((li, k) => li.classList.add(chosen[k].i === k ? 'right' : 'wrong'));
    api.answer(ok, { correct: items.map((t, k) => (k + 1) + '. ' + t).join('  ') });
  });
  return h('div', { class: 'ex' }, prompt(ex.title || 'Put the story in order', ex.titleTr || 'Olayları sıraya koy'),
    h('div', { class: 'hint-small', text: 'Tap the sentences in the right order · Cümlelere sırayla dokun' }), list, pool, h('div', { class: 'ex-actions' }, check));
}

// Starting-sound / phonics choice: hear a word, choose its letter(s).
export function soundPick(ex, api) {
  const replay = h('button', { class: 'listen-big', type: 'button', 'aria-label': 'Listen again' }, icon('volume-2', 44));
  replay.addEventListener('click', () => audio.play(ex.word, { level: ex.level, el: replay }));
  const node = h('div', { class: 'ex' }, prompt(ex.title || 'Which sound do you hear?', ex.titleTr || 'Hangi sesi duyuyorsun?'),
    h('div', { class: 'stage-listen' }, replay));
  const grid = optionGrid(ex.options, o => h('span', { class: 'opt-letter', lang: 'en', text: o }), (o, b, g) => {
    lockGrid(g, i => ex.options[i] === ex.answer, b);
    api.answer(o === ex.answer, { correct: ex.answer + '  →  ' + ex.word, explain: ex.explain });
  }, 'letters-opts');
  node.appendChild(grid);
  setTimeout(() => audio.play(ex.word, { level: ex.level, el: replay }), 300);
  return node;
}

// Guided writing: fill a frame, then compare with a model. Self-checked (free writing is not auto-graded).
export function guidedWriting(ex, api) {
  const w = ex.task;
  const area = h('textarea', { class: 'write-area', rows: 4, lang: 'en', spellcheck: 'false', autocapitalize: 'sentences', maxlength: 400, 'aria-label': 'Your writing', placeholder: w.frame || '' });
  const done = btn('Show the model', { icon: 'eye', kind: 'secondary', disabled: true });
  area.addEventListener('input', () => { done.disabled = area.value.trim().split(/\s+/).length < 2; });
  const out = h('div', { class: 'model-box hidden' });
  done.addEventListener('click', () => {
    done.disabled = true; area.readOnly = true;
    clear(out).classList.remove('hidden');
    out.append(h('div', { class: 'model-label', text: 'Model · Örnek' }), h('div', { class: 'tw-row' }, h('p', { class: 'model-text', lang: 'en', text: w.model }), speakBtn(w.model, { level: ex.level })),
      h('div', { class: 'hint-small', text: 'Check: capital letter at the start, full stop at the end. · Kontrol et: büyük harfle başla, noktayla bitir.' }));
    const text = area.value.trim();
    const capsOk = /^[A-Z]/.test(text);
    const stopOk = /[.!?]$/.test(text);
    api.answer(true, { silentFeedback: true, ungraded: true, note: { capsOk, stopOk } });
  });
  return h('div', { class: 'ex' }, prompt(w.prompt, w.promptTr),
    w.frame ? h('div', { class: 'frame', lang: 'en' }, icon('square-pen', 18), h('span', { text: w.frame })) : null,
    area, h('div', { class: 'ex-actions' }, done), out);
}

export const RENDER = {
  introWord, introSentence, grammarExplain, pickWord, pickPic, listenPick, listenSentence, choose, trueFalse,
  letters, wordOrder, missingLetters, typeAnswer, matchPairs, memory, sortGroups, oddOne, findInScene, orderEvents,
  soundPick, guidedWriting,
};
