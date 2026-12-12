// Content loading. Content lives in data/*.json, separate from the code,
// so new levels or books are added by adding data files only.
let catalog = null;
const units = new Map();

export async function loadCatalog() {
  if (catalog) return catalog;
  const r = await fetch('data/catalog.json');
  catalog = await r.json();
  return catalog;
}
export function levels() { return catalog.levels; }
export function level(id) { return catalog.levels.find(l => l.id === id); }
export function unitMeta(id) {
  for (const l of catalog.levels) { const u = l.units.find(u => u.id === id); if (u) return u; }
  return null;
}
export function levelOfUnit(id) { return id.split('-')[0]; }

export async function loadUnit(id) {
  if (units.has(id)) return units.get(id);
  const r = await fetch('data/units/' + id + '.json');
  if (!r.ok) throw new Error('unit ' + id);
  const u = await r.json();
  units.set(id, u);
  return u;
}
export async function loadLevelUnits(levelId) {
  const l = level(levelId);
  return Promise.all(l.units.map(u => loadUnit(u.id)));
}

// Lesson plan inside every unit (same for all books: the engine is reused, not re-coded).
export const LESSONS = [
  { key: 'words', icon: 'book-open', en: 'New words', tr: 'Yeni kelimeler', ar: 'المفردات' },
  { key: 'words2', icon: 'book-open', en: 'More words', tr: 'Daha fazla kelime', ar: 'مفردات إضافية' },
  { key: 'words3', icon: 'book-open', en: 'More words 3', tr: 'Daha fazla kelime 3', ar: 'مفردات إضافية ٣' },
  { key: 'words4', icon: 'book-open', en: 'More words 4', tr: 'Daha fazla kelime 4', ar: 'مفردات إضافية ٤' },
  { key: 'story', icon: 'message-circle', en: 'Listen and talk', tr: 'Dinle ve konuş', ar: 'الحوار والاستماع' },
  { key: 'grammar', icon: 'puzzle', en: 'Grammar', tr: 'Dil bilgisi', ar: 'القواعد' },
  { key: 'phonics', icon: 'ear', en: 'Sounds', tr: 'Sesler', ar: 'الصوتيات' },
  { key: 'reading', icon: 'book-text', en: 'Reading', tr: 'Okuma', ar: 'القراءة' },
  { key: 'writing', icon: 'pen-line', en: 'Writing', tr: 'Yazma', ar: 'الكتابة' },
  { key: 'test', icon: 'clipboard-check', en: 'Unit test', tr: 'Ünite testi', ar: 'اختبار الوحدة' },
];

// keys of SRS items
export const wordKey = (lvl, w) => 'w:' + lvl + ':' + w.en.toLowerCase();
export const sentKey = (unitId, i) => 's:' + unitId + ':' + i;
export const gramKey = g => 'g:' + g.id;
export const phonKey = (unitId, g) => 'p:' + unitId + ':' + g;

// Turn a key back into something we can practise.
export async function resolveKey(key) {
  const [kind, a, b] = key.split(':');
  try {
    if (kind === 'w') {
      const l = level(a); if (!l) return null;
      for (const um of l.units) {
        const u = await loadUnit(um.id);
        const w = u.words.find(x => x.en.toLowerCase() === b);
        if (w) return { kind: 'word', unit: u, word: w, key };
      }
    } else if (kind === 's') {
      const u = await loadUnit(a); const s = u.sentences[Number(b)];
      if (s) return { kind: 'sent', unit: u, sent: s, idx: Number(b), key };
    } else if (kind === 'g') {
      const uid = a.split('-').slice(0, 2).join('-');
      const u = await loadUnit(uid); const g = u.grammar.find(x => x.id === a);
      if (g) return { kind: 'gram', unit: u, gram: g, key };
    } else if (kind === 'p') {
      const u = await loadUnit(a); const f = u.phonics?.focus.find(x => x.g === b);
      if (f) return { kind: 'phon', unit: u, focus: f, key };
    }
  } catch { /* missing file */ }
  return null;
}

// Glossary of all words known up to and including a level (for tap-to-translate).
const gloss = new Map();
export async function glossary(levelId) {
  if (gloss.has(levelId)) return gloss.get(levelId);
  const r = await fetch('data/glossary-' + levelId + '.json').then(r => r.json()).catch(() => ({}));
  gloss.set(levelId, r);
  return r;
}
