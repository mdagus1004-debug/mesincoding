// M@vix Code V2 - sw.js
const NAMA_CACHE = "mavix-v2";
const FILE_YANG_DISIMPAN = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(NAMA_CACHE).then(c => c.addAll(FILE_YANG_DISIMPAN)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(list => Promise.all(list.map(n => {
      if(n !== NAMA_CACHE) return caches.delete(n);
    }))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  // Jangan cache request ke Groq / Render, biar selalu baru
  if(e.request.url.includes("onrender.com") || e.request.url.includes("groq.com")){
    return fetch(e.request);
  }
  e.respondWith(
    caches.match(e.request).then(cached => {
      if(cached) return cached;
      return fetch(e.request).then(res => {
        // Simpan yang baru kalau berhasil
        if(res.ok && e.request.method === "GET"){
          let salinan = res.clone();
          caches.open(NAMA_CACHE).then(c => c.put(e.request, salinan));
        }
        return res;
      }).catch(() => caches.match("./index.html"));
    })
  );
});
