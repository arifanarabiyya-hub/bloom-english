// Validates raw unit JSON, normalises it, writes app data, pictures and the TTS job list.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const ROOT = path.resolve(import.meta.dirname, '..');
const RAW = path.join(ROOT, 'content/raw');
const WWW = path.join(ROOT, 'www');
const DATA = path.join(WWW, 'data');
fs.mkdirSync(path.join(DATA, 'units'), { recursive: true });
fs.mkdirSync(path.join(WWW, 'img/pics'), { recursive: true });

const LEVELS = [
  { id: 'b1', n: 1, short: 'Family and Friends 1', book: 'Family and Friends 1 · Class Book, 2nd edition (Oxford) · British English', lang: 'en-gb' },
  { id: 'b2', n: 2, short: 'Family and Friends 2', book: 'American Family and Friends 2 · Student Book, 2nd edition (Oxford) · American English', lang: 'en-us' },
  { id: 'b3', n: 3, short: 'Family and Friends 3', book: 'Family and Friends 3 · Class Book, 2nd edition (Oxford) · British English', lang: 'en-gb' },
];
// Voices (Kokoro TTS, Apache-2.0). British voices for British books, American for the American book.
const VOICES = {
  // Voices chosen by a Whisper round-trip test (14 test sentences each): the clearest voices for each accent.
  'en-gb': { narrator: 'bm_fable', Lily: 'bf_lily', Mia: 'mix_lily_isabella', Sam: 'bm_lewis', 'Mr Brown': 'bm_fable', female: 'bf_lily', male: 'bm_lewis' },
  'en-us': { narrator: 'af_heart', Lily: 'af_bella', Mia: 'af_nicole', Sam: 'am_eric', 'Mr. Brown': 'am_michael', 'Mr Brown': 'am_michael', female: 'af_nicole', male: 'am_eric' },
};
const FEMALE = /^(Mrs|Ms|Miss|Grandma|Mum|Mom|Aunt|Lily|Mia|Rosy|Holly|Anna|Emma|Zoe|Amy|Kate|Lucy|Sara|Ayşe|Elif|Zeynep|Jenny|Lisa)\b/i;

// ---- emoji -> Fluent Emoji (MIT) picture
const fluent = require('@iconify-json/fluent-emoji-flat/icons.json');
const ebase = require('emojibase-data/en/data.json');
const slug = s => s.toLowerCase().replace(/[’'.:,!()“”]/g, '').replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const byEmoji = new Map();
const strip = e => e.replace(/️/g, '');
for (const e of ebase) {
  byEmoji.set(strip(e.emoji), slug(e.label));
  for (const s of e.skins || []) byEmoji.set(strip(s.emoji), slug(s.label));
}
const usedPics = new Set();
function flagFromRI(e) {
  const cps = [...e].map(c => c.codePointAt(0)).filter(c => c >= 0x1F1E6 && c <= 0x1F1FF);
  if (cps.length !== 2) return null;
  const code = cps.map(c => String.fromCharCode(c - 0x1F1E6 + 97)).join('');
  const fs2 = require('@iconify-json/flag/icons.json');
  const ic = fs2.icons[code + '-4x3'];
  if (!ic) return null;
  const name = 'gen-flag-' + code;
  if (!usedPics.has(name)) { usedPics.add(name); fs.writeFileSync(path.join(WWW, 'img/pics', name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.width || fs2.width || 640} ${ic.height || fs2.height || 480}">${ic.body}</svg>`); }
  return name;
}
function picFor(emoji) {
  if (!emoji) return null;
  const flag = flagFromRI(emoji); if (flag) return flag;
  if (emoji === '✓') return writeGen('gen-yes', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" fill="#2f9e66"/><path d="M36 62l16 16 32-34" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/></svg>');
  if (emoji === '✗') return writeGen('gen-no', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="48" fill="#d9534f"/><path d="M42 42l36 36M78 42L42 78" fill="none" stroke="#fff" stroke-width="12" stroke-linecap="round"/></svg>');
  let name = byEmoji.get(strip(emoji));
  if (!name) return null;
  const variants = [name, name.replace(/blond\b/, 'blonde'), name.replace(/-face$/, ''), name + '-face', name.replace(/^person-/, '')];
  name = variants.find(n => fluent.icons[n] || fluent.aliases?.[n]);
  if (!name) return null;
  const ic = fluent.icons[name] || (fluent.aliases?.[name] && fluent.icons[fluent.aliases[name].parent]);
  if (!ic) return null;
  if (!usedPics.has(name)) {
    usedPics.add(name);
    const w = ic.width || fluent.width || 32, h = ic.height || fluent.height || 32;
    fs.writeFileSync(path.join(WWW, 'img/pics', name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}">${ic.body}</svg>`);
  }
  return name;
}

// ---- pictures for words that have no emoji
const OVERRIDE = {
  toy: 'teddy-bear', body: 'person-standing', aunt: 'woman', uncle: 'man', cousin: 'child', cardigan: 'coat', blond: 'person-blonde-hair',
  triangle: 'red-triangle', yogurt: 'bowl-with-spoon', brave: 'person-superhero', men: 'man', women: 'woman', children: 'child', actor: 'performing-arts',
  pepper: 'bell-pepper', shampoo: 'lotion-bottle', hairbrush: 'hair-pick', toothpaste: 'toothbrush', river: 'national-park', 'school yard': 'school',
  pants: 'jeans', season: 'fallen-leaf', kind: 'hugging-face', cabinet: 'file-cabinet', family: 'house-with-garden',
};
function fluentPic(name) {
  const ic = fluent.icons[name] || (fluent.aliases?.[name] && fluent.icons[fluent.aliases[name].parent]);
  if (!ic) return null;
  if (!usedPics.has(name)) {
    usedPics.add(name);
    fs.writeFileSync(path.join(WWW, 'img/pics', name + '.svg'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.width || 32} ${ic.height || 32}">${ic.body}</svg>`);
  }
  return name;
}
const NUM = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90, 'one hundred': 100, 'a hundred': 100 };
const COLOURS = { gray: '#9aa0a6', grey: '#9aa0a6' };
const FLAGS = { egypt: 'eg', 'the uk': 'gb', uk: 'gb', russia: 'ru', spain: 'es', thailand: 'th', australia: 'au', 'the usa': 'us', usa: 'us', brazil: 'br', turkey: 'tr', 'türkiye': 'tr' };
const flagSet = require('@iconify-json/flag/icons.json');
function writeGen(name, svg) { if (!usedPics.has(name)) { usedPics.add(name); fs.writeFileSync(path.join(WWW, 'img/pics', name + '.svg'), svg); } return name; }
const textSvg = (txt, color = '#1d4f91') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="6" y="6" width="108" height="108" rx="26" fill="#eef4fb"/><text x="60" y="${txt.length > 3 ? 74 : 80}" font-family="Verdana,Arial,sans-serif" font-weight="700" font-size="${txt.length > 4 ? 30 : txt.length > 2 ? 40 : 54}" text-anchor="middle" fill="${color}">${txt}</text></svg>`;
const PREP = {
  'next to': '<rect x="18" y="50" width="40" height="40" rx="6" fill="#c98a4b"/><circle cx="84" cy="70" r="18" fill="#e5484d"/>',
  behind: '<circle cx="64" cy="54" r="18" fill="#e5484d"/><rect x="30" y="52" width="58" height="46" rx="6" fill="#c98a4b"/>',
  'in front of': '<rect x="34" y="34" width="54" height="46" rx="6" fill="#c98a4b"/><circle cx="60" cy="82" r="18" fill="#e5484d"/>',
  between: '<rect x="8" y="54" width="32" height="36" rx="6" fill="#c98a4b"/><circle cx="60" cy="72" r="16" fill="#e5484d"/><rect x="80" y="54" width="32" height="36" rx="6" fill="#c98a4b"/>',
};
function picForWord(w) {
  const k = clean(w.en).toLowerCase();
  const fromEmoji = picFor(w.emoji);
  if (fromEmoji) return fromEmoji;
  if (OVERRIDE[k]) return fluentPic(OVERRIDE[k]);
  if (NUM[k] !== undefined) return writeGen('gen-num-' + NUM[k], textSvg(String(NUM[k])));
  const t = k.match(/^(one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (fifteen|thirty|forty-five|o'clock)$/);
  if (t) { const mm = { fifteen: '15', thirty: '30', 'forty-five': '45', "o'clock": '00' }[t[2]]; return writeGen('gen-time-' + NUM[t[1]] + '-' + mm, textSvg(NUM[t[1]] + ':' + mm, '#7a4a0e')); }
  if (COLOURS[k]) return writeGen('gen-col-' + k, `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><circle cx="60" cy="60" r="46" fill="${COLOURS[k]}"/></svg>`);
  if (FLAGS[k]) { const ic = flagSet.icons[FLAGS[k] + '-4x3']; if (ic) return writeGen('gen-flag-' + FLAGS[k], `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${ic.width || flagSet.width || 640} ${ic.height || flagSet.height || 480}">${ic.body}</svg>`); }
  if (k === 'rectangle') return writeGen('gen-rectangle', '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect x="14" y="34" width="92" height="52" rx="4" fill="#3b82c4"/></svg>');
  if (PREP[k]) return writeGen('gen-prep-' + k.replace(/ /g, '-'), `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">${PREP[k]}</svg>`);
  return null;
}

// ---- helpers
const EMOJI_RE = /(?:\p{Regional_Indicator}{2}|\p{Extended_Pictographic}(?:\uFE0F)?(?:\u200D\p{Extended_Pictographic}(?:\uFE0F)?)*|[✓✗])/gu;
const problems = [];
const warn = (u, msg) => problems.push(u + ': ' + msg);
const clean = t => String(t ?? '').replace(/\s+/g, ' ').trim();
const fillGap = (q, a) => q.replace(/(\s*)___/, (m, sp) => (/^['’]/.test(a) ? '' : sp) + a).replace(/\s*\([^)]*\)/g, '').replace(/\s+/g, ' ').trim();
const jobs = { b1: new Map(), b2: new Map(), b3: new Map() };
function say(level, text, voice, sayText) {
  const t = clean(text);
  if (!t || !/[A-Za-z]/.test(t)) return;
  const lang = LEVELS.find(l => l.id === level).lang;
  const v = voice || VOICES[lang].narrator;
  const key = v + '|' + t;
  if (!jobs[level].has(key)) jobs[level].set(key, { key, text: t, say: clean(sayText || t), voice: v, lang });
}
function token(level, w) {
  const t = w.replace(/^[^A-Za-z0-9']+|[^A-Za-z0-9']+$/g, '').replace(/’/g, "'");
  if (!t || !/[A-Za-z]/.test(t)) return;
  const lang = LEVELS.find(l => l.id === level).lang;
  const key = '*|' + t.toLowerCase();
  if (!jobs[level].has(key)) jobs[level].set(key, { key, text: t.toLowerCase(), say: t.length === 1 ? t.toUpperCase() + '.' : t, voice: VOICES[lang].narrator, lang, token: true });
}
function tokens(level, text) { String(text || '').split(/\s+/).forEach(w => token(level, w)); }

// ---- load & normalise
// a picture shared by different words of one level (e.g. all weekdays = calendar) cannot be used to test meaning
const picUse = {};
for (const f of fs.readdirSync(RAW).filter(f => /^b[123]_u\d\d\.json$/.test(f))) {
  const lv = f.slice(0, 2); const raw = JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
  for (const w of raw.words || []) { const pc = picForWord(w); if (pc) { const k = lv + ':' + pc; (picUse[k] = picUse[k] || new Set()).add(clean(w.en).toLowerCase().replace(/s$/, '')); } }
}
// when several words share a picture, it stays only with the word the picture really names (bed -> bed, not bedroom)
function picOwner(lv, pc) {
  const words = [...(picUse[lv + ':' + pc] || [])];
  const slugW = w => w.replace(/[^a-z0-9]+/g, '-');
  const ALIAS = { automobile: 'car', 'soccer-ball': 'ball', 'teddy-bear': 'teddy', 'person-swimming': 'swim', 'deciduous-tree': 'tree', 'beverage-box': 'juice', 'file-cabinet': 'cabinet', 'framed-picture': 'picture', headphone: 'headphones', 'ice-skate': 'skate', 'artist-palette': 'paint', 'love-letter': 'card', 'old-woman': 'grandma', 'old-man': 'grandpa', 'shopping-bags': 'shop', 'classical-building': 'museum', books: 'book', 'person-lifting-weights': 'heavy', 'face-with-tears-of-joy': 'laugh', 'angry-face': 'angry', 'chequered-flag': 'finally', 'national-park': 'river', 'lotion-bottle': 'shampoo', 'bowl-with-spoon': 'cereal', cooking: 'cook', 'cup-with-straw': 'milkshake', 'fork-and-knife-with-plate': 'hungry', 'smiling-face-with-smiling-eyes': 'smile' };
  if (ALIAS[pc] && words.includes(ALIAS[pc].replace(/s$/, ''))) return ALIAS[pc].replace(/s$/, '');
  const exact = words.filter(w => slugW(w) === pc || slugW(w) + 's' === pc || pc.endsWith('-' + slugW(w)) || pc.startsWith(slugW(w) + '-'));
  return exact.length === 1 ? exact[0] : null;
}
const sharedPic = (lv, pc, en) => {
  if (!pc || !picUse[lv + ':' + pc] || picUse[lv + ':' + pc].size <= 1) return false;
  return picOwner(lv, pc) !== clean(en).toLowerCase().replace(/s$/, '');
};
const files = fs.readdirSync(RAW).filter(f => /^b[123]_u\d\d\.json$/.test(f)).sort();
const catalog = { version: 1, generated: new Date().toISOString(), levels: LEVELS.map(l => ({ id: l.id, n: l.n, short: l.short, book: l.book, accent: l.lang, units: [] })) };
const gloss = { b1: {}, b2: {}, b3: {} };

for (const f of files) {
  const u = JSON.parse(fs.readFileSync(path.join(RAW, f), 'utf8'));
  const level = f.slice(0, 2);
  const lang = LEVELS.find(l => l.id === level).lang;
  const V = VOICES[lang];
  const id = level + '-u' + f.slice(4, 6);
  u.id = id;
  u.unit = Number(f.slice(4, 6));
  // words
  const seen = new Set();
  u.words = (u.words || []).filter(w => {
    if (!w || !clean(w.en)) return false;
    const k = clean(w.en).toLowerCase();
    if (seen.has(k)) { warn(id, 'duplicate word ' + k); return false; }
    seen.add(k); return true;
  }).map(w => ({ en: clean(w.en), tr: clean(w.tr), pic: picForWord(w), ex: clean(w.ex) || null, exTr: clean(w.exTr) || null, lesson: w.lesson || 1, src: w.src === 'extra' ? 'extra' : 'book' }));
  u.words.forEach(w => { if (sharedPic(level, w.pic, w.en)) { warn(id, 'shared picture removed: ' + w.en + ' (' + w.pic + ')'); w.pic = null; } });
  u.words.forEach(w => { if (!w.tr) warn(id, 'no tr for ' + w.en); if (!w.pic) warn(id, 'no picture: ' + w.en); });
  u.sentences = (u.sentences || []).filter(s => clean(s.en)).map(s => ({ en: clean(s.en), tr: clean(s.tr) }));
  // grammar
  u.grammar = (u.grammar || []).map((g, gi) => {
    g.id = id + '-g' + (gi + 1);
    g.items = (g.items || []).filter(it => {
      // pictures written inside the question text, e.g. "What's this? 🚪" or "(😊)"
      if (typeof it.q === 'string') {
        const found = it.q.match(EMOJI_RE) || [];
        if (found.length) {
          it.q = clean(it.q.replace(EMOJI_RE, '').replace(/\(\s*\)/g, ''));
          if (!it.emoji) it.emoji = found.join('');
        }
      }
      if (it.emoji) {
        const parts = String(it.emoji).match(EMOJI_RE) || [];
        if (parts.length) { it.pic = picFor(parts[0]); if (parts.length > 1 && parts.every(x => x === parts[0])) it.count = parts.length; }
        if (!it.pic && it.type === 'choose') warn(id, 'choose emoji not found ' + it.emoji);
        delete it.emoji;
      }
      if (it.type === 'choose') {
        if (!Array.isArray(it.options) || !it.options.includes(it.answer)) { warn(id, 'bad choose ' + it.q); return false; }
        if (!String(it.q).includes('___')) { warn(id, 'choose without gap ' + it.q); }
        return true;
      }
      if (it.type === 'order') {
        const built = (it.words || []).join(' ').replace(/\s+([.?!,])/g, '$1');
        if (clean(built).toLowerCase() !== clean(it.answer).toLowerCase()) { warn(id, 'bad order ' + it.answer + ' / ' + built); return false; }
        return true;
      }
      if (it.type === 'tf') { if (!it.pic) { warn(id, 'tf without picture dropped: ' + it.q); return false; } return true; }
      warn(id, 'unknown item type ' + it.type); return false;
    });
    g.examples = (g.examples || []).map(e => ({ en: clean(e.en), tr: clean(e.tr), hl: Array.isArray(e.hl) ? e.hl.filter(x => Array.isArray(x) && x.length === 2) : [] }));
    return g;
  });
  // phonics
  if (u.phonics && Array.isArray(u.phonics.focus) && u.phonics.focus.length) {
    u.phonics.focus = u.phonics.focus.filter(fx => fx.g && Array.isArray(fx.words) && fx.words.length).map(fx => ({ ...fx, g: clean(fx.g), words: fx.words.map(clean).filter(Boolean) }));
    u.phonics.minimalPairs = (u.phonics.minimalPairs || []).filter(p => Array.isArray(p) && p.length === 2 && p[0] !== p[1]);
    u.phonics.chant = (u.phonics.chant || []).map(clean).filter(Boolean);
  } else u.phonics = null;
  // dialogue
  if (u.dialogue && Array.isArray(u.dialogue.lines) && u.dialogue.lines.length) {
    u.dialogue.lines = u.dialogue.lines.map(l => {
      const who = clean(l.who);
      const voice = V[who] || (FEMALE.test(who) ? V.female : /^(Mr|Dad|Grandpa|Uncle)\b/i.test(who) ? V.male : V.narrator);
      return { who, en: clean(l.en), tr: clean(l.tr), voice };
    });
    u.dialogue.questions = (u.dialogue.questions || []).filter(q => validQ(id, q));
  } else u.dialogue = null;
  // reading
  if (u.reading && Array.isArray(u.reading.text) && u.reading.text.length) {
    u.reading.text = u.reading.text.map(s => ({ en: clean(s.en), tr: clean(s.tr) }));
    u.reading.questions = (u.reading.questions || []).filter(q => validQ(id, q));
  } else u.reading = null;
  u.writing = (u.writing || []).filter(w => w.prompt && w.model);
  u.extras = (u.extras || []).map(x => ({ kind: x.kind, title: clean(x.title), pages: x.pages, phrases: (x.phrases || []).filter(p => clean(p.en)).map(p => ({ en: clean(p.en), tr: clean(p.tr) })) }));
  delete u.notes;

  // ---- audio jobs
  u.words.forEach(w => { say(level, w.en); if (w.ex) say(level, w.ex); tokens(level, w.ex); token(level, w.en); });
  u.sentences.forEach(s => { say(level, s.en); tokens(level, s.en); });
  u.grammar.forEach(g => {
    g.examples.forEach(e => { say(level, e.en); tokens(level, e.en); });
    g.items.forEach(it => {
      if (it.type === 'choose') { say(level, fillGap(it.q, it.answer)); tokens(level, fillGap(it.q, it.answer)); }
      if (it.type === 'order') say(level, it.answer);
      if (it.type === 'tf') say(level, it.q);
    });
  });
  if (u.phonics) {
    u.phonics.focus.forEach(fx => {
      fx.words.forEach(w => { say(level, w); token(level, w); });
      if (fx.g.length === 1) say(level, fx.g.toUpperCase(), null, fx.g.toUpperCase() + '.');
    });
    u.phonics.minimalPairs.forEach(p => p.forEach(w => say(level, w)));
    u.phonics.chant.forEach(c => { say(level, c); tokens(level, c); });
    if (u.phonics.chant.length) say(level, u.phonics.chant.join(' '));
  }
  if (u.dialogue) u.dialogue.lines.forEach(l => { say(level, l.en, l.voice); say(level, l.en); tokens(level, l.en); });
  [...(u.dialogue?.questions || []), ...(u.reading?.questions || [])].forEach(q => { if (q.type === 'tf') say(level, q.q); });
  if (u.reading) u.reading.text.forEach(s => { say(level, s.en); tokens(level, s.en); });
  u.writing.forEach(w => say(level, w.model));
  u.extras.forEach(x => x.phrases.forEach(p => say(level, p.en)));

  // glossary
  u.words.forEach(w => { gloss[level][w.en.toLowerCase()] = w.tr; });

  fs.writeFileSync(path.join(DATA, 'units', id + '.json'), JSON.stringify(u));
  const lv = catalog.levels.find(l => l.id === level);
  lv.units.push({ id, unit: u.unit, title: u.title, titleTr: u.titleTr, topic: u.topic, topicTr: u.topicTr, pages: u.pages,
    pic: (u.words.find(w => w.pic) || {}).pic || null, words: u.words.length,
    has: { phonics: !!u.phonics, reading: !!u.reading, story: !!(u.dialogue || u.sentences.length), words2: u.words.length > 14, words3: u.words.length > 28, words4: u.words.length > 42 } });
}

function validQ(id, q) {
  if (!q) return false;
  if (q.type === 'tf') return typeof q.answer === 'boolean' && q.q;
  if (q.type === 'order') return Array.isArray(q.items) && q.items.length >= 3;
  if (['mcq', 'who', 'complete'].includes(q.type)) { if (!Array.isArray(q.options) || !q.options.includes(q.answer)) { warn(id, 'bad question ' + q.q); return false; } return true; }
  warn(id, 'unknown question type ' + q.type); return false;
}

catalog.levels.forEach(l => l.units.sort((a, b) => a.unit - b.unit));
fs.writeFileSync(path.join(DATA, 'catalog.json'), JSON.stringify(catalog));
// cumulative glossary: level N knows levels 1..N
let acc = {};
for (const l of LEVELS) { acc = { ...acc, ...gloss[l.id] }; fs.writeFileSync(path.join(DATA, 'glossary-' + l.id + '.json'), JSON.stringify(acc)); }

// jobs
const allJobs = [];
for (const l of LEVELS) for (const j of jobs[l.id].values()) {
  j.level = l.id;
  j.file = crypto.createHash('sha1').update(j.voice + '|' + j.say + '|' + j.lang).digest('hex').slice(0, 14) + '.mp3';
  allJobs.push(j);
}
fs.writeFileSync(path.join(ROOT, 'tools/tts_jobs.json'), JSON.stringify(allJobs));
for (const l of LEVELS) {
  const clips = {};
  for (const j of jobs[l.id].values()) clips[j.key] = j.file;
  fs.writeFileSync(path.join(DATA, 'audio-' + l.id + '.json'), JSON.stringify({ narrator: VOICES[l.lang].narrator, clips }));
}
fs.writeFileSync(path.join(ROOT, 'docs/content_warnings.txt'), problems.join('\n'));
console.log('units', files.length, 'pics', usedPics.size, 'audio jobs', allJobs.length, 'warnings', problems.length);
for (const l of catalog.levels) console.log(l.id, l.units.length, 'units', l.units.reduce((a, u) => a + u.words, 0), 'words');
