// M@vix Code V2 - sw.js - AUTO UPDATE - TIDAK PERLU GANTI VERSI LAGI
const VERSI = "mavix-v4";

self.addEventListener("install", e => {
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(list => Promise.all(list.map(n => {
      if(n !== VERSI) return caches.delete(n);
    }))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if(e.request.url.includes("onrender.com") || e.request.url.includes("groq.com") || e.request.url.includes("/ai")){
    return fetch(e.request);
  }
  // Selalu ambil dari GitHub dulu, kalau internet mati baru pakai cache
  e.respondWith(
    fetch(e.request).then(res => {
      if(res.ok && e.request.method === "GET"){
        let salinan = res.clone();
        caches.open(VERSI).then(c => c.put(e.request, salinan));
      }
      return res;
    }).catch(() => {
      return caches.match(e.request).then(cached => {
        if(cached) return cached;
        return caches.match("./index.html");
      });
    })
  );
});

self.addEventListener("message", e => {
  if(e.data === "SKIP_WAITING") self.skipWaiting();
});
