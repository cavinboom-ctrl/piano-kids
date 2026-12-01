// 앱 시작과 화면 전환.
import * as audio from './audio.js';
import { onNote, allOff } from './input.js';
import { loadSettings, saveSettings } from './settings.js';
import { createProgress } from './core/progress.js';
import { say, hush } from './speech.js';
import * as home from './screens/home.js';
import * as learn from './screens/learn.js';
import * as quiz from './screens/quiz.js';
import * as staffread from './screens/staffread.js';
import * as song from './screens/song.js';
import * as free from './screens/free.js';
import * as settingsScreen from './screens/settings.js';

// localStorage가 막힌 환경에서도 앱은 떠야 한다.
function safeStorage() {
  try {
    const key = '__piano_kids_test__';
    window.localStorage.setItem(key, '1');
    window.localStorage.removeItem(key);
    return window.localStorage;
  } catch {
    const mem = new Map();
    return { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)) };
  }
}

const storage = safeStorage();
const settings = loadSettings(storage);
const progress = createProgress(storage);
const root = document.getElementById('app');

const ROUTES = {
  home: (el, ctx) => home.mount(el, ctx),
  learn: (el, ctx) => learn.mount(el, ctx, 'keys'),
  quiz: (el, ctx) => quiz.mount(el, ctx, 'keys'),
  staff: (el, ctx) => staffread.mount(el, ctx),
  'staff-learn': (el, ctx) => learn.mount(el, ctx, 'staff'),
  'staff-quiz': (el, ctx) => quiz.mount(el, ctx, 'staff'),
  song: (el, ctx) => song.mount(el, ctx),
  free: (el, ctx) => free.mount(el, ctx),
  settings: (el, ctx) => settingsScreen.mount(el, ctx),
};

let unmount = null;
let current = null;

const ctx = {
  settings,
  progress,
  audio,
  saveSettings: () => saveSettings(storage, settings),
  say: (text) => say(text, settings.voice),
  go(route, force = false) {
    if (location.hash.slice(1) === route) { if (force || current !== route) render(); }
    else location.hash = route;
  },
};

function render() {
  const route = ROUTES[location.hash.slice(1)] ? location.hash.slice(1) : 'home';
  // 이전 화면의 구독·타이머·울리는 소리를 먼저 정리한다.
  try { unmount?.(); } catch (err) { console.error(err); }
  unmount = null;
  allOff();
  audio.stopAll();
  hush();
  root.textContent = '';
  root.dataset.route = route;
  root.dataset.mode = settings.mode;
  current = route;
  unmount = ROUTES[route](root, ctx);
}

// 건반 신호 → 소리. 실제 피아노 모드에서 소리 끄기를 켜면 화면 터치는 소리를 내지 않는다.
onNote((e) => {
  if (e.type === 'on') {
    if (settings.mode === 'real' && settings.mute && e.source === 'touch') return;
    audio.play(e.midi);
  } else {
    audio.stop(e.midi);
  }
});

window.addEventListener('hashchange', render);
window.addEventListener('pointerdown', () => audio.unlock(), { capture: true });
window.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  if (document.hidden) { allOff(); audio.stopAll(); hush(); }
});

// 점검용: 화면 밖에서 상태를 볼 수 있게 한다.
window.__piano = { audio, progress, settings, errors: [] };
window.addEventListener('error', (e) => window.__piano.errors.push(String(e.message)));
window.addEventListener('unhandledrejection', (e) => window.__piano.errors.push(String(e.reason)));

render();
audio.loadSamples('audio/piano');

if ('serviceWorker' in navigator && location.protocol === 'https:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
