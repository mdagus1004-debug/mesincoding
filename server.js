// M@vix Code V2 - server.js FINAL: Anti 413 Groq + Anti Dobel Payload + Tampil Sisa Limit Groq
// Env di Render: GROQ_API_KEY, PORT
const express = require("express");
const cors = require("cors");
const app = express();
app.use(cors());
app.use(express.json({ limit: "5mb" }));
const PORT = process.env.PORT || 3000;
const GROQ_KEY = process.env.GROQ_API_KEY || "";
const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

function modelDariJenis(jenis){
  if(jenis === "bikin") return "moonshotai/kimi-k2-instruct-0905";
  if(jenis === "pintar") return "nvidia/nemotron-nano-9b-v2";
  if(jenis === "gambar") return "meta-llama/llama-4-scout-17b-16e-instruct";
  return "openai/gpt-oss-120b";
}

function promptSistem(mode){
  if(mode === "cek-ai") return `Kamu M@vix, senior programmer yang jujur dan teliti. Tugas kamu cek kode ini sampai ke akar.
Cek SEMUA ini:
1. TYPO - salah ketik: consol, colour, getElementByID, documen, dll
2. SYNTAX - kurung { ( [ belum tutup, titik koma, tanda kutip
3. ID HILANG - getElementById("...") tapi id itu tidak ada di HTML
4. VARIABEL / FUNGSI - dipakai tapi tidak pernah dibuat, atau dibuat tapi tidak pernah dipakai
5. CACAT LOGIKA - kondisi terbalik, perulangan tidak berhenti, hitungan salah, variabel ketimpa, data kosong tidak dicek, perbandingan pakai = bukan == / ===
6. NAMA BINGUNG - variabel a, b, x, data1, dll, sarankan nama yang jelas
7. PERFORMA - yang bikin lambat
Jawab bahasa Indonesia sederhana, format persis ini:
🔴 BUG BERAT (bikin error / hasil salah)
🟡 TYPO & KURANG TELITI
🧠 CACAT LOGIKA (jelaskan kenapa salah + contoh input yang bikin salah)
🟢 PERFORMA
✅ YANG SUDAH BAGUS
💡 SARAN PERBAIKAN (singkat saja, jangan buat ulang semua kode)
Jangan bilang "kode sudah bagus" kalau masih ada bug. Jangan buat kode baru yang panjang.`;
  if(mode === "perbaiki") return `Kamu M@vix. Perbaiki kode ini sampai benar-benar jalan, termasuk bug + cacat logika + typo.
Jangan ubah maksud / logika utama user.
Balas HANYA dengan 1 blok kode lengkap yang sudah diperbaiki, tanpa penjelasan panjang di depan.
Setelah blok kode, tulis 1-3 baris saja: apa yang kamu perbaiki dan kenapa. Bahasa Indonesia.`;
  if(mode === "pecah") return `Kamu M@vix. Pecah kode ini jadi beberapa file kecil yang rapi.
Jawab dengan format:
FILE: nama file
\`\`\`
isi file
\`\`\`
Ulangi untuk setiap file. Di akhir, 2 baris cara pakainya. Bahasa Indonesia.`;
  if(mode === "terjemah") return `Kamu M@vix. Terjemahkan kode ini ke bahasa target, pertahankan logikanya 100%, perbaiki juga bug logika kalau ketemu.
Balas HANYA dengan 1 blok kode hasil terjemahan. Setelah kode, 1 baris: apa yang diubah.`;
  if(mode === "jelaskan") return `Kamu M@vix, guru yang sabar. Jelaskan dengan bahasa Indonesia sederhana seperti ke anak SMP.
Pakai contoh dari kehidupan sehari-hari. Singkat, jangan bertele-tele.
Kalau ada kode, jelaskan baris per baris yang penting saja.`;
  if(mode === "cek") return `Kamu M@vix. Cek LOGIKANYA saja secara mendalam. Jangan bahas syntax.
Jawab: apakah hasil hitungannya benar untuk semua input? Coba pikirkan input aneh: 0, kosong, negatif, huruf, data besar.
Kalau ada yang salah, kasih contoh input + hasil yang salah + hasil yang seharusnya. Bahasa Indonesia.`;
  if(mode === "jetbrains") return `Kamu adalah JetBrains IDE. Analisis kode ini seperti JetBrains: teliti, to-the-point, tidak basa-basi.
Jawab dengan format persis ini, Bahasa Indonesia sederhana:
🔴 ERROR - baris berapa, kenapa error, cara perbaiki
🟡 WARNING - variabel / fungsi tidak terpakai, ID HTML tidak ada, perbandingan salah, dll
🧠 CACAT LOGIKA - jelaskan dengan contoh input yang bikin salah
✏️ NAMA LEBIH JELAS - daftar variabel / fungsi yang namanya bingung + saran nama baru
⚡ PERFORMA - yang bikin lambat
✅ SUDAH BAGUS
Di paling akhir, berikan versi kode yang sudah diperbaiki lengkap dalam 1 blok \`\`\` kode \`\`\`.
Jangan potong kode. Jangan bilang sudah bagus kalau masih ada bug.`;
  if(mode === "ganti-nama") return `Kamu M@vix, ahli refactor seperti JetBrains.
Tugas kamu HANYA ganti nama yang diminta user di semua tempat yang benar.
Jangan ubah logika lain, jangan ubah nama lain.
Balas HANYA dengan 1 blok kode lengkap hasil refactor.
Setelah kode, 1 baris: nama apa diganti jadi apa, di berapa tempat. Bahasa Indonesia.`;
  if(mode === "buat-test") return `Kamu M@vix. Buatkan test otomatis untuk kode ini.
Kalau JavaScript, buatkan fungsi test dengan console.assert yang jelas.
Kalau HTML, buatkan checklist manual apa saja yang harus dicek + contoh input.
Balas dengan 1 blok kode test + 2 baris cara jalaninnya. Bahasa Indonesia sederhana.`;
  if(mode === "buat-dokumen") return `Kamu M@vix. Buatkan dokumentasi untuk kode ini.
Format:
# Judul Proyek
## Cara Pakai
## Fungsi Tiap Bagian
## Cara Ubah / Tambah Fitur
## Yang Harus Hati-hati
Bahasa Indonesia sederhana, jangan ubah kodenya, jangan buat kode baru yang panjang.`;
  if(mode === "cek-keamanan") return `Kamu M@vix, security checker seperti JetBrains.
Cek kode ini:
1. Apakah ada innerHTML dengan data user yang rawan XSS?
2. Apakah ada eval, password, API key, token yang bocor di kode?
3. Apakah ada fetch / link yang tidak aman (http, tanpa validasi)?
4. Apakah ada data sensitif disimpan di localStorage tanpa disadari?
Jawab dengan format:
🔴 BAHAYA
🟡 HATI-HATI
✅ AMAN
💡 CARA PERBAIKI (singkat)
Bahasa Indonesia sederhana.`;
  return `Kamu M@vix, pembuat kode handal. Buatkan kode yang diminta sampai lengkap dan bisa langsung jalan.
Jawab dengan 1 blok kode lengkap, lalu 2-3 baris penjelasan singkat bahasa Indonesia: cara pakai + apa yang dibuat.
Jangan potong kode. Kalau panjang, tetap buat lengkap.`;
}

// PERBAIKAN 413: 1 fungsi potong total, bukan per file saja
function potongTotal(teks, max = 20000){
  if(!teks) return "";
  if(teks.length <= max) return teks;
  return teks.slice(0, max) + "\n\n... [DIPOTONG OTOMATIS ANTI 413, TOTAL ASLI " + teks.length + " KARAKTER, CEK PER FILE LEWAT DISKUSI] ...";
}
function gabungFileAnti413(files, maxTotal = 20000){
  if(!files || !files.length) return "";
  let hasil = "";
  for(let f of files){
    let isi = (f.isi || "").slice(0, 5000);
    hasil += "\n\n===== FILE: " + f.nama + " =====\n" + isi;
    if(hasil.length >= maxTotal) break;
  }
  return potongTotal(hasil, maxTotal);
}

// BARU: Baca sisa limit dari header Groq, biar M@vix bisa tampilkan
function bacaLimitDariHeader(headers){
  let ambil = (nama) => headers.get ? headers.get(nama) : headers[nama];
  let keAngka = (v) => {
    let n = parseInt(v);
    return isNaN(n) ? null : n;
  };
  return {
    // Request per hari
    limitRequestHari: keAngka(ambil("x-ratelimit-limit-requests")),
    sisaRequestHari: keAngka(ambil("x-ratelimit-remaining-requests")),
    resetRequestHari: ambil("x-ratelimit-reset-requests") || null,
    // Token per menit - ini yang paling sering habis
    limitTokenMenit: keAngka(ambil("x-ratelimit-limit-tokens")),
    sisaTokenMenit: keAngka(ambil("x-ratelimit-remaining-tokens")),
    resetTokenMenit: ambil("x-ratelimit-reset-tokens") || null,
    // Token per hari - kalau ada, kalau tidak ada ya null
    limitTokenHari: keAngka(ambil("x-ratelimit-limit-tokens-day")),
    sisaTokenHari: keAngka(ambil("x-ratelimit-remaining-tokens-day")),
    resetTokenHari: ambil("x-ratelimit-reset-tokens-day") || null,
    // Request per hari versi day - kadang Groq pakai nama ini
    sisaRequestHariDay: keAngka(ambil("x-ratelimit-remaining-requests-day")),
    // Kalau 429, berapa detik harus tunggu
    tungguDetik: keAngka(ambil("retry-after"))
  };
}

async function panggilGroq(mode, jenis, isi){
  if(!GROQ_KEY) return { teks: "❌ GROQ_API_KEY belum diisi di Render.\n\nCara isi:\n1. Buka dashboard Render\n2. Pilih service ini\n3. Environment > Add Environment Variable\n4. Key: GROQ_API_KEY, Value: gsk_xxx kamu\n5. Save, tunggu deploy ulang.", limit: null };
  let model = modelDariJenis(jenis);
  isi = potongTotal(isi, 22000);
  let r = await fetch(GROQ_URL, {
    method: "POST",
    headers: { "Authorization": "Bearer " + GROQ_KEY, "Content-Type": "application/json" },
    body: JSON.stringify({
      model: model,
      messages: [
        { role: "system", content: promptSistem(mode) },
        { role: "user", content: isi }
      ],
      temperature: 0.2,
      max_tokens: 4000
    })
  });
  // Baca limit-nya walau sukses atau gagal, biar tetap ketahuan
  let limit = bacaLimitDariHeader(r.headers);
  let j = await r.json().catch(() => ({}));
  if(!r.ok){
    if(r.status === 413) return { teks: "❌ 413 dari Groq - Kode terlalu besar untuk Groq.\n\nSolusi: Pencet Cek AI lalu pilih 2 = Cek 1 file saja. Jangan cek semua file sekaligus kalau proyek gede seperti kasirmudah-web.\n\nDetail Groq: " + (j.error && j.error.message ? j.error.message.slice(0, 300) : ""), limit };
    if(r.status === 429){
      let tunggu = limit.tungguDetik || 60;
      let pesanReset = limit.resetTokenMenit ? " Token reset dalam " + limit.resetTokenMenit + "." : "";
      let pesanHari = "";
      if(limit.sisaRequestHari === 0) pesanHari = "\n\nRequest hari ini sudah habis. Reset dalam " + (limit.resetRequestHari || "sampai besok") + ". Coba ganti model lain atau tunggu besok.";
      return { teks: "❌ 429 dari Groq - Limit habis.\n\nTunggu " + tunggu + " detik dulu baru tekan lagi." + pesanReset + pesanHari + "\n\nDetail Groq: " + (j.error && j.error.message ? j.error.message.slice(0, 300) : ""), limit };
    }
    return { teks: "❌ Groq error " + r.status + ": " + (j.error && j.error.message ? j.error.message : JSON.stringify(j).slice(0, 600)) + "\n\nKalau error 429 = token habis / terlalu sering, tunggu 1 menit lalu coba lagi.", limit };
  }
  let teks = (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || "Tidak ada jawaban dari Groq.";
  return { teks, limit };
}

app.get("/", (req, res) => { res.json({ ok: true, nama: "M@vix Code V2 - Full Groq + JetBrains Mode + Anti 413 + Sisa Limit", waktu: new Date().toISOString() }); });
app.get("/tes", (req, res) => {
  res.json({ teks: "✅ Server V2 + JetBrains Jalan.\nGroq: " + (GROQ_KEY ? "Terpasang ✅" : "Belum diisi ❌") + "\nModel:\n- Cepat: gpt-oss-120b\n- Bikin: kimi-k2\n- Pintar: nemotron-nano-9b\n- Gambar: llama-4-scout\n\nMode baru:\n- jetbrains, ganti-nama, buat-test, buat-dokumen, cek-keamanan\n\nAnti 413: max 20000 karakter per request.\nSisa Limit: sudah diteruskan ke M@vix." });
});

// BARU: Cek sisa limit tanpa buang token - pakai GET models, tidak makan token chat
app.get("/limit", async (req, res) => {
  try{
    if(!GROQ_KEY) return res.json({ limit: null, teks: "GROQ_API_KEY belum diisi" });
    let r = await fetch("https://api.groq.com/openai/v1/models", {
      headers: { "Authorization": "Bearer " + GROQ_KEY }
    });
    let limit = bacaLimitDariHeader(r.headers);
    res.json({ limit, ok: r.ok });
  } catch(e){ res.json({ limit: null, teks: "❌ " + e.message }); }
});

app.post("/ai", async (req, res) => {
  try{
    let b = req.body || {};
    let mode = b.mode || "buat";
    let jenis = b.model || "cepat";
    let pertanyaan = b.pertanyaan || "";
    let target = b.targetBahasa || "";
    let files = b.files || [];

    let kodeBersih = "";
    if(files && files.length){
      kodeBersih = gabungFileAnti413(files, 20000);
    } else {
      kodeBersih = potongTotal(b.kode || "", 20000);
    }

    let isi = "";
    if(mode === "cek-ai"){
      isi = "Cek kode ini sampai ke akar, cari SEMUA bug + typo + ID hilang + cacat logika:\n\n" + kodeBersih + "\n\nPermintaan user: " + pertanyaan;
    } else if(mode === "perbaiki"){
      isi = "Perbaiki kode ini sampai benar:\n```\n" + kodeBersih + "\n```\n\nPermintaan user: " + pertanyaan;
    } else if(mode === "pecah"){
      isi = "Pecah kode ini:\n```\n" + kodeBersih + "\n```\n\nPermintaan: " + pertanyaan;
    } else if(mode === "terjemah"){
      isi = "Terjemahkan kode ini ke " + target + ":\n```\n" + kodeBersih + "\n```";
    } else if(mode === "jelaskan" || mode === "cek"){
      isi = "Pertanyaan user: " + pertanyaan + "\n\nKode:\n```\n" + kodeBersih + "\n```";
    } else if(mode === "jetbrains"){
      isi = "Analisis seperti JetBrains, kode ini:\n\n" + kodeBersih + "\n\nPermintaan user: " + pertanyaan;
    } else if(mode === "ganti-nama"){
      isi = "Refactor ganti nama, jangan ubah logika lain.\n\nPermintaan user: " + pertanyaan + "\n\nKode:\n```\n" + kodeBersih + "\n```";
    } else if(mode === "buat-test" || mode === "buat-dokumen" || mode === "cek-keamanan"){
      isi = "Permintaan user: " + pertanyaan + "\n\nKode:\n```\n" + kodeBersih + "\n```";
    } else {
      isi = "Buatkan: " + pertanyaan + "\n\nKode yang lagi dibuka (buat referensi, jangan rusak):\n```\n" + kodeBersih + "\n```";
    }

    let hasil = await panggilGroq(mode, jenis, isi);
    // Kirim limit-nya juga ke M@vix, biar M@vix bisa tampilkan
    res.json({ teks: hasil.teks, limit: hasil.limit });
  } catch(e){
    res.json({ teks: "❌ Server error: " + e.message, limit: null });
  }
});

app.post("/jalankan", async (req, res) => {
  try{
    let b = req.body || {};
    let files = b.files || [];
    let semuaFile = gabungFileAnti413(files, 20000);
    let hasil = await panggilGroq("cek-ai", "cepat", "Ini kode yang mau dijalankan. Cek apakah akan error saat dijalankan? Jelaskan errornya + cara perbaikinya. Jangan buat ulang semua kode.\n\n" + semuaFile);
    res.json({ teks: "☁️ CEK JALANKAN VIA GROQ:\n\n" + hasil.teks, limit: hasil.limit });
  } catch(e){ res.json({ teks: "❌ " + e.message, limit: null }); }
});

app.listen(PORT, () => { console.log("M@vix V2 + JetBrains + Anti 413 + Sisa Limit jalan di port " + PORT); });
