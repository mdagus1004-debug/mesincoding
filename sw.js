// M@vix Code V3 - sw.js - FIX: Jangan cache API + GitHub
const VERSI = "mavix-v5"; // Naikin dari v4 ke v5, biar cache lama otomatis kebuang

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
  const url = e.request.url;

  // 1. JANGAN PERNAH CACHE / SENTUH: API + Groq + GitHub + POST
  // Ini yang paling penting, biar hasil cek bug selalu baru
  if (
    e.request.method !== 'GET' ||
    url.includes('/api/') ||
    url.includes('/cek-bug') ||
    url.includes('groq.com') ||
    url.includes('api.github.com') ||
    url.includes('raw.githubusercontent.com') ||
    url.includes('onrender.com')
  ) {
    return; // Biarin browser fetch langsung, gak lewat Service Worker
  }

  // 2. Cuma cache file statis: HTML, CSS, JS lokal, gambar
  // Network-first: coba internet dulu, kalau mati baru pakai cache
  e.respondWith(
    fetch(e.request).then(res => {
      if(res.ok){
        let salinan = res.clone();
        caches.open(VERSI).then(c => c.put(e.request, salinan));
      }
      return res;
    }).catch(() => {
      return caches.match(e.request).then(cached => {
        if(cached) return cached;
        // FIX: Cuma fallback ke index.html kalau yang diminta memang halaman (navigation)
        // Kalau yang diminta CSS/JS, jangan balikin HTML, nanti ancur
        if(e.request.mode === 'navigate'){
          return caches.match("./index.html");
        }
        // Kalau bukan navigation dan gak ada cache, biarin error, jangan bohongin browser
        return new Response('Offline', { status: 503 });
      });
    })
  );
});

self.addEventListener("message", e => {
  if(e.data === "SKIP_WAITING") self.skipWaiting();
});
