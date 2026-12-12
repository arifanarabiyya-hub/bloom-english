import { h, icon, clear, btn, progressBar, stars, pic, sample, shuffle, fmtDate, today, dayNum } from '../ui.js';
import * as store from '../store.js';
import * as C from '../content.js';
import * as P from '../progress.js';
import * as gen from '../gen.js';
import * as audio from '../audio.js';
import { speakBtn, slowBtn, trLine, sayBtn, tappable } from '../exercises.js';
import { shell, go } from '../main.js';
import { runSession, startUnitLesson, quickGame, certificate } from './units.js';
import { timeUp } from './home.js';

const pageHead = (iconName, en, tr) => h('div', { class: 'page-head' }, h('span', { class: 'ph-ic' }, icon(iconName, 26)), h('div', null, h('h1', { text: en }), h('p', { class: 'muted', lang: 'tr', text: tr })));

// ---------------- Daily review
export function reviewScreen(root) {
  const due = store.dueItems();
  const weak = store.weakItems(10);
  const p = store.active();
  const counts = { new: 0, learning: 0, review: 0, mastered: 0 };
  Object.values(p.items).forEach(it => counts[store.itemStatus(it)]++);
  const start = btn(due.length ? 'Start review' : 'Practise weak points', { icon: 'play', cls: 'start-btn', disabled: !due.length && !weak.length });
  start.addEventListener('click', async () => {
    if (P.overLimit()) return timeUp();
    const seq = await gen.buildReview(12, p.focusUnit);
    if (!seq.length) return;
    runSession(seq, { title: 'Daily Review', subtitle: 'Günlük Tekrar', kind: 'review', backTo: 'review', after: () => P.markPlan('review') });
  });
  const focus = p.focusUnit ? C.unitMeta(p.focusUnit) : null;
  const body = h('div', { class: 'review-page' },
    pageHead('repeat', 'Daily Review', 'Günlük Tekrar · Unutmadan önce hatırla'),
    h('section', { class: 'card hero review-hero' },
      h('div', null,
        h('h2', { text: due.length ? due.length + ' things to review today' : 'Nothing is due today' }),
        h('p', { lang: 'tr', class: 'sub', text: due.length ? 'Bugün tekrar zamanı gelen kelimeler, cümleler ve kurallar.' : 'Bugün tekrar zamanı gelen bir şey yok. Zorlandığın konularla pratik yapabilirsin.' }),
        focus ? h('p', { class: 'muted', text: 'Parent focus: ' + focus.title }) : null,
        start),
      h('div', { class: 'srs-legend' }, [
        ['learning', 'sprout', 'Learning', 'Öğreniyor'], ['review', 'repeat', 'To review', 'Tekrar'], ['mastered', 'medal', 'Mastered', 'Öğrenildi'],
      ].map(([k, ic, en, tr]) => h('div', { class: 'srs-box s-' + k }, icon(ic, 20), h('b', { text: String(counts[k]) }), h('span', { text: en }), h('small', { lang: 'tr', text: tr }))))),
    h('section', { class: 'card' }, h('h2', null, icon('calendar', 20), h('span', { text: 'How review works · Tekrar nasıl çalışır?' })),
      h('p', { lang: 'tr', class: 'explain', text: 'Doğru bildiğin her şey daha uzun aralıkla geri gelir: 1 gün → 3 gün → 7 gün → 14 gün → 30 gün. Yanlış yaptığın şey ertesi gün tekrar gelir. Böylece kelimeler kalıcı olur.' }),
      h('div', { class: 'intervals' }, [1, 3, 7, 14, 30].map(d => h('span', { class: 'iv', text: d + (d === 1 ? ' day' : ' days') })))));
  clear(root).appendChild(shell('review', body));
}

// ---------------- Words (picture dictionary with status)
export async function wordsScreen(root, levelArg) {
  const p = store.active();
  const lvl = C.level(levelArg) && P.levelUnlocked(levelArg) ? levelArg : p.level;
  await audio.loadIndex(lvl);
  const l = C.level(lvl);
  const units = l.units.filter(u => P.unitUnlocked(lvl, u.unit));
  const data = await Promise.all(units.map(u => C.loadUnit(u.id)));
  let filter = 'all'; let query = '';
  const list = h('div', { class: 'dict' });
  const search = h('input', { class: 'field search', type: 'search', placeholder: 'Search · Ara', 'aria-label': 'Search words', maxlength: 30 });
  const filters = h('div', { class: 'seg', role: 'group' }, [['all', 'All', 'Hepsi'], ['learning', 'Learning', 'Öğreniyor'], ['review', 'Review', 'Tekrar'], ['mastered', 'Mastered', 'Öğrenildi']].map(([k, en, tr]) => {
    const b = h('button', { class: 'seg-b' + (k === filter ? ' on' : ''), type: 'button', title: tr, text: en });
    b.addEventListener('click', () => { filter = k; filters.querySelectorAll('.seg-b').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    return b;
  }));
  search.addEventListener('input', () => { query = search.value.trim().toLowerCase(); draw(); });
  function draw() {
    clear(list);
    data.forEach(u => {
      const ws = u.words.filter(w => {
        const st = store.itemStatus(store.item(C.wordKey(lvl, w)));
        if (filter !== 'all' && st !== filter) return false;
        if (query && !w.en.toLowerCase().includes(query) && !(w.tr || '').toLowerCase().includes(query)) return false;
        return true;
      });
      if (!ws.length) return;
      list.appendChild(h('section', { class: 'dict-unit' }, h('h2', { text: (u.unit ? 'Unit ' + u.unit : 'Starter') + ' · ' + u.title }),
        h('div', { class: 'dict-grid' }, ws.map(w => {
          const st = store.itemStatus(store.item(C.wordKey(lvl, w)));
          return h('div', { class: 'wcard st-' + st },
            pic(w, 'md'),
            h('div', { class: 'wc-body' }, h('b', { lang: 'en', text: w.en }), h('small', { lang: 'tr', text: w.tr })),
            h('div', { class: 'wc-tools' }, speakBtn(w.en, { level: lvl }), w.ex ? speakBtn(w.ex, { level: lvl, cls: 'ex' }) : null),
            h('span', { class: 'wc-st', title: st, 'aria-label': st }));
        }))));
    });
    if (!list.children.length) list.appendChild(h('p', { class: 'empty', text: 'No words here yet. · Henüz kelime yok.' }));
  }
  draw();
  const lvTabs = h('div', { class: 'seg' }, C.levels().filter(x => P.levelUnlocked(x.id)).map(x => h('a', { class: 'seg-b' + (x.id === lvl ? ' on' : ''), href: '#/words/' + x.id, text: 'Level ' + x.n })));
  clear(root).appendChild(shell('words', h('div', { class: 'words-page' }, pageHead('book-open', 'My words', 'Kelimelerim · dinle, tekrar et'),
    h('div', { class: 'toolbar' }, lvTabs, filters, search), list)));
}

// ---------------- Listen & speak hub
export async function listenScreen(root, unitArg) {
  const p = store.active();
  const lvl = p.level;
  await audio.loadIndex(lvl);
  const l = C.level(lvl);
  const units = l.units.filter(u => P.unitUnlocked(lvl, u.unit));
  const sel = units.find(u => u.id === unitArg) || units[units.length - 1];
  const unit = await C.loadUnit(sel.id);
  const picker = h('select', { class: 'field', 'aria-label': 'Unit' }, units.map(u => h('option', { value: u.id, selected: u.id === sel.id, text: (u.unit ? 'Unit ' + u.unit : 'Starter') + ' · ' + u.title })));
  picker.addEventListener('change', () => go('listen/' + picker.value));
  const sentences = h('section', { class: 'card' }, h('h2', null, icon('mic', 20), h('span', { text: 'Listen and repeat · Dinle ve tekrar et' })),
    h('p', { class: 'hint-small', lang: 'tr', text: 'Dinle, mikrofona dokun, söyle; sonra kendi sesini dinleyip karşılaştır. Ses kaydı cihazda bile saklanmaz.' }),
    h('div', { class: 'rep-list' }, unit.sentences.map(s => h('div', { class: 'rep' },
      h('div', { class: 'rep-txt' }, tappable(s.en, { level: lvl }), trLine(s.tr)),
      h('div', { class: 'rep-tools' }, speakBtn(s.en, { level: lvl }), slowBtn(s.en, { level: lvl }), sayBtn(s.en, lvl))))));
  const dlg = unit.dialogue ? h('section', { class: 'card' }, h('h2', null, icon('message-circle', 20), h('span', { text: 'Conversation · Konuşma' })),
    h('p', { class: 'muted', text: unit.dialogue.title }),
    btn('Open the conversation', { icon: 'play', kind: 'secondary', onClick: () => runSession([{ type: 'dialogue', teach: true, dialogue: unit.dialogue, level: lvl }], { title: unit.title, subtitle: 'Konuşma', backTo: 'listen/' + sel.id }) })) : null;
  const drills = h('section', { class: 'card' }, h('h2', null, icon('ear', 20), h('span', { text: 'Listening practice · Dinleme alıştırması' })),
    h('p', { class: 'hint-small', lang: 'tr', text: 'Sadece dinleyerek doğru kelimeyi ve cümleyi bul.' }),
    btn('Start listening practice', { icon: 'headphones', onClick: async () => {
      if (P.overLimit()) return timeUp();
      const ctx = await gen.contextFor(lvl, unit.unit);
      const ws = unit.words.map(w => ({ ...w, unit: unit.id }));
      const seq = [
        ...sample(ws, Math.min(5, ws.length)).map(w => gen.wordExercise(w, ctx, 1, 'listenPick')),
        ...sample(unit.sentences.map((_, i) => i), Math.min(4, unit.sentences.length)).map(i => gen.sentenceExercise(unit, i, ctx, 1)),
      ];
      if (unit.phonics) unit.phonics.focus.slice(0, 3).forEach(f => seq.push(gen.phonicsExercise(unit, f, ctx)));
      runSession(shuffle(seq.filter(Boolean)), { title: 'Listening', subtitle: 'Dinleme', backTo: 'listen/' + sel.id });
    } }));
  clear(root).appendChild(shell('listen', h('div', { class: 'listen-page' }, pageHead('headphones', 'Listen & speak', 'Dinle ve konuş'),
    h('div', { class: 'toolbar' }, picker), h('div', { class: 'two-col' }, h('div', null, drills, dlg), sentences))));
}

// ---------------- Games
export function gamesScreen(root) {
  const p = store.active();
  const lvl = p.level;
  const GAMES = [
    { id: 'memory', icon: 'grid-2x2', en: 'Memory cards', tr: 'Hafıza kartları', goal: 'Remember words and pictures' },
    { id: 'find', icon: 'search', en: 'Find it!', tr: 'Bul bakalım!', goal: 'Listen and find the picture' },
    { id: 'sort', icon: 'layers', en: 'Sort the words', tr: 'Kelimeleri ayır', goal: 'Group words by topic' },
    { id: 'odd', icon: 'circle-help', en: 'Odd one out', tr: 'Farklı olanı bul', goal: 'Think about word groups' },
    { id: 'spell', icon: 'spell-check', en: 'Spelling bee', tr: 'Heceleme yarışı', goal: 'Build and write words' },
    { id: 'sentence', icon: 'whole-word', en: 'Sentence builder', tr: 'Cümle kur', goal: 'Put words in order' },
    { id: 'match', icon: 'languages', en: 'English–Turkish match', tr: 'İngilizce–Türkçe eşleştir', goal: 'Check word meanings' },
    { id: 'mix', icon: 'shuffle', en: 'Mixed review game', tr: 'Karışık tekrar oyunu', goal: 'Words and grammar review' },
  ];
  const grid = h('div', { class: 'game-grid' }, GAMES.map(g => {
    const b = h('button', { class: 'game-card', type: 'button' }, h('span', { class: 'gc-ic' }, icon(g.icon, 30)), h('b', { text: g.en }), h('small', { lang: 'tr', text: g.tr }), h('span', { class: 'gc-goal', text: g.goal }));
    b.addEventListener('click', () => playGame(g.id, lvl));
    return b;
  }));
  clear(root).appendChild(shell('games', h('div', { class: 'games-page' }, pageHead('gamepad-2', 'Learning games', 'Öğrendiğin kelimelerle oyunlar'), grid)));
}

async function playGame(id, lvl) {
  if (P.overLimit()) return timeUp();
  const p = store.active();
  const upto = p.unlockedUnits[lvl] ?? 0;
  const ctx = await gen.contextFor(lvl, upto);
  const openUnits = ctx.units.filter(u => u.unit <= upto);
  const words = openUnits.flatMap(u => u.words.map(w => ({ ...w, unit: u.id })));
  const pics = words.filter(w => w.pic);
  const seq = [];
  const opts = { title: 'Game', subtitle: 'Oyun', backTo: 'games', after: () => P.markPlan('game') };
  if (id === 'memory') { for (let i = 0; i < 3; i++) if (pics.length >= 4) seq.push({ type: 'memory', level: lvl, skill: 'vocab', words: sample(pics, Math.min(i === 2 ? 6 : 4, pics.length)) }); }
  if (id === 'find') sample(pics, Math.min(6, pics.length)).forEach(w => seq.push({ type: 'findInScene', level: lvl, skill: 'listening', key: C.wordKey(lvl, w), meta: { lvl, unit: w.unit, kind: 'w' }, word: w, scene: shuffle([w, ...sample(pics.filter(x => x.en !== w.en), 8)]) }));
  if (id === 'sort') {
    for (let k = 0; k < 3; k++) {
      const us = sample(openUnits.filter(u => u.words.length >= 3), Math.min(openUnits.length >= 3 ? 3 : 2, openUnits.length));
      if (us.length < 2) break;
      seq.push({ type: 'sortGroups', level: lvl, skill: 'vocab', groups: us.map(u => ({ label: u.topic, labelTr: u.topicTr })), items: us.flatMap((u, gi) => sample(u.words, 3).map(w => ({ text: w.en, g: gi, word: w }))) });
    }
  }
  if (id === 'odd') {
    for (let k = 0; k < 6; k++) {
      const us = sample(openUnits.filter(u => u.words.filter(w => w.pic).length >= 3), 2);
      if (us.length < 2) break;
      const three = sample(us[0].words.filter(w => w.pic), 3); const odd = sample(us[1].words.filter(w => w.pic && !us[0].words.some(x => x.en === w.en)), 1)[0];
      if (odd) seq.push({ type: 'oddOne', level: lvl, skill: 'vocab', options: shuffle([...three, odd]), odd, explain: 'Diğerleri: ' + (us[0].topicTr || us[0].topic) });
    }
  }
  if (id === 'spell') sample(words.filter(w => !/\s/.test(w.en) && w.en.length <= 9), 8).forEach((w, k) => seq.push(gen.wordExercise(w, ctx, k < 4 ? 2 : 3)));
  if (id === 'sentence') { openUnits.forEach(u => u.sentences.forEach((s, i) => { if (s.en.split(' ').length >= 3) seq.push({ type: 'wordOrder', key: C.sentKey(u.id, i), meta: { lvl, unit: u.id, kind: 's' }, level: lvl, skill: 'grammar', answer: s.en, tr: s.tr }); })); seq.splice(0, seq.length, ...sample(seq, 8)); }
  if (id === 'match') for (let i = 0; i < 3; i++) seq.push({ type: 'matchPairs', mode: 'tr', level: lvl, skill: 'vocab', pairs: sample(words, Math.min(5, words.length)).map(w => ({ word: w })) });
  if (id === 'mix') {
    const r = await gen.buildReview(10);
    seq.push(...r);
    if (seq.length < 6) sample(words, 6).forEach(w => seq.push(gen.wordExercise(w, ctx, gen.difficultyFor(C.wordKey(lvl, w)))));
  }
  const s = seq.filter(Boolean);
  if (!s.length) return;
  runSession(s, opts);
}

// ---------------- Tests
export function testsScreen(root) {
  const p = store.active();
  const lvl = p.level;
  const l = C.level(lvl);
  const rows = l.units.map(u => {
    const t = p.unitTests[u.id];
    const open = P.unitUnlocked(lvl, u.unit) && P.lessonUnlocked(u, 'test');
    return h('div', { class: 'test-row' + (t?.passed ? ' passed' : '') },
      h('span', { class: 'uc-num', text: u.unit ? String(u.unit) : 'S' }),
      h('div', { class: 'tr-txt' }, h('b', { text: u.title }), h('small', { class: 'muted', text: t ? 'Best ' + Math.round(t.best * 100) + '% · ' + t.history.length + ' tries' : open ? 'Ready · Hazır' : 'Finish the lessons first · Önce dersleri bitir' })),
      t?.passed ? h('span', { class: 'uc-badge ok' }, icon('circle-check', 16), h('span', { text: 'Passed' })) : null,
      btn(t ? 'Retake' : 'Start', { kind: open ? 'secondary' : 'ghost', icon: open ? 'play' : 'lock', disabled: !open, onClick: () => startUnitLesson(u, 'test') }));
  });
  const lt = p.levelTests[lvl];
  const ls = P.levelState(lvl);
  clear(root).appendChild(shell('tests', h('div', { class: 'tests-page' }, pageHead('clipboard-check', 'Tests', 'Testler · geçmek için %85'),
    h('div', { class: 'two-col' },
      h('section', { class: 'card' }, h('h2', null, icon('list-checks', 20), h('span', { text: 'Unit tests · Level ' + l.n })), h('div', { class: 'test-list' }, rows)),
      h('div', null,
        h('section', { class: 'card' }, h('h2', null, icon('graduation-cap', 20), h('span', { text: 'Level test' })),
          h('p', { lang: 'tr', class: 'explain', text: 'Seviyenin tüm ünitelerinden sorular. Geçince bir sonraki seviye açılır.' }),
          lt ? h('p', { class: 'muted', text: 'Best ' + Math.round(lt.best * 100) + '%' }) : null,
          btn('Start level test', { icon: ls.allPassed ? 'play' : 'lock', disabled: !ls.allPassed, onClick: async () => { const seq = await gen.buildLevelTest(lvl); runSession(seq, { title: 'Level ' + l.n + ' test', subtitle: 'Seviye testi', kind: 'levelTest', levelId: lvl, backTo: 'tests' }); } })),
        h('section', { class: 'card' }, h('h2', null, icon('info', 20), h('span', { text: 'How to pass · Nasıl geçilir?' })),
          h('ul', { class: 'rules', lang: 'tr' }, h('li', { text: 'Toplamda en az %85 doğru.' }), h('li', { text: 'Kelime, dil bilgisi, cümle, ses ve okuma bölümlerinin her birinde en az %70.' }), h('li', { text: 'İstediğin kadar tekrar deneyebilirsin. Puan kaybetmezsin.' }))))))));
}

// ---------------- Progress & achievements
export function progressScreen(root) {
  const p = store.active();
  const meta = store.activeMeta();
  const weekDays = [];
  for (let i = 6; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); const k = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); weekDays.push([d, p.days[k]]); }
  const maxSec = Math.max(60, ...weekDays.map(([, d]) => d?.sec || 0));
  const week = h('div', { class: 'week' }, weekDays.map(([d, rec]) => h('div', { class: 'wk-day' },
    h('div', { class: 'wk-bar' }, h('div', { class: 'wk-fill', style: { height: Math.round(((rec?.sec || 0) / maxSec) * 100) + '%' } })),
    h('b', { text: String(Math.round((rec?.sec || 0) / 60)) }), h('small', { text: d.toLocaleDateString('en-GB', { weekday: 'short' }) }))));
  const skills = ['vocab', 'listening', 'grammar', 'reading', 'writing', 'phonics'];
  const skillNames = { vocab: ['Words', 'Kelime'], listening: ['Listening', 'Dinleme'], grammar: ['Grammar', 'Dil bilgisi'], reading: ['Reading', 'Okuma'], writing: ['Writing', 'Yazma'], phonics: ['Sounds', 'Sesler'] };
  const sk = h('div', { class: 'skills' }, skills.map(s => {
    const r = p.skills[s]; const rec = r?.recent || [];
    const f = rec.length ? rec.reduce((a, b) => a + b, 0) / rec.length : 0;
    return h('div', { class: 'skill' }, h('span', { text: skillNames[s][0] }), h('small', { lang: 'tr', text: skillNames[s][1] }), progressBar(f, 'thin'), h('b', { text: rec.length ? Math.round(f * 100) + '%' : '—' }));
  }));
  const badges = h('div', { class: 'badge-grid' }, P.BADGES.map(b => h('div', { class: 'badge' + (p.badges[b.id] ? ' got' : '') }, h('span', { class: 'badge-ic' }, icon(p.badges[b.id] ? b.icon : 'lock', 24)), h('b', { text: b.en }), h('small', { lang: 'tr', text: b.tr }))));
  const certs = Object.entries(p.certificates);
  const certList = certs.length ? h('div', { class: 'cert-list' }, certs.map(([id, ts]) => {
    const isLevel = !!C.level(id); const u = isLevel ? null : C.unitMeta(id);
    const title = isLevel ? 'Level ' + C.level(id).n : u?.title || id;
    const sub = isLevel ? C.level(id).short : 'Level ' + C.level(C.levelOfUnit(id)).n + ' · ' + (u?.unit ? 'Unit ' + u.unit : 'Starter');
    return h('button', { class: 'cert-item', type: 'button', onclick: () => certificate({ title, sub, date: ts }) }, icon('award', 22), h('span', null, h('b', { text: title }), h('small', { text: sub })));
  })) : h('p', { class: 'muted', lang: 'tr', text: 'Bir ünite testini geçince sertifikan burada görünecek.' });
  const levels = h('div', { class: 'lvl-prog' }, C.levels().map(l => {
    const s = P.levelState(l.id);
    return h('div', { class: 'lp' + (P.levelUnlocked(l.id) ? '' : ' locked') }, h('b', { text: 'Level ' + l.n }), progressBar(s.frac), h('small', { text: s.passed + '/' + s.units + ' units · ' + P.masteredCount(l.id) + ' words' }));
  }));
  clear(root).appendChild(shell('progress', h('div', { class: 'progress-page' },
    pageHead('trophy', meta.name + '’s progress', 'İlerlemem ve rozetlerim'),
    h('div', { class: 'stat-row' },
      statBox('star', String(p.points || 0), 'Points', 'Puan'),
      statBox('medal', String(P.masteredCount()), 'Words mastered', 'Öğrenilen kelime'),
      statBox('circle-check', String(Object.values(p.lessons).filter(l => l.done).length), 'Lessons', 'Ders'),
      statBox('award', String(Object.keys(p.badges).length), 'Badges', 'Rozet')),
    h('div', { class: 'two-col' },
      h('section', { class: 'card' }, h('h2', null, icon('chart-column', 20), h('span', { text: 'This week (minutes) · Bu hafta (dakika)' })), week),
      h('section', { class: 'card' }, h('h2', null, icon('brain', 20), h('span', { text: 'My skills · Becerilerim' })), sk)),
    h('section', { class: 'card' }, h('h2', null, icon('layers', 20), h('span', { text: 'Levels · Seviyeler' })), levels),
    h('section', { class: 'card' }, h('h2', null, icon('medal', 20), h('span', { text: 'Badges · Rozetler' })), badges),
    h('section', { class: 'card' }, h('h2', null, icon('award', 20), h('span', { text: 'Certificates · Sertifikalar' })), certList))));
}
function statBox(ic, val, en, tr) { return h('div', { class: 'stat-box' }, icon(ic, 22), h('b', { text: val }), h('span', { text: en }), h('small', { lang: 'tr', text: tr })); }
