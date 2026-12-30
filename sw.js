/* 루미우기 서비스워커
   · 전략: 네트워크 우선(network-first) — 항상 최신을 먼저 받고, 오프라인일 때만 캐시 사용
   · 같은 출처(GitHub Pages 정적 파일)만 다룸. 지도·폰트·GA·제휴 링크 등 외부 요청은 그대로 통과.
   · 캐시 이름을 바꾸면 activate에서 예전 캐시가 자동 삭제됨. */
const CACHE = 'lumiwoogi-v11';

const CORE_ASSETS = [
  '/',
  '/manifest.json',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(
        CORE_ASSETS.map((url) => cache.add(new Request(url, { cache: 'reload' })))
      ))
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
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return;   // 외부 요청은 브라우저 기본 처리
  if (url.pathname === '/sw.js') return;             // 서비스워커 스크립트 자체는 캐시하지 않음

  if (req.mode === 'navigate') {
    event.respondWith(networkFirst(req, true));
  } else {
    event.respondWith(networkFirst(req, false));
  }
});

async function networkFirst(req, isNavigate) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res && res.status === 200 && res.type === 'basic') {
      cache.put(req, res.clone()).catch(() => {});
    }
    return res;
  } catch (err) {
    // 오프라인: 캐시에 있던 응답을 돌려준다
    const cached = await cache.match(req, isNavigate ? { ignoreSearch: true } : undefined);
    if (cached) return cached;
    if (isNavigate) {
      const shell = await cache.match('/');
      if (shell) return shell;
    }
    return new Response('오프라인 상태입니다. 인터넷에 연결한 뒤 다시 열어 주세요.', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}
