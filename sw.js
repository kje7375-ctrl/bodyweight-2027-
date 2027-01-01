/* 2027 맨손운동 오프라인 서비스 워커 v2 — 캐시 우선 + 백그라운드 갱신 */
const CACHE = 'bw2027-v2';
const ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isNav = request.mode === 'navigate';
  const cacheKey = isNav ? './index.html' : request;

  // 네트워크 응답을 받으면 캐시를 조용히 최신화한다. (실패해도 앱은 캐시로 계속 동작)
  const update = fetch(request).then((res) => {
    if (res && res.status === 200 && res.type === 'basic') {
      const copy = res.clone();
      return caches.open(CACHE)
        .then((cache) => cache.put(cacheKey, copy))
        .then(() => res);
    }
    return res;
  });

  event.waitUntil(update.catch(() => {}));
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    let cached = await cache.match(request, { ignoreSearch: true });
    if (!cached && isNav) cached = await cache.match('./index.html');
    if (cached) return cached;

    try {
      const fresh = await update;
      if (fresh) return fresh;
    } catch (err) {}

    const fallback = await cache.match('./index.html');
    if (fallback) return fallback;
    return new Response('오프라인 상태예요. 인터넷이 연결되면 다시 열어 주세요.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  })());
});
