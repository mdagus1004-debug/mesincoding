// M@vix Code V2 - sw.js - AUTO UPDATE
// Cara kerja baru: internet dulu, kalau mati baru pakai cache
// Ganti VERSI ini tiap kali kamu update di GitHub, contoh: v3, v4, v5...

const VERSI = "mavix-v3"; // <-- GANTI ANGKA INI TIAP UPDATE! v3 -> v4 -> v5
const FILE_YANG_DISIMPAN = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./manifest.json"
];

self.addEventListener("install", e => {
  e.waitUntil(
    caches.open(VERSI).then(c => c.addAll(FILE_YANG_DISIMPAN)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(list => Promise.all(list.map(n => {
      if(n !== VERSI) return caches.delete(n); // hapus cache lama, biar tidak nyangkut
    }))).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  // Jangan pernah cache request ke Groq / Render, biar selalu baru
  if(e.request.url.includes("onrender.com") || e.request.url.includes("groq.com") || e.request.url.includes("/ai")){
    return fetch(e.request);
  }

  // Untuk file aplikasi (index.html, app.js, style.css): utamakan INTERNET dulu
  e.respondWith(
    fetch(e.request).then(res => {
      // Kalau internet dapat yang baru, simpan ke cache, pakai yang baru
      if(res.ok && e.request.method === "GET"){
        let salinan = res.clone();
        caches.open(VERSI).then(c => c.put(e.request, salinan));
      }
      return res;
    }).catch(() => {
      // Kalau internet mati, baru pakai cache lama
      return caches.match(e.request).then(cached => {
        if(cached) return cached;
        return caches.match("./index.html");
      });
    })
  );
});

// Biar HP langsung update tanpa harus tutup aplikasi
self.addEventListener("message", e => {
  if(e.data === "SKIP_WAITING") self.skipWaiting();
});
