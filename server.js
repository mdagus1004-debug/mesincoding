// ===== M@VIX SERVER - FINAL 14 MESIN + LEVEL 3 + AI TETAP ADA =====
// 14 Mesin + Level 3 + GPT + Nemotron, tanpa Chromium, tanpa Level 2
// UPDATE: 4. TS Strict + 5. ESLint+SonarJS ganti 11 Bus + 12 Dukungan
// UPDATE PERBAIKAN: AI wajib kasih 1 blok terakhir KODE JADI UTUH, tombol Perbaiki ambil dari situ, tanpa panggil AI lagi
const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();
const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, '.')));

// ===== AI TETAP ADA =====
const PROVIDER_GPT = { nama: 'Groq - GPT OSS 120B', url: 'https://api.groq.com/openai/v1/chat/completions', key: process.env.GROQ_API_KEY, model: 'openai/gpt-oss-120b' };
const PROVIDER_NEMOTRON = { nama: 'nvidia/nemotron-3-ultra-550b-a55b:free', url: 'https://openrouter.ai/api/v1/chat/completions', key: process.env.OPENROUTER_API_KEY, model: 'nvidia/nemotron-3-ultra-550b-a55b:free' };
function ambilLimitAsli(headers) {
  const get = (n) => headers.get(n);
  const sisa = get('x-ratelimit-remaining-requests') || get('x-ratelimit-remaining') || null;
  const limit = get('x-ratelimit-limit-requests') || get('x-ratelimit-limit') || null;
  const reset = get('x-ratelimit-reset-requests') || get('x-ratelimit-reset') || null;
  return { sisa: sisa ? String(sisa) : null, limit: limit ? String(limit) : null, reset: reset ? String(reset) : null, sumber: sisa ? 'header AI' : null };
}
async function panggilAI(pesanSystem, pesanUser, provider) {
  if (!provider.key) return { sukses: false, saran: provider.nama + ': API Key belum disetting di Render', aiYangJawab: provider.nama + ' (gagal - key kosong)', model: provider.model, limit: { sisa: null, limit: null, reset: null, sumber: null } };
  try {
    const res = await fetch(provider.url, { method: 'POST', headers: { 'Authorization': 'Bearer ' + provider.key, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://mesincoding.onrender.com', 'X-Title': 'Mavix Kill Bug' }, body: JSON.stringify({ model: provider.model, messages: [{ role: 'system', content: pesanSystem }, { role: 'user', content: pesanUser }], temperature: 0.2 }) });
    const data = await res.json().catch(() => ({}));
    const limitHeader = ambilLimitAsli(res.headers);
    if (!res.ok || data.error) return { sukses: false, saran: provider.nama + ': ' + (data.error?.message || data.error?.code || 'HTTP ' + res.status) + ' - Coba pencet tombol yang satunya.', aiYangJawab: provider.nama + ' (gagal)', model: provider.model, limit: limitHeader };
    const teks = data.choices?.[0]?.message?.content;
    if (!teks) return { sukses: false, saran: provider.nama + ': Bales kosong - Coba pencet lagi.', aiYangJawab: provider.nama + ' (gagal)', model: provider.model, limit: limitHeader };
    let limitInfo = limitHeader;
    if (data.usage) limitInfo = { ...limitHeader, usage_asli: { prompt_tokens: data.usage.prompt_tokens, completion_tokens: data.usage.completion_tokens, total_tokens: data.usage.total_tokens }, sumber: 'body usage + header AI' };
    return { sukses: true, saran: teks, aiYangJawab: provider.nama, model: provider.model, limit: limitInfo };
  } catch (e) { return { sukses: false, saran: provider.nama + ': ' + e.message + ' - Coba pencet tombol yang satunya.', aiYangJawab: provider.nama + ' (gagal)', model: provider.model, limit: { sisa: null, limit: null, reset: null, sumber: null } }; }
}
function potongan15Baris(kode, line) {
  const lines = (kode || '').split('\n'); const tengah = Math.max(0, (line || 1) - 1);
  const mulai = Math.max(0, tengah - 15); const akhir = Math.min(lines.length, tengah + 15 + 1);
  let out = []; for (let i = mulai; i < akhir; i++) out.push((i + 1) + ': ' + lines[i]); return out.join('\n');
}
function ringkasanFokus(kelompok) {
  return (kelompok || []).map((k, i) => { const item = k.items && k.items[0] ? k.items[0] : {}; return `KELOMPOK ${i + 1}: [${k.level}] ${k.jenis} - total x${k.total}\nContoh: ${k.contoh}\nLine: ${item.line || '-'}\nFix mesin: ${k.fix || item.fix || '-'}`; }).join('\n---\n');
}
const ATURAN_KODE_JADI = `\n\nATURAN WAJIB KODE JADI:\nDi akhir jawaban, kamu WAJIB kasih 1 blok terakhir dengan judul persis:\nKODE JADI UTUH\nBlok itu harus file utuh dari baris 1 sampai akhir, sudah diperbaiki semua, langsung copy-paste jalan, bukan potongan, bukan contoh singkat.\nFormatnya:\nKODE JADI UTUH\n\`\`\`\n<seluruh file utuh yang sudah diperbaiki>\n\`\`\`\nJangan kasih blok kode lain setelah blok ini. Blok terakhir ini yang akan dipakai tombol Perbaiki.`;

// ===== PARSING 3X DIPAKAI BARENG =====
let _acorn = null, _walk = null, _ts = null;
async function getLibs() {
  if (!_acorn) _acorn = await import('acorn').then(m => m.default || m).catch(() => null);
  if (!_walk) _walk = await import('acorn-walk').then(m => m.default || m).catch(() => null);
  if (!_ts) _ts = await import('typescript').then(m => m.default || m).catch(() => null);
  return { acorn: _acorn, walk: _walk, ts: _ts };
}
function deteksiBahasa(kode) {
  const k = kode.trim().toLowerCase();
  if (k.includes('@vertex') || k.includes('@fragment') || (k.includes('fn main') && k.includes('@builtin'))) return 'wgsl';
  if (k.includes('webgpu') || k.includes('gpu.requestadapter') || k.includes('navigator.gpu')) return 'webgpu';
  if (k.includes('<svg') || (k.startsWith('<') && k.includes('<path'))) return 'svg';
  if (k.startsWith('(module') || (k.includes('(func') && k.includes('(module'))) return 'wasm';
  if (k.startsWith('<') || k.includes('<!doctype') || k.includes('<html')) return 'html';
  if (k.startsWith('{') || k.startsWith('[')) { try { JSON.parse(kode); return 'json'; } catch {} }
  if (k.includes('interface ') || k.includes(': string') || k.includes(': number') || k.includes(': boolean') || (k.includes('type ') && k.includes(' = {'))) return 'typescript';
  if (k.includes('{') && k.includes(':') && k.includes(';') && !k.includes('function') && !k.includes('const ') && !k.includes('let ')) return 'css';
  return 'javascript';
}

// ===== LEVEL 3: PROJECT =====
function cekLevel3(files) {
  const hasil = [];
  const push = (mesin, level, pesan, file = 'project', fix = null) => hasil.push({ mesin, level, pesan, line: 1, file, fix });
  const pkgFile = files.find(f => f.nama === 'package.json' || f.nama.endsWith('/package.json'));
  if (pkgFile) {
    try {
      const pkg = JSON.parse(pkgFile.kode);
      const deps = { ...(pkg.dependencies || {}), ...(pkg.devDependencies || {}) };
      if (!pkg.name) push('Level3 - npm audit', 'warning', 'package.json tanpa name', 'package.json', 'FIX: Tambah "name" di package.json.');
      if (deps['lodash'] && String(deps['lodash']).includes('4.17.20')) push('Level3 - npm audit', 'error', 'lodash 4.17.20 kena CVE, update ke 4.17.21', 'package.json', 'FIX: npm install lodash@latest');
    } catch { push('Level3 - npm audit', 'error', 'package.json tidak valid JSON', 'package.json', 'FIX: Cek koma/kurung di package.json.'); }
  }
  files.forEach(f => {
    const base = (f.nama || '').split('/').pop();
    if (base === 'package.json' || base === 'index.html') return;
    const diImport = files.some(x => x.nama !== f.nama && (x.kode || '').includes(base.replace('.js', '').replace('.ts', '')));
    if (!diImport && files.length > 1) push('Level3 - knip', 'warning', `File ${f.nama} tidak pernah di-import file lain, mungkin file mati`, f.nama, `FIX: Hapus ${f.nama} atau import di file utama.`);
  });
  files.forEach(a => {
    files.forEach(b => {
      if (a.nama === b.nama) return;
      const aKeB = (a.kode || '').includes(b.nama) || (a.kode || '').includes(b.nama.replace('.js', ''));
      const bKeA = (b.kode || '').includes(a.nama) || (b.kode || '').includes(a.nama.replace('.js', ''));
      if (aKeB && bKeA) push('Level3 - madge', 'error', `Import muter: ${a.nama} <-> ${b.nama}, bisa bikin undefined`, a.nama, 'FIX: Pindah fungsi yang sama ke file ketiga, jangan saling import.');
    });
  });
  const totalKB = files.reduce((s, f) => s + Buffer.byteLength(f.kode || '', 'utf8') / 1024, 0);
  if (totalKB > 200) push('Level3 - bundle', 'warning', `Total proyek ${totalKB.toFixed(1)} KB, kegedean. Target <200 KB`, 'project', 'FIX: Pecah file / hapus library yang tidak dipakai.');
  return hasil;
}

// ===== CROSS INDEX =====
let CROSS_INDEX = { htmlIds: new Set(), htmlClasses: new Set(), cssClasses: new Set(), cssIds: new Set(), jsGetIds: new Set(), jsQuerySel: new Set(), jsonKeys: new Set(), htmlSrcs: new Set(), jsFuncs: new Set(), jsCalls: new Set(), cssVars: new Set(), jsVars: new Set(), svgIds: new Set(), wgslFuncs: new Set() };
function resetCrossIndex() { CROSS_INDEX = { htmlIds: new Set(), htmlClasses: new Set(), cssClasses: new Set(), cssIds: new Set(), jsGetIds: new Set(), jsQuerySel: new Set(), jsonKeys: new Set(), htmlSrcs: new Set(), jsFuncs: new Set(), jsCalls: new Set(), cssVars: new Set(), jsVars: new Set(), svgIds: new Set(), wgslFuncs: new Set() }; }
function updateCrossIndex(kode, bahasa) {
  if (bahasa === 'html' || bahasa === 'svg') {
    [...kode.matchAll(/id="([^"]+)"/g)].forEach(m => CROSS_INDEX.htmlIds.add(m[1]));
    if (bahasa === 'svg') [...kode.matchAll(/id="([^"]+)"/g)].forEach(m => CROSS_INDEX.svgIds.add(m[1]));
    [...kode.matchAll(/class="([^"]+)"/g)].forEach(m => m[1].split(/\s+/).forEach(c => CROSS_INDEX.htmlClasses.add(c)));
    [...kode.matchAll(/(?:src|href)="([^"]+)"/g)].forEach(m => CROSS_INDEX.htmlSrcs.add(m[1]));
  }
  if (bahasa === 'css') {
    [...kode.matchAll(/\.([a-zA-Z0-9_-]+)/g)].forEach(m => CROSS_INDEX.cssClasses.add(m[1]));
    [...kode.matchAll(/#([a-zA-Z0-9_-]+)/g)].forEach(m => CROSS_INDEX.cssIds.add(m[1]));
    [...kode.matchAll(/--([a-zA-Z0-9_-]+)\s*:/g)].forEach(m => CROSS_INDEX.cssVars.add(m[1]));
  }
  if (bahasa === 'javascript' || bahasa === 'typescript' || bahasa === 'webgpu') {
    [...kode.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].forEach(m => CROSS_INDEX.jsGetIds.add(m[1]));
    [...kode.matchAll(/querySelector\(['"]([.#][^'"]+)['"]\)/g)].forEach(m => CROSS_INDEX.jsQuerySel.add(m[1]));
    [...kode.matchAll(/function\s+(\w+)/g)].forEach(m => CROSS_INDEX.jsFuncs.add(m[1]));
    [...kode.matchAll(/(\w+)\s*\(/g)].forEach(m => CROSS_INDEX.jsCalls.add(m[1]));
    [...kode.matchAll(/(?:const|let|var)\s+(\w+)/g)].forEach(m => CROSS_INDEX.jsVars.add(m[1]));
  }
  if (bahasa === 'json') { try { Object.keys(JSON.parse(kode)).forEach(k => CROSS_INDEX.jsonKeys.add(k)); } catch {} }
  if (bahasa === 'wgsl') { [...kode.matchAll(/fn\s+(\w+)/g)].forEach(m => CROSS_INDEX.wgslFuncs.add(m[1])); }
}
function cekCrossFile() {
  const hasil = [];
  const push = (mesin, level, pesan, file = 'cross-file', fix = null) => hasil.push({ mesin, level, pesan, line: 1, file, fix });
  for (let id of CROSS_INDEX.jsGetIds) { if (CROSS_INDEX.htmlIds.size > 0 && !CROSS_INDEX.htmlIds.has(id)) push('10. Cross-File (HTML-JS)', 'error', `getElementById('${id}') tapi id '${id}' gak ada di HTML manapun`, 'cross-file', `FIX: Tambah id="${id}" di HTML, atau ganti getElementById('${id}') jadi id yang ada.`); }
  for (let s of CROSS_INDEX.jsQuerySel) {
    const nama = s.slice(1);
    if (s.startsWith('.') && CROSS_INDEX.htmlClasses.size > 0 && !CROSS_INDEX.htmlClasses.has(nama)) push('10. Cross-File (JS-HTML)', 'error', `querySelector('${s}') tapi class '${nama}' gak ada di HTML`, 'cross-file', `FIX: Samakan nama class di HTML dengan querySelector('${s}').`);
    if (s.startsWith('#') && CROSS_INDEX.htmlIds.size > 0 && !CROSS_INDEX.htmlIds.has(nama)) push('10. Cross-File (JS-HTML)', 'error', `querySelector('${s}') tapi id '${nama}' gak ada di HTML`, 'cross-file', `FIX: Tambah id="${nama}" di HTML.`);
  }
  for (let cls of CROSS_INDEX.cssClasses) { if (CROSS_INDEX.htmlClasses.size > 0 && !CROSS_INDEX.htmlClasses.has(cls)) push('10. Cross-File (CSS-HTML)', 'warning', `Class .${cls} di CSS gak kepake di HTML manapun`, 'cross-file', `FIX: Hapus .${cls} di CSS, atau pakai class="${cls}" di HTML.`); }
  for (let id of CROSS_INDEX.cssIds) { if (CROSS_INDEX.htmlIds.size > 0 && !CROSS_INDEX.htmlIds.has(id)) push('10. Cross-File (CSS-HTML)', 'warning', `#${id} di CSS gak ada di HTML`, 'cross-file', `FIX: Hapus #${id} di CSS atau tambah id="${id}" di HTML.`); }
  return hasil;
}
function kelompokkanError(list) {
  const map = {};
  (list || []).forEach(e => {
    const kunci = (e.mesin || 'Mesin') + ' :: ' + e.pesan.split(' ').slice(0, 6).join(' ');
    if (!map[kunci]) map[kunci] = { jenis: e.mesin, contoh: e.pesan, level: e.level, total: 0, items: [], fix: e.fix || null };
    map[kunci].total++; map[kunci].items.push(e);
  });
  return Object.values(map).sort((a, b) => (b.level === 'error') - (a.level === 'error') || b.total - a.total);
}

// ===== 14 MESIN =====
async function cekLapis2(kode, bahasa, namaFile = '') {
  const hasil = [];
  const lang = (bahasa || 'javascript').toLowerCase();
  const push = (mesin, level, pesan, line = 1, fix = null) => hasil.push({ mesin, level, pesan, line, file: namaFile || '-', fix });
  const { acorn, walk, ts } = await getLibs();
  if (['javascript', 'js', 'typescript', 'ts', 'webgpu'].includes(lang)) {
    let ast = null;
    if (acorn && lang !== 'webgpu') {
      try { ast = acorn.parse(kode, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowReturnOutsideFunction: true }); }
      catch (e) { push('1. Acorn', 'error', `Syntax Error: ${e.message}`, e.loc?.line || 1, `FIX: Perbaiki baris ${e.loc?.line || 1}.`); return hasil; }
    }
    if (ast && walk) {
      const fungsiMap = new Map(); const varMap = new Map(); const identifierCount = new Map();
      walk.simple(ast, {
        FunctionDeclaration(n) { if (n.id?.name) { if (fungsiMap.has(n.id.name)) push('14. Duplicate (AST)', 'warning', `Fungsi ${n.id.name} duplikat`, n.loc.start.line, `FIX: Hapus salah satu fungsi ${n.id.name}.`); else fungsiMap.set(n.id.name, n); } },
        VariableDeclarator(n) { if (n.id?.name) varMap.set(n.id.name, n); },
        Identifier(n) { identifierCount.set(n.name, (identifierCount.get(n.name) || 0) + 1); },
        CallExpression(n) { if (n.callee?.name === 'fetch' && !kode.includes('await') && !kode.includes('.then')) push('9. Kecepatan (AST)', 'warning', `fetch() tanpa await / .then`, n.loc.start.line, 'FIX: const res = await fetch(...);'); },
        BlockStatement(n) { for (let i = 0; i < n.body.length - 1; i++) { if (n.body[i].type === 'ReturnStatement') push('7. Dead Code (AST)', 'warning', `Kode setelah return di line ${n.body[i].loc.start.line} tidak akan jalan`, n.body[i + 1].loc.start.line, 'FIX: Pindahkan kode setelah return ke sebelum return.'); } }
      });
      for (let [nama, node] of varMap) { if ((identifierCount.get(nama) || 0) <= 1) push('7. Unused Var (AST)', 'warning', `Variabel ${nama} dibuat tapi gak kepake`, node.loc.start.line, `FIX: Hapus let ${nama} atau pakai ${nama}.`); }
      walk.simple(ast, { CallExpression(n) { if (n.callee?.name === 'eval') push('8. Keamanan+Taint (AST)', 'error', `Jangan pakai eval(), bahaya injection`, n.loc.start.line, 'FIX: Hapus eval(), ganti JSON.parse.'); if (n.callee?.property?.name === 'innerHTML') push('8. Keamanan+Taint (AST)', 'warning', `innerHTML rawan XSS, pakai textContent`, n.loc.start.line, 'FIX: Ganti .innerHTML jadi .textContent.'); } });
    }
    if (['javascript', 'js'].includes(lang)) {
      try {
        const { Linter } = await import('eslint');
        const linter = new Linter();
        const msgs = linter.verify(kode, { rules: { 'no-unused-vars': 'warn', 'no-undef': 'error', 'eqeqeq': 'warn', 'no-eval': 'error', 'complexity': ['warn', 10], 'max-lines-per-function': ['warn', 50], 'no-duplicate-case': 'error', 'no-self-compare': 'error', 'no-fallthrough': 'error', 'no-unreachable': 'error' } });
        msgs.forEach(m => push('5. ESLint + SonarJS', m.severity === 2 ? 'error' : 'warning', m.message, m.line, `FIX: ${m.message} - perbaiki baris ${m.line}.`));
      } catch {}
    }
    if (['typescript', 'ts'].includes(lang) && ts) {
      try {
        const sf = ts.createSourceFile('temp.ts', kode, ts.ScriptTarget.Latest, true);
        sf.parseDiagnostics.forEach(d => push('4. TypeScript Strict', 'error', ts.flattenDiagnosticMessageText(d.messageText, ' '), 1, 'FIX: Perbaiki tipe / sintaks.'));
        kode.split('\n').forEach((ln, idx) => {
          if (ln.includes(': any') || ln.includes('as any')) push('4. TypeScript Strict', 'error', `Pakai : any / as any di baris ${idx + 1}, tipe hilang`, idx + 1, 'FIX: Ganti : any jadi tipe asli, misal string / number / object.');
          if (/[a-zA-Z0-9_\)\]]!\./.test(ln) || /[a-zA-Z0-9_\)\]]!\(/.test(ln)) push('4. TypeScript Strict', 'warning', `Pakai ! non-null di baris ${idx + 1}, bisa crash kalau null`, idx + 1, 'FIX: Ganti ! jadi if (data) ...');
          if (ln.includes('?.') && !ln.includes('??') && !ln.includes('if')) push('4. TypeScript Strict', 'warning', `Pakai ?. di baris ${idx + 1} tanpa fallback, hasil bisa undefined`, idx + 1, 'FIX: Tambah ?? fallback, misal data?.nama ?? "-".');
          if (/(\w+)\[\d+\]/.test(ln) && !ln.includes('?.') && !ln.includes('length')) push('4. TypeScript Strict', 'warning', `Akses array [i] di baris ${idx + 1} tanpa cek, bisa undefined (noUncheckedIndexedAccess)`, idx + 1, 'FIX: Cek if (arr[i]) sebelum dipakai.');
        });
        [...kode.matchAll(/from\s+['"](\.[^'"]+)['"]/g)].forEach(m => { if (m[1].split('/').length > 4) push('14. Cek Akses File (TS)', 'warning', `Import ${m[1]} keluar terlalu jauh, rawan salah path`, 1, 'FIX: Cek path import.'); });
      } catch {}
    }
    if (lang === 'webgpu' && !kode.includes('navigator.gpu') && !kode.includes('requestAdapter')) push('10. Cross-File (WebGPU)', 'warning', `Kode WebGPU tapi gak ada navigator.gpu / requestAdapter`, 1, 'FIX: Tambah const adapter = await navigator.gpu.requestAdapter();');
  }
  if (lang === 'html' || lang === 'svg') {
    try { const { HTMLHint } = await import('htmlhint'); const msgs = HTMLHint.verify(kode, { 'tagname-lowercase': true, 'attr-lowercase': true, 'tag-pair': true, 'id-unique': true, 'attr-value-double-quotes': true }); msgs.forEach(m => push(lang === 'svg' ? '13. SVG (HTMLHint)' : '3. HTMLHint', m.type, m.message, m.line, `FIX: Perbaiki tag/atribut di baris ${m.line}.`)); } catch {}
    const open = (kode.match(/<([a-z0-9]+)(?![^>]*\/>)/gi) || []).length;
    const close = (kode.match(/<\/[a-z0-9]+>/gi) || []).length;
    if (open !== close) push(lang === 'svg' ? '13. SVG' : '3. HTMLHint', 'warning', `Tag buka ${open} tapi tag tutup ${close}`, 1, 'FIX: Cek tag yang gak ketutup.');
    if (lang === 'svg' && !kode.includes('viewBox') && !kode.includes('width')) push('13. SVG', 'warning', `SVG tanpa viewBox / width`, 1, 'FIX: Tambah viewBox="0 0 100 100" di <svg>.');
    if (lang === 'svg' && kode.includes('<path') && !kode.includes(' d=')) push('13. SVG', 'error', `<path> tanpa atribut d=`, 1, 'FIX: Tambah d="M10 10 L90 90" di <path>.');
  }
  if (lang === 'css') {
    try { const stylelint = (await import('stylelint')).default; const res = await stylelint.lint({ code: kode, config: { rules: { 'block-no-empty': true, 'no-duplicate-selectors': true, 'no-duplicate-properties': true } } }); res.results[0]?.warnings.forEach(w => push('2. Stylelint', w.severity, w.text, w.line, `FIX: Perbaiki CSS baris ${w.line}.`)); } catch {}
  }
  if (lang === 'json') {
    try { JSON.parse(kode); } catch (e) { push('13. JSON Parser', 'error', e.message, 1, 'FIX: Cek koma/kurung, string harus pakai petik ganda.'); }
    const keys = [...kode.matchAll(/"([^"]+)"\s*:/g)].map(m => m[1]); const seenKeys = new Set();
    keys.forEach(k => { if (seenKeys.has(k)) push('13. JSON', 'warning', `Key "${k}" duplikat di JSON`, 1, `FIX: Hapus salah satu key "${k}".`); seenKeys.add(k); });
  }
  if (lang === 'wgsl') {
    if (!kode.includes('@vertex') && !kode.includes('@fragment') && !kode.includes('@compute')) push('13. WGSL', 'warning', `WGSL tanpa @vertex / @fragment / @compute`, 1, 'FIX: Tambah @vertex atau @fragment.');
    if (!kode.includes('fn ')) push('13. WGSL', 'error', `WGSL tanpa fn`, 1, 'FIX: Tambah fn main(...)');
    const openB = (kode.match(/\{/g) || []).length; const closeB = (kode.match(/\}/g) || []).length;
    if (openB !== closeB) push('13. WGSL', 'error', `Kurung { } WGSL gak seimbang: buka ${openB} tutup ${closeB}`, 1, 'FIX: Samakan jumlah { dan }.');
  }
  if (lang === 'wasm') {
    if (!kode.includes('(module')) push('13. WASM', 'error', `WAT tanpa (module`, 1, 'FIX: Bungkus dengan (module ... )');
    if (kode.includes('(func') && !kode.includes('(export')) push('13. WASM', 'warning', `WASM func tanpa export, gak bisa dipanggil dari JS`, 1, 'FIX: Tambah (export "nama" (func $nama))');
    const openP = (kode.match(/\(/g) || []).length; const closeP = (kode.match(/\)/g) || []).length;
    if (openP !== closeP) push('13. WASM', 'error', `Kurung ( ) WASM gak seimbang`, 1, 'FIX: Cek kurung yang gak ketutup.');
  }
  const seen = new Set();
  return hasil.filter(h => { const k = h.mesin + h.pesan + h.line; if (seen.has(k)) return false; seen.add(k); return true; });
}
function cekTambahan(kode, bahasa) {
  const hasil = [];
  const push = (mesin, level, pesan, line = 1, fix = null) => hasil.push({ mesin, level, pesan, line, file: '-', fix });
  const lines = kode.split('\n');
  lines.forEach((line, idx) => {
    const n = idx + 1;
    if (bahasa === 'html' && line.includes('<div') && !line.includes('class') && !line.includes('id')) push('7. Linter Dalam (HTML)', 'info', `div tanpa class/id di baris ${n}`, n, 'FIX: Tambah class="..." di div ini.');
    if (bahasa === 'css' && line.includes('!important')) push('7. Linter Dalam (CSS)', 'warning', `!important di baris ${n}`, n, 'FIX: Hapus !important, pakai selector yang lebih spesifik.');
    if ((bahasa === 'javascript' || bahasa === 'typescript') && line.includes('var ')) push('7. Linter Dalam (JS/TS)', 'warning', `Pakai var di baris ${n}, ganti let/const`, n, 'FIX: Ganti var jadi const / let.');
    if (bahasa === 'json' && line.includes("'")) push('7. Linter Dalam (JSON)', 'error', `JSON pakai petik satu di baris ${n}`, n, 'FIX: Ganti \' jadi " di JSON.');
    if (bahasa === 'svg' && line.includes('<text') && !line.includes('font-size')) push('7. Linter Dalam (SVG)', 'info', `<text> tanpa font-size di baris ${n}`, n, 'FIX: Tambah font-size="16" di <text>.');
    if (bahasa === 'wgsl' && line.includes('var<') && !line.includes(';')) push('7. Linter Dalam (WGSL)', 'error', `WGSL var tanpa ; di baris ${n}`, n, 'FIX: Tambah ; di akhir baris.');
  });
  if (kode.includes('document.write(')) push('8. Keamanan+Taint', 'warning', `document.write rawan XSS`, 1, 'FIX: Ganti document.write jadi textContent.');
  const sizeKB = Buffer.byteLength(kode, 'utf8') / 1024;
  if (sizeKB > 100) push('9. Kecepatan (Size)', 'warning', `File ${bahasa} ${sizeKB.toFixed(1)} KB, kegedean`, 1, 'FIX: Pecah file atau minify, target < 100 KB.');
  if (bahasa === 'html' && kode.includes('<svg') && !kode.includes('</svg>')) push('10. Cross-File (HTML-SVG)', 'error', `SVG di dalam HTML gak ketutup`, 1, 'FIX: Tutup dengan </svg>');
  if ((bahasa === 'javascript') && kode.includes('WebAssembly') && !kode.includes('instantiate')) push('10. Cross-File (JS-WASM)', 'warning', `JS manggil WebAssembly tapi gak ada instantiate`, 1, 'FIX: Tambah await WebAssembly.instantiate(bytes, {})');
  return hasil;
}
function cekTaint(kode, bahasa) {
  const hasil = [];
  const push = (mesin, level, pesan, line = 1, fix = null) => hasil.push({ mesin, level, pesan, line, file: '-', fix });
  if (!['javascript', 'js', 'typescript', 'ts'].includes(bahasa)) return hasil;
  const lines = kode.split('\n');
  const taintedVars = new Set();
  lines.forEach((line, idx) => {
    if (/\.value|prompt\(|location\.search|localStorage|fetch\(/.test(line)) { const m = line.match(/(?:const|let|var)\s+(\w+)\s*=/); if (m) taintedVars.add(m[1]); }
    for (let v of taintedVars) {
      if (line.includes(v) && line.includes('innerHTML')) push('8. Keamanan+Taint (Taint - XSS)', 'error', `Variabel '${v}' dari input user langsung masuk ke innerHTML tanpa dibersihin. Bisa XSS.`, idx + 1, `FIX: Ganti .innerHTML = ${v} jadi .textContent = ${v};`);
      if (line.includes(v) && line.includes('eval(')) push('8. Keamanan+Taint (Taint - Injection)', 'error', `Variabel '${v}' dari user masuk ke eval(). Bisa injection.`, idx + 1, `FIX: Hapus eval(${v}), ganti fungsi biasa.`);
      const prop = line.match(/(?:const|let|var)\s+(\w+)\s*=\s*.*\b(\w+)\b/);
      if (prop && taintedVars.has(prop[2]) && !taintedVars.has(prop[1])) taintedVars.add(prop[1]);
    }
  });
  return hasil;
}
async function cekLapis56(kode, bahasa) {
  const hasil = [];
  if (!['javascript', 'js'].includes(bahasa)) return hasil;
  let ivm = null;
  try { ivm = await import('isolated-vm'); } catch { return [{ mesin: '6. isolated-vm', level: 'info', pesan: 'isolated-vm belum terinstall di Render. Jalankan npm install isolated-vm', line: 1, file: '-', fix: null }]; }
  const push = (mesin, level, pesan, line = 1, fix = null) => hasil.push({ mesin, level, pesan, line, file: '-', fix });
  try {
    const isolate = new ivm.Isolate({ memoryLimit: 64 });
    const context = await isolate.createContext();
    const jail = context.global;
    await jail.set('global', jail.derefInto());
    await context.eval(`global.document = { getElementById: (id) => ({ innerHTML: '', textContent: '', value: 'test', addEventListener:()=>{} }), querySelector: ()=>({}), createElement: ()=>({}) }; global.window = global; global.__logs = []; global.__results = {};`, { timeout: 1000 });
    try { await context.eval(kode, { timeout: 3000 }); push('6. isolated-vm (Simulasi L5)', 'info', `Kode berhasil dijalanin di sandbox tanpa error runtime.`, 1, null); }
    catch (e) { if (e.message.includes('timed out')) push('6. isolated-vm (Simulasi L5)', 'error', `Kode kamu hang / infinite loop, dibunuh paksa setelah 3 detik.`, 1, 'FIX: Cek while/for, pastikan ada kondisi berhenti.'); else push('6. isolated-vm (Simulasi L5)', 'error', `Runtime Error pas dijalanin: ${e.message}`, 1, 'FIX: Perbaiki runtime error sesuai pesan di atas.'); return hasil; }
    const fnNames = [...kode.matchAll(/function\s+(\w+)\s*\(/g)].map(m => m[1]);
    for (let fn of fnNames.slice(0, 3)) {
      try { await context.eval(`try { global.__results['${fn}'] = String(${fn}(2,3)); } catch(e){ global.__results['${fn}'] = 'ERROR:' + e.message }`, { timeout: 1000 }); const res = await context.eval(`global.__results['${fn}']`, { timeout: 500 }); if (String(res).startsWith('ERROR:')) push('6. isolated-vm (Tes L6)', 'warning', `Fungsi ${fn}(2,3) error pas dites: ${String(res).replace('ERROR:', '')}`, 1, `FIX: Perbaiki fungsi ${fn} biar bisa nerima (2,3).`); else push('6. isolated-vm (Tes L6)', 'info', `Fungsi ${fn}(2,3) dites, hasilnya: ${res}`, 1, null); } catch {}
    }
    isolate.dispose();
  } catch (e) { push('6. isolated-vm', 'warning', `Simulasi gagal: ${e.message}`, 1, null); }
  return hasil;
}

// ===== ENDPOINTS =====
app.get('/ping', (req, res) => res.json({ ok: true, waktu: Date.now() }));
app.get('/api/health', (req, res) => {
  const mem = process.memoryUsage();
  res.json({ ok: true, patokan: ['html', 'css', 'javascript', 'typescript', 'json', 'svg', 'wasm', 'webgpu+wgsl'], ramMB: Math.round(mem.heapUsed / 1024 / 1024), ramTotalMB: Math.round(mem.rss / 1024 / 1024), mesin: '14 mesin + Level 3 + AI (GPT + Nemotron) - TS Strict + ESLint SonarJS' });
});
app.post('/api/cek-bus', async (req, res) => {
  const { kode, bahasa } = req.body;
  if (!kode) return res.json({ error: 'Kode kosong' });
  const b = deteksiBahasa(kode);
  const hasil = cekTambahan(kode, b);
  res.json({ bahasa: b, mesinTambahan: hasil, totalMesinTambahan: hasil.length, kelompok: kelompokkanError(hasil) });
});
app.post('/api/cek-file', async (req, res) => {
  const { kode, bahasa, namaFile, useAI, mode } = req.body;
  if (!kode) return res.json({ error: 'Kode kosong' });
  const b = deteksiBahasa(kode);
  updateCrossIndex(kode, b);
  const lapis2 = await cekLapis2(kode, b, namaFile);
  const lapis4 = cekTaint(kode, b);
  const cross = cekCrossFile();
  const lapis56 = await cekLapis56(kode, b);
  const tambahan = cekTambahan(kode, b);
  const mesin = [...lapis2, ...lapis4, ...cross, ...lapis56, ...tambahan];
  const kelompok = kelompokkanError(mesin);
  const modeFinal = (mode === 'gpt' ? 'gpt' : 'nemotron');
  let ai = { saran: '[Tanpa AI] - Cuma pakai 14 mesin + Level 3.', aiYangJawab: 'Tanpa AI', model: '-', limit: null, sukses: true };
  if (useAI !== false) {
    if (modeFinal === 'gpt') {
      const fokus3 = kelompok.slice(0, 3);
      const potongan = fokus3.map((k, i) => { const line = (k.items && k.items[0] && k.items[0].line) || 1; return `--- POTONGAN UNTUK KELOMPOK ${i + 1} (line ${line}, 15 baris atas-bawah) ---\n` + potongan15Baris(kode, line); }).join('\n\n');
      const systemGPT = `Kamu M@vix senior dev. Bahasa: ${b}. Tugasmu: perbaiki 3 kelompok error mesin paling parah ini sampai tuntas, MAKSIMAL. Jangan bahas error di luar 3 kelompok ini. Jangan ulangi error mesin dengan kata-kata sendiri, langsung kasih perbaikan. Bahasa Indonesia santai. Format WAJIB per kelompok:\n[ERROR] singkat + line\n[AKAR MASALAH] kenapa bisa error\n[KODE JADI] kode lengkap copy-paste langsung jalan, bukan potongan\n[CARA 1] paling gampang\n[CARA 2] paling aman / rapi\n[CARA 3] anti-error pakai try-catch / cek data kosong\n[EFEK + CEGAH] efek ke fungsi lain + cara biar tidak terulang lagi` + ATURAN_KODE_JADI;
      ai = await panggilAI(systemGPT, `FOKUS 3 KELOMPOK:\n${ringkasanFokus(fokus3)}\n\nPOTONGAN KODE (15 baris atas-bawah tiap error):\n${potongan}\n\nKODE UTUH 1 FILE (${namaFile || 'tanpa-nama'}):\n${kode}`, PROVIDER_GPT);
    } else {
      const systemNemo = `Kamu M@vix senior dev teliti. Bahasa: ${b}. Tugasmu: baca 1 file utuh dari atas sampai bawah. 1) Perbaiki SEMUA kelompok error mesin, jangan cuma 3. 2) Cari bug tersembunyi / bug logika yang mesin tidak bisa temuin: fungsi jalan tapi hasil salah, if salah logika, variabel ketimpa, urutan jalan salah. 3) Cek alur file: fungsi A panggil B nyambung atau tidak, ada fungsi tidak kepanggil, ada tombol tidak ada fungsinya. 4) Cek keamanan: eval, innerHTML pakai data user, password / API key kebuka. 5) Cek performa: loop berat, querySelector di dalam loop, kode duplikat. Jangan ulangi error mesin, langsung kasih perbaikan + kode jadi. Bahasa Indonesia santai. Format: [BUG TERSEMBUNYI] lalu [PERBAIKAN PER KELOMPOK] lalu [KEAMANAN] lalu [PERFORMA].` + ATURAN_KODE_JADI;
      ai = await panggilAI(systemNemo, `SEMUA KELOMPOK ERROR MESIN:\n${ringkasanFokus(kelompok)}\n\nKODE UTUH 1 FILE (${namaFile || 'tanpa-nama'}):\n${kode}`, PROVIDER_NEMOTRON);
    }
  }
  res.json({ bahasa: b, lapis2: mesin, mesin, kelompok, totalMesin: mesin.length, skor: mesin.filter(h => h.level === 'error').length === 0 ? 90 : 60, saranAI: ai.saran, ringkasan: kelompok.map(k => `[${k.level}] ${k.jenis} x${k.total} - ${k.contoh}`).join('\n') || '✅ Bersih, 0 error mesin.', lapis3: { saran: ai.saran, skor: mesin.filter(h => h.level === 'error').length === 0 ? 90 : 60, aiYangJawab: ai.aiYangJawab, model: ai.model, limit: ai.limit, suksesAI: ai.sukses }, aiYangJawab: ai.aiYangJawab, model: ai.model, limit: ai.limit });
});
async function handlerCekProject(req, res) {
  const { files } = req.body;
  if (!files || !files.length) return res.json({ error: 'Tidak ada file' });
  resetCrossIndex();
  let semua = [];
  for (let f of files) { const b = deteksiBahasa(f.kode || ''); updateCrossIndex(f.kode || '', b); }
  for (let f of files) {
    const b = deteksiBahasa(f.kode || '');
    const m2 = await cekLapis2(f.kode || '', b, f.nama);
    const m4 = cekTaint(f.kode || '', b);
    const mTambahan = cekTambahan(f.kode || '', b);
    mTambahan.forEach(x => { if (!x.file || x.file === '-') x.file = f.nama || '-'; });
    m4.forEach(x => { if (!x.file || x.file === '-') x.file = f.nama || '-'; });
    semua.push(...m2, ...m4, ...mTambahan);
  }
  semua.push(...cekCrossFile());
  semua.push(...cekLevel3(files));
  const kelompok = kelompokkanError(semua);
  const ringkasan = kelompok.map(k => `[${k.level}] ${k.jenis} x${k.total} - ${k.contoh} (file: ${k.items?.[0]?.file || '-'})`).join('\n') || '✅ Bersih, 0 error mesin.';
  res.json({ mesin: semua, lapis2: semua, kelompok, totalMesin: semua.length, bahasa: 'project', ringkasan, files: files.map(f => f.nama) });
}
app.post('/api/cek-project', handlerCekProject);
app.post('/api/cek-folder', handlerCekProject);
app.post('/api/jelaskan', async (req, res) => {
  const { errorItem, kode, bahasa } = req.body;
  const line = errorItem?.line || 1;
  const pesan = `SATU ERROR: ${JSON.stringify(errorItem)} Bahasa: ${bahasa}\n\nPOTONGAN 15 BARIS:\n${potongan15Baris(kode || '', line)}`;
  const ai = await panggilAI(`Kamu profesor programming yang sabar, mengajar siswa pemula. Jelaskan SATU error ini dari dasar, singkat tapi jelas. Kasih kode jadi.`, pesan, PROVIDER_NEMOTRON);
  res.json({ penjelasan: ai.saran, aiYangJawab: ai.aiYangJawab, model: ai.model, limit: ai.limit });
});
// /api/perbaiki lama dimatikan, tombol Perbaiki sekarang ambil dari saran AI yang sudah ada, tanpa panggil AI lagi
app.post('/api/perbaiki', async (req, res) => {
  return res.json({ error: 'Tombol Perbaiki sekarang ambil dari saran AI yang sudah ada, tanpa panggil AI lagi.' });
});
app.post('/api/cek', async (req, res) => {
  const { kode } = req.body;
  if (!kode) return res.json({ error: 'Kode kosong' });
  const bahasa = deteksiBahasa(kode);
  updateCrossIndex(kode, bahasa);
  const lapis2 = await cekLapis2(kode, bahasa);
  const lapis4 = cekTaint(kode, bahasa);
  const cross = cekCrossFile();
  const lapis56 = await cekLapis56(kode, bahasa);
  const tambahan = cekTambahan(kode, bahasa);
  const semuaLapis = [...lapis2, ...lapis4, ...cross, ...lapis56, ...tambahan];
  const kelompok = kelompokkanError(semuaLapis);
  const ai = await panggilAI(`Kamu M@vix, senior dev. Bahasa: ${bahasa}. Fokus ke semua kelompok error mesin.` + ATURAN_KODE_JADI, ringkasanFokus(kelompok) + '\n\nKODE UTUH:\n' + kode, PROVIDER_NEMOTRON);
  res.json({ bahasa, lapis2: semuaLapis, lapis3: { saran: ai.saran, skor: semuaLapis.filter(h => h.level === 'error').length === 0 ? 90 : 60, aiYangJawab: ai.aiYangJawab, model: ai.model, limit: ai.limit, suksesAI: ai.sukses }, totalMesin: semuaLapis.length, crossIndex: { htmlIds: [...CROSS_INDEX.htmlIds], cssClasses: [...CROSS_INDEX.cssClasses] } });
});
app.post('/api/reset-index', (req, res) => { resetCrossIndex(); res.json({ ok: true }); });
app.post('/api/chat', async (req, res) => {
  const { pesan } = req.body;
  const hasil = await panggilAI('Kamu M@vix, asisten coding. Bahasa Indonesia santai.', pesan, PROVIDER_NEMOTRON);
  res.json({ reply: hasil.saran, aiYangJawab: hasil.aiYangJawab, model: hasil.model, limit: hasil.limit });
});
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('M@vix jalan di ' + PORT));
