// ===== M@VIX SERVER - FINAL: LAZY + AST + REAL TOOLS =====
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

// ---------- LAPIS 1: DETEKSI ----------
function deteksiBahasa(kode) {
  const k = kode.trim().toLowerCase();
  if (k.startsWith('<') || k.includes('<!doctype') || k.includes('<html')) return 'html';
  if (k.includes('def ') && k.includes(':') && (k.includes('print(') || k.includes('import '))) return 'python';
  if (k.includes('local ') || k.includes('function ') && k.includes('end') && !k.includes('{')) return 'lua';
  if (k.includes('select ') && k.includes('from ')) return 'sql';
  if (k.includes('{') && k.includes(':') && k.includes(';') && !k.includes('function')) return 'css';
  if (k.includes('interface ') || k.includes(': string') || k.includes(': number')) return 'typescript';
  if (k.startsWith('{') || k.startsWith('[')) return 'json';
  return 'javascript';
}

// ---------- LAPIS 2: REAL + AST - LAZY LOAD ----------
async function cekLapis2(kode, bahasa) {
  const hasil = [];
  const lang = (bahasa || 'javascript').toLowerCase();
  const push = (mesin, level, pesan, line = 1) => hasil.push({ mesin, level, pesan, line });

  const load = async (nama) => {
    try { const m = await import(nama); return m.default || m; } catch { return null; }
  };

  // ===== JS / TS =====
  if (['javascript','js','typescript','ts'].includes(lang)) {
    const acorn = await load('acorn');
    const walk = await load('acorn-walk');
    let ast = null;
    if (acorn) {
      try {
        ast = acorn.parse(kode, { ecmaVersion: 'latest', sourceType: 'module', locations: true, allowReturnOutsideFunction: true });
      } catch (e) {
        push('Parser (Acorn - Asli)', 'error', `Syntax Error: ${e.message}`, e.loc?.line || 1);
        return hasil;
      }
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
        VariableDeclarator(n) {
          if (n.id?.name) varMap.set(n.id.name, n);
        },
        Identifier(n) {
          identifierCount.set(n.name, (identifierCount.get(n.name) || 0) + 1);
        },
        CallExpression(n) {
          // Promise Checker - AST
          if (n.callee?.name === 'fetch') {
            // cek apakah di dalam await / .then - sederhanain: kalau gak ada await di file
            if (!kode.includes('await') && !kode.includes('.then')) {
              push('Promise Checker (AST)', 'warning', `fetch() tanpa await / .then, hasilnya Promise bukan data`, n.loc.start.line);
            }
          }
        },
        BlockStatement(n) {
          // Dead Code - AST, ngerti block beneran
          for (let i = 0; i < n.body.length - 1; i++) {
            if (n.body[i].type === 'ReturnStatement') {
              push('Dead Code (AST)', 'warning', `Kode setelah return di line ${n.body[i].loc.start.line} tidak akan jalan`, n.body[i+1].loc.start.line);
            }
          }
        }
      });

      // Unused Var - AST, bukan hitung kata
      for (let [nama, node] of varMap) {
        if ((identifierCount.get(nama) || 0) <= 1) {
          push('Unused Var (AST)', 'warning', `Variabel ${nama} dibuat tapi gak kepake`, node.loc.start.line);
        }
      }
      // Security Checker - AST + pola
      walk.simple(ast, {
        CallExpression(n) {
          if (n.callee?.name === 'eval') push('Security Checker (AST)', 'error', `Jangan pakai eval(), bahaya injection`, n.loc.start.line);
          if (n.callee?.property?.name === 'innerHTML') push('Security Checker (AST)', 'warning', `innerHTML rawan XSS, pakai textContent`, n.loc.start.line);
        }
      });
    }

    // ESLint Asli - cuma JS
    if (['javascript','js'].includes(lang)) {
      try {
        const { Linter } = await import('eslint');
        const linter = new Linter();
        const msgs = linter.verify(kode, { rules: { 'no-unused-vars': 'warn', 'no-undef': 'error', 'eqeqeq': 'warn', 'no-eval': 'error' } });
        msgs.forEach(m => push('ESLint (Asli)', m.severity === 2 ? 'error' : 'warning', m.message, m.line));
      } catch {}
    }

    // TypeScript Asli - cuma TS
    if (['typescript','ts'].includes(lang)) {
      try {
        const ts = await import('typescript');
        const sf = ts.createSourceFile('temp.ts', kode, ts.ScriptTarget.Latest, true);
        sf.parseDiagnostics.forEach(d => push('TypeScript (Asli)', 'error', ts.flattenDiagnosticMessageText(d.messageText, ' '), 1));
        // Type Mismatch sederhana via checker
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
        const checker = prog.getTypeChecker();
        const diags = ts.getPreEmitDiagnostics(prog);
        diags.forEach(d => { if (d.file) push('Type Mismatch (TS Asli)', 'error', ts.flattenDiagnosticMessageText(d.messageText, ' '), ts.getLineAndCharacterOfPosition(d.file, d.start).line + 1); });
      } catch {}
    }
  }

  // ===== HTML =====
  if (lang === 'html') {
    try {
      const { HTMLHint } = await import('htmlhint');
      const msgs = HTMLHint.verify(kode, { 'tagname-lowercase': true, 'attr-lowercase': true, 'tag-pair': true, 'id-unique': true, 'attr-value-double-quotes': true });
      msgs.forEach(m => push('HTMLHint (Asli)', m.type, m.message, m.line));
    } catch {}
    // HTML Checker - AST-like: tag gak ketutup
    const open = (kode.match(/<([a-z0-9]+)(?![^>]*\/>)/gi) || []).length;
    const close = (kode.match(/<\/[a-z0-9]+>/gi) || []).length;
    if (open !== close) push('HTML Checker (Optimasi)', 'warning', `Tag buka ${open} tapi tag tutup ${close}, mungkin ada yang gak ketutup`, 1);
  }

  // ===== CSS =====
  if (lang === 'css') {
    try {
      const stylelint = (await import('stylelint')).default;
      const res = await stylelint.lint({ code: kode, config: { rules: { 'block-no-empty': true, 'no-duplicate-selectors': true, 'no-duplicate-properties': true } } });
      res.results[0]?.warnings.forEach(w => push('Stylelint (Asli)', w.severity, w.text, w.line));
    } catch {}
  }

  // ===== JSON =====
  if (lang === 'json') {
    try { JSON.parse(kode); } catch (e) { push('JSON Parser (Asli)', 'error', e.message, 1); }
  }

  // ===== LUA =====
  if (lang === 'lua') {
    try {
      const luaparse = (await import('luaparse')).default;
      luaparse.parse(kode);
    } catch (e) { push('Luaparse (Asli)', 'error', `Lua Syntax: ${e.message}`, e.line || 1); }
    // File Name / Cross-File sederhana
    if (kode.includes('require(') && !kode.includes('.lua')) push('Cross-File Linker (Optimasi)', 'info', `Cek file require() beneran ada di folder yang sama`, 1);
  }

  // ===== SQL =====
  if (lang === 'sql') {
    try {
      const { Parser } = await import('node-sql-parser');
      new Parser().astify(kode);
    } catch (e) { push('SQL Parser (Asli)', 'error', e.message, 1); }
    if (/delete\s+from/i.test(kode) && !/where/i.test(kode)) push('Security Checker (SQL)', 'error', `DELETE tanpa WHERE akan hapus semua data!`, 1);
  }

  // ===== PYTHON =====
  if (lang === 'python') {
    // Import Checker - Optimasi: cek body tanpa baris import
    const lines = kode.split('\n');
    const body = lines.filter(l => !l.trim().startsWith('import') && !l.trim().startsWith('from')).join('\n');
    const imports = [...kode.matchAll(/^import\s+(\w+)|^from\s+(\w+)\s+import/mg)].map(m => m[1] || m[2]);
    imports.forEach(n => { if (!body.includes(n)) push('Import Checker (Optimasi)', 'warning', `Import ${n} gak kepake`, 1); });
    // Logic Checker sederhana
    if (/if\s+\w+\s*=\s*[^=]/.test(kode)) push('Logic Checker (Optimasi)', 'error', `Di Python, di dalam if harus pakai == bukan =`, 1);
    if (kode.includes('print(') && !kode.includes('def ')) push('File Name Checker', 'info', `File Python tanpa fungsi, pastikan namanya .py`, 1);
    // Pyright sengaja gak dipasang - terlalu berat buat Render Free, Groq yang cover
  }

  // Dedupe biar gak dobel
  const seen = new Set();
  return hasil.filter(h => { const k = h.mesin + h.pesan + h.line; if (seen.has(k)) return false; seen.add(k); return true; });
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
          { role: 'system', content: `Kamu M@vix, senior dev. Bahasa: ${bahasa}. Hasil Lapis 2 (tool asli + AST): ${JSON.stringify(hasilL2)}. Tugasmu: JANGAN ulangi yang udah ditemuin Lapis 2. Cari bug logika yang gak bisa ditemuin tool. Kasih saran perbaikan + kode yang bener. Bahasa Indonesia santai.` },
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
  const lapis2 = await cekLapis2(kode, bahasa);
  const lapis3 = await cekLapis3(kode, bahasa, lapis2);
  res.json({ bahasa, lapis2, lapis3, totalMesin: lapis2.length });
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
