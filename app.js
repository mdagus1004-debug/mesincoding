// M@vix Code V2 - app.js FINAL: Cek 1 Proyek Penuh (Multi-File) + Import GitHub Publik + Auto Update + JUJUR
let $ = id => document.getElementById(id);
let state = JSON.parse(localStorage.getItem("mavix_v2") || "null") || {
  proyek: [{ nama: "Proyek 1", file: [{ nama: "index.html", isi: "<!DOCTYPE html>\n<html>\n<head><title>Hai</title></head>\n<body>\n<h1 id=\"judul\">Halo M@vix</h1>\n<button onclick=\"ganti()\">Ganti</button>\n<script>\nfunction ganti(){ document.getElementById('judul').textContent = 'Berhasil!'; }\n</script>\n</body>\n</html>" }] }],
  proyekAktif: 0, fileAktif: 0,
  renderUrl: "https://code-5kb0.onrender.com",
  model: "cepat", modeDiskusi: "buat", tema: "gelap",
  modeMata: "biasa",
  diskusi: []
};
function simpan(){ localStorage.setItem("mavix_v2", JSON.stringify(state)); }
function proyek(){ return state.proyek[state.proyekAktif]; }
function fileAktif(){ return proyek().file[state.fileAktif]; }
let sedangAI = false, controllerAI = null, riwayatUndo = [], riwayatRedo = [];

// ---------- STATUS GROQ JUJUR ----------
function setStatusGroq(ok, teks){
  let el = $("statusGroq");
  if(!el) return;
  if(ok){ el.textContent = "● " + (teks || "Groq Siap"); el.style.color = "#4ade80"; }
  else { el.textContent = "● " + (teks || "Groq Error"); el.style.color = "#f87171"; }
}

// ---------- TEMA ----------
function terapkanTema(){
  document.body.classList.toggle("light", state.tema === "terang");
  if($("btnTema")) $("btnTema").textContent = state.tema === "terang" ? "☀️" : "🌙";
}
if($("btnTema")){
  $("btnTema").onclick = () => { state.tema = state.tema === "terang" ? "gelap" : "terang"; terapkanTema(); simpan(); };
}

// ---------- MODE SEHARIAN ----------
function terapkanModeMata(){
  const adem = state.modeMata === "adem";
  document.body.classList.toggle("mode-seharian", adem);
  const btn = $("btnMata");
  if(btn) btn.textContent = adem ? "☀️" : "👁️";
}
if($("btnMata")){
  $("btnMata").onclick = () => {
    state.modeMata = state.modeMata === "adem" ? "biasa" : "adem";
    terapkanModeMata(); simpan();
  };
}

// ---------- TABS ----------
document.querySelectorAll(".tab").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll(".tab").forEach(b => b.classList.remove("aktif"));
    document.querySelectorAll(".layar").forEach(l => l.classList.remove("aktif"));
    btn.classList.add("aktif");
    let layar = $("layar" + btn.dataset.layar.charAt(0).toUpperCase() + btn.dataset.layar.slice(1));
    if(layar) layar.classList.add("aktif");
    if(btn.dataset.layar === "preview") jalankanPreview();
    if(btn.dataset.layar === "diskusi" && $("badgeDiskusi")){ $("badgeDiskusi").style.display = "none"; }
  };
});
function pindahLayar(nama){
  let b = document.querySelector(`[data-layar="${nama}"]`);
  if(b) b.click();
}

// ---------- PROYEK & FILE ----------
function renderProyekFile(){
  if(!$("proyekList") || !$("fileList")) return;
  $("proyekList").innerHTML = "";
  state.proyek.forEach((p, i) => {
    let b = document.createElement("button");
    b.textContent = p.nama; b.className = i === state.proyekAktif ? "aktif" : "";
    b.onclick = () => { state.proyekAktif = i; state.fileAktif = 0; simpan(); renderProyekFile(); isiEditor(); };
    b.oncontextmenu = e => { e.preventDefault(); bukaPopup("proyek", i); };
    $("proyekList").appendChild(b);
  });
  $("fileList").innerHTML = "";
  proyek().file.forEach((f, i) => {
    let b = document.createElement("button");
    b.textContent = f.nama; b.className = i === state.fileAktif ? "aktif" : "";
    b.onclick = () => { simpanDariEditor(); state.fileAktif = i; simpan(); renderProyekFile(); isiEditor(); };
    b.oncontextmenu = e => { e.preventDefault(); bukaPopup("file", i); };
    $("fileList").appendChild(b);
  });
  if($("namaFileAktif")) $("namaFileAktif").textContent = fileAktif().nama;
}
let popupTarget = null;
function bukaPopup(jenis, idx){
  popupTarget = { jenis, idx };
  if($("popupHapusJudul")) $("popupHapusJudul").textContent = jenis === "proyek" ? "Proyek: " + state.proyek[idx].nama : "File: " + proyek().file[idx].nama;
  if($("popupHapus")) $("popupHapus").classList.add("tampil");
}
if($("popupBtnBatal")) $("popupBtnBatal").onclick = () => $("popupHapus").classList.remove("tampil");
if($("popupHapus")) $("popupHapus").onclick = e => { if(e.target.id === "popupHapus") $("popupHapus").classList.remove("tampil"); };
if($("popupBtnUbah")) $("popupBtnUbah").onclick = () => {
  let baru = prompt("Nama baru:", popupTarget.jenis === "proyek" ? state.proyek[popupTarget.idx].nama : proyek().file[popupTarget.idx].nama);
  if(!baru) return;
  if(popupTarget.jenis === "proyek") state.proyek[popupTarget.idx].nama = baru;
  else proyek().file[popupTarget.idx].nama = baru;
  simpan(); renderProyekFile(); $("popupHapus").classList.remove("tampil");
};
if($("popupBtnHapus")) $("popupBtnHapus").onclick = () => {
  if(!confirm("Yakin hapus?")) return;
  if(popupTarget.jenis === "proyek"){
    if(state.proyek.length <= 1) return alert("Minimal 1 proyek!");
    state.proyek.splice(popupTarget.idx, 1); state.proyekAktif = 0; state.fileAktif = 0;
  } else {
    if(proyek().file.length <= 1) return alert("Minimal 1 file!");
    proyek().file.splice(popupTarget.idx, 1); state.fileAktif = 0;
  }
  simpan(); renderProyekFile(); isiEditor(); $("popupHapus").classList.remove("tampil");
};
if($("btnProyekBaru")) $("btnProyekBaru").onclick = () => {
  let nama = prompt("Nama proyek baru:", "Proyek " + (state.proyek.length + 1)); if(!nama) return;
  state.proyek.push({ nama, file: [{ nama: "index.html", isi: "" }] });
  state.proyekAktif = state.proyek.length - 1; state.fileAktif = 0; simpan(); renderProyekFile(); isiEditor();
};
if($("btnFileBaru")) $("btnFileBaru").onclick = () => {
  let nama = prompt("Nama file baru (contoh: style.css / app.js):", "baru.js"); if(!nama) return;
  proyek().file.push({ nama, isi: "" });
  state.fileAktif = proyek().file.length - 1; simpan(); renderProyekFile(); isiEditor();
};

// ---------- IMPORT DARI GITHUB - PUBLIK, TANPA LOGIN ----------
async function importDariGitHub(){
  let urlRepo = prompt("Paste link GitHub repo PUBLIK:\nContoh: https://github.com/username/nama-proyek", "https://github.com/");
  if(!urlRepo) return;
  urlRepo = urlRepo.trim().replace(/\/$/, "").replace(/\.git$/, "");
  let m = urlRepo.match(/github\.com\/([^\/]+)\/([^\/\?#]+)/);
  if(!m) return alert("Link salah! Harus kayak gini:\nhttps://github.com/username/nama-proyek");
  let owner = m[1], repo = m[2];
  try{
    let data = null, branchDipakai = "";
    for(let branch of ["main", "master"]){
      let res = await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`);
      if(res.ok){ data = await res.json(); branchDipakai = branch; break; }
      if(res.status === 404) continue;
      if(res.status === 403) return alert("❌ GitHub limit 60x/jam habis (tanpa login). Tunggu 1 jam.");
      return alert("❌ Gagal dari GitHub: " + res.status);
    }
    if(!data) return alert("❌ Repo tidak ketemu!\nCek:\n1. Repo-nya PUBLIK?\n2. Nama username / repo bener?\n3. Repo tidak kosong?");
    let filePenting = data.tree.filter(f => f.type === "blob" && /\.(html|css|js|json|md|txt)$/i.test(f.path) && !f.path.includes("node_modules") && !f.path.includes(".git/"));
    if(!filePenting.length) return alert("❌ Tidak ada file html/css/js di repo itu!");
    if(filePenting.length > 30){
      if(!confirm("File ada " + filePenting.length + ", cuma 30 pertama yang diambil biar HP tidak berat. Lanjut?")) return;
      filePenting = filePenting.slice(0, 30);
    }
    let fileBaru = [];
    for(let f of filePenting){
      try{
        let r = await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${branchDipakai}/${f.path}`);
        if(r.ok){
          let isi = await r.text();
          fileBaru.push({ nama: f.path, isi: isi });
        }
      }catch(e){}
    }
    if(!fileBaru.length) return alert("❌ Gagal download isi file!");
    state.proyek.push({ nama: repo + " (GitHub)", file: fileBaru });
    state.proyekAktif = state.proyek.length - 1;
    state.fileAktif = 0;
    simpan(); renderProyekFile(); isiEditor();
    alert("✅ Berhasil import dari GitHub!\nProyek: " + repo + "\nBranch: " + branchDipakai + "\nFile: " + fileBaru.length + " file\n\nSekarang pencet Cek AI untuk cek 1 proyek penuh.");
    pindahLayar("kode");
  }catch(e){
    alert("❌ Gagal import: " + e.message);
  }
}
function buatTombolImportGitHub(){
  if(document.getElementById("btnImportGitHub")) return;
  let btn = document.createElement("button");
  btn.id = "btnImportGitHub";
  btn.textContent = "⬇️ Import dari GitHub";
  btn.style.cssText = "padding:9px 14px;border-radius:999px;border:1.5px dashed #A99AC8;background:transparent;color:#8B7AB8;font-weight:800;font-size:13px;cursor:pointer";
  btn.onclick = importDariGitHub;
  let tempat = $("btnProyekBaru");
  if(tempat && tempat.parentElement) tempat.parentElement.appendChild(btn);
  else if($("proyekList") && $("proyekList").parentElement) $("proyekList").parentElement.appendChild(btn);
}

// ---------- EDITOR ----------
function isiEditor(){
  if(!$("codeBos")) return;
  $("codeBos").value = fileAktif().isi || "";
  updateInfoBaris();
}
function simpanDariEditor(){ if(fileAktif() && $("codeBos")) fileAktif().isi = $("codeBos").value; simpan(); }
function updateInfoBaris(){
  if(!$("codeBos") || !$("infoBaris")) return;
  let v = $("codeBos").value;
  $("infoBaris").textContent = v.split("\n").length + " baris • " + v.length + " karakter";
}
if($("codeBos")){
  $("codeBos").addEventListener("input", () => {
    riwayatUndo.push($("codeBos").value); if(riwayatUndo.length > 80) riwayatUndo.shift();
    if($("infoKetik")) $("infoKetik").textContent = "Mengetik..."; simpanDariEditor(); updateInfoBaris();
    clearTimeout(window._tKetik); window._tKetik = setTimeout(() => { if($("infoKetik")) $("infoKetik").textContent = "Tersimpan ✓"; }, 800);
  });
  $("codeBos").addEventListener("keydown", e => {
    if(e.key === "Tab"){ e.preventDefault(); let s = e.target.selectionStart; e.target.value = e.target.value.slice(0, s) + "  " + e.target.value.slice(e.target.selectionEnd); e.target.selectionStart = e.target.selectionEnd = s + 2; }
    if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s"){ e.preventDefault(); simpanDariEditor(); if($("infoKetik")) $("infoKetik").textContent = "Tersimpan ✓"; }
  });
}
document.querySelectorAll("#barSimbol button").forEach(b => {
  b.onclick = () => {
    let t = $("codeBos"), s = t.selectionStart, sisip = b.dataset.sisip;
    t.value = t.value.slice(0, s) + sisip + t.value.slice(t.selectionEnd);
    t.focus(); t.selectionStart = t.selectionEnd = s + sisip.length; simpanDariEditor(); updateInfoBaris();
  };
});
if($("btnUndo")) $("btnUndo").onclick = () => { if(!riwayatUndo.length) return; riwayatRedo.push($("codeBos").value); $("codeBos").value = riwayatUndo.pop(); simpanDariEditor(); updateInfoBaris(); };
if($("btnRedo")) $("btnRedo").onclick = () => { if(!riwayatRedo.length) return; $("codeBos").value = riwayatRedo.pop(); simpanDariEditor(); updateInfoBaris(); };
if($("btnRapikan")) $("btnRapikan").onclick = async () => { await kirimKeGroq("perbaiki", "Rapikan kode ini, jangan ubah logikanya. Indentasi rapi.", $("codeBos").value, true); };
if($("btnSalin")) $("btnSalin").onclick = async () => { await navigator.clipboard.writeText($("codeBos").value); alert("Disalin!"); };
if($("btnTemplate")) $("btnTemplate").onclick = () => {
  let t = prompt("Template apa? ketik: html / kalkulator / todo / login", "html"); if(!t) return;
  kirimKeGroq("buat", "Buatkan template " + t + " lengkap, bisa langsung jalan.", "", true);
};
if($("btnSimpanVersi")) $("btnSimpanVersi").onclick = () => {
  let semua = JSON.parse(localStorage.getItem("mavix_versi") || "[]");
  semua.unshift({ waktu: new Date().toLocaleString("id-ID"), proyek: state.proyekAktif, file: fileAktif().nama, isi: $("codeBos").value });
  localStorage.setItem("mavix_versi", JSON.stringify(semua.slice(0, 30)));
  alert("Versi tersimpan! Lihat di Riwayat.");
};
if($("btnRiwayat")) $("btnRiwayat").onclick = () => {
  let semua = JSON.parse(localStorage.getItem("mavix_versi") || "[]");
  if(!semua.length) return alert("Belum ada versi.");
  let teks = semua.map((v, i) => (i + 1) + ". " + v.waktu + " - " + v.file).join("\n");
  let pilih = prompt("Pilih nomor versi untuk dikembalikan:\n" + teks, "1"); if(!pilih) return;
  let v = semua[parseInt(pilih) - 1]; if(!v) return;
  $("codeBos").value = v.isi; simpanDariEditor(); alert("Dikembalikan ke versi " + v.waktu);
};
if($("btnBackup")) $("btnBackup").onclick = () => {
  let blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  let a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "mavix-backup-" + Date.now() + ".json"; a.click();
};
if($("btnHapusSimpanan")) $("btnHapusSimpanan").onclick = () => { if(confirm("Hapus SEMUA proyek?")){ localStorage.removeItem("mavix_v2"); location.reload(); } };

// ---------- PENGATURAN / MODEL ----------
if($("renderUrl")){ $("renderUrl").value = state.renderUrl; $("renderUrl").onchange = e => { state.renderUrl = e.target.value.trim(); simpan(); }; }
document.querySelectorAll(".model-btn").forEach(b => {
  if(b.dataset.model === state.model) b.classList.add("aktif"); else b.classList.remove("aktif");
  b.onclick = () => {
    state.model = b.dataset.model; simpan();
    document.querySelectorAll(".model-btn").forEach(x => x.classList.remove("aktif")); b.classList.add("aktif");
    if($("keteranganModel")) $("keteranganModel").textContent = { cepat: "GPT-OSS 120B • Groq • Cepat", bikin: "Kimi K2 • Groq • Bikin", pintar: "Nemotron 9B • Groq • Pintar", gambar: "Llama Scout • Groq • Gambar" }[state.model];
  };
});
document.querySelectorAll(".mode-btn").forEach(b => {
  b.onclick = () => {
    state.modeDiskusi = b.dataset.mode; simpan();
    document.querySelectorAll(".mode-btn").forEach(x => x.classList.remove("aktif")); b.classList.add("aktif");
  };
  if(b.dataset.mode === state.modeDiskusi) b.classList.add("aktif");
});

// ---------- GROQ + MULTI-FILE ----------
function tampilLoading(teks){
  if($("loadingTeks")) $("loadingTeks").textContent = teks || "Groq sedang mikir...";
  if($("loadingGroq")) $("loadingGroq").style.display = "grid";
}
function sembunyiLoading(){ if($("loadingGroq")) $("loadingGroq").style.display = "none"; }
if($("btnBatalLoading")) $("btnBatalLoading").onclick = () => { if(controllerAI) controllerAI.abort(); sedangAI = false; sembunyiLoading(); };
if($("btnStopAI")) $("btnStopAI").onclick = () => { if(controllerAI) controllerAI.abort(); sedangAI = false; sembunyiLoading(); };

// INI KUNCINYA: gabung semua file di 1 proyek jadi 1 teks untuk Groq
function gabungSemuaFile(){
  return proyek().file.map(f => {
    return "===== FILE: " + f.nama + " =====\n" + (f.isi || "(file ini kosong)") + "\n";
  }).join("\n\n");
}
function hitungTotalKarakterProyek(){
  return proyek().file.reduce((total, f) => total + (f.isi || "").length, 0);
}

async function kirimKeGroq(mode, pertanyaan, kode, pakaiKeEditor = false){
  if(sedangAI) return alert("Tunggu, Groq masih mikir...");
  simpanDariEditor();
  let url = (state.renderUrl || "").replace(/\/$/, "");
  if(!url) return alert("Isi dulu URL Render di Pengaturan!");
  sedangAI = true; tampilLoading("Groq sedang cek bug + logika...");
  controllerAI = new AbortController();
  try{
    let res = await fetch(url + "/ai", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, model: state.model, pertanyaan, kode: kode !== undefined ? kode : $("codeBos").value, files: proyek().file, targetBahasa: $("pilihTerjemah") ? $("pilihTerjemah").value : "" }),
      signal: controllerAI.signal
    });
    let j = await res.json();
    let teks = j.teks || "Tidak ada jawaban dari Groq.";
    if(teks.includes("❌")) setStatusGroq(false, "Groq Error - Cek Pengaturan");
    else setStatusGroq(true, "Groq Siap");
    if($("output")) $("output").textContent = teks;
    if($("waktuHasil")) $("waktuHasil").textContent = new Date().toLocaleTimeString("id-ID");
    if(pakaiKeEditor){
      let m = teks.match(/```(?:\w+)?\n([\s\S]*?)```/);
      if(m){ $("codeBos").value = m[1].trim(); simpanDariEditor(); updateInfoBaris(); }
    }
    pindahLayar("hasil");
    return teks;
  } catch(e){
    if(e.name === "AbortError") return "Dibatalkan.";
    setStatusGroq(false, "Groq Error - Server Mati?");
    if($("output")) $("output").textContent = "❌ Gagal ke Groq: " + e.message;
    pindahLayar("hasil");
  } finally { sedangAI = false; sembunyiLoading(); }
}

// ---------- TOMBOL UTAMA - MULTI-FILE ----------
if($("btnJalankan")) $("btnJalankan").onclick = () => { simpanDariEditor(); pindahLayar("preview"); jalankanPreview(); };
// CEK AI: sekarang cek 1 PROYEK PENUH, bukan 1 file
if($("btnCekAI")) $("btnCekAI").onclick = () => {
  let total = hitungTotalKarakterProyek();
  if(total > 20000){
    if(!confirm("Proyek ini besar (" + total + " karakter, " + proyek().file.length + " file). Groq mungkin kepotong jawabannya. Tetap cek semua file? Kalau tidak, pencet Batal lalu cek 1 file saja lewat Diskusi.")) return;
  }
  kirimKeGroq("cek-ai", "Cek SEMUA file di 1 proyek ini, jangan cuma 1 file. Cari: 1. Bug antar file: fungsi di file A dipanggil di file B tapi tidak ada / salah nama, 2. ID di HTML dipanggil di JS tapi tidak ada di HTML, 3. Variabel / fungsi yang dipakai antar file tapi beda nama, 4. File yang tidak terpakai / tidak dipanggil, 5. Typo, ID hilang, cacat logika di tiap file. Jelaskan per file + sebutkan nama file + nomor baris. Bahasa Indonesia sederhana.", gabungSemuaFile(), false);
};
// PERBAIKI: tetap 1 file, biar tidak nimpa editor dengan gabungan 5 file
if($("btnPerbaiki")) $("btnPerbaiki").onclick = () => kirimKeGroq("perbaiki", "Perbaiki semua bug & cacat logika di kode ini (file yang sedang dibuka saja), jangan ubah maksudnya.", $("codeBos").value, true);
if($("btnTerjemah")) $("btnTerjemah").onclick = () => kirimKeGroq("terjemah", "Terjemahkan ke " + ($("pilihTerjemah") ? $("pilihTerjemah").value : ""), $("codeBos").value, true);
if($("btnJelaskanError")) $("btnJelaskanError").onclick = () => kirimKeGroq("jelaskan", "Jelaskan hasil cek ini dengan bahasa sederhana seperti ke anak SMP: " + ($("output") ? $("output").textContent.slice(0, 2000) : ""), gabungSemuaFile(), false);
if($("btnTanyaDiskusi")) $("btnTanyaDiskusi").onclick = () => { if($("diskusiInput")) $("diskusiInput").value = "Jelaskan hasil cek 1 proyek ini: " + ($("output") ? $("output").textContent.slice(0, 500) : ""); pindahLayar("diskusi"); };
if($("btnSalinHasil")) $("btnSalinHasil").onclick = async () => { await navigator.clipboard.writeText($("output").textContent); alert("Hasil disalin!"); };
if($("btnChatAI")) $("btnChatAI").onclick = () => { if(!$("chatInput").value.trim()) return; kirimKeGroq("jelaskan", $("chatInput").value, gabungSemuaFile(), false); $("chatInput").value = ""; };

// ---------- TES JUJUR - MULTI-FILE LOKAL ----------
if($("btnTesLokal")) $("btnTesLokal").onclick = () => {
  simpanDariEditor();
  let masalah = [];
  let semuaIsi = proyek().file.map(f => f.isi || "").join("\n");
  proyek().file.forEach(f => {
    if(!f.isi || !f.isi.trim()) masalah.push("File " + f.nama + " masih kosong");
  });
  // Cek ID di SEMUA file HTML, bukan cuma 1 file
  proyek().file.forEach(f => {
    if(f.nama.toLowerCase().includes("html") || f.nama.endsWith(".js")){
      let idsDiJS = [...(f.isi || "").matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
      idsDiJS.forEach(id => {
        let adaDiHTML = proyek().file.some(h => h.nama.toLowerCase().includes("html") && (h.isi.includes('id="' + id + '"') || h.isi.includes("id='" + id + "'")));
        if(!adaDiHTML) masalah.push("ID '" + id + "' dipanggil di " + f.nama + " tapi tidak ada di file HTML manapun");
      });
    }
  });
  // Cek fungsi yang dipanggil tapi tidak ada di file manapun
  proyek().file.forEach(f => {
    if(f.nama.endsWith(".js") || f.nama.toLowerCase().includes("html")){
      let panggil = [...(f.isi || "").matchAll(/on\w+\s*=\s*["']?([A-Za-z_][A-Za-z0-9_]*)\s*\(/g)].map(m => m[1]);
      panggil.forEach(fn => {
        if(fn === "ganti") return; // contoh default, skip kalau mau cek beneran hapus baris ini
        let ada = proyek().file.some(x => (x.isi || "").includes("function " + fn));
        if(!ada) masalah.push("Fungsi '" + fn + "()' dipanggil di " + f.nama + " tapi tidak ada function-nya di file manapun");
      });
    }
  });
  let hasil = "🧪 TES LOKAL 1 PROYEK PENUH (tanpa Groq):\n\nProyek: " + proyek().nama + "\nFile: " + proyek().file.length + " file (" + proyek().file.map(f => f.nama).join(", ") + ")\nTotal karakter: " + hitungTotalKarakterProyek() + "\nModel: " + state.model + "\n\n";
  if(!masalah.length) hasil += "✅ Tidak ada masalah ketemu dari cek lokal antar file.\nCatatan: Ini cek ID + fungsi antar file. Untuk cek logika sulit, pencet Cek AI (Groq).";
  else hasil += "⚠️ MASALAH ANTAR FILE KETEMU:\n" + masalah.map(m => "- " + m).join("\n");
  if($("output")) $("output").textContent = hasil; pindahLayar("hasil");
};
if($("btnTesServer")) $("btnTesServer").onclick = async () => {
  if($("output")) $("output").textContent = "⏳ Lagi tes Groq beneran..."; pindahLayar("hasil");
  try{
    let r = await fetch(state.renderUrl.replace(/\/$/, "") + "/ai", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: "jelaskan", model: state.model, pertanyaan: "Jawab hanya dengan kata: OK", kode: "", files: [] })
    });
    let j = await r.json();
    let teks = j.teks || "";
    if(teks.includes("❌")){ setStatusGroq(false, "Groq Error"); if($("output")) $("output").textContent = "❌ GROQ GAGAL:\n\n" + teks; }
    else { setStatusGroq(true, "Groq Siap"); if($("output")) $("output").textContent = "✅ GROQ BENERAN JALAN!\n\nJawaban Groq: " + teks.slice(0, 500); }
  } catch(e){
    setStatusGroq(false, "Groq Error");
    if($("output")) $("output").textContent = "❌ Server tidak bisa dihubungi: " + e.message;
  }
};

// ---------- JETBRAINS MODE - MULTI-FILE ----------
if($("btnJetBrains")) $("btnJetBrains").onclick = () => kirimKeGroq("jetbrains", "Kamu adalah JetBrains. Analisis SEMUA file di 1 proyek ini, bukan 1 file: 1. Daftar error per file + nomor baris, 2. Fungsi / variabel yang dipakai antar file tapi tidak ada / salah nama, 3. ID HTML yang dipanggil di JS tapi tidak ada di HTML manapun, 4. File yang tidak terpakai, 5. Saran nama variabel yang lebih jelas, 6. Di akhir berikan versi diperbaiki per file dalam blok ``` kode ``` dengan judul file-nya. Bahasa Indonesia sederhana.", gabungSemuaFile(), false);
if($("btnGantiNama")) $("btnGantiNama").onclick = () => {
  let lama = prompt("Nama lama yang mau diganti:"); if(!lama) return;
  let baru = prompt("Ganti jadi nama apa?"); if(!baru) return;
  kirimKeGroq("ganti-nama", "Ganti nama '" + lama + "' menjadi '" + baru + "' di SEMUA file proyek ini. Kembalikan kode file yang sedang dibuka dalam 1 blok ``` kode ```.", gabungSemuaFile(), false);
};
if($("btnBuatTest")) $("btnBuatTest").onclick = () => kirimKeGroq("buat-test", "Buatkan test otomatis untuk SEMUA file di proyek ini dengan console.assert. Kalau ada fungsi antar file, test juga hubungan antar file-nya. Berikan dalam 1 blok ``` kode ```.", gabungSemuaFile(), false);
if($("btnBuatDokumen")) $("btnBuatDokumen").onclick = () => kirimKeGroq("buat-dokumen", "Buatkan dokumentasi Bahasa Indonesia untuk SEMUA file di proyek ini: apa fungsi tiap file, bagaimana file-file ini saling berhubungan, cara pakai, hal yang hati-hati.", gabungSemuaFile(), false);
if($("btnCekKeamanan")) $("btnCekKeamanan").onclick = () => kirimKeGroq("cek-keamanan", "Cek keamanan SEMUA file di proyek ini: XSS antar file, eval, password / API key bocor di file manapun, fetch tidak aman. Sebutkan nama file-nya. Bahasa Indonesia sederhana.", gabungSemuaFile(), false);

// ---------- PREVIEW - BENERAN, GABUNG SEMUA FILE ----------
function jalankanPreview(){
  simpanDariEditor();
  let html = proyek().file.find(f => f.nama.toLowerCase().includes("html"))?.isi || "";
  let cssFiles = proyek().file.filter(f => f.nama.endsWith(".css"));
  let jsFiles = proyek().file.filter(f => f.nama.endsWith(".js"));
  let css = cssFiles.map(f => f.isi).join("\n");
  let js = jsFiles.map(f => f.isi).join("\n");
  if(html && css && !html.includes("<style")) html = html.replace("</head>", "<style>" + css + "</style></head>");
  if(html && js && !html.includes("<script") && !html.includes("app.js")) html = html.replace("</body>", "<script>" + js + "<\/script></body>");
  let pembungkus = "<script>window.onerror=function(m,s,l){parent.postMessage({type:'mavix-error',msg:m+' baris '+l},'*');};<\/script>";
  if(html) html = html.replace("<head>", "<head>" + pembungkus);
  if($("preview")) $("preview").srcdoc = html || "<h3 style='font-family:sans-serif;padding:20px'>Belum ada index.html di proyek ini. Buat file index.html dulu.</h3>";
  if($("kotakErrorPreview")) $("kotakErrorPreview").style.display = "none";
}
window.addEventListener("message", e => {
  if(e.data && e.data.type === "mavix-error" && $("kotakErrorPreview")){
    $("kotakErrorPreview").style.display = "block";
    $("kotakErrorPreview").textContent = "⚠️ Error di Preview: " + e.data.msg;
  }
});
if($("btnJalankanRender")) $("btnJalankanRender").onclick = async () => {
  simpanDariEditor(); tampilLoading("Groq sedang cek di server...");
  try{
    let r = await fetch(state.renderUrl.replace(/\/$/, "") + "/jalankan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ files: proyek().file }) });
    let j = await r.json(); if($("output")) $("output").textContent = "☁️ PREDIKSI GROQ (bukan jalanin beneran):\n\n" + j.teks; pindahLayar("hasil");
  } catch(e){ if($("output")) $("output").textContent = "❌ " + e.message; pindahLayar("hasil"); }
  finally{ sembunyiLoading(); }
};

// ---------- DISKUSI - MULTI-FILE ----------
function renderDiskusi(){
  if(!$("diskusiBox")) return;
  $("diskusiBox").innerHTML = "";
  if(!state.diskusi.length) state.diskusi = [{ dari: "ai", teks: "Halo! Saya M@vix. Tanya apa saja, saya bisa cek 1 proyek penuh (semua file), bukan 1 file saja." }];
  state.diskusi.forEach(d => {
    let div = document.createElement("div");
    div.className = "bubble" + (d.dari === "saya" ? " saya" : "");
    let html = d.teks.replace(/```(?:\w+)?\n([\s\S]*?)```/g, (m, kode) => "<pre>" + kode.replace(/</g, "&lt;") + "</pre><button class='btn-pakai-kode' data-kode='" + encodeURIComponent(kode) + "'>⬇️ Pakai Kode Ini</button>");
    div.innerHTML = html.replace(/\n/g, "<br>");
    $("diskusiBox").appendChild(div);
  });
  $("diskusiBox").querySelectorAll(".btn-pakai-kode").forEach(b => {
    b.onclick = () => { $("codeBos").value = decodeURIComponent(b.dataset.kode); simpanDariEditor(); updateInfoBaris(); pindahLayar("kode"); alert("Kode dimasukkan ke editor!"); };
  });
  $("diskusiBox").scrollTop = $("diskusiBox").scrollHeight;
}
async function kirimDiskusi(){
  let teks = $("diskusiInput").value.trim(); if(!teks || sedangAI) return;
  state.diskusi.push({ dari: "saya", teks }); $("diskusiInput").value = ""; renderDiskusi(); simpan();
  simpanDariEditor();
  sedangAI = true; tampilLoading("Groq sedang mikir...");
  controllerAI = new AbortController();
  try{
    let res = await fetch(state.renderUrl.replace(/\/$/, "") + "/ai", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode: state.modeDiskusi, model: state.model, pertanyaan: teks, kode: gabungSemuaFile(), files: proyek().file, targetBahasa: $("pilihTerjemah") ? $("pilihTerjemah").value : "" }),
      signal: controllerAI.signal
    });
    let j = await res.json();
    state.diskusi.push({ dari: "ai", teks: j.teks || "Tidak ada jawaban." });
    if((j.teks || "").includes("❌")) setStatusGroq(false, "Groq Error");
    else setStatusGroq(true, "Groq Siap");
    if($("badgeDiskusi")) $("badgeDiskusi").style.display = "none";
  } catch(e){
    setStatusGroq(false, "Groq Error");
    state.diskusi.push({ dari: "ai", teks: "❌ Gagal ke Groq: " + e.message });
  } finally { sedangAI = false; sembunyiLoading(); renderDiskusi(); simpan(); }
}
if($("btnKirimDiskusi")) $("btnKirimDiskusi").onclick = kirimDiskusi;
if($("diskusiInput")) $("diskusiInput").addEventListener("keydown", e => { if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); kirimDiskusi(); } });
if($("btnBaruDiskusi")) $("btnBaruDiskusi").onclick = () => { if(confirm("Hapus semua chat?")){ state.diskusi = []; renderDiskusi(); simpan(); } };
if($("inputGambar")) $("inputGambar").onchange = e => {
  let f = e.target.files[0]; if(!f) return;
  let r = new FileReader(); r.onload = () => { $("gambarPreview").src = r.result; $("gambarWrap").style.display = "block"; $("diskusiInput").value = "Tolong jelaskan / perbaiki kode di gambar ini: "; }; r.readAsDataURL(f);
};
if($("btnHapusGambar")) $("btnHapusGambar").onclick = () => { $("gambarWrap").style.display = "none"; $("gambarPreview").src = ""; $("inputGambar").value = ""; };

// ---------- INSTALL PWA ----------
let promptInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstall = e; });
if($("btnInstall")) $("btnInstall").onclick = async () => {
  if(promptInstall){ promptInstall.prompt(); await promptInstall.userChoice; promptInstall = null; }
  else alert("Untuk install: di Chrome HP > titik 3 > Tambahkan ke Layar Utama / Install App");
};

// ---------- AUTO UPDATE ----------
let swBaru = null;
let sudahReloadUpdate = false;
function tampilkanBannerUpdate(){
  if(document.getElementById("bannerUpdate")) return;
  let div = document.createElement("div");
  div.id = "bannerUpdate";
  div.style.cssText = "position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;background:#A99AC8;color:white;padding:12px;border-radius:12px;display:flex;gap:8px;align-items:center;justify-content:space-between;box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:14px";
  div.innerHTML = "<span>🔄 Ada update baru dari GitHub!</span><button id='btnUpdateSekarang' style='background:white;color:#6D28D9;border:none;padding:8px 12px;border-radius:8px;font-weight:bold'>Update</button>";
  document.body.appendChild(div);
  let btn = $("btnUpdateSekarang");
  if(btn) btn.onclick = () => {
    if(swBaru && swBaru.postMessage) swBaru.postMessage("SKIP_WAITING");
    setTimeout(() => location.reload(), 300);
  };
}
function buatTombolUpdate(){
  if(document.getElementById("btnCekUpdate")) return;
  let btn = document.createElement("button");
  btn.id = "btnCekUpdate";
  btn.textContent = "🔄 Cek Update";
  btn.style.cssText = "position:fixed;bottom:12px;right:12px;z-index:9998;background:#A99AC8;color:white;border:none;padding:10px 14px;border-radius:999px;font-size:13px;font-weight:800;box-shadow:0 4px 15px rgba(0,0,0,.2)";
  btn.onclick = async () => {
    btn.textContent = "⏳ Mengecek...";
    try{
      if("serviceWorker" in navigator){
        let reg = await navigator.serviceWorker.getRegistration();
        if(reg) await reg.update();
        if("caches" in window){
          let keys = await caches.keys();
          await Promise.all(keys.map(k => caches.delete(k)));
        }
        alert("Update dicek! Kalau ada versi baru, aplikasi akan reload.");
        location.reload();
        return;
      }
      location.reload();
    }catch(e){
      alert("Gagal cek update: " + e.message);
      btn.textContent = "🔄 Cek Update";
    }
  };
  document.body.appendChild(btn);
}
function daftarServiceWorker(){
  if(!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js").then(reg => {
    reg.update();
    setInterval(() => reg.update(), 60000);
    reg.addEventListener("updatefound", () => {
      let baru = reg.installing;
      if(!baru) return;
      baru.addEventListener("statechange", () => {
        if(baru.state === "installed" && navigator.serviceWorker.controller){
          swBaru = baru;
          tampilkanBannerUpdate();
        }
      });
    });
    if(reg.waiting){ swBaru = reg.waiting; tampilkanBannerUpdate(); }
  }).catch(() => {});
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if(sudahReloadUpdate) return;
    sudahReloadUpdate = true;
    location.reload();
  });
}

// ---------- MULAI ----------
terapkanTema(); terapkanModeMata(); renderProyekFile(); isiEditor(); renderDiskusi();
daftarServiceWorker();
buatTombolUpdate();
buatTombolImportGitHub();
