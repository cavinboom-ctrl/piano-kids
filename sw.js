// 오프라인 저장. 파일을 고치면 VERSION을 바꿔야 태블릿이 새로 받는다.
const VERSION = 'piano-kids-v4';

const NOTES = ['A0', 'C8'];
for (let oct = 1; oct <= 7; oct++) for (const n of ['C', 'Eb', 'Gb', 'A']) NOTES.push(n + oct);

const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'icons/icon-192.png', 'icons/icon-512.png',
  'js/main.js', 'js/audio.js', 'js/input.js', 'js/settings.js', 'js/speech.js',
  'js/core/notes.js', 'js/core/songs.js', 'js/core/quiz.js', 'js/core/progress.js',
  'js/core/songplayer.js', 'js/core/lessons.js', 'js/core/fingering.js',
  'js/ui/dom.js', 'js/ui/keyboard.js', 'js/ui/keypanel.js', 'js/ui/minimap.js', 'js/ui/staff.js', 'js/ui/hand.js', 'js/ui/handshape.js',
  'js/screens/home.js', 'js/screens/learn.js', 'js/screens/quiz.js', 'js/screens/staffread.js',
  'js/screens/song.js', 'js/screens/free.js', 'js/screens/settings.js',
  ...NOTES.map((n) => `audio/piano/${n}.mp3`),
];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// 저장본 우선. 저장본이 없을 때만 네트워크로 간다.
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then((hit) => hit || fetch(event.request)),
  );
});
