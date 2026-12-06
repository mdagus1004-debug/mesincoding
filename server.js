const express = require('express');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;

const app = express();
app.use(express.json({ limit: '10mb' }));

// Cache 1GB, biar pakai RAM sampai 2GB tapi tidak mati
const cache = new Map();

app.get("/status", (req, res) => {
  res.json({ 
    ok: true, 
    message: "Server 1 orang jalan - RAM 2GB",
    cacheSize: cache.size,
    memory: process.memoryUsage()
  });
});

app.post("/api/analyze", (req, res) => {
  try {
    const code = req.body.code || "";
    if (!code) return res.json({ ok: false, error: "Code kosong" });

    // Kalau sudah pernah di-analyze, langsung jawab dari cache, tidak analyze lagi
    if (cache.has(code)) {
      return res.json({ ok: true, fromCache: true, ...cache.get(code) });
    }

    const ast = parser.parse(code, {
      sourceType: "module",
      plugins: ["jsx", "typescript"]
    });

    let functions = [];
    let variables = [];
    let errors = [];

    traverse(ast, {
      FunctionDeclaration(path) {
        functions.push(path.node.id ? path.node.id.name : "anonymous");
      },
      VariableDeclarator(path) {
        variables.push(path.node.id.name);
      }
    });

    const hasil = {
      ok: true,
      functions: functions,
      variables: variables,
      totalFunctions: functions.length,
      totalVariables: variables.length,
      errors: errors
    };

    // Simpan ke cache, kalau sudah 5000, hapus semua biar tidak penuh
    if (cache.size > 5000) cache.clear();
    cache.set(code, hasil);

    res.json({ ok: true, fromCache: false, ...hasil });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

// INI JANGAN DIUBAH, UNTUK UPPCODER
app.listen(process.env.PORT || 3000, "0.0.0.0", () => {
  console.log("Jalan, RAM max 2GB");
});
