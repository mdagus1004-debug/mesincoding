// M@vix Code V2 - app.js SATU FILE SAJA + JetBrains Mode pakai Groq
// Semua cek bug + logika -> Groq lewat server.js di Render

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

// ---------- TEMA ----------
function terapkanTema(){
  document.body.classList.toggle("light", state.tema === "terang");
  $("btnTema").textContent = state.tema === "terang" ? "☀️" : "🌙";
}
$("btnTema").onclick = () => { state.tema = state.tema === "terang" ? "gelap" : "terang"; terapkanTema(); simpan(); };

// ---------- MODE SEHARIAN - MATA ADEM ----------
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
    $("layar" + btn.dataset.layar.charAt(0).toUpperCase() + btn.dataset.layar.slice(1)).classList.add("aktif");
    if(btn.dataset.layar === "preview") jalankanPreview();
    if(btn.dataset.layar === "diskusi"){ $("badgeDiskusi").style.display = "none"; }
  };
});
function pindahLayar(nama){
  document.querySelector(`[data-layar="${nama}"]`).click();
}

// ---------- PROYEK & FILE ----------
function renderProyekFile(){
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
  $("namaFileAktif").textContent = fileAktif().nama;
}
let popupTarget = null;
function bukaPopup(jenis, idx){
  popupTarget = { jenis, idx };
  $("popupHapusJudul").textContent = jenis === "proyek" ? "Proyek: " + state.proyek[idx].nama : "File: " + proyek().file[idx].nama;
  $("popupHapus").classList.add("tampil");
}
$("popupBtnBatal").onclick = () => $("popupHapus").classList.remove("tampil");
$("popupHapus").onclick = e => { if(e.target.id === "popupHapus") $("popupHapus").classList.remove("tampil"); };
$("popupBtnUbah").onclick = () => {
  let baru = prompt("Nama baru:", popupTarget.jenis === "proyek" ? state.proyek[popupTarget.idx].nama : proyek().file[popupTarget.idx].nama);
  if(!baru) return;
  if(popupTarget.jenis === "proyek") state.proyek[popupTarget.idx].nama = baru;
  else proyek().file[popupTarget.idx].nama = baru;
  simpan(); renderProyekFile(); $("popupHapus").classList.remove("tampil");
};
$("popupBtnHapus").onclick = () => {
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
$("btnProyekBaru").onclick = () => {
  let nama = prompt("Nama proyek baru:", "Proyek " + (state.proyek.length + 1)); if(!nama) return;
  state.proyek.push({ nama, file: [{ nama: "index.html", isi: "" }] });
  state.proyekAktif = state.proyek.length - 1; state.fileAktif = 0; simpan(); renderProyekFile(); isiEditor();
};
$("btnFileBaru").onclick = () => {
  let nama = prompt("Nama file baru (contoh: style.css / app.js):", "baru.js"); if(!nama) return;
  proyek().file.push({ nama, isi: "" });
  state.fileAktif = proyek().file.length - 1; simpan(); renderProyekFile(); isiEditor();
};

// ---------- EDITOR ----------
function isiEditor(){
  $("codeBos").value = fileAktif().isi || "";
  updateInfoBaris();
}
function simpanDariEditor(){ if(fileAktif()) fileAktif().isi = $("codeBos").value; simpan(); }
function updateInfoBaris(){
  let v = $("codeBos").value;
  $("infoBaris").textContent = v.split("\n").length + " baris • " + v.length + " karakter";
}
$("codeBos").addEventListener("input", () => {
  riwayatUndo.push($("codeBos").value); if(riwayatUndo.length > 80) riwayatUndo.shift();
  $("infoKetik").textContent = "Mengetik..."; simpanDariEditor(); updateInfoBaris();
  clearTimeout(window._tKetik); window._tKetik = setTimeout(() => $("infoKetik").textContent = "Tersimpan ✓", 800);
});
$("codeBos").addEventListener("keydown", e => {
  if(e.key === "Tab"){ e.preventDefault(); let s = e.target.selectionStart; e.target.value = e.target.value.slice(0, s) + "  " + e.target.value.slice(e.target.selectionEnd); e.target.selectionStart = e.target.selectionEnd = s + 2; }
  if((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s"){ e.preventDefault(); simpanDariEditor(); $("infoKetik").textContent = "Tersimpan ✓"; }
});
document.querySelectorAll("#barSimbol button").forEach(b => {
  b.onclick = () => {
    let t = $("codeBos"), s = t.selectionStart, sisip = b.dataset.sisip;
    t.value = t.value.slice(0, s) + sisip + t.value.slice(t.selectionEnd);
    t.focus(); t.selectionStart = t.selectionEnd = s + sisip.length; simpanDariEditor(); updateInfoBaris();
  };
});
$("btnUndo").onclick = () => { if(!riwayatUndo.length) return; riwayatRedo.push($("codeBos").value); $("codeBos").value = riwayatUndo.pop(); simpanDariEditor(); updateInfoBaris(); };
$("btnRedo").onclick = () => { if(!riwayatRedo.length) return; $("codeBos").value = riwayatRedo.pop(); simpanDariEditor(); updateInfoBaris(); };
$("btnRapikan").onclick = async () => { await kirimKeGroq("perbaiki", "Rapikan kode ini, jangan ubah logikanya. Indentasi rapi.", $("codeBos").value, true); };
$("btnSalin").onclick = async () => { await navigator.clipboard.writeText($("codeBos").value); alert("Disalin!"); };
$("btnTemplate").onclick = () => {
  let t = prompt("Template apa? ketik: html / kalkulator / todo / login", "html"); if(!t) return;
  kirimKeGroq("buat", "Buatkan template " + t + " lengkap, bisa langsung jalan.", "", true);
};
$("btnSimpanVersi").onclick = () => {
  let semua = JSON.parse(localStorage.getItem("mavix_versi") || "[]");
  semua.unshift({ waktu: new Date().toLocaleString("id-ID"), proyek: state.proyekAktif, file: fileAktif().nama, isi: $("codeBos").value });
  localStorage.setItem("mavix_versi", JSON.stringify(semua.slice(0, 30)));
  alert("Versi tersimpan! Lihat di Riwayat.");
};
$("btnRiwayat").onclick = () => {
  let semua = JSON.parse(localStorage.getItem("mavix_versi") || "[]");
  if(!semua.length) return alert("Belum ada versi.");
  let teks = semua.map((v, i) => (i + 1) + ". " + v.waktu + " - " + v.file).join("\n");
  let pilih = prompt("Pilih nomor versi untuk dikembalikan:\n" + teks, "1"); if(!pilih) return;
  let v = semua[parseInt(pilih) - 1]; if(!v) return;
  $("codeBos").value = v.isi; simpanDariEditor(); alert("Dikembalikan ke versi " + v.waktu);
};
$("btnBackup").onclick = () => {
  let blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  let a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "mavix-backup-" + Date.now() + ".json"; a.click();
};
$("btnHapusSimpanan").onclick = () => { if(confirm("Hapus SEMUA proyek?")){ localStorage.removeItem("mavix_v2"); location.reload(); } };

// ---------- PENGATURAN / MODEL ----------
$("renderUrl").value = state.renderUrl;
$("renderUrl").onchange = e => { state.renderUrl = e.target.value.trim(); simpan(); };
document.querySelectorAll(".model-btn").forEach(b => {
  if(b.dataset.model === state.model) b.classList.add("aktif"); else b.classList.remove("aktif");
  b.onclick = () => {
    state.model = b.dataset.model; simpan();
    document.querySelectorAll(".model-btn").forEach(x => x.classList.remove("aktif")); b.classList.add("aktif");
    $("keteranganModel").textContent = { cepat: "GPT-OSS 120B • Groq • Cepat - Untuk cek bug & logika", bikin: "Kimi K2 • Groq • Bikin - Untuk buat kode panjang", pintar: "Nemotron 9B • Groq • Pintar - Untuk mikir logika sulit", gambar: "Llama Scout • Groq • Gambar - Untuk baca gambar" }[state.model];
  };
});
document.querySelectorAll(".mode-btn").forEach(b => {
  b.onclick = () => {
    state.modeDiskusi = b.dataset.mode; simpan();
    document.querySelectorAll(".mode-btn").forEach(x => x.classList.remove("aktif")); b.classList.add("aktif");
  };
  if(b.dataset.mode === state.modeDiskusi) b.classList.add("aktif");
});

// ---------- GROQ - SEMUA KE SINI ----------
function tampilLoading(teks){
  $("loadingTeks").textContent = teks || "Groq sedang mikir...";
  $("loadingGroq").style.display = "grid";
}
function sembunyiLoading(){ $("loadingGroq").style.display = "none"; }
$("btnBatalLoading").onclick = () => { if(controllerAI) controllerAI.abort(); sedangAI = false; sembunyiLoading(); };
$("btnStopAI").onclick = () => { if(controllerAI) controllerAI.abort(); sedangAI = false; sembunyiLoading(); };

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
      body: JSON.stringify({
        mode, model: state.model, pertanyaan,
        kode: kode !== undefined ? kode : $("codeBos").value,
        files: proyek().file, targetBahasa: $("pilihTerjemah").value
      }),
      signal: controllerAI.signal
    });
    let j = await res.json();
    let teks = j.teks || "Tidak ada jawaban dari Groq.";
    $("output").textContent = teks;
    $("waktuHasil").textContent = new Date().toLocaleTimeString("id-ID");
    if(pakaiKeEditor){
      let m = teks.match(/```(?:\w+)?\n([\s\S]*?)```/);
      if(m){ $("codeBos").value = m[1].trim(); simpanDariEditor(); updateInfoBaris(); }
    }
    pindahLayar("hasil");
    return teks;
  } catch(e){
    if(e.name === "AbortError") return "Dibatalkan.";
    $("output").textContent = "❌ Gagal ke Groq: " + e.message + "\n\nCek:\n1. Render masih jalan?\n2. URL Render benar?\n3. Internet nyala?\n\nURL sekarang: " + url;
    pindahLayar("hasil");
  } finally { sedangAI = false; sembunyiLoading(); }
}

// ---------- TOMBOL UTAMA ----------
$("btnJalankan").onclick = () => { simpanDariEditor(); pindahLayar("preview"); jalankanPreview(); };
$("btnCekAI").onclick = () => kirimKeGroq("cek-ai", "Cek kode ini: cari semua bug, typo, ID hilang, dan cacat logika. Jelaskan dengan bahasa Indonesia sederhana.", $("codeBos").value, false);
$("btnPerbaiki").onclick = () => kirimKeGroq("perbaiki", "Perbaiki semua bug & cacat logika di kode ini, jangan ubah maksudnya.", $("codeBos").value, true);
$("btnTerjemah").onclick = () => kirimKeGroq("terjemah", "Terjemahkan ke " + $("pilihTerjemah").value, $("codeBos").value, true);
$("btnJelaskanError").onclick = () => kirimKeGroq("jelaskan", "Jelaskan hasil cek ini dengan bahasa sederhana seperti ke anak SMP: " + $("output").textContent.slice(0, 2000), $("codeBos").value, false);
$("btnTanyaDiskusi").onclick = () => { $("diskusiInput").value = "Jelaskan hasil cek ini: " + $("output").textContent.slice(0, 500); pindahLayar("diskusi"); };
$("btnSalinHasil").onclick = async () => { await navigator.clipboard.writeText($("output").textContent); alert("Hasil disalin!"); };
$("btnChatAI").onclick = () => { if(!$("chatInput").value.trim()) return; kirimKeGroq("jelaskan", $("chatInput").value, $("codeBos").value, false); $("chatInput").value = ""; };
$("btnTesLokal").onclick = () => { $("output").textContent = "✅ App V2 Jalan.\nProyek: " + state.proyek.length + "\nFile di proyek ini: " + proyek().file.length + "\nModel: " + state.model + "\nRender: " + state.renderUrl + "\n\nSemua cek sudah dialihkan ke Groq, tidak ada lagi cek lokal."; pindahLayar("hasil"); };
$("btnTesServer").onclick = async () => {
  try{
    let r = await fetch(state.renderUrl.replace(/\/$/, "") + "/tes"); let j = await r.json();
    $("output").textContent = "☁️ SERVER:\n" + j.teks; pindahLayar("hasil");
  } catch(e){ $("output").textContent = "❌ Server tidak bisa dihubungi: " + e.message + "\nURL: " + state.renderUrl; pindahLayar("hasil"); }
};

// ---------- JETBRAINS MODE PAKAI GROQ ----------
if($("btnJetBrains")){
  $("btnJetBrains").onclick = () => kirimKeGroq("jetbrains",
    "Kamu adalah JetBrains. Analisis kode ini seperti IDE JetBrains: " +
    "1. Daftar semua error / bug dengan nomor baris, " +
    "2. Variabel / fungsi yang tidak terpakai, " +
    "3. ID HTML yang dipanggil di JS tapi tidak ada di HTML, " +
    "4. Fungsi yang bisa disederhanakan, " +
    "5. Saran nama variabel yang lebih jelas, " +
    "6. Di akhir, berikan versi kode yang sudah diperbaiki lengkap dalam 1 blok ``` kode ```. " +
    "Jawab dengan Bahasa Indonesia sederhana.",
    $("codeBos").value, true);
}
if($("btnGantiNama")){
  $("btnGantiNama").onclick = () => {
    let lama = prompt("Nama lama yang mau diganti (contoh: ganti / judul / data):");
    if(!lama) return;
    let baru = prompt("Ganti jadi nama apa? (contoh: gantiJudul / updateJudul):");
    if(!baru) return;
    kirimKeGroq("ganti-nama",
      "Tolong refactor / ganti nama '" + lama + "' menjadi '" + baru + "' di SEMUA file proyek ini, termasuk HTML, CSS, JS. Jangan ubah logika lain. Kembalikan kode file yang sedang dibuka dalam 1 blok ``` kode ``` saja.",
      $("codeBos").value, true);
  };
}
if($("btnBuatTest")){
  $("btnBuatTest").onclick = () => kirimKeGroq("buat-test",
    "Buatkan test otomatis untuk kode ini. Kalau JavaScript, buatkan fungsi test sederhana dengan console.assert. Kalau HTML, buatkan checklist manual apa yang harus dicek. Berikan hasilnya dalam 1 blok ``` kode ```.",
    $("codeBos").value, false);
}
if($("btnBuatDokumen")){
  $("btnBuatDokumen").onclick = () => kirimKeGroq("buat-dokumen",
    "Buatkan dokumentasi untuk kode ini dengan Bahasa Indonesia: apa fungsi tiap bagian, cara pakai, cara ubah, dan hal yang harus hati-hati. Jangan ubah kodenya.",
    $("codeBos").value, false);
}
if($("btnCekKeamanan")){
  $("btnCekKeamanan").onclick = () => kirimKeGroq("cek-keamanan",
    "Kamu adalah security checker JetBrains. Cek kode ini: 1. Apakah ada innerHTML dengan data user yang rawan XSS? 2. Apakah ada eval / password / API key yang bocor? 3. Apakah ada link / fetch yang tidak aman? Jelaskan dengan Bahasa Indonesia sederhana dan kasih cara perbaikinya.",
    $("codeBos").value, false);
}

// ---------- PREVIEW ----------
function jalankanPreview(){
  simpanDariEditor();
  let html = proyek().file.find(f => f.nama.toLowerCase().includes("html"))?.isi || "";
  let css = proyek().file.find(f => f.nama.endsWith(".css"))?.isi || "";
  let js = proyek().file.find(f => f.nama.endsWith(".js"))?.isi || "";
  if(html && css && !html.includes("<style")) html = html.replace("</head>", "<style>" + css + "</style></head>");
  if(html && js && !html.includes("<script") && !html.includes("app.js")) html = html.replace("</body>", "<script>" + js + "<\/script></body>");
  let pembungkus = "<script>window.onerror=function(m,s,l){parent.postMessage({type:'mavix-error',msg:m+' baris '+l},'*');};<\/script>";
  if(html) html = html.replace("<head>", "<head>" + pembungkus);
  $("preview").srcdoc = html || "<h3 style='font-family:sans-serif;padding:20px'>Belum ada index.html di proyek ini. Buat file index.html dulu.</h3>";
  $("kotakErrorPreview").style.display = "none";
}
window.addEventListener("message", e => {
  if(e.data && e.data.type === "mavix-error"){
    $("kotakErrorPreview").style.display = "block";
    $("kotakErrorPreview").textContent = "⚠️ Error di Preview: " + e.data.msg + "\n\nMau dijelaskan Groq? Pencet tombol Cek AI.";
  }
});
$("btnJalankanRender").onclick = async () => {
  simpanDariEditor();
  tampilLoading("Groq sedang cek di server...");
  try{
    let r = await fetch(state.renderUrl.replace(/\/$/, "") + "/jalankan", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ files: proyek().file }) });
    let j = await r.json(); $("output").textContent = j.teks; pindahLayar("hasil");
  } catch(e){ $("output").textContent = "❌ " + e.message; pindahLayar("hasil"); }
  finally{ sembunyiLoading(); }
};

// ---------- DISKUSI ----------
function renderDiskusi(){
  $("diskusiBox").innerHTML = "";
  if(!state.diskusi.length) state.diskusi = [{ dari: "ai", teks: "Halo! Saya M@vix. Tanya apa saja, semua jawaban dari Groq. Mau dibuatkan kode, dijelasin error, atau dicek logikanya?" }];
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
      body: JSON.stringify({ mode: state.modeDiskusi, model: state.model, pertanyaan: teks, kode: $("codeBos").value, files: proyek().file, targetBahasa: $("pilihTerjemah").value }),
      signal: controllerAI.signal
    });
    let j = await res.json();
    state.diskusi.push({ dari: "ai", teks: j.teks || "Tidak ada jawaban." });
    $("badgeDiskusi").style.display = "none";
  } catch(e){
    state.diskusi.push({ dari: "ai", teks: "❌ Gagal ke Groq: " + e.message + ". Cek URL Render di Pengaturan." });
  } finally { sedangAI = false; sembunyiLoading(); renderDiskusi(); simpan(); }
}
$("btnKirimDiskusi").onclick = kirimDiskusi;
$("diskusiInput").addEventListener("keydown", e => { if(e.key === "Enter" && !e.shiftKey){ e.preventDefault(); kirimDiskusi(); } });
$("btnBaruDiskusi").onclick = () => { if(confirm("Hapus semua chat?")){ state.diskusi = []; renderDiskusi(); simpan(); } };
$("inputGambar").onchange = e => {
  let f = e.target.files[0]; if(!f) return;
  let r = new FileReader(); r.onload = () => { $("gambarPreview").src = r.result; $("gambarWrap").style.display = "block"; $("diskusiInput").value = "Tolong jelaskan / perbaiki kode di gambar ini: "; }; r.readAsDataURL(f);
};
$("btnHapusGambar").onclick = () => { $("gambarWrap").style.display = "none"; $("gambarPreview").src = ""; $("inputGambar").value = ""; };

// ---------- INSTALL PWA ----------
let promptInstall = null;
window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); promptInstall = e; });
$("btnInstall").onclick = async () => {
  if(promptInstall){ promptInstall.prompt(); await promptInstall.userChoice; promptInstall = null; }
  else alert("Untuk install: di Chrome HP > titik 3 > Tambahkan ke Layar Utama / Install App");
};

// ---------- MULAI ----------
terapkanTema(); terapkanModeMata(); renderProyekFile(); isiEditor(); renderDiskusi();
if("serviceWorker" in navigator){ navigator.serviceWorker.register("sw.js").catch(() => {}); }
