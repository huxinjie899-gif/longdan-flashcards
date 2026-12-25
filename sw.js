/* 龙单词分享版的离线壳。仅缓存同源静态资源；音频在播放/预取时按需缓存。 */
const CACHE = 'longdan-ava-v1';
const CORE = [
  './',
  './index.html',
  './龙单词.html',
  './words.js',
  './words_cet4.js',
  './words_cet6.js',
  './audio_index.js',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png'
];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const keys = [request];
    if (url.pathname.endsWith('.mp3') || url.pathname.endsWith('.js')) keys.push(request.url.split('?')[0]);
    for (const key of keys) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }
    try {
      const fresh = await fetch(request);
      // 只缓存完整的 200 响应；Range(206) 交给浏览器/网络处理，避免写坏离线内容。
      if (fresh && fresh.status === 200 && fresh.type !== 'opaque') {
        const copy = fresh.clone();
        try { await cache.put(request, copy); } catch (e) {}
      }
      return fresh;
    } catch (err) {
      if (request.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
