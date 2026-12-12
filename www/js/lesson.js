// Lesson runner: plays an exercise sequence with immediate feedback,
// adaptive retries (easier, different form, a few steps later) and SRS recording.
import { h, icon, btn, clear, progressBar, stars, pic, shuffle } from './ui.js';
import { RENDER, speakBtn, slowBtn, tappable, trLine, sayBtn } from './exercises.js';
import * as audio from './audio.js';
import * as store from './store.js';
import * as gen from './gen.js';
import * as C from './content.js';

let activeStop = null;
// Called by the router on every navigation so a lesson left via Back/links stops its timer and listeners.
export function stopActive() { if (activeStop) activeStop(); }

export function runLesson(root, seq, opts) {
  stopActive();
  // opts: { title, subtitle, level, onExit(), onFinish(result), resumeAt, onStep(i) }
  const queue = seq.slice();
  let pos = Math.min(opts.resumeAt || 0, Math.max(0, queue.length - 1));
  // skip resume index past teaching banners only
  const stats = { graded: 0, right: 0, firstTry: 0, mastered: 0, points: 0, byCat: {}, wrongKeys: new Set(), ungraded: 0 };
  const missesThisSession = {};
  let started = Date.now();
  let lastTick = Date.now();
  const tick = () => { const now = Date.now(); const s = Math.min(20, Math.round((now - lastTick) / 1000)); lastTick = now; if (s > 0 && !document.hidden) store.addTime(s); };
  const timer = setInterval(tick, 15000);

  const shell = h('div', { class: 'lesson' });
  const bar = h('div', { class: 'lesson-bar' });
  const closeBtn = h('button', { class: 'iconbtn', type: 'button', 'aria-label': 'Close lesson', title: 'Close' }, icon('x', 24));
  const titleBox = h('div', { class: 'lesson-title' }, h('strong', { text: opts.title || '' }), opts.subtitle ? h('small', { lang: 'tr', text: opts.subtitle }) : null);
  const pWrap = h('div', { class: 'lesson-progress' });
  bar.append(closeBtn, titleBox, pWrap);
  const stage = h('main', { class: 'lesson-stage', id: 'main' });
  const foot = h('div', { class: 'lesson-foot' });
  shell.append(bar, stage, foot);
  clear(root).appendChild(shell);

  closeBtn.addEventListener('click', () => { cleanup(); opts.onExit && opts.onExit(pos); });
  let cleaned = false;
  function cleanup() { if (cleaned) return; cleaned = true; if (activeStop === cleanup) activeStop = null; clearInterval(timer); tick(); audio.stop(); document.removeEventListener('keydown', onKey); }
  activeStop = cleanup;
  const onKey = e => {
    if (e.key === 'Enter' && foot.querySelector('.next-btn') && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
      e.preventDefault(); foot.querySelector('.next-btn').click();
    }
  };
  document.addEventListener('keydown', onKey);

  function updateProgress() {
    clear(pWrap).appendChild(progressBar(pos / queue.length));
  }

  function show() {
    audio.stop();
    updateProgress();
    clear(stage); clear(foot);
    foot.className = 'lesson-foot';
    stage.style.removeProperty('padding-bottom');
    if (pos >= queue.length) return finish();
    opts.onStep && opts.onStep(pos, queue);
    const ex = queue[pos];
    let answered = false;
    const api = {
      setNext(en, tr) { foot.appendChild(nextButton(en, tr, advance)); },
      next: advance,
      answer(correct, info = {}) {
        if (answered) return; answered = true;
        handleAnswer(ex, correct, info);
      },
    };
    const view = TEACH[ex.type] ? TEACH[ex.type](ex, api) : RENDER[ex.type] ? RENDER[ex.type](ex, api) : null;
    if (!view) { pos++; return show(); }
    const card = h('div', { class: 'stage-card' + (ex.teach ? ' teach' : '') + (ex.warm ? ' warm' : '') }, ex.warm ? h('div', { class: 'warm-tag' }, icon('repeat', 16), h('span', { text: 'Review · Tekrar' })) : null, view);
    stage.appendChild(card);
    stage.scrollTop = 0;
    window.scrollTo(0, 0);
  }

  function advance() { pos++; show(); }

  function handleAnswer(ex, correct, info) {
    const graded = !info.ungraded;
    if (graded) {
      stats.graded++;
      const first = !(ex.key && missesThisSession[ex.key]);
      if (correct) { stats.right++; if (first) stats.firstTry++; }
      if (ex.cat) { const c = stats.byCat[ex.cat] = stats.byCat[ex.cat] || { right: 0, total: 0 }; c.total++; if (correct) c.right++; }
      if (ex.key) {
        const r = store.record(ex.key, correct, Object.assign({ skill: ex.skill }, ex.meta || {}));
        if (r.mastered) { stats.mastered++; stats.points += 20; }
      } else {
        store.record(null, correct, { skill: ex.skill });
      }
      if (correct) stats.points += first ? 10 : 4;
    } else stats.ungraded++;
    audio.sfx(correct ? 'ok' : 'no');

    if (!correct && !ex.test) {
      // adaptive retry: same skill, easier and in a different form, three steps later
      if (ex.key) {
        missesThisSession[ex.key] = (missesThisSession[ex.key] || 0) + 1;
        stats.wrongKeys.add(ex.key);
        if (missesThisSession[ex.key] <= 2) {
          const diff = Math.max(0, gen.difficultyFor(ex.key) - missesThisSession[ex.key]);
          gen.exerciseForKey(ex.key, diff, undefined, { type: ex.type, src: ex._src, word: typeof ex.word === 'string' ? ex.word : null }).then(alt => {
            if (alt && !cleaned) { alt.retry = true; queue.splice(Math.min(queue.length, pos + 3), 0, alt); updateProgress(); }
          }).catch(e => console.warn('retry', e));
        }
      } else if (!ex.retry) {
        const again = Object.assign({}, ex, { retry: true });
        if (again.options) again.options = shuffle(again.options);
        queue.splice(Math.min(queue.length, pos + 3), 0, again);
      }
    } else if (!correct && ex.key) stats.wrongKeys.add(ex.key);

    feedback(ex, correct, info);
  }

  function feedback(ex, correct, info) {
    clear(foot);
    if (info.silentFeedback) {
      foot.className = 'lesson-foot fb ok';
      foot.append(h('div', { class: 'fb-msg' }, icon('circle-check', 28), h('div', null, h('strong', { text: info.ungraded ? 'Well done!' : pickPraise() }), info.ungraded ? h('small', { lang: 'tr', text: 'Kendi yazını örnekle karşılaştır.' }) : null)), nextButton('Continue', 'Devam', advance));
      fitFoot();
      return;
    }
    foot.className = 'lesson-foot fb ' + (correct ? 'ok' : 'bad');
    const msg = h('div', { class: 'fb-msg' }, icon(correct ? 'circle-check' : 'lightbulb', 28));
    const body = h('div', { class: 'fb-body' });
    if (correct) {
      body.append(h('strong', { text: pickPraise() }));
    } else {
      body.append(h('strong', { text: 'Not quite. Let’s look again.' }), h('small', { lang: 'tr', text: 'Olsun! Doğrusuna birlikte bakalım.' }));
      if (info.correct && !ex.test) body.append(h('div', { class: 'fb-correct' }, h('span', { class: 'fb-label', text: 'Answer:' }), h('span', { lang: 'en', text: String(info.correct) }), /[A-Za-z]/.test(info.correct) && info.correct.length < 80 ? speakBtn(info.correct, { level: ex.level }) : null));
      if (info.explain && !ex.test) body.append(h('div', { class: 'fb-explain', lang: 'tr', text: info.explain }));
      const example = info.example || (info.word && info.word.ex ? { en: info.word.ex, tr: info.word.exTr } : null);
      if (example && !ex.test) body.append(h('div', { class: 'fb-example' }, h('span', { class: 'fb-label', text: 'Example:' }), h('span', { lang: 'en', text: example.en }), speakBtn(example.en, { level: ex.level })));
      if (!ex.test) body.append(h('small', { class: 'fb-later', lang: 'tr', text: 'Bunu birazdan tekrar soracağım.' }));
    }
    msg.appendChild(body);
    foot.append(msg, nextButton('Continue', 'Devam', advance));
    fitFoot();
  }
  // keep the last answer visible above a tall feedback footer
  function fitFoot() { requestAnimationFrame(() => { if (foot.offsetHeight) stage.style.setProperty('padding-bottom', (foot.offsetHeight + 28) + 'px'); }); }

  function finish() {
    cleanup();
    const graded = stats.graded;
    const acc = graded ? stats.right / graded : 1;
    const firstAcc = graded ? stats.firstTry / graded : 1;
    const starN = graded === 0 ? 3 : firstAcc >= 0.95 ? 3 : firstAcc >= 0.8 ? 2 : 1;
    if (stats.points) store.addPoints(stats.points);
    const result = { acc, firstAcc, stars: starN, points: stats.points, mastered: stats.mastered, graded, byCat: stats.byCat, wrongKeys: [...stats.wrongKeys], seconds: Math.round((Date.now() - started) / 1000) };
    audio.sfx('win');
    opts.onFinish && opts.onFinish(result, root);
  }

  show();
  return { stop: cleanup };
}

const PRAISE = ['Great!', 'Well done!', 'Excellent!', 'Super!', 'Good job!', 'Brilliant!', 'That’s right!'];
function pickPraise() { return PRAISE[Math.floor(Math.random() * PRAISE.length)]; }

function nextButton(en, tr, fn) {
  const b = h('button', { class: 'btn primary next-btn', type: 'button' }, h('span', { text: en }), icon('arrow-right', 22));
  b.addEventListener('click', fn);
  setTimeout(() => b.focus({ preventScroll: true }), 50);
  return b;
}

// ---------- TEACHING VIEWS
const TEACH = {
  banner(ex, api) {
    api.setNext('Start', 'Başla');
    return h('div', { class: 'banner-view' }, h('div', { class: 'banner-ic' }, icon(ex.icon || 'sprout', 40)), h('h2', { text: ex.en }), h('p', { lang: 'tr', text: ex.tr }));
  },

  dialogue(ex, api) {
    const d = ex.dialogue;
    let hideText = false; let ctl = null; let roleOf = null;
    const lines = h('div', { class: 'dlg-lines' });
    const people = [...new Set(d.lines.map(l => l.who))];
    const rows = d.lines.map((l, i) => {
      const side = people.indexOf(l.who) % 2 ? 'r' : 'l';
      const textEl = tappable(l.en, { level: ex.level, cls: 'dlg-text' });
      const row = h('div', { class: 'dlg-row ' + side },
        h('div', { class: 'dlg-who' }, h('span', { class: 'avatar av-' + avatarClass(l.who), text: l.who[0] }), h('small', { text: l.who })),
        h('div', { class: 'bubble' }, textEl,
          h('div', { class: 'bubble-tools' }, speakBtn(l.en, { level: ex.level, voice: l.voice }), slowBtn(l.en, { level: ex.level, voice: l.voice }), trLine(l.tr, 'dlg-tr'))));
      lines.appendChild(row);
      return row;
    });
    const playAll = btn('Listen to all', { icon: 'play', kind: 'secondary' });
    const toggleText = btn('Hide text', { icon: 'eye-off', kind: 'ghost' });
    const role = h('div', { class: 'role-pick' }, h('span', { class: 'role-label', text: 'Play a role · Rol yap:' }), people.map(p => {
      const b = h('button', { class: 'chip', type: 'button', text: p });
      b.addEventListener('click', () => startRole(p, b));
      return b;
    }));
    playAll.addEventListener('click', () => {
      if (ctl) { ctl.stop(); ctl = null; playAll.querySelector('span').textContent = 'Listen to all'; return; }
      playAll.querySelector('span').textContent = 'Stop';
      ctl = audio.playSequence(d.lines.map((l, i) => ({ text: l.en, voice: l.voice, el: rows[i] })), {
        level: ex.level,
        onLine: i => rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' }),
        onEnd: () => { ctl = null; playAll.querySelector('span').textContent = 'Listen to all'; },
      });
    });
    toggleText.addEventListener('click', () => {
      hideText = !hideText;
      lines.classList.toggle('text-hidden', hideText);
      toggleText.querySelector('span').textContent = hideText ? 'Show text' : 'Hide text';
    });
    async function startRole(p, b) {
      if (ctl) { ctl.stop(); ctl = null; }
      roleOf = p;
      role.querySelectorAll('.chip').forEach(x => x.classList.toggle('on', x === b));
      for (let i = 0; i < d.lines.length; i++) {
        if (roleOf !== p || !rows[i].isConnected) return;
        const l = d.lines[i];
        rows.forEach(r => r.classList.remove('my-turn'));
        rows[i].scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        if (l.who === p) {
          rows[i].classList.add('my-turn');
          await new Promise(r => {
            const go = h('button', { class: 'btn small primary turn-done', type: 'button' }, icon('mic', 18), h('span', { text: 'Say it, then tap · Söyle, dokun' }));
            go.addEventListener('click', () => { go.remove(); r(); });
            rows[i].querySelector('.bubble').appendChild(go);
          });
        } else {
          await audio.play(l.en, { level: ex.level, voice: l.voice, el: rows[i] });
        }
      }
      rows.forEach(r => r.classList.remove('my-turn'));
      roleOf = null;
      role.querySelectorAll('.chip').forEach(x => x.classList.remove('on'));
    }
    api.setNext('Next', 'Devam');
    return h('div', { class: 'dialogue' }, h('div', { class: 'dlg-head' }, h('h2', { text: d.title }), h('div', { class: 'dlg-tools' }, playAll, toggleText)), role, lines);
  },

  phonicsIntro(ex, api) {
    const ph = ex.phonics;
    const cards = ph.focus.map(f => h('div', { class: 'ph-card' },
      h('div', { class: 'ph-letter', lang: 'en', text: f.g }),
      h('div', { class: 'ph-meta' },
        f.sound ? h('div', { class: 'ph-sound' }, h('span', { class: 'ph-lab', text: 'sound' }), h('b', { text: f.sound })) : null,
        f.g.length === 1 ? h('div', { class: 'ph-name' }, h('span', { class: 'ph-lab', text: 'letter name' }), h('button', { class: 'linkish', type: 'button', text: f.g.toUpperCase() + ' (' + (f.name || f.g) + ')', onclick: e => audio.play(f.g.toUpperCase(), { level: ex.level, el: e.currentTarget }) })) : null,
        f.tip ? h('p', { class: 'ph-tip', lang: 'tr', text: f.tip }) : null),
      h('div', { class: 'ph-words' }, f.words.map(w => {
        const b = h('button', { class: 'chip', type: 'button' }, h('span', { lang: 'en' }, ...highlightGraph(w, f.g)), icon('volume-2', 16));
        b.addEventListener('click', () => audio.play(w, { level: ex.level, el: b }));
        return b;
      }))));
    const chant = (ph.chant || []).length ? h('div', { class: 'chant' },
      h('div', { class: 'chant-head' }, icon('music', 20), h('strong', { text: 'Chant' }), speakBtn(ph.chant.join(' '), { level: ex.level })),
      ph.chant.map(c => h('div', { class: 'tw-row' }, tappable(c, { level: ex.level }), speakBtn(c, { level: ex.level })))) : null;
    api.setNext('Practise', 'Alıştırma');
    return h('div', { class: 'phonics' }, h('h2', { text: ph.title }), ph.titleTr ? h('p', { class: 'sub', lang: 'tr', text: ph.titleTr }) : null,
      h('p', { class: 'hint-small', text: 'The letter name and the letter sound are different. Listen to the words and hear the sound. · Harfin adı ile sesi farklıdır; kelimeleri dinle, sesi duy.' }),
      h('div', { class: 'ph-grid n' + cards.length }, cards), chant);
  },

  reading(ex, api) {
    const r = ex.reading;
    let gl = {};
    C.glossary(ex.level).then(g => { gl = g; });
    const meaning = h('div', { class: 'word-pop hidden', 'aria-live': 'polite' });
    const onWord = (word) => {
      const k = word.toLowerCase().replace(/[’]/g, "'");
      const m = gl[k] || gl[k.replace(/'s$/, '')] || gl[k.replace(/s$/, '')];
      clear(meaning).classList.remove('hidden');
      meaning.append(h('strong', { lang: 'en', text: word }), m ? h('span', { lang: 'tr', text: '= ' + m }) : h('span', { class: 'muted', text: 'Listen and guess from the picture and the sentence.' }));
    };
    const text = h('div', { class: 'reading-text kind-' + (r.kind || 'text') }, r.text.map(s => h('div', { class: 'rd-line' }, tappable(s.en, { level: ex.level, onWord }), speakBtn(s.en, { level: ex.level }))));
    let ctl = null;
    const listen = btn('Listen to the text', { icon: 'play', kind: 'secondary' });
    listen.addEventListener('click', () => {
      if (ctl) { ctl.stop(); ctl = null; return; }
      const rows = [...text.children];
      ctl = audio.playSequence(r.text.map((s, i) => ({ text: s.en, el: rows[i] })), { level: ex.level, onEnd: () => { ctl = null; } });
    });
    api.setNext('Questions', 'Sorular');
    return h('div', { class: 'reading' }, h('div', { class: 'rd-head' }, h('h2', { text: r.title }), listen),
      h('p', { class: 'hint-small', text: 'Read first. Tap a word you don’t know. · Önce oku. Bilmediğin kelimeye dokun.' }), meaning, text);
  },

  readingReview(ex, api) {
    const r = ex.reading;
    api.setNext('Finish', 'Bitir');
    return h('div', { class: 'reading' }, h('h2', { text: r.title }), h('p', { class: 'hint-small', lang: 'tr', text: 'Şimdi metni Türkçesiyle birlikte kontrol edebilirsin.' }),
      h('div', { class: 'reading-text' }, r.text.map(s => h('div', { class: 'rd-line col' }, h('div', { class: 'tw-row' }, tappable(s.en, { level: ex.level }), speakBtn(s.en, { level: ex.level })), h('div', { class: 'tr', lang: 'tr', text: s.tr })))));
  },
};

function highlightGraph(word, g) {
  const g2 = g.replace(/[_-]/g, '');
  if (!g2 || g.includes('_')) {
    // split digraph like a_e: highlight both letters
    if (g.includes('_')) {
      const [a, e] = g.split('_');
      const i = word.indexOf(a);
      if (i >= 0 && word.endsWith(e)) return [word.slice(0, i), h('mark', { text: a }), word.slice(i + a.length, word.length - e.length), h('mark', { text: e })];
    }
    return [word];
  }
  const i = word.toLowerCase().indexOf(g2.toLowerCase());
  if (i < 0) return [word];
  return [word.slice(0, i), h('mark', { text: word.slice(i, i + g2.length) }), word.slice(i + g2.length)];
}

const AV = { Lily: 'a', Sam: 'b', Mia: 'c' };
function avatarClass(who) { return AV[who] || (/^M(r|s|rs)\.? /.test(who) ? 'd' : 'e'); }
