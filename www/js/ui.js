// Small DOM helpers. All text goes through textContent — never innerHTML with data.
import { ICONS } from './icons.js';

export function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) {
    for (const [k, v] of Object.entries(attrs)) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'style' && typeof v === 'object') { for (const [p, val] of Object.entries(v)) el.style.setProperty(p.replace(/[A-Z]/g, m => '-' + m.toLowerCase()), val); }
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (v === true) el.setAttribute(k, '');
      else el.setAttribute(k, String(v));
    }
  }
  append(el, kids);
  return el;
}

function append(el, kids) {
  for (const k of kids) {
    if (k === null || k === undefined || k === false) continue;
    if (Array.isArray(k)) append(el, k);
    else if (k instanceof Node) el.appendChild(k);
    else el.appendChild(document.createTextNode(String(k)));
  }
}

const SVGNS = 'http://www.w3.org/2000/svg';
// Icon bodies are static, generated at build time from the Lucide set (trusted, not user data).
export function icon(name, size = 22, cls = '') {
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('width', size);
  svg.setAttribute('height', size);
  svg.setAttribute('aria-hidden', 'true');
  svg.setAttribute('class', 'ic ' + cls);
  svg.innerHTML = ICONS[name] || '';
  return svg;
}

// Picture for a word: bundled illustration if available, otherwise a lettered tile.
export function pic(word, size = 'md') {
  if (word && word.pic && word.count > 1) {
    const wrap = h('span', { class: 'picwrap picwrap-' + size + ' pic-many n' + Math.min(word.count, 6) });
    for (let i = 0; i < Math.min(word.count, 6); i++) wrap.appendChild(h('img', { class: 'pic', src: 'img/pics/' + word.pic + '.svg', alt: '', draggable: 'false' }));
    return wrap;
  }
  if (word && word.pic) {
    const img = h('img', { class: 'pic pic-' + size, src: 'img/pics/' + word.pic + '.svg', alt: '', draggable: 'false', decoding: 'async' });
    return h('span', { class: 'picwrap picwrap-' + size }, img);
  }
  const t = (word && word.en) || '?';
  return h('span', { class: 'picwrap picwrap-' + size + ' pic-text' }, h('span', { text: t }));
}

export function btn(label, opts = {}) {
  const b = h('button', { class: 'btn ' + (opts.kind || 'primary') + (opts.cls ? ' ' + opts.cls : ''), type: 'button', onclick: opts.onClick, disabled: opts.disabled, 'aria-label': opts.aria });
  if (opts.icon) b.appendChild(icon(opts.icon, opts.iconSize || 22));
  if (label) b.appendChild(h('span', { text: label }));
  return b;
}

export function iconBtn(name, aria, onClick, cls = '') {
  return h('button', { class: 'iconbtn ' + cls, type: 'button', 'aria-label': aria, title: aria, onclick: onClick }, icon(name, 22));
}

export function clear(el) { while (el.firstChild) el.removeChild(el.firstChild); return el; }

export function shuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function sample(arr, n) { return shuffle(arr).slice(0, n); }
export function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
export function uniqBy(arr, f) { const s = new Set(); return arr.filter(x => { const k = f(x); if (s.has(k)) return false; s.add(k); return true; }); }

// Normalise answers for typed comparison: case, curly quotes, extra spaces, final punctuation.
export function norm(s) {
  return String(s || '').toLowerCase().replace(/[’‘`]/g, "'").replace(/[“”]/g, '"')
    .replace(/[.!?,;:]+/g, ' ').replace(/\s+/g, ' ').trim();
}

let toastTimer;
export function toast(msg) {
  let t = document.getElementById('toast');
  if (!t) { t = h('div', { id: 'toast', role: 'status', 'aria-live': 'polite' }); document.body.appendChild(t); }
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
}

export function modal(contentNode, { onClose, wide } = {}) {
  const back = h('div', { class: 'modal-back', role: 'dialog', 'aria-modal': 'true' });
  const box = h('div', { class: 'modal' + (wide ? ' wide' : '') }, contentNode);
  back.appendChild(box);
  const close = () => { back.remove(); document.removeEventListener('keydown', esc); onClose && onClose(); };
  const esc = e => { if (e.key === 'Escape') close(); };
  back.addEventListener('click', e => { if (e.target === back) close(); });
  document.addEventListener('keydown', esc);
  document.body.appendChild(back);
  const f = box.querySelector('button, input, select'); if (f) f.focus();
  return close;
}

export function progressBar(frac, cls = '') {
  const p = Math.max(0, Math.min(1, frac || 0));
  return h('div', { class: 'pbar ' + cls, role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100, 'aria-valuenow': Math.round(p * 100) },
    h('div', { class: 'pbar-fill', style: { width: (p * 100).toFixed(1) + '%' } }));
}

export function stars(n, max = 3) {
  const w = h('span', { class: 'stars', 'aria-label': n + ' / ' + max });
  for (let i = 0; i < max; i++) w.appendChild(icon('star', 20, i < n ? 'star-on' : 'star-off'));
  return w;
}

export function fmtDate(ts, lang = 'tr') {
  try { return new Date(ts).toLocaleDateString(lang === 'ar' ? 'ar' : 'tr-TR', { day: 'numeric', month: 'short', year: 'numeric' }); }
  catch { return new Date(ts).toISOString().slice(0, 10); }
}
export function today() { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
export function dayNum(dateStr) { return Math.floor(Date.parse(dateStr + 'T00:00:00Z') / 86400000); }
