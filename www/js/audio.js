// Audio: pre-recorded neural-voice clips (bundled, work offline).
// Fallback to the device's own speech engine only if a clip is missing.
import * as store from './store.js';

const indexes = {};      // level -> { "voice|text": "file" }
const narrators = {};    // level -> default voice id
let player = null;
let current = null;
let unlocked = false;
let epoch = 0; // bumped by every stop(): sequences started before a stop() end there

export async function loadIndex(level) {
  if (indexes[level]) return indexes[level];
  try {
    const r = await fetch('data/audio-' + level + '.json');
    const j = await r.json();
    indexes[level] = j.clips || {};
    narrators[level] = j.narrator;
  } catch { indexes[level] = {}; }
  return indexes[level];
}

export const clean = t => String(t || '').replace(/\s+/g, ' ').trim();

function fileFor(level, text, voice) {
  const idx = indexes[level] || {};
  const t = clean(text);
  const v = voice || narrators[level];
  return idx[v + '|' + t] || idx[narrators[level] + '|' + t] || idx['*|' + t.toLowerCase()] || null;
}

export function has(level, text, voice) { return !!fileFor(level, text, voice); }

export function stop() {
  epoch++;
  if (player) { player.pause(); player.onended = null; }
  if (window.speechSynthesis) window.speechSynthesis.cancel();
  if (current) { current.resolve(); current = null; }
  document.querySelectorAll('.speaking').forEach(e => e.classList.remove('speaking'));
}

// play(text, {level, voice, slow, el})  -> Promise resolved when finished
export function play(text, opts = {}) {
  stop();
  const level = opts.level || store.active()?.level || 'b1';
  const file = fileFor(level, text, opts.voice);
  if (opts.el) opts.el.classList.add('speaking');
  return new Promise(resolve => {
    const done = () => { if (opts.el) opts.el.classList.remove('speaking'); if (current && current.resolve === resolve) current = null; resolve(); };
    current = { resolve: done };
    if (file) {
      if (!player) player = new Audio();
      player.src = 'audio/' + level + '/' + file;
      player.preservesPitch = true;
      player.playbackRate = opts.slow ? 0.72 : 1;
      player.onended = done;
      player.onerror = () => fallbackSpeak(text, level, opts.slow, done);
      const p = player.play();
      if (p && p.catch) p.catch(() => done());
    } else {
      // No clip for the whole text: try recorded pieces (sentences, then single words) before the device voice.
      const segs = pieces(level, text, opts.voice);
      if (segs) playFiles(segs, level, opts.slow, done, () => fallbackSpeak(text, level, opts.slow, done));
      else fallbackSpeak(text, level, opts.slow, done);
    }
  });
}

function pieces(level, text, voice) {
  const t = clean(text);
  const sents = (t.match(/[^.!?]+[.!?]*/g) || []).map(s => s.trim()).filter(Boolean);
  if (sents.length > 1) { const f = sents.map(s => fileFor(level, s, voice)); if (f.every(Boolean)) return f; }
  const words = t.split(' ').map(w => w.replace(/^[^A-Za-z']+|[^A-Za-z']+$/g, '')).filter(Boolean);
  if (words.length && words.length <= 4) { const f = words.map(w => fileFor(level, w, voice)); if (f.every(Boolean)) return f; }
  return null;
}

function playFiles(files, level, slow, done, onError) {
  if (!player) player = new Audio();
  let i = 0;
  const me = current;
  const next = () => {
    if (current !== me) return;
    if (i >= files.length) return done();
    player.src = 'audio/' + level + '/' + files[i++];
    player.playbackRate = slow ? 0.72 : 1;
    player.onended = () => setTimeout(next, 120);
    player.onerror = onError;
    const p = player.play(); if (p && p.catch) p.catch(() => done());
  };
  next();
}

function fallbackSpeak(text, level, slow, done) {
  if (!window.speechSynthesis) return done();
  const u = new SpeechSynthesisUtterance(clean(text));
  const lang = level === 'b2' ? 'en-US' : 'en-GB';
  u.lang = lang;
  const v = speechSynthesis.getVoices().find(v => v.lang === lang) || speechSynthesis.getVoices().find(v => v.lang.startsWith('en'));
  if (v) u.voice = v;
  u.rate = slow ? 0.7 : 0.92;
  u.onend = done; u.onerror = done;
  speechSynthesis.speak(u);
}

// Play several lines one after another (dialogue). Returns a controller with stop().
export function playSequence(lines, opts = {}) {
  let stopped = false;
  (async () => {
    for (let i = 0; i < lines.length && !stopped; i++) {
      opts.onLine && opts.onLine(i);
      const before = epoch;
      await play(lines[i].text, { level: opts.level, voice: lines[i].voice, el: lines[i].el });
      // play() calls stop() once itself (epoch + 1); any other stop() means the child left or pressed something else
      if (epoch !== before + 1) { stopped = true; break; }
      await new Promise(r => setTimeout(r, 350));
      if (epoch !== before + 1) stopped = true;
    }
    if (!stopped) opts.onEnd && opts.onEnd();
  })();
  return { stop() { stopped = true; stop(); } };
}

// ---------- sound effects (synthesised, tiny, can be switched off)
let ctx = null;
function actx() { if (!ctx) { const C = window.AudioContext || window.webkitAudioContext; if (C) ctx = new C(); } return ctx; }
export function unlock() { if (unlocked) return; unlocked = true; const c = actx(); if (c && c.state === 'suspended') c.resume(); }
function tone(freq, start, dur, type = 'sine', vol = 0.12) {
  const c = actx(); if (!c) return;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(vol, c.currentTime + start + 0.02);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g); g.connect(c.destination);
  o.start(c.currentTime + start); o.stop(c.currentTime + start + dur + 0.05);
}
export function sfx(kind) {
  if (!store.active()?.settings.sfx) return;
  try {
    if (kind === 'ok') { tone(660, 0, 0.12); tone(990, 0.09, 0.18); }
    else if (kind === 'no') { tone(300, 0, 0.16, 'triangle', 0.09); tone(240, 0.12, 0.2, 'triangle', 0.08); }
    else if (kind === 'tap') { tone(520, 0, 0.06, 'sine', 0.05); }
    else if (kind === 'win') { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.11, 0.22)); }
  } catch { /* ignore */ }
}

// ---------- voice recording for "say it" practice (kept in memory only, never uploaded or stored)
export async function recordOnce(maxMs = 5000) {
  if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('unsupported');
  const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  const rec = new MediaRecorder(stream);
  const chunks = [];
  rec.ondataavailable = e => chunks.push(e.data);
  const finished = new Promise(r => { rec.onstop = r; });
  rec.start();
  const ctl = { stop: () => { if (rec.state !== 'inactive') rec.stop(); } };
  setTimeout(ctl.stop, maxMs);
  ctl.result = finished.then(() => {
    stream.getTracks().forEach(t => t.stop());
    return URL.createObjectURL(new Blob(chunks, { type: rec.mimeType || 'audio/webm' }));
  });
  return ctl;
}
