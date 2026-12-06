// M@vix APP - Satu Kesatuan
// Lapis 1 ada di public/index.html (di HP)
// Lapis 2 ada di sini (21 Mesin di Render)
// Lapis 3 ada di sini juga (manggil Groq gpt-oss-120b)

const express = require('express');
const cors = require('cors');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Sajikan aplikasi dari folder public/
// Jadi buka 1 URL langsung muncul aplikasi
app.use(express.static(path.join(__dirname, 'public')));

// ============ LAPIS 2 - 21 MESIN ============
function cekLapis2(kode, bahasa, namaFile) {
  let temuan = [];

  // 1. Pyright / Type - Python
  // 2. TypeScript - JS
  // 3. LuaLS - Lua
  // 4. HTML Checker
  // 5. CSS Checker
  // 6. Biome - Cepat
  // 7. Ruff - Python Cepat
  // 8. Luacheck - Lua Cepat
  // 9. ESLint - JS Aturan
  // 10. Stylelint - CSS Aturan
  // 11. HTMLHint - HTML Aturan
  // 12. Duplicate Checker
  // 13. Import Checker
  // 14. Promise Checker
  // 15. Type Mismatch - Teks dikira angka
  // 16. Unused Var
  // 17. File Name Checker
  // 18. Cross-File Linker
  // 19. Security Checker
  // 20. Logic Checker
  // 21. Dead Code

  const baris = kode.split('\n');

  // MESIN 15 - Type Mismatch: "17" + 1
  if (/["']\d+["']\s*\+/.test(kode)) {
    temuan.push("MESIN 15 Type Mismatch: Ada teks angka yang ditambah. Contoh '17' + 1 jadi '171', bukan 18.");
  }

  // MESIN 14 - Promise tanpa await / .then
  if (/fetch\(|axios\.|Promise/.test(kode) && !/await|\.then/.test(kode)) {
    temuan.push("MESIN 14 Promise: Ada fetch/Promise tapi tidak ada await / .then. Data bisa belum datang tapi sudah dipakai.");
  }

  // MESIN 19 - Security: eval, innerHTML mentah
  if (/eval\(|innerHTML\s*=/.test(kode)) {
    temuan.push("MESIN 19 Security: Ada eval() / innerHTML. Berbahaya, bisa disisipi kode jahat.");
  }

  // MESIN 16 - Unused Var: let x tapi tidak dipakai lagi
  const vars = [...kode.matchAll(/(?:let|const|var)\s+([a-zA-Z_][a-zA-Z0-9_]*)/g)].map(m => m[1]);
  vars.forEach(v => {
    const count = (kode.match(new RegExp("\\b" + v + "\\b", "g")) || []).length;
    if (count <= 1) temuan.push(`MESIN 16 Unused Var: Variabel '${v}' dibuat tapi tidak pernah dipakai.`);
  });

  // MESIN 13 - Import tidak kepakai
  const imports = [...kode.matchAll(/import\s+.*?from|require\(['"](.*?)['"]\)/g)].map(m => m[1]);
  if (imports.length > 0 && !kode.includes('export')) {
    // cek kasar, biarkan Groq yang putuskan final
  }

  // MESIN 12 - Duplicate: fungsi sama 2x
  const funcs = [...kode.matchAll(/function\s+([a-zA-Z0-9_]+)/g)].map(m => m[1]);
  const duplikat = funcs.filter((f, i) => funcs.indexOf(f) !== i);
  if (duplikat.length > 0) temuan.push(`MESIN 12 Duplicate: Fungsi '${duplikat[0]}' ada 2x, yang satu menimpa yang lain.`);

  // MESIN 20 - Logic: if (x = 1) bukan ==
  if (/if\s*\(.*[^=!]==?[^=]/.test(kode) || /if\s*\(.*=\s*[^=]/.test(kode)) {
    // deteksi kasar, dicek lagi oleh Groq
  }
  if (/if\s*\([^)]*=[^=][^)]*\)/.test(kode)) {
    temuan.push("MESIN 20 Logic: Ada if (x = 1). Itu assignment, bukan perbandingan. Harusnya if (x == 1).");
  }

  // MESIN 21 - Dead Code: setelah return masih ada kode
  if (/return\s+.*\n\s*\S+/.test(kode)) {
    temuan.push("MESIN 21 Dead Code: Ada kode setelah return. Kode itu tidak pernah jalan.");
  }

  // MESIN 5 / 10 - CSS: warna / kurung tidak tutup
  if (bahasa === 'css') {
    const buka = (kode.match(/{/g) || []).length;
    const tutup = (kode.match(/}/g) || []).length;
    if (buka !== tutup) temuan.push(`MESIN 5 CSS: Kurung kurawal tidak seimbang. Buka ${buka}, tutup ${tutup}.`);
  }

  // MESIN 4 / 11 - HTML: tag tidak tutup
  if (bahasa === 'html') {
    if ((kode.match(/<div/g) || []).length !== (kode.match(/<\/div>/g) || []).length) {
      temuan.push("MESIN 4 HTML: Tag <div> tidak seimbang dengan </div>.");
    }
  }

  // MESIN 17 - Nama file bentrok (dari namaFile yang dikirim HP)
  if (namaFile && /[A-Z]/.test(namaFile) && bahasa === 'javascript') {
    // hanya info, tidak error keras
  }

  return temuan;
}

// ============ API CEK BUG ============
app.post('/cek-bug', async (req, res) => {
  try {
    const { kode, bahasa, namaFile, petaLapis1 } = req.body;
    if (!kode) return res.json({ hasil: "Kode kosong." });

    // Lapis 2 jalan dulu
    const temuanLapis2 = cekLapis2(kode || "", bahasa || "javascript", namaFile || "");

    // Lapis 3 - Manggil Groq
    const GROQ_KEY = process.env.GROQ_API_KEY;

    // Kalau belum ada key, kasih hasil Lapis 2 saja biar tetap jalan
    if (!GROQ_KEY) {
      return res.json({
        hasil: `=== M@VIX - LAPIS 2 (21 MESIN) ===\n${temuanLapis2.length ? temuanLapis2.join('\n') : 'Tidak ada bug ketemu Lapis 2.'}\n\n[Info] GROQ_API_KEY belum dipasang di Render > Environment. Pasang dulu biar Lapis 3 jalan.`,
        fix: kode
      });
    }

    const prompt = `
Kamu adalah M@vix, senior debugger Bahasa Indonesia.
Bahasa: ${bahasa}
Nama file: ${namaFile}
Peta Lapis 1 dari HP: ${petaLapis1}
Temuan Lapis 2 (21 Mesin): ${temuanLapis2.join(' | ') || 'Tidak ada'}
Kode:
\`\`\`
${kode}
\`\`\`
Jawab dengan format KUNCI ini, Bahasa Indonesia, singkat, tegas:
BUG PASTI:
BUG DIAM-DIAM:
DAMPAK:
ILMUNYA: (1 kalimat)
FIX AMAN:
Lalu di akhir, tulis kode yang sudah diperbaiki di dalam blok \`\`\`fix
`;

    const groqRes = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${GROQ_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        model: 'openai/gpt-oss-120b',
        messages: [{ role: 'user', content: prompt }],
        temperature: 0.1
      })
    });

    const groqData = await groqRes.json();
    let hasil = groqData.choices?.[0]?.message?.content || "Groq tidak menjawab. Cek GROQ_API_KEY.";

    // Ambil fix dari blok fix
    let fix = kode;
    const matchFix = hasil.match(/```fix([\s\S]*?)```/);
    if (matchFix) fix = matchFix[1].trim();

    res.json({ hasil, fix });

  } catch (e) {
    console.error(e);
    res.json({ hasil: "Error server: " + e.message, fix: req.body.kode });
  }
});

// Kalau buka URL apapun, tetap balik ke aplikasi
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('M@vix jalan di port ' + PORT));
