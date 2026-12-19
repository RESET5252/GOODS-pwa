const CACHE_NAME = 'goods-pwa-v3';
const ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  // Apps Script 동기화 요청은 항상 네트워크로 (캐시되면 오래된 시트 데이터가 보임)
  if (url.hostname === 'script.google.com' || url.hostname.endsWith('.googleusercontent.com')) return;

  // 같은 출처 파일(index.html 등)은 브라우저 HTTP 캐시를 거치지 않고 항상 서버에 재검증
  // (GitHub Pages의 캐시 때문에 배포 후에도 예전 화면이 보이는 문제 방지)
  const isSameOrigin = url.origin === self.location.origin;
  const networkRequest = isSameOrigin ? new Request(event.request, { cache: 'no-cache' }) : event.request;

  event.respondWith(
    fetch(networkRequest)
      .then((response) => {
        // 성공한 응답(Tailwind CDN, 폰트 등 외부 리소스 포함)을 캐시에 저장해 오프라인에서도 동작
        if (response && (response.ok || response.type === 'opaque')) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return response;
      })
      .catch(() =>
        caches.match(event.request).then(
          (cached) =>
            cached ||
            (event.request.mode === 'navigate'
              ? caches.match('./index.html')
              : Response.error())
        )
      )
  );
});
