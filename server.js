// ===== M@VIX SERVER - FINAL: 1 RENDER, 1 ORANG, LEVEL 1-6 =====
const express = require('express');
const cors = require('cors');
const path = require('path');
require('dotenv').config();

const app = express();
app.use(cors());
app.use(express.json({ limit: '1mb' }));
app.use(express.static(path.join(__dirname, 'public')));

const GROQ_KEY = process.env.GROQ_API_KEY;
const MODEL = 'llama-3.3-70b-versatile';

// ---------- LAPIS 1: DETEKSI - URUTAN DIBENERIN ----------
function deteksiBahasa(kode) {
  const k = kode.trim().toLowerCase();
  if (k.startsWith('<') || k.includes('<!doctype') || k.includes('<html')) return 'html';
  // JSON dulu sebelum CSS/TS, biar gak ketuker
  if (k.startsWith('{') || k.startsWith('[')) {
    try { JSON.parse(kode); return 'json'; } catch {}
  }
  if (k.includes('interface ') || k.includes(': string') || k.includes(': number') || k.includes(': boolean') || k.includes('type ') && k.includes(' = {')) return 'typescript';
  if (k.includes('def ') && k.includes(':') && (k.includes('print(') || k.includes('import '))) return 'python';
  if (k.includes('local ') && k.includes('end') && !k.includes('{')) return 'lua';
  if (k.includes('select ') && k.includes('from ')) return 'sql';
  // CSS terakhir, biar TS gak ketuker CSS
  if (k.includes('{') && k.includes(':') && k.includes(';') && !k.includes('function') && !k.includes('const ') && !k.includes('let ')) return 'css';
  return 'javascript';
}

// ---------- CROSS-FILE INDEX (LEVEL 3) ----------
// Simpan index di memory, karena 1 orang aja, gak perlu DB berat
let CROSS_INDEX = { htmlIds: new Set(), htmlClasses: new Set(), cssClasses: new Set(), jsGetIds: new Set(), jsonKeys: new Set() };

function updateCrossIndex(kode, bahasa) {
  if (bahasa === 'html') {
    [...kode.matchAll(/id="([^"]+)"/g)].forEach(m => CROSS_INDEX.htmlIds.add(m[1]));
    [...kode.matchAll(/class="([^"]+)"/g)].forEach(m => m[1].split(/\s+/).forEach(c => CROSS_INDEX.htmlClasses.add(c)));
  }
  if (bahasa === 'css') {
    [...kode.matchAll(/\.([a-zA-Z0-9_-]+)/g)].forEach(m => CROSS_INDEX.cssClasses.add(m[1]));
  }
  if (bahasa === 'javascript' || bahasa === 'typescript') {
    [...kode.matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].forEach(m => CROSS_INDEX.jsGetIds.add(m[1]));
  }
  if (bahasa === 'json') {
    try { Object.keys(JSON.parse(kode)).forEach(k => CROSS_INDEX.jsonKeys.add(k)); } catch {}
  }
}

function cekCrossFile() {
  const hasil = [];
  // JS manggil id yang gak ada di HTML
  for (let id of CROSS_INDEX.jsGetIds) {
    if (CROSS_INDEX.htmlIds.size > 0 && !CROSS_INDEX.htmlIds.has(id)) {
      hasil.push({ mesin: 'Cross-File Index (HTML-JS)', level: 'error', pesan: `getElementById('${id}') tapi id '${id}' gak ada di HTML manapun`, line: 1 });
    }
  }
  // CSS class gak kepake di HTML
  for (let cls of CROSS_INDEX.cssClasses) {
    if (CROSS_INDEX.htmlClasses.size > 0 && !CROSS_INDEX.htmlClasses.has(cls)) {
      hasil.push({ mesin: 'Cross-File Index (CSS-HTML)', level: 'warning', pesan: `Class .${cls} di CSS gak kepake di HTML manapun`, line: 1 });
    }
  }
  // JS manggil key JSON yang gak ada
  for (let key of CROSS_INDEX.jsonKeys) {
    // dicek di lapis 4 aja, biar gak dobel
  }
  return hasil;
}

// ---------- LAPIS 2: REAL + AST - LAZY LOAD ----------
async function cekLapis2(kode, bahasa) {
  const hasil = [];
  const lang = (bahasa || 'javascript').toLowerCase();
  const push = (mesin, level, pesan, line = 1) => hasil.push({ mesin, level, pesan, line });
  const load = async (nama) => { try { const m = await import(nama); return m.default || m; } catch { return null; } };

  if (['javascript','js','typescript','ts'].includes(lang)) {
    const acorn = await load('acorn');
    const walk = await load('acorn-walk');
    let ast = null;
    if (acorn) {
      try { ast = acorn.parse(kode, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowReturnOutsideFunction: true }); }
      catch (e) { push('Parser (Acorn - Asli)', 'error', `Syntax Error: ${e.message}`, e.loc?.line || 1); return hasil; }
    }
    if (ast && walk) {
      const fungsiMap = new Map();
      const varMap = new Map();
      const identifierCount = new Map();
      walk.simple(ast, {
        FunctionDeclaration(n) {
          if (n.id?.name) {
            if (fungsiMap.has(n.id.name)) push('Duplicate Checker (AST)', 'warning', `Fungsi ${n.id.name} duplikat`, n.loc.start.line);
            else fungsiMap.set(n.id.name, n);
          }
        },
        VariableDeclarator(n) { if (n.id?.name) varMap.set(n.id.name, n); },
        Identifier(n) { identifierCount.set(n.name, (identifierCount.get(n.name) || 0) + 1); },
        CallExpression(n) {
          if (n.callee?.name === 'fetch') {
            if (!kode.includes('await') && !kode.includes('.then')) push('Promise Checker (AST)', 'warning', `fetch() tanpa await / .then, hasilnya Promise bukan data`, n.loc.start.line);
          }
        },
        BlockStatement(n) {
          for (let i = 0; i < n.body.length - 1; i++) {
            if (n.body[i].type === 'ReturnStatement') push('Dead Code (AST)', 'warning', `Kode setelah return di line ${n.body[i].loc.start.line} tidak akan jalan`, n.body[i+1].loc.start.line);
          }
        }
      });
      for (let [nama, node] of varMap) {
        if ((identifierCount.get(nama) || 0) <= 1) push('Unused Var (AST)', 'warning', `Variabel ${nama} dibuat tapi gak kepake`, node.loc.start.line);
      }
      walk.simple(ast, {
        CallExpression(n) {
          if (n.callee?.name === 'eval') push('Security Checker (AST)', 'error', `Jangan pakai eval(), bahaya injection`, n.loc.start.line);
          if (n.callee?.property?.name === 'innerHTML') push('Security Checker (AST)', 'warning', `innerHTML rawan XSS, pakai textContent`, n.loc.start.line);
        }
      });
    }
    if (['javascript','js'].includes(lang)) {
      try {
        const { Linter } = await import('eslint');
        const linter = new Linter();
        const msgs = linter.verify(kode, { rules: { 'no-unused-vars': 'warn', 'no-undef': 'error', 'eqeqeq': 'warn', 'no-eval': 'error' } });
        msgs.forEach(m => push('ESLint (Asli)', m.severity === 2 ? 'error' : 'warning', m.message, m.line));
      } catch {}
    }
    if (['typescript','ts'].includes(lang)) {
      try {
        const ts = await import('typescript');
        const sf = ts.createSourceFile('temp.ts', kode, ts.ScriptTarget.Latest, true);
        sf.parseDiagnostics.forEach(d => push('TypeScript (Asli)', 'error', ts.flattenDiagnosticMessageText(d.messageText, ' '), 1));
        const prog = ts.createProgram(['temp.ts'], { strict: true, noEmit: true }, {
          getCompilationSettings: () => ({ strict: true }),
          getSourceFile: (f) => f === 'temp.ts' ? sf : undefined,
          fileExists: (f) => f === 'temp.ts',
          readFile: () => kode,
          getDefaultLibFileName: () => 'lib.d.ts',
          writeFile: () => {},
          getCurrentDirectory: () => '',
          getDirectories: () => [],
          getCanonicalFileName: (f) => f,
          useCaseSensitiveFileNames: () => true,
          getNewLine: () => '\n',
        });
        const diags = ts.getPreEmitDiagnostics(prog);
        diags.forEach(d => { if (d.file) push('Type Mismatch (TS Asli)', 'error', ts.flattenDiagnosticMessageText(d.messageText, ' '), ts.getLineAndCharacterOfPosition(d.file, d.start).line + 1); });
      } catch {}
    }
  }

  if (lang === 'html') {
    try {
      const { HTMLHint } = await import('htmlhint');
      const msgs = HTMLHint.verify(kode, { 'tagname-lowercase': true, 'attr-lowercase': true, 'tag-pair': true, 'id-unique': true, 'attr-value-double-quotes': true });
      msgs.forEach(m => push('HTMLHint (Asli)', m.type, m.message, m.line));
    } catch {}
    const open = (kode.match(/<([a-z0-9]+)(?![^>]*\/>)/gi) || []).length;
    const close = (kode.match(/<\/[a-z0-9]+>/gi) || []).length;
    if (open !== close) push('HTML Checker (Optimasi)', 'warning', `Tag buka ${open} tapi tag tutup ${close}, mungkin ada yang gak ketutup`, 1);
  }

  if (lang === 'css') {
    try {
      const stylelint = (await import('stylelint')).default;
      const res = await stylelint.lint({ code: kode, config: { rules: { 'block-no-empty': true, 'no-duplicate-selectors': true, 'no-duplicate-properties': true } } });
      res.results[0]?.warnings.forEach(w => push('Stylelint (Asli)', w.severity, w.text, w.line));
    } catch {}
  }

  if (lang === 'json') {
    try { JSON.parse(kode); } catch (e) { push('JSON Parser (Asli)', 'error', e.message, 1); }
    // Cek key duplikat secara teks, karena JSON.parse gak ngasih tau duplikat
    const keys = [...kode.matchAll(/"([^"]+)"\s*:/g)].map(m => m[1]);
    const seenKeys = new Set();
    keys.forEach(k => { if (seenKeys.has(k)) push('JSON Checker', 'warning', `Key "${k}" duplikat di JSON`, 1); seenKeys.add(k); });
  }

  if (lang === 'lua') {
    try { const luaparse = (await import('luaparse')).default; luaparse.parse(kode); }
    catch (e) { push('Luaparse (Asli)', 'error', `Lua Syntax: ${e.message}`, e.line || 1); }
    if (kode.includes('require(') && !kode.includes('.lua')) push('Cross-File Linker (Optimasi)', 'info', `Cek file require() beneran ada di folder yang sama`, 1);
  }

  if (lang === 'sql') {
    try { const { Parser } = await import('node-sql-parser'); new Parser().astify(kode); }
    catch (e) { push('SQL Parser (Asli)', 'error', e.message, 1); }
    if (/delete\s+from/i.test(kode) && !/where/i.test(kode)) push('Security Checker (SQL)', 'error', `DELETE tanpa WHERE akan hapus semua data!`, 1);
  }

  if (lang === 'python') {
    const lines = kode.split('\n');
    const body = lines.filter(l => !l.trim().startsWith('import') && !l.trim().startsWith('from')).join('\n');
    const imports = [...kode.matchAll(/^import\s+(\w+)|^from\s+(\w+)\s+import/mg)].map(m => m[1] || m[2]);
    imports.forEach(n => { if (!body.includes(n)) push('Import Checker (Optimasi)', 'warning', `Import ${n} gak kepake`, 1); });
    if (/if\s+\w+\s*=\s*[^=]/.test(kode)) push('Logic Checker (Optimasi)', 'error', `Di Python, di dalam if harus pakai == bukan =`, 1);
    if (kode.includes('print(') && !kode.includes('def ')) push('File Name Checker', 'info', `File Python tanpa fungsi, pastikan namanya .py`, 1);
  }

  const seen = new Set();
  return hasil.filter(h => { const k = h.mesin + h.pesan + h.line; if (seen.has(k)) return false; seen.add(k); return true; });
}

// ---------- LAPIS 4: DATA FLOW / TAINT (BARU) ----------
// Ngikutin aliran data: input user -> variabel -> innerHTML / eval / fetch
function cekLapis4(kode, bahasa) {
  const hasil = [];
  const push = (mesin, level, pesan, line = 1) => hasil.push({ mesin, level, pesan, line });
  if (!['javascript','js','typescript','ts'].includes(bahasa)) return hasil;

  const lines = kode.split('\n');
  // 1. Cari sumber kotor (taint source)
  const taintedVars = new Set();
  lines.forEach((line, idx) => {
    // input dari user
    if (/\.value|prompt\(|location\.search|localStorage|fetch\(/.test(line)) {
      const m = line.match(/(?:const|let|var)\s+(\w+)\s*=/);
      if (m) taintedVars.add(m[1]);
    }
    // 2. Cek apakah variabel kotor masuk ke tempat bahaya
    for (let v of taintedVars) {
      if (line.includes(v) && line.includes('innerHTML')) {
        push('Data Flow (Taint - XSS)', 'error', `Variabel '${v}' dari input user langsung masuk ke innerHTML tanpa dibersihin. Bisa XSS. Pakai textContent atau DOMPurify.`, idx + 1);
      }
      if (line.includes(v) && line.includes('eval(')) {
        push('Data Flow (Taint - Injection)', 'error', `Variabel '${v}' dari user masuk ke eval(). Bisa injection.`, idx + 1);
      }
      // 3. Propagasi: a = b (b kotor -> a ikut kotor)
      const prop = line.match(/(?:const|let|var)\s+(\w+)\s*=\s*.*\b(\w+)\b/);
      if (prop && taintedVars.has(prop[2]) && !taintedVars.has(prop[1])) taintedVars.add(prop[1]);
    }
  });

  // 4. Cek JSON key yang dipanggil JS tapi gak ada di JSON
  // Misal JS: data.nma, JSON punya key 'nama'
  if (CROSS_INDEX.jsonKeys.size > 0) {
    const usedKeys = [...kode.matchAll(/\.(\w+)/g)].map(m => m[1]);
    usedKeys.forEach(k => {
      if (k.length > 2 && !CROSS_INDEX.jsonKeys.has(k) && [...CROSS_INDEX.jsonKeys].some(jk => jk.startsWith(k.slice(0,2)))) {
        push('Data Flow (JSON-JS)', 'warning', `Kamu manggil .${k} tapi di JSON gak ada key itu. Cek typo, mungkin maksudnya ${[...CROSS_INDEX.jsonKeys].find(jk => jk.startsWith(k.slice(0,2)))}`, 1);
      }
    });
  }
  return hasil;
}

// ---------- LAPIS 5-6: SIMULASI + TES OTOMATIS (BARU - isolated-vm) ----------
// 1 Orang aja, jadi gak perlu antrian. Timeout 3 detik, bunuh paksa kalau hang.
async function cekLapis56(kode, bahasa) {
  const hasil = [];
  if (!['javascript','js'].includes(bahasa)) return hasil; // Cuma JS yang disimulasi, TS/HTML/CSS gak usah
  let ivm = null;
  try { ivm = await import('isolated-vm'); } catch { return [{ mesin: 'Simulasi (isolated-vm)', level: 'info', pesan: 'isolated-vm belum terinstall di Render. Jalankan npm install isolated-vm', line: 1 }]; }
  const push = (mesin, level, pesan, line = 1) => hasil.push({ mesin, level, pesan, line });

  try {
    const isolate = new ivm.Isolate({ memoryLimit: 64 }); // Cuma 64MB, biar gak makan RAM Render
    const context = await isolate.createContext();
    const jail = context.global;
    await jail.set('global', jail.derefInto());

    // Mock DOM minimal, biar kode yang manggil document gak error langsung
    const mockScript = `
      global.document = { getElementById: (id) => ({ innerHTML: '', textContent: '', value: 'test', addEventListener:()=>{} }), querySelector: ()=>({}), createElement: ()=>({}) };
      global.window = global;
      global.console = { log: (...a)=>{ global.__logs.push(a.join(' ')) } };
      global.__logs = [];
      global.__results = {};
    `;
    await context.eval(mockScript, { timeout: 1000 });

    // Coba jalanin kode user, timeout 3000ms
    try {
      await context.eval(kode, { timeout: 3000 });
      push('Simulasi Jalan (Level 5)', 'info', `Kode berhasil dijalanin di sandbox tanpa error runtime.`, 1);
    } catch (e) {
      if (e.message.includes('timed out')) push('Simulasi Jalan (Level 5)', 'error', `Kode kamu hang / infinite loop, dibunuh paksa setelah 3 detik. Cek while(true) atau for yang gak berhenti.`, 1);
      else push('Simulasi Jalan (Level 5)', 'error', `Runtime Error pas dijalanin: ${e.message}`, 1);
      return hasil;
    }

    // Level 6: Tes Otomatis - cari fungsi, coba panggil dengan input dummy
    const fnNames = [...kode.matchAll(/function\s+(\w+)\s*\(/g)].map(m => m[1]);
    for (let fn of fnNames.slice(0, 3)) { // Cuma 3 fungsi pertama, biar gak berat
      try {
        const testCode = `try { global.__results['${fn}'] = String(${fn}(2,3)); } catch(e){ global.__results['${fn}'] = 'ERROR:' + e.message }`;
        await context.eval(testCode, { timeout: 1000 });
        const res = await context.eval(`global.__results['${fn}']`, { timeout: 500 });
        if (String(res).startsWith('ERROR:')) push('Tes Otomatis (Level 6)', 'warning', `Fungsi ${fn}(2,3) error pas dites: ${String(res).replace('ERROR:','')}`, 1);
        else push('Tes Otomatis (Level 6)', 'info', `Fungsi ${fn}(2,3) dites, hasilnya: ${res}`, 1);
      } catch {}
    }

    isolate.dispose();
  } catch (e) {
    push('Simulasi (isolated-vm)', 'warning', `Simulasi gagal: ${e.message}`, 1);
  }
  return hasil;
}

// ---------- LAPIS 3: GROQ ----------
async function cekLapis3(kode, bahasa, hasilL2) {
  if (!GROQ_KEY) return { saran: 'Groq belum disetting, cek Lapis 2 aja dulu.', skor: 80 };
  try {
    const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: MODEL,
        messages: [
          { role: 'system', content: `Kamu M@vix, senior dev. Bahasa: ${bahasa}. Hasil Lapis 2-4-5-6 (tool asli + AST + Data Flow + Simulasi): ${JSON.stringify(hasilL2)}. Tugasmu: JANGAN ulangi yang udah ditemuin. Cari bug logika yang gak bisa ditemuin tool. Kasih saran perbaikan + kode yang bener. Bahasa Indonesia santai.` },
          { role: 'user', content: kode }
        ],
        temperature: 0.2
      })
    });
    const data = await res.json();
    const teks = data.choices?.[0]?.message?.content || 'Groq gak bales.';
    return { saran: teks, skor: hasilL2.filter(h => h.level === 'error').length === 0 ? 90 : 60 };
  } catch (e) { return { saran: 'Groq error: ' + e.message, skor: 70 }; }
}

// ---------- API ----------
app.post('/api/cek', async (req, res) => {
  const { kode } = req.body;
  if (!kode) return res.json({ error: 'Kode kosong' });
  const bahasa = deteksiBahasa(kode);
  updateCrossIndex(kode, bahasa);
  const lapis2 = await cekLapis2(kode, bahasa);
  const lapis4 = cekLapis4(kode, bahasa);
  const cross = cekCrossFile();
  const lapis56 = await cekLapis56(kode, bahasa);
  const semuaLapis = [...lapis2, ...lapis4, ...cross, ...lapis56];
  const lapis3 = await cekLapis3(kode, bahasa, semuaLapis);
  res.json({ bahasa, lapis2: semuaLapis, lapis3, totalMesin: semuaLapis.length, crossIndex: { htmlIds: [...CROSS_INDEX.htmlIds], cssClasses: [...CROSS_INDEX.cssClasses] } });
});

app.post('/api/reset-index', (req, res) => {
  CROSS_INDEX = { htmlIds: new Set(), htmlClasses: new Set(), cssClasses: new Set(), jsGetIds: new Set(), jsonKeys: new Set() };
  res.json({ ok: true });
});

app.post('/api/chat', async (req, res) => {
  const { pesan } = req.body;
  if (!GROQ_KEY) return res.json({ reply: 'Groq belum disetting di Render.' });
  try {
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST',
      headers: { 'Authorization': `Bearer ${GROQ_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: MODEL, messages: [{ role: 'system', content: 'Kamu M@vix, asisten coding. Bahasa Indonesia santai.' }, { role: 'user', content: pesan }], temperature: 0.3 })
    });
    const d = await r.json();
    res.json({ reply: d.choices?.[0]?.message?.content || 'Gak bales.' });
  } catch (e) { res.json({ reply: 'Error: ' + e.message }); }
});

app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'public', 'index.html')));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => console.log('M@vix jalan di ' + PORT));
