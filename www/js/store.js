// Local, per-child storage. Everything stays on the device (localStorage).
import { today, dayNum } from './ui.js';

const ROOT = 'bloom.v1';
const PKEY = id => ROOT + '.p.' + id;
export const INTERVALS = [0, 1, 3, 7, 14, 30, 60]; // days, by box
export const MASTERY_BOX = 4;                        // box >= 4  -> mastered (interval >= 14 days)
export const PASS = 0.85;

let root = null;
let prof = null; // active profile data
let saveTimer = null;

function read(key, fallback) {
  try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch { return fallback; }
}
function write(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); return true; }
  catch (e) { console.error('save failed', e); return false; }
}

export function init() {
  root = read(ROOT, null);
  if (!root || typeof root !== 'object' || !Array.isArray(root.profiles)) {
    root = { version: 1, profiles: [], activeId: null, parent: { pinHash: null, salt: null, lang: 'tr' } };
    // the list was lost or damaged: recover the children whose progress is still stored
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i); const m = /^bloom\.v1\.p\.([a-z0-9]{4,30})$/i.exec(k || '');
        if (m) root.profiles.push({ id: m[1], name: 'Child ' + (root.profiles.length + 1), avatar: 'sprout', createdAt: Date.now() });
      }
    } catch { /* ignore */ }
    root.activeId = root.profiles[0]?.id || null;
    write(ROOT, root);
  }
  if (!root.parent || typeof root.parent !== 'object') root.parent = { pinHash: null, salt: null, lang: 'tr' };
  if (root.activeId && !root.profiles.some(p => p && p.id === root.activeId)) root.activeId = root.profiles[0]?.id || null;
  if (root.activeId) prof = loadProfile(root.activeId) || sanitizeProfile({});
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); });
}

export function rootData() { return root; }
export function saveRoot() { write(ROOT, root); }
export function profiles() { return root.profiles; }
export function active() { return prof; }
export function activeMeta() { return root.profiles.find(p => p.id === root.activeId) || null; }

function blankProfile() {
  return {
    v: 1,
    settings: { trans: 'tap', sfx: true, dailyMin: 20, autoplay: true },
    level: 'b1',
    unlockedLevels: ['b1'],
    unlockedUnits: { b1: 0, b2: 0, b3: 0 },
    lessons: {}, unitTests: {}, levelTests: {},
    items: {}, skills: {}, mistakes: [], days: {},
    points: 0, badges: {}, resume: null, focusUnit: null, certificates: {},
  };
}

const LVLS = ['b1', 'b2', 'b3'];
const isObj = v => !!v && typeof v === 'object' && !Array.isArray(v);
// Type-check every field so a damaged or hand-edited backup can never crash the screens.
export function sanitizeProfile(p) {
  if (!isObj(p)) return blankProfile();
  const b = blankProfile();
  for (const k of Object.keys(p)) if (!(k in b) && k !== '__proto__' && k !== 'constructor' && k !== 'prototype') b[k] = p[k];
  for (const k of ['lessons', 'unitTests', 'levelTests', 'items', 'skills', 'days', 'badges', 'certificates']) b[k] = isObj(p[k]) ? p[k] : {};
  for (const k of Object.keys(b.items)) if (!isObj(b.items[k]) || !Number.isFinite(b.items[k].box) || !Number.isFinite(b.items[k].due)) delete b.items[k];
  for (const k of Object.keys(b.days)) if (!isObj(b.days[k])) delete b.days[k];
  b.mistakes = Array.isArray(p.mistakes) ? p.mistakes.filter(isObj).slice(0, 80) : [];
  b.points = Number.isFinite(p.points) && p.points >= 0 ? Math.floor(p.points) : 0;
  b.level = LVLS.includes(p.level) ? p.level : 'b1';
  b.unlockedLevels = Array.isArray(p.unlockedLevels) ? LVLS.filter(l => p.unlockedLevels.includes(l)) : ['b1'];
  if (!b.unlockedLevels.length) b.unlockedLevels = ['b1'];
  if (!b.unlockedLevels.includes(b.level)) b.unlockedLevels.push(b.level);
  for (const l of LVLS) { const n = isObj(p.unlockedUnits) ? p.unlockedUnits[l] : 0; b.unlockedUnits[l] = Number.isInteger(n) ? Math.max(0, Math.min(15, n)) : 0; }
  const st = isObj(p.settings) ? p.settings : {};
  b.settings = {
    trans: ['show', 'tap', 'hide'].includes(st.trans) ? st.trans : 'tap',
    sfx: st.sfx !== false, autoplay: st.autoplay !== false,
    dailyMin: Number.isFinite(st.dailyMin) ? Math.max(0, Math.min(240, st.dailyMin)) : 20,
  };
  for (const [k, v] of Object.entries(st)) if (!(k in b.settings) && (typeof v === 'string' || typeof v === 'number' || typeof v === 'boolean')) b.settings[k] = v;
  b.resume = isObj(p.resume) ? p.resume : null;
  b.focusUnit = typeof p.focusUnit === 'string' ? p.focusUnit : null;
  if (Array.isArray(p.extendedDay)) b.extendedDay = p.extendedDay.filter(x => typeof x === 'string').slice(0, 1);
  return b;
}

function loadProfile(id) {
  const p = read(PKEY(id), null);
  if (!p) return null;
  return sanitizeProfile(p);
}

export function createProfile(name, avatar, startLevel = 'b1') {
  const id = 'k' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const clean = String(name || '').replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24) || 'Child';
  root.profiles.push({ id, name: clean, avatar: avatar || 'sprout', createdAt: Date.now() });
  const p = blankProfile();
  p.level = startLevel;
  const order = ['b1', 'b2', 'b3'];
  p.unlockedLevels = order.slice(0, order.indexOf(startLevel) + 1);
  write(PKEY(id), p);
  root.activeId = id;
  saveRoot();
  prof = p;
  return id;
}

export function switchProfile(id) {
  flush();
  if (!root.profiles.some(p => p.id === id)) return false;
  root.activeId = id;
  saveRoot();
  prof = loadProfile(id);
  return true;
}

export function deleteProfile(id) {
  root.profiles = root.profiles.filter(p => p.id !== id);
  localStorage.removeItem(PKEY(id)); localStorage.removeItem('bloom.v1.r.' + id);
  if (root.activeId === id) { root.activeId = root.profiles[0]?.id || null; prof = root.activeId ? loadProfile(root.activeId) : null; }
  saveRoot();
}

export function renameProfile(id, name) {
  const m = root.profiles.find(p => p.id === id);
  if (m) { m.name = String(name).replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, 24) || m.name; saveRoot(); }
}

export function profileData(id) { return id === root.activeId ? prof : loadProfile(id); }

export function save() { clearTimeout(saveTimer); saveTimer = setTimeout(flush, 300); }
export function flush() { clearTimeout(saveTimer); if (prof && root.activeId) write(PKEY(root.activeId), prof); }

// ---------- saved lesson for "continue where you stopped" (kept apart from the profile, it can be large)
const RKEY = id => 'bloom.v1.r.' + id;
export function saveResumeSeq(seq) {
  if (!root.activeId) return;
  if (!seq) { try { localStorage.removeItem(RKEY(root.activeId)); } catch { /* ignore */ } return; }
  write(RKEY(root.activeId), seq.map(x => { const { _src, ...rest } = x; return rest; }));
}
export function loadResumeSeq() { const s = root.activeId ? read(RKEY(root.activeId), null) : null; return Array.isArray(s) ? s : null; }

// ---------- time tracking
export function addTime(sec) {
  if (!prof) return;
  const d = day();
  d.sec = (d.sec || 0) + sec;
  save();
}
export function day(dateStr = today()) {
  prof.days[dateStr] = prof.days[dateStr] || { sec: 0, answers: 0, correct: 0, lessons: 0, reviews: 0 };
  return prof.days[dateStr];
}

// ---------- spaced repetition items
// key examples: "w:b1:pen", "s:b1-u01:3", "g:b1-u01-g1", "p:b1-u01:a"
export function item(key) { return prof.items[key]; }

export function itemStatus(it) {
  if (!it) return 'new';
  if (it.box >= MASTERY_BOX && !isDue(it)) return 'mastered';
  if (isDue(it) && it.box >= 1) return 'review';
  return 'learning';
}
export function isDue(it, d = dayNum(today())) { return it && it.due <= d; }

// Record an answer for an item. firstTry=false means the child already missed it once in this exercise.
export function record(key, correct, meta = {}) {
  if (!prof) return { mastered: false };
  if (!key) { tally(correct, meta.skill); save(); return { mastered: false }; }
  const now = dayNum(today());
  let it = prof.items[key];
  if (!it) it = prof.items[key] = { box: 0, due: now, seen: 0, right: 0, wrong: 0, streak: 0, lvl: meta.lvl, unit: meta.unit, kind: meta.kind };
  const wasMastered = it.box >= MASTERY_BOX;
  it.seen++;
  it.last = now;
  if (correct) {
    it.right++;
    it.streak = (it.streak || 0) + 1;
    // only promote once per day, so cramming does not fake mastery
    // and an item missed today is not promoted today: it comes back tomorrow
    if (it.promoted !== now && it.wrongDay !== now) {
      it.box = Math.min(INTERVALS.length - 1, it.box + 1);
      it.promoted = now;
      // children who often miss an item get shorter gaps
      const ease = it.wrong > it.right ? 0.6 : it.wrong > 2 ? 0.8 : 1;
      it.due = now + Math.max(1, Math.round(INTERVALS[it.box] * ease));
    }
  } else {
    it.wrong++;
    it.streak = 0;
    it.box = 1;            // back to the shortest cycle
    it.due = now + 1;
    it.wrongDay = now;
    it.lastWrong = Date.now();
    prof.mistakes.unshift({ key, ts: Date.now() });
    prof.mistakes = prof.mistakes.slice(0, 80);
  }
  tally(correct, meta.skill);
  save();
  return { mastered: !wasMastered && it.box >= MASTERY_BOX };
}

function tally(correct, skill) {
  const d = day();
  d.answers++; if (correct) d.correct++;
  if (skill) {
    const s = prof.skills[skill] = prof.skills[skill] || { right: 0, total: 0, recent: [] };
    s.total++; if (correct) s.right++;
    s.recent = [correct ? 1 : 0, ...(s.recent || [])].slice(0, 30);
  }
}

export function dueItems(levelFilter) {
  const now = dayNum(today());
  return Object.entries(prof.items)
    .filter(([, it]) => it.box >= 1 && it.due <= now && (!levelFilter || it.lvl === levelFilter))
    .sort((a, b) => a[1].due - b[1].due || a[1].box - b[1].box)
    .map(([k]) => k);
}

export function weakItems(n = 10, levelFilter) {
  return Object.entries(prof.items)
    .filter(([, it]) => it.wrong > 0 && it.box < 3 && (!levelFilter || it.lvl === levelFilter))
    .sort((a, b) => (b[1].wrong - b[1].right * 0.5) - (a[1].wrong - a[1].right * 0.5))
    .slice(0, n).map(([k]) => k);
}

export function recentMistakes(n = 6) {
  const seen = new Set(); const out = [];
  for (const m of prof.mistakes) { if ((prof.items[m.key]?.box || 0) >= 3) continue; if (!seen.has(m.key)) { seen.add(m.key); out.push(m.key); } if (out.length >= n) break; }
  return out;
}

export function addPoints(n) { prof.points = (prof.points || 0) + n; save(); }

export function award(id) {
  if (prof.badges[id]) return false;
  prof.badges[id] = Date.now(); save(); return true;
}

// ---------- export / import
export function exportAll() {
  flush();
  const data = { app: 'bloom-english', version: 1, exportedAt: new Date().toISOString(), root: { profiles: root.profiles, parent: { lang: root.parent.lang } }, profiles: {} };
  for (const p of root.profiles) data.profiles[p.id] = read(PKEY(p.id), null);
  return data;
}

export function importAll(data) {
  if (!data || data.app !== 'bloom-english' || !data.root || !Array.isArray(data.root.profiles) || typeof data.profiles !== 'object') throw new Error('bad-file');
  const okId = s => typeof s === 'string' && /^[a-z0-9]{4,30}$/i.test(s);
  const list = data.root.profiles.filter(p => p && okId(p.id) && data.profiles[p.id] && typeof data.profiles[p.id] === 'object')
    .map(p => ({ id: p.id, name: String(p.name || 'Child').replace(/[<>\u0000-\u001f]/g, '').slice(0, 24), avatar: String(p.avatar || 'sprout').replace(/[^a-z0-9-]/g, '').slice(0, 20), createdAt: Number(p.createdAt) || Date.now() }));
  if (!list.length) throw new Error('empty');
  for (const p of list) {
    const incoming = data.profiles[p.id];
    if (!write(PKEY(p.id), sanitizeProfile(incoming))) continue;
    const ex = root.profiles.find(x => x.id === p.id);
    if (ex) Object.assign(ex, p); else root.profiles.push(p);
  }
  root.activeId = root.activeId || list[0].id;
  saveRoot();
  prof = loadProfile(root.activeId);
  return list.length;
}

// ---------- parent PIN (soft lock, stored as salted SHA-256)
async function sha(s) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
}
export function hasPin() { return !!root.parent.pinHash; }
export async function setPin(pin) {
  const salt = Array.from(crypto.getRandomValues(new Uint8Array(8))).map(b => b.toString(16).padStart(2, '0')).join('');
  root.parent.salt = salt;
  root.parent.pinHash = await sha(salt + ':' + pin);
  saveRoot();
}
export async function checkPin(pin) {
  if (!root.parent.pinHash) return true;
  return (await sha(root.parent.salt + ':' + pin)) === root.parent.pinHash;
}
export function clearPin() { root.parent.pinHash = null; root.parent.salt = null; saveRoot(); }
