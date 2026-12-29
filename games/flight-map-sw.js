// 기내 비행 지도(flight-map.html)를 인터넷 없이도 열어 주는 서비스 워커.
// 이 페이지 하나만 맡는다(등록할 때 scope를 flight-map.html로 좁힌다). 다른 게임에는 영향이 없다.
// 무엇을 저장할지는 페이지가 정해서 넣는다. 여기서는 저장된 것을 꺼내 주기만 한다.
const CACHE = 'flight-map-v1';
const PAGE = /\/flight-map(?:\.html)?$/;
const WAIT_MS = 3000;   // 기내 와이파이처럼 연결만 되고 답이 없는 곳에서는 이만큼만 기다린다

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
    for (const key of await caches.keys()) if (key.startsWith('flight-map-') && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
})()));

async function page(request) {
    const cached = await caches.match(request, { cacheName: CACHE, ignoreSearch: true });
    if (!cached) return fetch(request);
    // 인터넷이 되면 새 페이지를, 안 되거나 늦으면 저장해 둔 페이지를 준다
    const late = new Promise((resolve) => setTimeout(() => resolve(cached), WAIT_MS));
    const fresh = fetch(request).then((r) => r.ok ? r : cached).catch(() => cached);
    return Promise.race([fresh, late]);
}

self.addEventListener('fetch', (e) => {
    const { request } = e;
    const url = new URL(request.url);
    if (request.method !== 'GET' || url.origin !== self.location.origin) return;
    if (PAGE.test(url.pathname)) return e.respondWith(page(request));
    e.respondWith(caches.match(request, { cacheName: CACHE }).then((hit) => hit || fetch(request)));
});
