// marucade 휴대폰 앱의 일꾼(서비스 워커): 인터넷이 없어도 앱이 열리게 앱 파일을 저장해 둔다.
// · 앱 파일(index.html 등): 인터넷이 되면 늘 새것을 받고, 안 되면 저장해 둔 것으로 연다
// · 게임 · 글꼴 라이브러리(three.js 등 cdn): 한 번 받으면 저장해 둔 것을 쓴다 (주소에 버전이 박혀 있어 바뀌지 않는다)
//   → 받아 둔 게임을 인터넷 없이도 할 수 있다
// 받아 둔 게임 파일 자체는 앱이 브라우저 저장소(IndexedDB)에 따로 둔다.
const VERSION = 'ac3d5e89ea06';
const SHELL = `marucade-shell-${VERSION}`;
const LIBS = 'marucade-libs-1';
const FILES = ['./', './index.html', './manifest.webmanifest', './icon-192.png?v=456198e0781f', './icon-512.png?v=456198e0781f', './icon-maskable-512.png?v=456198e0781f'];
const LIB_HOSTS = ['cdn.jsdelivr.net', 'unpkg.com', 'cdnjs.cloudflare.com', 'fonts.googleapis.com', 'fonts.gstatic.com', 'esm.sh'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => (k.startsWith('marucade-shell-') || k.startsWith('gongbang-shell-')) && k !== SHELL).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});
// 인터넷이 느리면 5초만 기다리고 저장해 둔 것으로
const timeout = (ms) => new Promise((_, rej) => setTimeout(() => rej(new Error('느림')), ms));
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(Promise.race([fetch(req), timeout(5000)])
      .then((r) => {
        if (r.ok) { const copy = r.clone(); caches.open(SHELL).then((c) => c.put(req, copy)).catch(() => {}); }
        return r;
      })
      .catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || caches.match('./index.html'))));
    return;
  }
  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(LIBS).then(async (c) => {
      const hit = await c.match(req) || await caches.match(req, { cacheName: 'gongbang-libs-1' });
      if (hit) return hit;
      const r = await fetch(req);
      if (r.ok || r.type === 'opaque') c.put(req, r.clone()).catch(() => {});
      return r;
    }));
  }
});
