/* 龙单词分享版的离线壳。页面和脚本网络优先（更新后自动拿新版），离线回退缓存；音频按需缓存。 */
const CACHE = 'longdan-ava-20261226-191132';
const CORE = [
  './',
  './index.html',
  './龙单词.html',
  './words.js',
  './words_cet4.js',
  './words_cet6.js',
  './audio_index.js',
  './examples.js',
  './title.png',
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

  // 音频：缓存优先，可离线重播已听过的词；文件较大，不阻塞每次页面访问。
  if (url.pathname.endsWith('.mp3')) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cleanUrl = request.url.split('?')[0];
      const hit = await cache.match(request) || await cache.match(cleanUrl);
      if (hit) return hit;
      const fresh = await fetch(request);
      // 只缓存完整的 200 响应；Range(206) 交给浏览器/网络处理，避免写坏离线内容。
      if (fresh && fresh.status === 200 && fresh.type !== 'opaque') {
        try { await cache.put(cleanUrl, fresh.clone()); } catch (e) {}
      }
      return fresh;
    })());
    return;
  }

  // 页面、脚本、清单和图标：网络优先。这样本地改完并发布后，在线刷新就是新版本；
  // 断网时再回退到上次缓存的页面/资源，保留 PWA 的离线可用性。
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(request, { cache: 'no-cache' });
      if (fresh && fresh.status === 200 && fresh.type !== 'opaque') {
        try { await cache.put(request, fresh.clone()); } catch (e) {}
      }
      return fresh;
    } catch (err) {
      const cleanUrl = request.url.split('?')[0];
      const hit = await cache.match(request) || await cache.match(cleanUrl);
      if (hit) return hit;
      if (request.mode === 'navigate') {
        const fallback = await cache.match('./index.html');
        if (fallback) return fallback;
      }
      throw err;
    }
  })());
});
