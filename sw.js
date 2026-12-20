// marucade 휴대폰 앱의 일꾼(서비스 워커): 인터넷이 없어도 앱이 열리게 앱 파일을 저장해 둔다.
// · 앱 파일(index.html 등): 설치한 버전의 파일을 바로 열고 새 일꾼이 설치될 때 갱신한다
// · 게임 · 글꼴 라이브러리(three.js 등 cdn): 한 번 받으면 저장해 둔 것을 쓴다 (주소에 버전이 박혀 있어 바뀌지 않는다)
//   → 받아 둔 게임을 인터넷 없이도 할 수 있다
// 받아 둔 게임 파일 자체는 앱이 브라우저 저장소(IndexedDB)에 따로 둔다.
const VERSION = '43e83dc09686';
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
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    e.respondWith(caches.open(SHELL).then(async (cache) => {
      const cached = await cache.match(req, { ignoreSearch: req.mode === 'navigate' });
      if (cached?.ok && !['reload', 'no-cache'].includes(req.cache)) return cached;
      try {
        const response = await fetch(req);
        return response.ok ? response : cached || response;
      } catch (error) {
        const fallback = cached || (req.mode === 'navigate' && await cache.match('./index.html'));
        if (fallback) return fallback;
        throw error;
      }
    }));
    return;
  }
  if (LIB_HOSTS.includes(url.hostname)) {
    e.respondWith(caches.open(LIBS).then(async (c) => {
      const hit = await c.match(req) || await caches.match(req, { cacheName: 'gongbang-libs-1' });
      if (hit?.ok) return hit;
      // no-cors 응답은 404도 구별할 수 없다. 허용된 CDN에 공개 CORS로 먼저 요청한다.
      let r;
      try {
        r = req.mode === 'no-cors' ? await fetch(req, {mode:'cors', credentials:'omit'}) : await fetch(req);
      } catch (err) {
        if (req.mode === 'no-cors') return fetch(req);
        throw err;
      }
      if (r.ok && r.type !== 'opaque') await c.put(req, r.clone()).catch(() => {});
      return r;
    }));
  }
});
