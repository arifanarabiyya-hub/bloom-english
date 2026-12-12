import { h, icon, clear, btn, toast } from './ui.js';
import * as store from './store.js';
import * as C from './content.js';
import * as audio from './audio.js';
import { homeScreen } from './screens/home.js';
import { levelsScreen, unitScreen, startUnitLesson } from './screens/units.js';
import { reviewScreen, wordsScreen, listenScreen, gamesScreen, testsScreen, progressScreen } from './screens/practice.js';
import { parentScreen, lockParent } from './screens/parent.js';
import { stopActive } from './lesson.js';
import { onboarding, profilePicker } from './screens/profiles.js';

const app = document.getElementById('app');

export const NAV = [
  { r: 'home', icon: 'house', en: 'Home', tr: 'Ana sayfa' },
  { r: 'levels', icon: 'layers', en: 'Units', tr: 'Üniteler' },
  { r: 'review', icon: 'repeat', en: 'Review', tr: 'Tekrar' },
  { r: 'words', icon: 'book-open', en: 'Words', tr: 'Kelimeler' },
  { r: 'listen', icon: 'headphones', en: 'Listen', tr: 'Dinle' },
  { r: 'games', icon: 'gamepad-2', en: 'Games', tr: 'Oyunlar' },
  { r: 'tests', icon: 'clipboard-check', en: 'Tests', tr: 'Testler' },
  { r: 'progress', icon: 'trophy', en: 'My progress', tr: 'İlerlemem' },
];
const MOBILE_NAV = ['home', 'levels', 'review', 'games', 'progress'];

export function go(route) { if (location.hash !== '#/' + route) location.hash = '#/' + route; else render(); }

export function shell(active, content) {
  const meta = store.activeMeta();
  const p = store.active();
  const side = h('nav', { class: 'sidenav', 'aria-label': 'Main' },
    h('div', { class: 'brand' }, h('span', { class: 'brand-mark' }, icon('sprout', 24)), h('span', { class: 'brand-name' }, h('b', { text: 'Bloom' }), h('small', { text: 'English' }))),
    h('div', { class: 'nav-items' }, NAV.map(n => navLink(n, active))),
    h('div', { class: 'nav-bottom' },
      h('a', { class: 'nav-link parent-link', href: '#/parent' }, icon('shield-check', 20), h('span', { class: 'nl-text' }, h('span', { text: 'Parents' }), h('small', { lang: 'tr', text: 'Ebeveyn' })))));
  const top = h('header', { class: 'topbar' },
    h('a', { class: 'brand mobile-only', href: '#/home', 'aria-label': 'Home' }, h('span', { class: 'brand-mark' }, icon('sprout', 22)), h('b', { text: 'Bloom' })),
    h('div', { class: 'top-stats' },
      h('span', { class: 'stat-pill', title: 'Points · Puan' }, icon('star', 18), h('b', { text: String(p?.points || 0) })),
      h('span', { class: 'stat-pill lvl', title: 'Level · Seviye' }, icon('layers', 18), h('b', { text: 'Level ' + (p?.level || 'b1').slice(1) }))),
    h('button', { class: 'who', type: 'button', onclick: () => profilePicker() }, h('span', { class: 'avatar-ic' }, icon(meta?.avatar || 'sprout', 20)), h('span', { class: 'who-name', text: meta?.name || '' })),
    h('a', { class: 'iconbtn mobile-only', href: '#/parent', 'aria-label': 'Parents', title: 'Parents' }, icon('shield-check', 22)));
  const bottom = h('nav', { class: 'bottomnav', 'aria-label': 'Main' }, NAV.filter(n => MOBILE_NAV.includes(n.r)).map(n => navLink(n, active, true)));
  return h('div', { class: 'layout' }, side, h('div', { class: 'main-col' }, top, h('main', { class: 'content', id: 'main' }, content)), bottom);
}

function navLink(n, active, compact) {
  return h('a', { class: 'nav-link' + (active === n.r ? ' active' : ''), href: '#/' + n.r, 'aria-current': active === n.r ? 'page' : null },
    icon(n.icon, compact ? 22 : 20), h('span', { class: 'nl-text' }, h('span', { text: n.en }), compact ? null : h('small', { lang: 'tr', text: n.tr })));
}

export async function render() {
  stopActive();
  audio.stop();
  const hash = location.hash.replace(/^#\/?/, '') || 'home';
  const [route, arg] = hash.split('/');
  document.documentElement.dir = 'ltr';
  document.documentElement.lang = 'en';
  if (route === 'parent') return parentScreen(app, arg);
  lockParent();
  if (!store.active()) return onboarding(app);
  await audio.loadIndex(store.active().level);
  try {
    switch (route) {
      case 'home': return await homeScreen(app);
      case 'levels': return await levelsScreen(app, arg);
      case 'unit': return await unitScreen(app, arg);
      case 'review': return await reviewScreen(app);
      case 'words': return await wordsScreen(app, arg);
      case 'listen': return await listenScreen(app, arg);
      case 'games': return await gamesScreen(app);
      case 'tests': return await testsScreen(app);
      case 'progress': return await progressScreen(app);
      default: return homeScreen(app);
    }
  } catch (e) {
    console.error(e);
    clear(app).appendChild(shell('', h('div', { class: 'empty' }, icon('circle-help', 40), h('p', { text: 'Something went wrong. Please go back home.' }), btn('Home', { icon: 'house', onClick: () => go('home') }))));
  }
}

async function boot() {
  // any failure in a click handler (e.g. a file that could not load offline) gets a friendly message instead of a dead screen
  window.addEventListener('unhandledrejection', e => { console.error(e.reason); toast('Something went wrong. Please try again. · Bir sorun oldu, tekrar dene.'); });
  store.init();
  try { await C.loadCatalog(); }
  catch { clear(app).appendChild(h('div', { class: 'empty' }, h('p', { text: 'Content could not be loaded. Please reload the page.' }))); return; }
  window.addEventListener('hashchange', render);
  document.addEventListener('pointerdown', () => audio.unlock(), { once: true });
  render();
  const devNoSw = ['127.0.0.1', 'localhost'].includes(location.hostname) && !localStorage.getItem('bloom.devsw');
  if ('serviceWorker' in navigator && location.protocol !== 'file:' && !devNoSw) {
    navigator.serviceWorker.register('sw.js').then(reg => {
      reg.addEventListener('updatefound', () => {
        const nw = reg.installing;
        nw && nw.addEventListener('statechange', () => { if (nw.state === 'installed' && navigator.serviceWorker.controller) toast('A new version is ready. It will load next time. · Yeni sürüm hazır.'); });
      });
    }).catch(() => {});
    // keep the child's level audio on the device so lessons work without internet
    setTimeout(autoCacheAudio, 4000);
  }
}

async function autoCacheAudio() {
  if (!navigator.onLine || !store.active()) return;
  const { levelCached, cacheLevel } = await import('./screens/parent.js');
  for (const lv of store.active().unlockedLevels) {
    try { if (!(await levelCached(lv))) await cacheLevel(lv, () => {}); } catch { /* try again next time */ }
  }
}
boot();

export { startUnitLesson };
