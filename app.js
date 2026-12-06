// M@vix Code V2 - app.js FINAL: Editor SATU - Nomor + Kode 1 Div + Anti Ngarang Nomor + Klik Baris + Sisa Limit Groq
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

// ---------- NOMOR BARIS UNTUK GROQ - ANTI NGARANG ----------
function denganNomorBaris(isi){
  return (isi || "").split("\n").map((baris, i) => String(i+1).padStart(4,"0") + "| " + baris).join("\n");
}
function tanpaNomorBaris(isi){
  return (isi || "").split("\n").map(b => b.replace(/^\d{4}\|\s?/, "")).join("\n");
}
function sudahAdaNomor(isi){
  return /^\d{4}\|/.test((isi || "").split("\n")[0] || "");
}
function gabungSemuaFile(){
  let hasil = "";
  for(let f of proyek().file){
    let isi = f.isi || "(file ini kosong)";
    if(isi.length > 5000) isi = isi.slice(0, 5000) + "\n... [FILE DIPOTONG]";
    hasil += "===== FILE: " + f.nama + " =====\n" + denganNomorBaris(isi) + "\n\n";
    if(hasil.length > 20000) break;
  }
  return hasil;
}
function hitungTotalKarakterProyek(){ return proyek().file.reduce((t,f)=>t+(f.isi||"").length,0); }

// ---------- HASIL AI BISA DIKLIK -> LOMPAT KE BARIS ----------
function escapeHtml(s){ return (s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
function tampilHasilAI(teks){
  let out = $("output"); if(!out) return;
  let esc = escapeHtml(teks);
  esc = esc.replace(/FILE:\s*([A-Za-z0-9_\-\.\/]+)/g, '<b style="color:#A99AC8">FILE: $1</b>');
  esc = esc.replace(/(?:baris|Baris|BARIS)\s*:?\s*0*(\d+)/g, '<button class="btn-lompat-baris" data-baris="$1" style="background:#A99AC8;color:#fff;border:none;padding:1px 8px;border-radius:999px;font-size:12px;font-weight:800;cursor:pointer">📍 Baris $1</button>');
  esc = esc.replace(/\b0*(\d{1,4})\|/g, '<button class="btn-lompat-baris" data-baris="$1" style="background:#eee;color:#333;border:none;padding:0 6px;border-radius:6px;font-size:11px;cursor:pointer">000$1|</button>');
  out.innerHTML = esc;
  out.querySelectorAll(".btn-lompat-baris").forEach(b=>{
    b.onclick = ()=>{
      let no = parseInt(b.dataset.baris);
      let teksSekitar = out.textContent.slice(0, out.textContent.indexOf("Baris "+b.dataset.baris));
      let mFile = [...teksSekitar.matchAll(/FILE:\s*([A-Za-z0-9_\-\.\/]+)/g)].pop();
      let namaFile = mFile ? mFile[1] : fileAktif().nama;
      let idx = proyek().file.findIndex(f=>f.nama===namaFile || f.nama.endsWith(namaFile) || namaFile.endsWith(f.nama));
      if(idx===-1) idx = state.fileAktif;
      if(idx!==state.fileAktif){ simpanDariEditor(); state.fileAktif=idx; simpan(); renderProyekFile(); isiEditor(); }
      pindahLayar("kode");
      setTimeout(()=>lompatKeBaris(no), 100);
    };
  });
  if($("waktuHasil")) $("waktuHasil").textContent = new Date().toLocaleTimeString("id-ID");
}

// ---------- STATUS GROQ + SISA LIMIT ----------
let limitTerakhir = null;
let detikTungguLimit = 0;
let timerHitungMundur = null;
function buatElemenLimit(){
  if(document.getElementById("infoLimitGroq")) return document.getElementById("infoLimitGroq");
  let status = $("statusGroq"); if(!status) return null;
  let div = document.createElement("div");
  div.id = "infoLimitGroq";
  div.style.cssText = "font-size:10px;line-height:1.4;color:#8A7D6D;font-weight:600;white-space:pre-wrap";
  div.textContent = "Sisa limit: mengecek...";
  status.parentElement.appendChild(div);
  return div;
}
function formatAngka(n){ if(n===null||n===undefined) return "-"; return n.toLocaleString("id-ID"); }
function tampilkanLimitGroq(limit){
  if(!limit) return;
  limitTerakhir = limit;
  let el = buatElemenLimit(); if(!el) return;
  let sisaToken = limit.sisaTokenMenit, limitToken = limit.limitTokenMenit;
  let sisaReq = (limit.sisaRequestHari!==null&&limit.sisaRequestHari!==undefined) ? limit.sisaRequestHari : limit.sisaRequestHariDay;
  let limitReq = limit.limitRequestHari;
  let teks = "";
  if(sisaReq!==null&&sisaReq!==undefined&&limitReq) teks += "Sisa "+formatAngka(sisaReq)+"/"+formatAngka(limitReq)+" request hari ini";
  if(sisaToken!==null&&sisaToken!==undefined&&limitToken){ if(teks) teks+=" • "; teks+=formatAngka(sisaToken)+"/"+formatAngka(limitToken)+" token menit ini"; }
  if(limit.resetTokenMenit) teks+=" • Reset "+limit.resetTokenMenit;
  else if(limit.resetRequestHari) teks+=" • Reset "+limit.resetRequestHari;
  if(!teks) teks = "Sisa limit: tidak ada data dari Groq";
  el.textContent = teks;
  if(sisaToken!==null&&sisaToken!==undefined&&sisaToken<1000){ el.style.color="#f87171"; el.textContent="⚠️ "+teks+" - Token mau habis, tunggu dulu!"; }
  else if(sisaToken!==null&&sisaToken!==undefined&&sisaToken<3000){ el.style.color="#f59e0b"; el.textContent="⚠️ "+teks; }
  else el.style.color="#8A7D6D";
  let kunci = (sisaToken!==null&&sisaToken!==undefined&&sisaToken<500) || (sisaReq===0);
  [$("btnCekAI"),$("btnPerbaiki"),$("btnJetBrains")].forEach(b=>{
    if(!b) return;
    if(kunci){ b.disabled=true; b.style.opacity="0.4"; b.style.filter="grayscale(1)"; }
    else { b.disabled=false; b.style.opacity="1"; b.style.filter="none"; }
  });
  if(limit.tungguDetik&&limit.tungguDetik>0) mulaiHitungMundur(limit.tungguDetik);
}
function mulaiHitungMundur(detik){
  detikTungguLimit = detik;
  if(timerHitungMundur) clearInterval(timerHitungMundur);
  let el = buatElemenLimit();
  timerHitungMundur = setInterval(()=>{
    detikTungguLimit--;
    if(el) el.textContent = "⏳ Tunggu "+detikTungguLimit+" detik lagi, token Groq lagi reset...";
    if(detikTungguLimit<=0){ clearInterval(timerHitungMundur); cekLimitGroq(); }
  },1000);
}
async function cekLimitGroq(){
  let url = (state.renderUrl||"").replace(/\/$/,""); if(!url) return;
  let el = buatElemenLimit(); if(el) el.textContent = "Sisa limit: mengecek...";
  try{
    let r = await fetch(url+"/limit"); let j = await r.json();
    if(j.limit) tampilkanLimitGroq(j.limit);
    else if(el) el.textContent = "Sisa limit: server lama, update server.js dulu";
  }catch(e){ if(el) el.textContent = "Sisa limit: tidak bisa cek, server mati?"; }
}
function setStatusGroq(ok, teks){
  let el = $("statusGroq"); if(!el) return;
  if(ok){ el.textContent="● "+(teks||"Groq Siap"); el.style.color="#4ade80"; }
  else { el.textContent="● "+(teks||"Groq Error"); el.style.color="#f87171"; }
}

// ---------- TEMA ----------
function terapkanTema(){
  document.body.classList.toggle("light", state.tema==="terang");
  if($("btnTema")) $("btnTema").textContent = state.tema==="terang" ? "☀️" : "🌙";
}
if($("btnTema")) $("btnTema").onclick = ()=>{ state.tema = state.tema==="terang" ? "gelap" : "terang"; terapkanTema(); simpan(); };

// ---------- MODE MATA ----------
function terapkanModeMata(){
  document.body.classList.remove("mode-biasa","mode-seharian","mode-gelap-malam");
  if(state.modeMata==="adem") document.body.classList.add("mode-seharian");
  else if(state.modeMata==="malam") document.body.classList.add("mode-gelap-malam");
  else document.body.classList.add("mode-biasa");
  const btn = $("btnMata");
  if(btn) btn.textContent = state.modeMata==="adem" ? "🌙 Adem" : state.modeMata==="malam" ? "🌑 Malam" : "👁️ Biasa";
}
function autoModeMataDariJam(){
  if(localStorage.getItem("mavix_mata_manual")) return;
  let jam = new Date().getHours();
  if(jam>=17||jam<7) state.modeMata="malam";
  else if(jam>=7&&jam<17) state.modeMata="adem";
  else state.modeMata="biasa";
  simpan(); terapkanModeMata();
}
if($("btnMata")){
  $("btnMata").onclick = ()=>{
    localStorage.setItem("mavix_mata_manual","1");
    state.modeMata = state.modeMata==="biasa" ? "adem" : state.modeMata==="adem" ? "malam" : "biasa";
    terapkanModeMata(); simpan();
  };
}
function mulaiPengingatIstirahat(){
  setInterval(()=>{
    if(document.getElementById("bannerIstirahat")) return;
    let div = document.createElement("div");
    div.id="bannerIstirahat";
    div.innerHTML="<span>👁️ Sudah 20 menit. Lihat yang jauh 20 detik dulu.</span><button id='btnIstirahatOk'>Oke</button>";
    document.body.appendChild(div);
    let b=$("btnIstirahatOk"); if(b) b.onclick=()=>div.remove();
    setTimeout(()=>{ if(div) div.remove(); },15000);
  },20*60*1000);
}

// ---------- TABS ----------
document.querySelectorAll(".tab").forEach(btn=>{
  btn.onclick=()=>{
    document.querySelectorAll(".tab").forEach(b=>b.classList.remove("aktif"));
    document.querySelectorAll(".layar").forEach(l=>l.classList.remove("aktif"));
    btn.classList.add("aktif");
    let layar=$("layar"+btn.dataset.layar.charAt(0).toUpperCase()+btn.dataset.layar.slice(1));
    if(layar) layar.classList.add("aktif");
    if(btn.dataset.layar==="preview") jalankanPreview();
    if(btn.dataset.layar==="diskusi"&&$("badgeDiskusi")) $("badgeDiskusi").style.display="none";
  };
});
function pindahLayar(nama){ let b=document.querySelector(`[data-layar="${nama}"]`); if(b) b.click(); }

// ---------- PROYEK & FILE ----------
function renderProyekFile(){
  if(!$("proyekList")||!$("fileList")) return;
  $("proyekList").innerHTML="";
  state.proyek.forEach((p,i)=>{
    let b=document.createElement("button");
    b.textContent=p.nama; b.className=i===state.proyekAktif?"aktif":"";
    b.onclick=()=>{ state.proyekAktif=i; state.fileAktif=0; simpan(); renderProyekFile(); isiEditor(); };
    b.oncontextmenu=e=>{ e.preventDefault(); bukaPopup("proyek",i); };
    $("proyekList").appendChild(b);
  });
  $("fileList").innerHTML="";
  proyek().file.forEach((f,i)=>{
    let b=document.createElement("button");
    b.textContent=f.nama; b.className=i===state.fileAktif?"aktif":"";
    b.onclick=()=>{ simpanDariEditor(); state.fileAktif=i; simpan(); renderProyekFile(); isiEditor(); };
    b.oncontextmenu=e=>{ e.preventDefault(); bukaPopup("file",i); };
    $("fileList").appendChild(b);
  });
  if($("namaFileAktif")) $("namaFileAktif").textContent=fileAktif().nama;
}
let popupTarget=null;
function bukaPopup(jenis,idx){
  popupTarget={jenis,idx};
  if($("popupHapusJudul")) $("popupHapusJudul").textContent=jenis==="proyek" ? "Proyek: "+state.proyek[idx].nama : "File: "+proyek().file[idx].nama;
  if($("popupHapus")) $("popupHapus").classList.add("tampil");
}
if($("popupBtnBatal")) $("popupBtnBatal").onclick=()=>$("popupHapus").classList.remove("tampil");
if($("popupHapus")) $("popupHapus").onclick=e=>{ if(e.target.id==="popupHapus") $("popupHapus").classList.remove("tampil"); };
if($("popupBtnUbah")) $("popupBtnUbah").onclick=()=>{
  let baru=prompt("Nama baru:", popupTarget.jenis==="proyek" ? state.proyek[popupTarget.idx].nama : proyek().file[popupTarget.idx].nama);
  if(!baru) return;
  if(popupTarget.jenis==="proyek") state.proyek[popupTarget.idx].nama=baru;
  else proyek().file[popupTarget.idx].nama=baru;
  simpan(); renderProyekFile(); $("popupHapus").classList.remove("tampil");
};
if($("popupBtnHapus")) $("popupBtnHapus").onclick=()=>{
  if(!confirm("Yakin hapus?")) return;
  if(popupTarget.jenis==="proyek"){
    if(state.proyek.length<=1) return alert("Minimal 1 proyek!");
    state.proyek.splice(popupTarget.idx,1); state.proyekAktif=0; state.fileAktif=0;
  }else{
    if(proyek().file.length<=1) return alert("Minimal 1 file!");
    proyek().file.splice(popupTarget.idx,1); state.fileAktif=0;
  }
  simpan(); renderProyekFile(); isiEditor(); $("popupHapus").classList.remove("tampil");
};
if($("btnProyekBaru")) $("btnProyekBaru").onclick=()=>{
  let nama=prompt("Nama proyek baru:", "Proyek "+(state.proyek.length+1)); if(!nama) return;
  state.proyek.push({nama,file:[{nama:"index.html",isi:""}]});
  state.proyekAktif=state.proyek.length-1; state.fileAktif=0; simpan(); renderProyekFile(); isiEditor();
};
if($("btnFileBaru")) $("btnFileBaru").onclick=()=>{
  let nama=prompt("Nama file baru (contoh: style.css / app.js):","baru.js"); if(!nama) return;
  proyek().file.push({nama,isi:""});
  state.fileAktif=proyek().file.length-1; simpan(); renderProyekFile(); isiEditor();
};

// ---------- IMPORT GITHUB ----------
function ambilTokenGitHub(){
  let token=localStorage.getItem("mavix_github_token")||"";
  if(token) return token;
  let t=prompt("Masukkan Token GitHub (cuma sekali, disimpan di HP ini):\n\nCara bikin:\n1. Buka github.com/settings/tokens\n2. Generate new token (classic)\n3. Centang 'repo'\n4. Copy, paste di sini\n\nKalau repo PUBLIK, kosongkan saja, pencet OK.");
  if(t){ t=t.trim(); localStorage.setItem("mavix_github_token",t); return t; }
  return "";
}
function hapusTokenGitHub(){ localStorage.removeItem("mavix_github_token"); alert("Token GitHub dihapus."); }
function ubahLinkJadiOwnerRepo(input){
  input=input.trim().replace(/^https?:\/\//,"").replace(/\/$/,"").replace(/\.git$/,"");
  let m1=input.match(/github\.com\/([^\/]+)\/([^\/\?#]+)/); if(m1) return {owner:m1[1],repo:m1[2]};
  let m2=input.match(/^([a-z0-9-]+\.github\.io)\/([^\/\?#]+)/i); if(m2) return {owner:m2[1].replace(".github.io",""),repo:m2[2]};
  let m3=input.match(/^([a-z0-9-]+)\.github\.io$/i); if(m3) return {owner:m3[1],repo:m3[1]+".github.io"};
  let m4=input.match(/^([^\/\s]+)\/([^\/\s]+)$/); if(m4) return {owner:m4[1],repo:m4[2]};
  return null;
}
async function importDariGitHub(){
  let urlRepo=prompt("Paste link GitHub APAPUN:\n- https://github.com/mdagus1004-debug/kasirmudah-web\n- https://mdagus1004-debug.github.io/kasirmudah-web/\n- mdagus1004-debug/kasirmudah-web","https://github.com/mdagus1004-debug/kasirmudah-web");
  if(!urlRepo) return;
  let info=ubahLinkJadiOwnerRepo(urlRepo);
  if(!info) return alert("Link tidak kebaca!\nCoba paste:\nhttps://github.com/mdagus1004-debug/kasirmudah-web");
  let owner=info.owner, repo=info.repo;
  if(!confirm("Saya baca sebagai:\nOwner: "+owner+"\nRepo: "+repo+"\n\nBenar? Pencet OK untuk lanjut.")) return;
  let token=ambilTokenGitHub();
  let headers=token ? {"Authorization":"token "+token,"Accept":"application/vnd.github.v3+json"} : {"Accept":"application/vnd.github.v3+json"};
  try{
    let data=null, branchDipakai="";
    for(let branch of ["main","master"]){
      let res=await fetch(`https://api.github.com/repos/${owner}/${repo}/git/trees/${branch}?recursive=1`,{headers});
      if(res.ok){ data=await res.json(); branchDipakai=branch; break; }
      if(res.status===404) continue;
      if(res.status===401){ hapusTokenGitHub(); return alert("❌ Token salah / kadaluarsa! Coba lagi dengan token baru."); }
      if(res.status===403) return alert("❌ GitHub limit habis. Pakai token biar limit 5000x/jam.");
      return alert("❌ Gagal dari GitHub: "+res.status);
    }
    if(!data) return alert("❌ Repo tidak ketemu!\nOwner: "+owner+"\nRepo: "+repo);
    let filePenting=data.tree.filter(f=>f.type==="blob" && /\.(html|css|js|json|md|txt)$/i.test(f.path) && !f.path.includes("node_modules") && !f.path.includes(".git/"));
    if(!filePenting.length) return alert("❌ Tidak ada file html/css/js di repo itu!");
    if(filePenting.length>30){
      if(!confirm("File ada "+filePenting.length+", cuma 30 pertama yang diambil biar HP tidak berat. Lanjut?")) return;
      filePenting=filePenting.slice(0,30);
    }
    let fileBaru=[];
    for(let f of filePenting){
      try{
        let r=await fetch(`https://raw.githubusercontent.com/${owner}/${repo}/${branchDipakai}/${f.path}`,{headers});
        if(r.ok) fileBaru.push({nama:f.path,isi:await r.text()});
      }catch(e){}
    }
    if(!fileBaru.length) return alert("❌ Gagal download isi file!");
    state.proyek.push({nama:repo+" (GitHub)",file:fileBaru});
    state.proyekAktif=state.proyek.length-1; state.fileAktif=0;
    simpan(); renderProyekFile(); isiEditor();
    alert("✅ Berhasil import!\nProyek: "+repo+"\nBranch: "+branchDipakai+"\nFile: "+fileBaru.length+" file");
    pindahLayar("kode");
  }catch(e){ alert("❌ Gagal import: "+e.message); }
}
function buatTombolImportGitHub(){
  if(document.getElementById("btnImportGitHub")) return;
  let btn=document.createElement("button");
  btn.id="btnImportGitHub"; btn.textContent="⬇️ Import dari GitHub";
  btn.style.cssText="padding:9px 14px;border-radius:999px;border:1.5px dashed #A99AC8;background:transparent;color:#8B7AB8;font-weight:800;font-size:13px;cursor:pointer";
  btn.onclick=importDariGitHub;
  let tempat=$("btnProyekBaru");
  if(tempat&&tempat.parentElement) tempat.parentElement.appendChild(btn);
  if(document.getElementById("btnHubungGitHub")) return;
  let btn2=document.createElement("button");
  btn2.id="btnHubungGitHub";
  btn2.textContent=localStorage.getItem("mavix_github_token") ? "🔗 GitHub Terhubung ✓" : "🔗 Hubungkan GitHub";
  btn2.style.cssText="padding:9px 14px;border-radius:999px;border:1.5px solid #A99AC8;background:#A99AC8;color:white;font-weight:800;font-size:13px;cursor:pointer;margin-left:6px";
  btn2.onclick=()=>{
    if(localStorage.getItem("mavix_github_token")){
      if(confirm("GitHub sudah terhubung. Mau putuskan / hapus token?")){ hapusTokenGitHub(); btn2.textContent="🔗 Hubungkan GitHub"; }
    }else{
      let t=ambilTokenGitHub();
      if(t){ btn2.textContent="🔗 GitHub Terhubung ✓"; alert("✅ GitHub terhubung! Sekarang bisa import repo PRIVATE juga."); }
    }
  };
  if(tempat&&tempat.parentElement) tempat.parentElement.appendChild(btn2);
}

// ---------- EDITOR SATU - NOMOR + KODE 1 DIV ----------
const TINGGI_BARIS = 22;
let _sedangRenderSatu = false;
function ambilKodeDariSatu(){
  let isi=$("editorSatuIsi"); if(!isi) return $("codeBos") ? $("codeBos").value : "";
  let teks="";
  isi.querySelectorAll(".baris-kode .kode").forEach((el,i)=>{
    if(i>0) teks+="\n";
    teks+=el.innerText.replace(/\u00a0/g,"");
  });
  return teks;
}
function renderEditorSatu(){
  let isi=$("editorSatuIsi"); let ta=$("codeBos");
  if(!isi||!ta) return;
  if(_sedangRenderSatu) return;
  _sedangRenderSatu=true;
  let scrollTop = $("editorSatu") ? $("editorSatu").scrollTop : 0;
  let lines=(ta.value||"").split("\n");
  let pos=ta.selectionStart||0;
  let barisKursor=(ta.value||"").slice(0,pos).split("\n").length;
  let html="";
  lines.forEach((t,i)=>{
    let tampil=t===""?"&nbsp;":escapeHtml(t);
    html+='<div class="baris-kode'+(i+1===barisKursor?' aktif':'')+'" data-baris="'+(i+1)+'"><span class="no">'+(i+1)+'</span><span class="kode">'+tampil+'</span></div>';
  });
  isi.innerHTML=html;
  isi.querySelectorAll(".baris-kode").forEach(div=>{
    div.addEventListener("click",()=>{
      let no=parseInt(div.dataset.baris);
      let lines2=(ta.value||"").split("\n");
      let p=0; for(let i=0;i<no-1;i++) p+=lines2[i].length+1;
      ta.selectionStart=p; ta.selectionEnd=p+lines2[no-1].length;
      updateNomorBaris();
    });
  });
  if($("editorSatu")) $("editorSatu").scrollTop=scrollTop;
  _sedangRenderSatu=false;
}
function isiEditor(){ if(!$("codeBos")) return; $("codeBos").value=fileAktif().isi||""; updateInfoBaris(); renderEditorSatu(); }
function simpanDariEditor(){
  if(!fileAktif()) return;
  if($("editorSatuIsi") && document.activeElement===$("editorSatuIsi")){
    fileAktif().isi=ambilKodeDariSatu();
    if($("codeBos")) $("codeBos").value=fileAktif().isi;
  } else if($("codeBos")){
    fileAktif().isi=$("codeBos").value;
  }
  simpan();
}
function updateInfoBaris(){
  if(!$("codeBos")||!$("infoBaris")) return;
  let v=$("codeBos").value;
  $("infoBaris").textContent=v.split("\n").length+" baris • "+v.length+" karakter";
  updateNomorBaris();
}
function updateNomorBaris(){
  let ta=$("codeBos"); if(!ta) return;
  let pos=ta.selectionStart||0;
  let barisKursor=(ta.value||"").slice(0,pos).split("\n").length;
  let kolom=pos-(ta.value||"").lastIndexOf("\n",pos-1);
  renderEditorSatu();
  if($("infoKolom")) $("infoKolom").textContent="Baris "+barisKursor+", Kolom "+kolom;
  let ln=$("lineNumbers"); if(ln) ln.innerHTML="";
  if(hasilCari.length){
    let isi=$("editorSatuIsi"); if(!isi) return;
    let semua=isi.querySelectorAll(".baris-kode");
    hasilCari.forEach(no=>{ if(semua[no-1]) semua[no-1].classList.add("ketemu"); });
    if(indexCari>=0 && hasilCari[indexCari] && semua[hasilCari[indexCari]-1]) semua[hasilCari[indexCari]-1].classList.add("ketemu-aktif");
  }
}
function lompatKeBaris(noBaris){
  let ta=$("codeBos"); if(!ta) return;
  let lines=(ta.value||"").split("\n");
  if(noBaris<1) noBaris=1;
  if(noBaris>lines.length) noBaris=lines.length;
  let pos=0;
  for(let i=0;i<noBaris-1;i++) pos+=lines[i].length+1;
  ta.selectionStart=pos; ta.selectionEnd=pos+lines[noBaris-1].length;
  renderEditorSatu();
  let isi=$("editorSatuIsi"); let wadah=$("editorSatu");
  if(isi&&wadah){
    let target=isi.querySelector('[data-baris="'+noBaris+'"]');
    if(target){
      wadah.scrollTop=target.offsetTop - 5*TINGGI_BARIS;
      isi.querySelectorAll(".baris-kode").forEach(d=>d.classList.remove("aktif"));
      target.classList.add("aktif");
      target.scrollIntoView({block:"center"});
    }
  }
  updateNomorBaris();
}

// ---------- MESIN PENCARI ----------
let hasilCari=[]; let indexCari=-1; let kataCariTerakhir="";
function jalankanCari(){
  let input=$("inputCari"); let kata=input ? input.value.trim() : "";
  let ta=$("codeBos"); if(!ta) return;
  hasilCari=[]; indexCari=-1; kataCariTerakhir=kata;
  if(!kata){
    if($("cariInfo")) $("cariInfo").textContent="0 / 0";
    if($("cariHasilBaris")) $("cariHasilBaris").textContent="—";
    updateNomorBaris(); return;
  }
  let lines=ta.value.split("\n"); let kataBawah=kata.toLowerCase();
  lines.forEach((line,i)=>{ if(line.toLowerCase().includes(kataBawah)) hasilCari.push(i+1); });
  if($("cariInfo")) $("cariInfo").textContent=hasilCari.length ? "1 / "+hasilCari.length : "0 / 0";
  if($("cariHasilBaris")) $("cariHasilBaris").textContent=hasilCari.length ? "Ketemu di baris: "+hasilCari.join(", ") : "Tidak ketemu: "+kata;
  if(hasilCari.length) lompatKeHasilCari(0); else updateNomorBaris();
}
function lompatKeHasilCari(idx){
  if(!hasilCari.length) return;
  indexCari=((idx%hasilCari.length)+hasilCari.length)%hasilCari.length;
  let noBaris=hasilCari[indexCari];
  let lines=$("codeBos").value.split("\n");
  let pos=0; for(let i=0;i<noBaris-1;i++) pos+=lines[i].length+1;
  let lineText=lines[noBaris-1]||"";
  let startKata=lineText.toLowerCase().indexOf(kataCariTerakhir.toLowerCase()); if(startKata===-1) startKata=0;
  $("codeBos").selectionStart=pos+startKata; $("codeBos").selectionEnd=pos+startKata+kataCariTerakhir.length;
  if($("cariInfo")) $("cariInfo").textContent=(indexCari+1)+" / "+hasilCari.length;
  if($("cariHasilBaris")) $("cariHasilBaris").textContent="Baris "+noBaris+" • "+lineText.trim().slice(0,60);
  lompatKeBaris(noBaris);
}
function bukaCari(){
  let bar=$("cariBar"); if(bar) bar.style.display="flex";
  let inp=$("inputCari"); if(inp){ inp.focus(); inp.select(); }
}
function tutupCari(){
  let bar=$("cariBar"); if(bar) bar.style.display="none";
  hasilCari=[]; indexCari=-1;
  if($("cariHasilBaris")) $("cariHasilBaris").textContent="—";
  if($("cariInfo")) $("cariInfo").textContent="0 / 0";
  updateNomorBaris();
  if($("editorSatuIsi")) $("editorSatuIsi").focus();
}
function cariDiSemuaFile(){
  let kata=prompt("Cari di SEMUA file proyek ini:\nContoh: TablesDB / listLog / license.js","TablesDB");
  if(!kata) return;
  let hasil=[];
  proyek().file.forEach(f=>{
    (f.isi||"").split("\n").forEach((line,i)=>{
      if(line.toLowerCase().includes(kata.toLowerCase())) hasil.push(f.nama+" : baris "+(i+1)+" → "+line.trim().slice(0,70));
    });
  });
  if(!hasil.length) return alert("Tidak ketemu '"+kata+"' di proyek ini.");
  let pilih=prompt("Ketemu "+hasil.length+":\n\n"+hasil.slice(0,20).join("\n")+"\n\nKetik nama file yang mau dibuka (contoh: bos.js):",hasil[0].split(" : ")[0]);
  if(!pilih) return;
  let idx=proyek().file.findIndex(f=>f.nama===pilih);
  if(idx===-1) return alert("File tidak ketemu: "+pilih);
  simpanDariEditor(); state.fileAktif=idx; simpan(); renderProyekFile(); isiEditor();
  setTimeout(()=>{ if($("inputCari")) $("inputCari").value=kata; bukaCari(); jalankanCari(); },200);
}
function gantiSemuaDiFile(){
  let lama=prompt("Ganti kata apa? Contoh: TablesDB", $("inputCari") ? $("inputCari").value : "");
  if(!lama) return;
  let baru=prompt("Ganti jadi apa? Contoh: Databases","");
  if(baru===null) return;
  let isi=$("codeBos").value;
  let jumlah=isi.split(lama).length-1;
  if(!jumlah) return alert("Tidak ketemu '"+lama+"' di file ini.");
  if(!confirm("Ganti "+jumlah+" tempat:\n'"+lama+"' → '"+baru+"'\n\nLanjut?")) return;
  $("codeBos").value=isi.split(lama).join(baru);
  simpanDariEditor(); updateInfoBaris(); renderEditorSatu();
  alert("✅ Berhasil ganti "+jumlah+" tempat!");
}
if($("editorSatuIsi")){
  $("editorSatuIsi").addEventListener("input",()=>{
    let teks=ambilKodeDariSatu();
    if($("codeBos")) $("codeBos").value=teks;
    riwayatUndo.push(teks); if(riwayatUndo.length>80) riwayatUndo.shift();
    if($("infoKetik")) $("infoKetik").textContent="Mengetik..."; simpanDariEditor(); updateInfoBaris();
    clearTimeout(window._tKetik); window._tKetik=setTimeout(()=>{ if($("infoKetik")) $("infoKetik").textContent="Tersimpan ✓"; },800);
  });
  $("editorSatuIsi").addEventListener("click",updateNomorBaris);
  $("editorSatuIsi").addEventListener("keyup",updateNomorBaris);
  $("editorSatuIsi").addEventListener("keydown",e=>{
    if(e.key==="Tab"){ e.preventDefault(); document.execCommand("insertText",false,"  "); }
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="s"){ e.preventDefault(); simpanDariEditor(); if($("infoKetik")) $("infoKetik").textContent="Tersimpan ✓"; }
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="f"){ e.preventDefault(); bukaCari(); }
    if(e.key==="Escape"&&$("cariBar")&&$("cariBar").style.display==="flex"){ tutupCari(); }
  });
}
if($("codeBos")){
  $("codeBos").addEventListener("input",()=>{ renderEditorSatu(); });
}
if($("inputCari")){
  $("inputCari").addEventListener("input",jalankanCari);
  $("inputCari").addEventListener("keydown",e=>{
    if(e.key==="Enter"){ e.preventDefault(); lompatKeHasilCari(indexCari+1); }
    if(e.key==="Escape"){ tutupCari(); }
  });
}
if($("btnCariBawah")) $("btnCariBawah").onclick=()=>lompatKeHasilCari(indexCari+1);
if($("btnCariAtas")) $("btnCariAtas").onclick=()=>lompatKeHasilCari(indexCari-1);
if($("btnBukaCari")) $("btnBukaCari").onclick=bukaCari;
if($("btnCariTutup")) $("btnCariTutup").onclick=tutupCari;
if($("btnLompatBaris")) $("btnLompatBaris").onclick=()=>{
  let total=$("codeBos").value.split("\n").length;
  let n=prompt("Lompat ke baris berapa? (1 - "+total+")","1");
  if(!n) return;
  n=parseInt(n);
  if(isNaN(n)||n<1||n>total) return alert("Baris tidak ada!");
  lompatKeBaris(n);
};
document.querySelectorAll("#barSimbol button").forEach(b=>{
  b.onclick=()=>{
    let isi=$("editorSatuIsi"); if(!isi) return;
    isi.focus();
    document.execCommand("insertText",false,b.dataset.sisip);
    let teks=ambilKodeDariSatu(); if($("codeBos")) $("codeBos").value=teks;
    simpanDariEditor(); updateInfoBaris(); renderEditorSatu();
  };
});
if($("btnUndo")) $("btnUndo").onclick=()=>{ if(!riwayatUndo.length) return; riwayatRedo.push($("codeBos").value); $("codeBos").value=riwayatUndo.pop(); simpanDariEditor(); updateInfoBaris(); renderEditorSatu(); };
if($("btnRedo")) $("btnRedo").onclick=()=>{ if(!riwayatRedo.length) return; $("codeBos").value=riwayatRedo.pop(); simpanDariEditor(); updateInfoBaris(); renderEditorSatu(); };
if($("btnRapikan")) $("btnRapikan").onclick=async()=>{ await kirimKeGroq("perbaiki","Rapikan kode ini, jangan ubah logikanya. Indentasi rapi.",$("codeBos").value,true); };
if($("btnSalin")) $("btnSalin").onclick=async()=>{ await navigator.clipboard.writeText($("codeBos").value); alert("Disalin!"); };
if($("btnTemplate")) $("btnTemplate").onclick=()=>{
  let t=prompt("Template apa? ketik: html / kalkulator / todo / login","html"); if(!t) return;
  kirimKeGroq("buat","Buatkan template "+t+" lengkap, bisa langsung jalan.","",true);
};
if($("btnSimpanVersi")) $("btnSimpanVersi").onclick=()=>{
  let semua=JSON.parse(localStorage.getItem("mavix_versi")||"[]");
  semua.unshift({waktu:new Date().toLocaleString("id-ID"),proyek:state.proyekAktif,file:fileAktif().nama,isi:$("codeBos").value});
  localStorage.setItem("mavix_versi",JSON.stringify(semua.slice(0,30)));
  alert("Versi tersimpan! Lihat di Riwayat.");
};
if($("btnRiwayat")) $("btnRiwayat").onclick=()=>{
  let semua=JSON.parse(localStorage.getItem("mavix_versi")||"[]");
  if(!semua.length) return alert("Belum ada versi.");
  let teks=semua.map((v,i)=>(i+1)+". "+v.waktu+" - "+v.file).join("\n");
  let pilih=prompt("Pilih nomor versi untuk dikembalikan:\n"+teks,"1"); if(!pilih) return;
  let v=semua[parseInt(pilih)-1]; if(!v) return;
  $("codeBos").value=v.isi; simpanDariEditor(); renderEditorSatu(); alert("Dikembalikan ke versi "+v.waktu);
};
if($("btnBackup")) $("btnBackup").onclick=()=>{
  let blob=new Blob([JSON.stringify(state,null,2)],{type:"application/json"});
  let a=document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="mavix-backup-"+Date.now()+".json"; a.click();
};
if($("btnHapusSimpanan")) $("btnHapusSimpanan").onclick=()=>{ if(confirm("Hapus SEMUA proyek?")){ localStorage.removeItem("mavix_v2"); location.reload(); } };

// ---------- PENGATURAN / MODEL ----------
if($("renderUrl")){ $("renderUrl").value=state.renderUrl; $("renderUrl").onchange=e=>{ state.renderUrl=e.target.value.trim(); simpan(); }; }
document.querySelectorAll(".model-btn").forEach(b=>{
  if(b.dataset.model===state.model) b.classList.add("aktif"); else b.classList.remove("aktif");
  b.onclick=()=>{
    state.model=b.dataset.model; simpan();
    document.querySelectorAll(".model-btn").forEach(x=>x.classList.remove("aktif")); b.classList.add("aktif");
    if($("keteranganModel")) $("keteranganModel").textContent={cepat:"GPT-OSS 120B • Groq • Cepat",bikin:"Kimi K2 • Groq • Bikin",pintar:"Nemotron 9B • Groq • Pintar",gambar:"Llama Scout • Groq • Gambar"}[state.model];
    cekLimitGroq();
  };
});
document.querySelectorAll(".mode-btn").forEach(b=>{
  b.onclick=()=>{ state.modeDiskusi=b.dataset.mode; simpan(); document.querySelectorAll(".mode-btn").forEach(x=>x.classList.remove("aktif")); b.classList.add("aktif"); };
  if(b.dataset.mode===state.modeDiskusi) b.classList.add("aktif");
});

// ---------- GROQ ----------
function tampilLoading(teks){ if($("loadingTeks")) $("loadingTeks").textContent=teks||"Groq sedang mikir..."; if($("loadingGroq")) $("loadingGroq").style.display="grid"; }
function sembunyiLoading(){ if($("loadingGroq")) $("loadingGroq").style.display="none"; }
if($("btnBatalLoading")) $("btnBatalLoading").onclick=()=>{ if(controllerAI) controllerAI.abort(); sedangAI=false; sembunyiLoading(); };
if($("btnStopAI")) $("btnStopAI").onclick=()=>{ if(controllerAI) controllerAI.abort(); sedangAI=false; sembunyiLoading(); };
async function kirimKeGroq(mode, pertanyaan, kode, pakaiKeEditor=false){
  if(sedangAI) return alert("Tunggu, Groq masih mikir...");
  if(limitTerakhir&&limitTerakhir.sisaTokenMenit!==null&&limitTerakhir.sisaTokenMenit<500){
    if(!confirm("Token Groq tinggal "+limitTerakhir.sisaTokenMenit+". Tetap paksa kirim? Bisa kena 429.")) return;
  }
  simpanDariEditor();
  let url=(state.renderUrl||"").replace(/\/$/,"");
  if(!url) return alert("Isi dulu URL Render di Pengaturan!");
  let kodeKirim = kode;
  if(kodeKirim && !sudahAdaNomor(kodeKirim) && mode!=="buat"){
    kodeKirim = denganNomorBaris(kodeKirim);
  }
  if(kodeKirim && kodeKirim.length>20000) kodeKirim=kodeKirim.slice(0,20000)+"\n... [DIPOTONG ANTI 413]";
  sedangAI=true; tampilLoading("Groq sedang cek bug + logika...");
  controllerAI=new AbortController();
  try{
    let res=await fetch(url+"/ai",{
      method:"POST", headers:{"Content-Type":"application/json"},
      body:JSON.stringify({mode,model:state.model,pertanyaan,kode:kodeKirim!==undefined ? kodeKirim : $("codeBos").value,files:[],targetBahasa:$("pilihTerjemah") ? $("pilihTerjemah").value : ""}),
      signal:controllerAI.signal
    });
    if(res.status===413){
      setStatusGroq(false,"Groq Error 413");
      if($("output")) $("output").textContent="❌ 413 - KEGEDEN!";
      pindahLayar("hasil"); return "413";
    }
    let j=await res.json();
    if(j.limit) tampilkanLimitGroq(j.limit);
    let teks=j.teks||"Tidak ada jawaban dari Groq.";
    if(teks.includes("❌")) setStatusGroq(false,"Groq Error"); else setStatusGroq(true,"Groq Siap");
    tampilHasilAI(teks);
    if(pakaiKeEditor){
      let m=teks.match(/```(?:\w+)?\n([\s\S]*?)```/);
      if(m){
        let bersih = tanpaNomorBaris(m[1].trim());
        if(bersih.length>20){
          $("codeBos").value=bersih; simpanDariEditor(); updateInfoBaris(); renderEditorSatu();
        }
      }
    }
    pindahLayar("hasil");
    return teks;
  }catch(e){
    if(e.name==="AbortError") return "Dibatalkan.";
    setStatusGroq(false,"Groq Error - Server Mati?");
    if($("output")) $("output").textContent="❌ Gagal ke Groq: "+e.message;
    pindahLayar("hasil");
  }finally{ sedangAI=false; sembunyiLoading(); }
}

// ---------- TOMBOL UTAMA ----------
if($("btnJalankan")) $("btnJalankan").onclick=()=>{ simpanDariEditor(); pindahLayar("preview"); jalankanPreview(); };
if($("btnCekAI")) $("btnCekAI").onclick=()=>{
  let total=hitungTotalKarakterProyek();
  if(total>20000){
    let pilih=prompt("Proyek ini besar ("+total+" karakter, "+proyek().file.length+" file).\n\nKetik:\n1 = Cek semua file tapi dipotong (cepat)\n2 = Cek file yang sedang dibuka saja (paling aman, anti 413)\n\nPilih 1 atau 2?","2");
    if(pilih==="2") return kirimKeGroq("cek-ai","Cek file ini saja, cari bug + cacat logika. Bahasa Indonesia sederhana.",$("codeBos").value,false);
    if(pilih!=="1") return;
  }
  kirimKeGroq("cek-ai","Cek SEMUA file di 1 proyek ini. Cari: 1. Bug antar file, 2. ID di HTML dipanggil di JS tapi tidak ada, 3. Variabel beda nama antar file, 4. File tidak terpakai, 5. Typo, cacat logika. Jelaskan per file + nama file + nomor baris. Bahasa Indonesia sederhana.",gabungSemuaFile(),false);
};
if($("btnPerbaiki")) $("btnPerbaiki").onclick=()=>kirimKeGroq("perbaiki","Perbaiki bug di file yang sedang dibuka saja, jangan ubah maksudnya.",$("codeBos").value,true);
if($("btnTerjemah")) $("btnTerjemah").onclick=()=>kirimKeGroq("terjemah","Terjemahkan ke "+($("pilihTerjemah") ? $("pilihTerjemah").value : ""),$("codeBos").value,true);
if($("btnJelaskanError")) $("btnJelaskanError").onclick=()=>kirimKeGroq("jelaskan","Jelaskan hasil cek ini bahasa sederhana seperti ke anak SMP: "+($("output") ? $("output").textContent.slice(0,2000) : ""),gabungSemuaFile(),false);
if($("btnTanyaDiskusi")) $("btnTanyaDiskusi").onclick=()=>{ if($("diskusiInput")) $("diskusiInput").value="Jelaskan hasil cek 1 proyek ini: "+($("output") ? $("output").textContent.slice(0,500) : ""); pindahLayar("diskusi"); };
if($("btnSalinHasil")) $("btnSalinHasil").onclick=async()=>{ await navigator.clipboard.writeText($("output").textContent); alert("Hasil disalin!"); };
if($("btnChatAI")) $("btnChatAI").onclick=()=>{ if(!$("chatInput").value.trim()) return; kirimKeGroq("jelaskan",$("chatInput").value,gabungSemuaFile(),false); $("chatInput").value=""; };

// ---------- TES LOKAL ----------
if($("btnTesLokal")) $("btnTesLokal").onclick=()=>{
  simpanDariEditor();
  let masalah=[];
  proyek().file.forEach(f=>{ if(!f.isi||!f.isi.trim()) masalah.push("File "+f.nama+" masih kosong"); });
  proyek().file.forEach(f=>{
    let idsDiJS=[...(f.isi||"").matchAll(/getElementById\(['"]([^'"]+)['"]\)/g)].map(m=>m[1]);
    idsDiJS.forEach(id=>{
      let ada=proyek().file.some(h=>h.nama.toLowerCase().includes("html") && (h.isi.includes('id="'+id+'"') || h.isi.includes("id='"+id+"'")));
      if(!ada) masalah.push("ID '"+id+"' dipanggil di "+f.nama+" tapi tidak ada di HTML manapun");
    });
  });
  let hasil="🧪 TES LOKAL 1 PROYEK PENUH:\n\nProyek: "+proyek().nama+"\nFile: "+proyek().file.length+" ("+proyek().file.map(f=>f.nama).join(", ")+")\nTotal: "+hitungTotalKarakterProyek()+" karakter\n\n";
  if(!masalah.length) hasil+="✅ Tidak ada masalah ketemu dari cek lokal antar file.";
  else hasil+="⚠️ MASALAH:\n"+masalah.map(m=>"- "+m).join("\n");
  tampilHasilAI(hasil); pindahLayar("hasil");
};
if($("btnTesServer")) $("btnTesServer").onclick=async()=>{
  if($("output")) $("output").textContent="⏳ Lagi tes Groq beneran..."; pindahLayar("hasil");
  try{
    let r=await fetch(state.renderUrl.replace(/\/$/,"")+"/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:"jelaskan",model:state.model,pertanyaan:"Jawab hanya dengan kata: OK",kode:"",files:[]})});
    let j=await r.json();
    if(j.limit) tampilkanLimitGroq(j.limit);
    let teks=j.teks||"";
    if(teks.includes("❌")){ setStatusGroq(false,"Groq Error"); tampilHasilAI("❌ GROQ GAGAL:\n\n"+teks); }
    else { setStatusGroq(true,"Groq Siap"); tampilHasilAI("✅ GROQ BENERAN JALAN!\n\nJawaban: "+teks.slice(0,500)); }
  }catch(e){ setStatusGroq(false,"Groq Error"); tampilHasilAI("❌ Server tidak bisa dihubungi: "+e.message); }
};

// ---------- JETBRAINS ----------
if($("btnJetBrains")) $("btnJetBrains").onclick=()=>kirimKeGroq("jetbrains","Kamu adalah JetBrains. Analisis SEMUA file di 1 proyek ini: 1. Error per file + nomor baris, 2. Fungsi antar file yang tidak ada / salah nama, 3. ID HTML hilang, 4. File tidak terpakai, 5. Saran nama variabel, 6. Versi diperbaiki per file dalam blok ``` kode ```. Bahasa Indonesia sederhana.",gabungSemuaFile(),false);
if($("btnGantiNama")) $("btnGantiNama").onclick=()=>{ let lama=prompt("Nama lama:"); if(!lama) return; let baru=prompt("Ganti jadi:"); if(!baru) return; kirimKeGroq("ganti-nama","Ganti nama '"+lama+"' menjadi '"+baru+"' di SEMUA file. Kembalikan kode dalam 1 blok ``` kode ```.",gabungSemuaFile(),false); };
if($("btnBuatTest")) $("btnBuatTest").onclick=()=>kirimKeGroq("buat-test","Buatkan test otomatis untuk SEMUA file di proyek ini dengan console.assert, termasuk test antar file. Dalam 1 blok ``` kode ```.",gabungSemuaFile(),false);
if($("btnBuatDokumen")) $("btnBuatDokumen").onclick=()=>kirimKeGroq("buat-dokumen","Buatkan dokumentasi Bahasa Indonesia untuk SEMUA file: fungsi tiap file, hubungan antar file, cara pakai.",gabungSemuaFile(),false);
if($("btnCekKeamanan")) $("btnCekKeamanan").onclick=()=>kirimKeGroq("cek-keamanan","Cek keamanan SEMUA file: XSS, eval, password / API key bocor, fetch tidak aman. Sebutkan nama file-nya.",gabungSemuaFile(),false);

// ---------- PREVIEW ----------
function jalankanPreview(){
  simpanDariEditor();
  let html=proyek().file.find(f=>f.nama.toLowerCase().includes("html"))?.isi||"";
  let css=proyek().file.filter(f=>f.nama.endsWith(".css")).map(f=>f.isi).join("\n");
  let js=proyek().file.filter(f=>f.nama.endsWith(".js")).map(f=>f.isi).join("\n");
  if(html&&css&&!html.includes("<style")) html=html.replace("</head>","<style>"+css+"</style></head>");
  if(html&&js&&!html.includes("<script")&&!html.includes("app.js")) html=html.replace("</body>","<script>"+js+"<\/script></body>");
  let pembungkus="<script>window.onerror=function(m,s,l){parent.postMessage({type:'mavix-error',msg:m+' baris '+l},'*');};<\/script>";
  if(html) html=html.replace("<head>","<head>"+pembungkus);
  if($("preview")) $("preview").srcdoc=html||"<h3 style='font-family:sans-serif;padding:20px'>Belum ada index.html. Buat file index.html dulu.</h3>";
  if($("kotakErrorPreview")) $("kotakErrorPreview").style.display="none";
}
window.addEventListener("message",e=>{ if(e.data&&e.data.type==="mavix-error"&&$("kotakErrorPreview")){ $("kotakErrorPreview").style.display="block"; $("kotakErrorPreview").textContent="⚠️ Error di Preview: "+e.data.msg; } });
if($("btnJalankanRender")) $("btnJalankanRender").onclick=async()=>{
  simpanDariEditor(); tampilLoading("Groq sedang cek di server...");
  try{ let r=await fetch(state.renderUrl.replace(/\/$/,"")+"/jalankan",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({files:proyek().file})}); let j=await r.json(); if(j.limit) tampilkanLimitGroq(j.limit); tampilHasilAI("☁️ PREDIKSI GROQ (bukan jalanin beneran):\n\n"+j.teks); pindahLayar("hasil"); }
  catch(e){ tampilHasilAI("❌ "+e.message); pindahLayar("hasil"); }
  finally{ sembunyiLoading(); }
};

// ---------- DISKUSI ----------
function renderDiskusi(){
  if(!$("diskusiBox")) return;
  $("diskusiBox").innerHTML="";
  if(!state.diskusi.length) state.diskusi=[{dari:"ai",teks:"Halo! Saya M@vix. Saya bisa cek 1 proyek penuh (semua file), bukan 1 file saja."}];
  state.diskusi.forEach(d=>{
    let div=document.createElement("div");
    div.className="bubble"+(d.dari==="saya" ? " saya" : "");
    let html=d.teks.replace(/```(?:\w+)?\n([\s\S]*?)```/g,(m,kode)=>"<pre>"+kode.replace(/</g,"&lt;")+"</pre><button class='btn-pakai-kode' data-kode='"+encodeURIComponent(tanpaNomorBaris(kode))+"'>⬇️ Pakai Kode Ini</button>");
    div.innerHTML=html.replace(/\n/g,"<br>");
    $("diskusiBox").appendChild(div);
  });
  $("diskusiBox").querySelectorAll(".btn-pakai-kode").forEach(b=>{ b.onclick=()=>{ $("codeBos").value=decodeURIComponent(b.dataset.kode); simpanDariEditor(); updateInfoBaris(); renderEditorSatu(); pindahLayar("kode"); alert("Kode dimasukkan ke editor!"); }; });
  $("diskusiBox").scrollTop=$("diskusiBox").scrollHeight;
}
async function kirimDiskusi(){
  let teks=$("diskusiInput").value.trim(); if(!teks||sedangAI) return;
  state.diskusi.push({dari:"saya",teks}); $("diskusiInput").value=""; renderDiskusi(); simpan();
  simpanDariEditor(); sedangAI=true; tampilLoading("Groq sedang mikir..."); controllerAI=new AbortController();
  try{
    let res=await fetch(state.renderUrl.replace(/\/$/,"")+"/ai",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({mode:state.modeDiskusi,model:state.model,pertanyaan:teks,kode:gabungSemuaFile(),files:[],targetBahasa:$("pilihTerjemah") ? $("pilihTerjemah").value : ""}),signal:controllerAI.signal});
    let j=await res.json();
    if(j.limit) tampilkanLimitGroq(j.limit);
    state.diskusi.push({dari:"ai",teks:j.teks||"Tidak ada jawaban."});
    if((j.teks||"").includes("❌")) setStatusGroq(false,"Groq Error"); else setStatusGroq(true,"Groq Siap");
    if($("badgeDiskusi")) $("badgeDiskusi").style.display="none";
  }catch(e){ setStatusGroq(false,"Groq Error"); state.diskusi.push({dari:"ai",teks:"❌ Gagal ke Groq: "+e.message}); }
  finally{ sedangAI=false; sembunyiLoading(); renderDiskusi(); simpan(); }
}
if($("btnKirimDiskusi")) $("btnKirimDiskusi").onclick=kirimDiskusi;
if($("diskusiInput")) $("diskusiInput").addEventListener("keydown",e=>{ if(e.key==="Enter"&&!e.shiftKey){ e.preventDefault(); kirimDiskusi(); } });
if($("btnBaruDiskusi")) $("btnBaruDiskusi").onclick=()=>{ if(confirm("Hapus semua chat?")){ state.diskusi=[]; renderDiskusi(); simpan(); } };
if($("inputGambar")) $("inputGambar").onchange=e=>{ let f=e.target.files[0]; if(!f) return; let r=new FileReader(); r.onload=()=>{ $("gambarPreview").src=r.result; $("gambarWrap").style.display="block"; $("diskusiInput").value="Tolong jelaskan / perbaiki kode di gambar ini: "; }; r.readAsDataURL(f); };
if($("btnHapusGambar")) $("btnHapusGambar").onclick=()=>{ $("gambarWrap").style.display="none"; $("gambarPreview").src=""; $("inputGambar").value=""; };

// ---------- INSTALL PWA ----------
let promptInstall=null;
window.addEventListener("beforeinstallprompt",e=>{ e.preventDefault(); promptInstall=e; });
if($("btnInstall")) $("btnInstall").onclick=async()=>{ if(promptInstall){ promptInstall.prompt(); await promptInstall.userChoice; promptInstall=null; } else alert("Untuk install: di Chrome HP > titik 3 > Tambahkan ke Layar Utama / Install App"); };

// ---------- AUTO UPDATE ----------
let swBaru=null; let sudahReloadUpdate=false;
function tampilkanBannerUpdate(){
  if(document.getElementById("bannerUpdate")) return;
  let div=document.createElement("div"); div.id="bannerUpdate";
  div.style.cssText="position:fixed;left:12px;right:12px;bottom:12px;z-index:9999;background:#A99AC8;color:white;padding:12px;border-radius:12px;display:flex;gap:8px;align-items:center;justify-content:space-between;box-shadow:0 8px 30px rgba(0,0,0,.25);font-size:14px";
  div.innerHTML="<span>🔄 Ada update baru dari GitHub!</span><button id='btnUpdateSekarang' style='background:white;color:#6D28D9;border:none;padding:8px 12px;border-radius:8px;font-weight:bold'>Update</button>";
  document.body.appendChild(div);
  let btn=$("btnUpdateSekarang");
  if(btn) btn.onclick=()=>{ if(swBaru&&swBaru.postMessage) swBaru.postMessage("SKIP_WAITING"); setTimeout(()=>location.reload(),300); };
}
function buatTombolUpdate(){
  if(document.getElementById("btnCekUpdate")) return;
  let btn=document.createElement("button"); btn.id="btnCekUpdate"; btn.textContent="🔄 Cek Update";
  btn.style.cssText="position:fixed;bottom:12px;right:12px;z-index:9998;background:#A99AC8;color:white;border:none;padding:10px 14px;border-radius:999px;font-size:13px;font-weight:800;box-shadow:0 4px 15px rgba(0,0,0,.2)";
  btn.onclick=async()=>{
    btn.textContent="⏳ Mengecek...";
    try{
      if("serviceWorker" in navigator){
        let reg=await navigator.serviceWorker.getRegistration();
        if(reg) await reg.update();
        if("caches" in window){ let keys=await caches.keys(); await Promise.all(keys.map(k=>caches.delete(k))); }
        alert("Update dicek! Kalau ada versi baru, aplikasi akan reload."); location.reload(); return;
      }
      location.reload();
    }catch(e){ alert("Gagal cek update: "+e.message); btn.textContent="🔄 Cek Update"; }
  };
  document.body.appendChild(btn);
}
function daftarServiceWorker(){
  if(!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("sw.js").then(reg=>{
    reg.update(); setInterval(()=>reg.update(),60000);
    reg.addEventListener("updatefound",()=>{
      let baru=reg.installing; if(!baru) return;
      baru.addEventListener("statechange",()=>{ if(baru.state==="installed"&&navigator.serviceWorker.controller){ swBaru=baru; tampilkanBannerUpdate(); } });
    });
    if(reg.waiting){ swBaru=reg.waiting; tampilkanBannerUpdate(); }
  }).catch(()=>{});
  navigator.serviceWorker.addEventListener("controllerchange",()=>{ if(sudahReloadUpdate) return; sudahReloadUpdate=true; location.reload(); });
}

// ---------- MULAI ----------
terapkanTema(); terapkanModeMata(); autoModeMataDariJam(); mulaiPengingatIstirahat();
renderProyekFile(); isiEditor(); renderDiskusi();
daftarServiceWorker();
buatTombolUpdate();
buatTombolImportGitHub();
setTimeout(renderEditorSatu,300);
setTimeout(cekLimitGroq,500);
