const express = require('express');
const parser = require('@babel/parser');
const traverse = require('@babel/traverse').default;
const app = express();
app.use(express.json({ limit: '10mb' }));

// Biar JetBrains boleh panggil dari mana-mana
app.use((req, res, next) => {
  res.header('Access-Control-Allow-Origin', '*');
  res.header('Access-Control-Allow-Headers', 'Content-Type');
  res.header('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  if (req.method === 'OPTIONS') return res.sendStatus(200);
  next();
});

const cache = new Map();

// Biar buka link kosong tak Cannot GET lagi
app.get("/", (req, res) => {
  res.json({ ok: true, message: "Server jalan - Cloady 1GB", endpoints: ["/status", "/api/analyze"] });
});

app.get("/status", (req, res) => {
  res.json({ ok: true, message: "Server 1 orang jalan - RAM 1GB Cloady", cacheSize: cache.size, memory: process.memoryUsage() });
});

// --- ANALYZE PYTHON CARA SIMPLE ---
function analyzePython(code) {
  let functions = [...code.matchAll(/^def\s+([a-zA-Z_][a-zA-Z0-9_]*)/gm)].map(m => m[1]);
  let classes = [...code.matchAll(/^class\s+([a-zA-Z_][a-zA-Z0-9_]*)/gm)].map(m => m[1]);
  let variables = [...code.matchAll(/^([a-zA-Z_][a-zA-Z0-9_]*)\s*=/gm)].map(m => m[1]);
  let imports = [...code.matchAll(/^(?:import|from)\s+([a-zA-Z0-9_\.]+)/gm)].map(m => m[1]);
  return { language: "python", functions, classes, variables, imports, totalFunctions: functions.length, totalVariables: variables.length, errors: [] };
}

// --- ANALYZE JS CARA BABEL ---
function analyzeJS(code) {
  const ast = parser.parse(code, { sourceType: "module", plugins: ["jsx", "typescript"] });
  let functions = [];
  let variables = [];
  traverse(ast, {
    FunctionDeclaration(path) { functions.push(path.node.id ? path.node.id.name : "anonymous"); },
    VariableDeclarator(path) { if (path.node.id.name) variables.push(path.node.id.name); }
  });
  return { language: "javascript", functions, variables, totalFunctions: functions.length, totalVariables: variables.length, errors: [] };
}

app.post("/api/analyze", (req, res) => {
  try {
    const code = req.body.code || "";
    const langInput = (req.body.language || "").toLowerCase();
    if (!code) return res.json({ ok: false, error: "Code kosong" });

    if (cache.has(code)) {
      return res.json({ ok: true, fromCache: true, ...cache.get(code) });
    }

    // Teka bahasa kalau tak diberi
    let isPython = langInput.includes("py");
    if (!langInput) {
      if (/^\s*def\s+|^\s*class\s+|print\(|import\s+\w+/.m.test(code)) isPython = true;
    }

    const hasil = isPython ? analyzePython(code) : analyzeJS(code);
    hasil.ok = true;

    if (cache.size > 5000) cache.clear();
    cache.set(code, hasil);
    res.json({ ok: true, fromCache: false, ...hasil });
  } catch (e) {
    res.json({ ok: false, error: e.message });
  }
});

app.listen(process.env.PORT || 3000, "0.0.0.0", () => {
  console.log("Jalan, RAM max 1GB Cloady");
});
