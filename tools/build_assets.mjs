// Copies fonts and generates the UI icon module (Lucide, ISC licence).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const WWW = path.resolve(import.meta.dirname, '../www');

// ---- fonts
const fontDir = path.join(WWW, 'fonts');
fs.mkdirSync(fontDir, { recursive: true });
const fonts = [
  ['@fontsource/andika/files/andika-latin-400-normal.woff2', 'andika-400.woff2'],
  ['@fontsource/andika/files/andika-latin-700-normal.woff2', 'andika-700.woff2'],
  ['@fontsource/andika/files/andika-latin-ext-400-normal.woff2', 'andika-ext-400.woff2'],
  ['@fontsource/andika/files/andika-latin-ext-700-normal.woff2', 'andika-ext-700.woff2'],
  ['@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-400-normal.woff2', 'plex-ar-400.woff2'],
  ['@fontsource/ibm-plex-sans-arabic/files/ibm-plex-sans-arabic-arabic-600-normal.woff2', 'plex-ar-600.woff2'],
];
for (const [src, dst] of fonts) fs.copyFileSync(require.resolve(src), path.join(fontDir, dst));

// ---- icons
const lucide = require('@iconify-json/lucide/icons.json');
const names = ['house', 'book-open', 'repeat', 'headphones', 'gamepad-2', 'clipboard-check', 'trophy', 'user',
  'settings', 'lock', 'lock-open', 'play', 'pause', 'volume-2', 'volume-x', 'turtle', 'eye', 'eye-off', 'mic', 'square',
  'check', 'x', 'arrow-left', 'arrow-right', 'star', 'calendar', 'chart-column', 'shield-check', 'download', 'upload',
  'trash-2', 'plus', 'chevron-right', 'chevron-left', 'lightbulb', 'rotate-ccw', 'award', 'puzzle', 'layers', 'pen-line',
  'message-circle', 'book-text', 'spell-check', 'timer', 'circle-help', 'shuffle', 'search', 'users', 'graduation-cap',
  'music', 'languages', 'list-checks', 'target', 'flag', 'mouse-pointer-click', 'type', 'ear', 'brain', 'sprout',
  'medal', 'printer', 'log-out', 'circle-check', 'circle-x', 'square-pen', 'whole-word', 'move', 'grid-2x2', 'sun',
  'clock', 'info', 'wifi-off', 'house-plus', 'smartphone', 'mic-off', 'scroll-text', 'hand', 'sparkle', 'lightbulb-off', 'keyboard'];
const out = {};
for (const n of names) {
  const ic = lucide.icons[n] || lucide.icons[lucide.aliases?.[n]?.parent];
  if (!ic) { console.warn('missing icon', n); continue; }
  out[n] = ic.body;
}
fs.writeFileSync(path.join(WWW, 'js/icons.js'),
  '// Generated from Lucide icons (ISC licence). Do not edit by hand.\nexport const ICONS = ' + JSON.stringify(out) + ';\n');
console.log('icons', Object.keys(out).length);
