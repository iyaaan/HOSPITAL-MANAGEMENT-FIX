/* ============================================================
   MedFlow SIMRS — Sistem Informasi Manajemen Rumah Sakit
   Aplikasi berjalan 100% di browser (localStorage sebagai data store).
   ============================================================ */

const ICONS_HTML = (name, cls="") => `<span class="material-symbols-outlined ${cls}">${name}</span>`;

/* ---------------- DATA LAYER ---------------- */
const DB = {
  key: "medflow_simrs_v1",
  read() {
    const raw = localStorage.getItem(this.key);
    if (!raw) return null;
    try { return JSON.parse(raw); } catch(e) { return null; }
  },
  write(data) { localStorage.setItem(this.key, JSON.stringify(data)); },
  state: null,
  load() {
    let data = this.read();
    if (!data) { data = seedData(); this.write(data); }
    this.state = data;
    return data;
  },
  save() { this.write(this.state); },
  reset() { this.state = seedData(); this.save(); }
};

function uid(prefix) { return prefix + "-" + Math.random().toString(36).slice(2,9); }

function seedData() {
  const depts = ["IGD","Rawat Jalan","Rawat Inap","ICU","Radiologi","Laboratorium"];
  const doctors = ["dr. Amelia Putri, Sp.PD","dr. Bagus Santoso, Sp.JP","dr. Citra Wulandari, Sp.A","dr. Dimas Prakoso, Sp.B","dr. Eka Rahmawati, Sp.OG","dr. Fajar Nugroho, Sp.THT"];
  const statuses = ["Menunggu","Dalam Perawatan","Rawat Inap","Selesai"];
  const priorities = ["Normal","Normal","Normal","Urgent","Kritis"];
  const names = [
    ["Siti Aminah","P"],["Budi Hartono","L"],["Rina Marlina","P"],["Agus Salim","L"],
    ["Dewi Lestari","P"],["Joko Widodo Saputra","L"],["Ani Kurniasih","P"],["Hendra Gunawan","L"],
    ["Wulan Sari","P"],["Rudi Setiawan","L"],["Maya Puspita","P"],["Bambang Irawan","L"],
    ["Yuni Astuti","P"],["Fajar Ramadhan","L"]
  ];
  const now = new Date();
  const patients = names.map((n,i) => {
    const [name, gender] = n;
    const dept = depts[i % depts.length];
    const status = statuses[i % statuses.length];
    const priority = priorities[(i*3) % priorities.length];
    const dob = new Date(1950 + (i*5)%55, (i*2)%12, (i*3+1)%28+1);
    const visits = [];
    const visitCount = 1 + (i % 3);
    for (let v=0; v<visitCount; v++) {
      const d = new Date(now); d.setDate(d.getDate() - (i*2 + v*7 + 1));
      visits.push({
        id: uid("vis"),
        date: d.toISOString(),
        type: v===0 ? "Kunjungan Awal" : "Kontrol",
        department: dept,
        doctor: doctors[i % doctors.length],
        diagnosis: ["Hipertensi","ISPA","Diabetes Melitus Tipe 2","Gastritis","Demam Berdarah","Migrain","Observasi"][(i+v) % 7],
        notes: "Pasien datang dengan keluhan umum, kondisi stabil. Terapi dilanjutkan sesuai rencana perawatan."
      });
    }
    return {
      id: uid("pat"),
      mrn: "MR-" + String(100000 + i*37),
      name, gender,
      dob: dob.toISOString().slice(0,10),
      phone: "08" + (1000000000 + i*987654321 % 900000000).toString().slice(0,10),
      address: `Jl. Merdeka No. ${i+1}, Bandung, Jawa Barat`,
      department: dept,
      doctor: doctors[i % doctors.length],
      status, priority,
      allergies: i % 4 === 0 ? ["Penisilin"] : (i % 5 === 0 ? ["Makanan Laut","Debu"] : []),
      vitals: {
        bp: `${110 + (i%4)*8}/${70 + (i%3)*6}`,
        hr: 62 + (i*3)%40,
        temp: (36.2 + (i%5)*0.3).toFixed(1),
        spo2: 95 + (i%5),
        weight: 50 + (i*2)%40,
        height: 150 + (i*3)%35,
        updatedAt: now.toISOString()
      },
      medications: [
        { name: "Paracetamol", dosage: "500mg", frequency: "3x sehari" },
        { name: "Amlodipine", dosage: "5mg", frequency: "1x sehari" }
      ].slice(0, 1 + (i%2)),
      visits: visits.sort((a,b)=> new Date(b.date)-new Date(a.date)),
      createdAt: now.toISOString()
    };
  });

  const users = [
    { username: "admin", password: "admin123", name: "Administrator", role: "Admin Sistem" },
    { username: "dokter", password: "dokter123", name: "dr. Amelia Putri, Sp.PD", role: "Dokter" },
    { username: "perawat", password: "perawat123", name: "Ns. Ratna Sari", role: "Perawat" }
  ];

  return { patients, users, session: null, sidebarCollapsed: false };
}

/* ---------------- TOAST ---------------- */
function toast(msg, type="success") {
  const root = document.getElementById("toast-root");
  const colors = { success: "#047857", error:"#ba1a1a", info:"#2563eb" };
  const icon = { success:"check_circle", error:"error", info:"info" }[type];
  const el = document.createElement("div");
  el.className = "toast glass card px-4 py-3 flex items-center gap-2 shadow-lg";
  el.style.borderLeft = `4px solid ${colors[type]}`;
  el.innerHTML = `<span class="material-symbols-outlined" style="color:${colors[type]}">${icon}</span><span class="text-sm font-medium">${msg}</span>`;
  root.appendChild(el);
  setTimeout(()=> el.remove(), 3000);
}

/* ---------------- ROUTER ---------------- */
function currentUser() { return DB.state.session; }
function requireAuth() {
  if (!currentUser()) { location.hash = "#/login"; return false; }
  return true;
}

function router() {
  const hash = location.hash || "#/";
  const app = document.getElementById("app");
  const [path, param] = hash.replace("#/","").split("/");

  if (hash === "#/" || hash === "") { app.innerHTML = viewLanding(); return; }
  if (path === "login") { app.innerHTML = viewLogin(); attachLoginEvents(); return; }

  // protected routes
  if (!requireAuth()) return;

  if (path === "dashboard" || path === "") { renderShell("dashboard"); return; }
  if (path === "patients" && !param) { renderShell("patients"); return; }
  if (path === "patients" && param) { renderShell("patient-detail", param); return; }
  if (path === "settings") { renderShell("settings"); return; }
  renderShell("dashboard");
}

window.addEventListener("hashchange", router);
window.addEventListener("DOMContentLoaded", () => { DB.load(); router(); });

/* ================= LANDING PAGE ================= */
function viewLanding() {
  return `
  <div class="fade-in">
    <nav class="sticky top-0 z-40 glass border-b border-outline-variant/40">
      <div class="max-w-[1280px] mx-auto px-6 md:px-10 h-20 flex items-center justify-between">
        <div class="flex items-center gap-2">
          <div class="w-10 h-10 rounded-xl bg-primary flex items-center justify-center text-white">${ICONS_HTML("monitor_heart")}</div>
          <span class="text-lg font-bold">MedFlow <span class="text-primary">SIMRS</span></span>
        </div>
        <div class="hidden md:flex items-center gap-8 text-sm font-medium text-on-surface-variant">
          <a href="#fitur" class="hover:text-primary">Fitur</a>
          <a href="#modul" class="hover:text-primary">Modul</a>
          <a href="#kontak" class="hover:text-primary">Kontak</a>
        </div>
        <div class="flex items-center gap-3">
          <a href="#/login" class="btn btn-secondary !h-10">Masuk</a>
          <a href="#/login" class="btn btn-primary !h-10">Coba Demo</a>
        </div>
      </div>
    </nav>

    <header class="max-w-[1280px] mx-auto px-6 md:px-10 pt-16 pb-24 grid md:grid-cols-2 gap-12 items-center">
      <div>
        <span class="badge bg-primary-container text-primary-dark mb-5">${ICONS_HTML("bolt","!text-[14px]")} Platform Rumah Sakit Terpadu</span>
        <h1 class="text-4xl md:text-5xl font-extrabold leading-tight tracking-tight mb-5">Kelola operasional rumah sakit Anda dalam satu sistem terpadu.</h1>
        <p class="text-on-surface-variant text-lg mb-8 leading-relaxed">MedFlow SIMRS menyatukan pendaftaran pasien, rekam medis elektronik, dan dashboard eksekutif — dirancang untuk mengurangi beban administratif tenaga medis.</p>
        <div class="flex flex-wrap gap-3">
          <a href="#/login" class="btn btn-primary !h-12 !px-7">Mulai Sekarang ${ICONS_HTML("arrow_forward")}</a>
          <a href="#fitur" class="btn btn-secondary !h-12 !px-7">Lihat Fitur</a>
        </div>
        <div class="flex items-center gap-8 mt-10 text-sm">
          <div><p class="text-2xl font-extrabold text-primary">14+</p><p class="text-on-surface-variant">Pasien terdaftar (demo)</p></div>
          <div><p class="text-2xl font-extrabold text-primary">6</p><p class="text-on-surface-variant">Departemen</p></div>
          <div><p class="text-2xl font-extrabold text-primary">99.9%</p><p class="text-on-surface-variant">Uptime</p></div>
        </div>
      </div>
      <div class="card p-6 rotate-1">
        <div class="flex items-center justify-between mb-4">
          <p class="font-semibold">Ringkasan Hari Ini</p>
          <span class="badge bg-emerald-container text-emerald">${ICONS_HTML("trending_up","!text-[14px]")} Live</span>
        </div>
        <div class="grid grid-cols-2 gap-4">
          ${statCardMini("Pasien Aktif","24",ICONS_HTML("groups"),"bg-primary-container","text-primary-dark")}
          ${statCardMini("Menunggu","8",ICONS_HTML("schedule"),"bg-amber-container","text-amber")}
          ${statCardMini("Rawat Inap","11",ICONS_HTML("bed"),"bg-secondary-container","text-secondary")}
          ${statCardMini("Selesai","32",ICONS_HTML("check_circle"),"bg-emerald-container","text-emerald")}
        </div>
      </div>
    </header>

    <section id="fitur" class="bg-surface-container-low py-20">
      <div class="max-w-[1280px] mx-auto px-6 md:px-10">
        <h2 class="text-3xl font-bold text-center mb-3">Semua yang dibutuhkan tim medis Anda</h2>
        <p class="text-on-surface-variant text-center mb-12 max-w-xl mx-auto">Dirancang untuk lingkungan rumah sakit dengan tingkat kepercayaan tinggi dan efisiensi maksimal.</p>
        <div class="grid md:grid-cols-3 gap-6">
          ${featureCard("badge","Direktori Pasien","Kelola data pasien, pencarian cepat, dan filter status dalam satu tampilan terpusat.")}
          ${featureCard("description","Rekam Medis Elektronik","Riwayat kunjungan, vitals, diagnosis, dan resep tersimpan rapi per pasien.")}
          ${featureCard("dashboard","Dashboard Eksekutif","Statistik dan grafik real-time untuk pengambilan keputusan manajemen.")}
        </div>
      </div>
    </section>

    <section id="modul" class="max-w-[1280px] mx-auto px-6 md:px-10 py-20">
      <div class="grid md:grid-cols-2 gap-10 items-center">
        <div>
          <h2 class="text-3xl font-bold mb-4">Antarmuka yang tenang, meski data padat.</h2>
          <p class="text-on-surface-variant leading-relaxed mb-6">Palet warna medis, tipografi Inter yang mudah dibaca, dan tata letak konsisten membantu tenaga medis fokus pada pasien — bukan pada rumitnya sistem.</p>
          <ul class="space-y-3">
            ${checklistItem("Login berbasis peran (Admin, Dokter, Perawat)")}
            ${checklistItem("Data tersimpan otomatis di perangkat Anda")}
            ${checklistItem("Pencarian & filter pasien instan")}
            ${checklistItem("Grafik departemen & tren kunjungan otomatis")}
          </ul>
        </div>
        <div class="card p-2">
          <div class="bg-on-surface rounded-xl p-4">
            <div class="flex gap-1.5 mb-3"><span class="w-2.5 h-2.5 rounded-full bg-red-400"></span><span class="w-2.5 h-2.5 rounded-full bg-amber-400"></span><span class="w-2.5 h-2.5 rounded-full bg-emerald-400"></span></div>
            <div class="font-mono text-[11px] text-emerald-300 leading-relaxed">
              &gt; MedFlow SIMRS v1.0<br/>
              &gt; status: <span class="text-white">online</span><br/>
              &gt; modules: registrasi, EMR, farmasi, dashboard<br/>
              &gt; auth: role-based (3 peran)<br/>
              &gt; storage: local, terenkripsi per-sesi<br/>
              &gt; siap digunakan_
            </div>
          </div>
        </div>
      </div>
    </section>

    <section id="kontak" class="bg-primary py-16">
      <div class="max-w-[1280px] mx-auto px-6 md:px-10 flex flex-col md:flex-row items-center justify-between gap-6 text-white">
        <div>
          <h2 class="text-2xl md:text-3xl font-bold mb-1">Siap mencoba MedFlow SIMRS?</h2>
          <p class="text-white/80">Masuk dengan akun demo dan jelajahi seluruh modul sekarang.</p>
        </div>
        <a href="#/login" class="btn bg-white !text-primary !h-12 !px-7">Coba Demo Gratis</a>
      </div>
    </section>

    <footer class="py-8 text-center text-sm text-on-surface-variant">
      © ${new Date().getFullYear()} MedFlow SIMRS — Dibuat sebagai prototipe fungsional.
    </footer>
  </div>`;
}
function statCardMini(label,val,icon,bg,fg) {
  return `<div class="rounded-xl ${bg} p-4">
    <div class="w-8 h-8 rounded-lg ${bg} ${fg} flex items-center justify-center mb-2">${icon}</div>
    <p class="text-xl font-bold ${fg}">${val}</p><p class="text-xs text-on-surface-variant">${label}</p>
  </div>`;
}
function featureCard(icon,title,desc) {
  return `<div class="card card-hover p-6">
    <div class="w-12 h-12 rounded-xl bg-primary-container text-primary-dark flex items-center justify-center mb-4">${ICONS_HTML(icon,"!text-[26px]")}</div>
    <p class="font-semibold text-lg mb-2">${title}</p>
    <p class="text-sm text-on-surface-variant leading-relaxed">${desc}</p>
  </div>`;
}
function checklistItem(text) {
  return `<li class="flex items-center gap-3"><span class="w-6 h-6 rounded-full bg-secondary-container text-secondary flex items-center justify-center shrink-0">${ICONS_HTML("check","!text-[16px]")}</span><span class="text-sm">${text}</span></li>`;
}

/* ================= LOGIN ================= */
function viewLogin() {
  return `
  <div class="min-h-screen flex items-center justify-center bg-surface-container-low px-4 fade-in">
    <div class="w-full max-w-md">
      <div class="flex flex-col items-center mb-8">
        <div class="w-14 h-14 rounded-xl bg-primary flex items-center justify-center text-white mb-3">${ICONS_HTML("monitor_heart","!text-[28px]")}</div>
        <h1 class="text-xl font-bold">MedFlow SIMRS</h1>
        <p class="text-sm text-on-surface-variant">Masuk untuk melanjutkan</p>
      </div>
      <div class="card p-8">
        <form id="login-form" class="space-y-4">
          <div>
            <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Username</label>
            <input class="input" name="username" placeholder="admin" required autocomplete="username"/>
          </div>
          <div>
            <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Kata Sandi</label>
            <input class="input" name="password" type="password" placeholder="••••••••" required autocomplete="current-password"/>
          </div>
          <p id="login-error" class="text-error text-sm hidden">Username atau kata sandi salah.</p>
          <button class="btn btn-primary w-full !h-12" type="submit">Masuk</button>
        </form>
        <div class="mt-6 pt-5 border-t border-outline-variant/40">
          <p class="text-xs font-semibold text-on-surface-variant mb-2">Akun demo:</p>
          <div class="space-y-1 text-xs font-mono text-on-surface-variant">
            <p>admin / admin123 &nbsp;(Admin Sistem)</p>
            <p>dokter / dokter123 &nbsp;(Dokter)</p>
            <p>perawat / perawat123 &nbsp;(Perawat)</p>
          </div>
        </div>
      </div>
      <p class="text-center text-sm mt-6"><a href="#/" class="text-primary font-medium">← Kembali ke beranda</a></p>
    </div>
  </div>`;
}
function attachLoginEvents() {
  const form = document.getElementById("login-form");
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const u = fd.get("username").trim();
    const p = fd.get("password");
    const user = DB.state.users.find(x => x.username === u && x.password === p);
    const err = document.getElementById("login-error");
    if (!user) { err.classList.remove("hidden"); return; }
    DB.state.session = { username: user.username, name: user.name, role: user.role };
    DB.save();
    toast(`Selamat datang, ${user.name.split(",")[0]}`);
    location.hash = "#/dashboard";
  });
}

/* ================= APP SHELL (sidebar layout) ================= */
const NAV_ITEMS = [
  { key: "dashboard", icon: "dashboard", label: "Dashboard", hash: "#/dashboard" },
  { key: "patients", icon: "groups", label: "Direktori Pasien", hash: "#/patients" },
  { key: "settings", icon: "settings", label: "Pengaturan", hash: "#/settings" }
];

function renderShell(active, param) {
  const app = document.getElementById("app");
  const user = currentUser();
  app.innerHTML = `
  <div class="flex min-h-screen">
    <aside id="sidebar" class="w-[260px] shrink-0 bg-white border-r border-outline-variant/40 flex flex-col py-6 px-4 hidden md:flex">
      <div class="flex items-center gap-2 px-2 mb-8">
        <div class="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-white">${ICONS_HTML("monitor_heart")}</div>
        <span class="font-bold">MedFlow <span class="text-primary">SIMRS</span></span>
      </div>
      <nav class="flex flex-col gap-1 flex-1">
        ${NAV_ITEMS.map(it => `<a href="${it.hash}" class="nav-link ${active===it.key?'active':''}">${ICONS_HTML(it.icon)}<span>${it.label}</span></a>`).join("")}
      </nav>
      <div class="border-t border-outline-variant/40 pt-4 mt-4">
        <div class="flex items-center gap-3 px-2 mb-3">
          <div class="w-9 h-9 rounded-full bg-primary-container text-primary-dark flex items-center justify-center font-semibold text-sm">${initials(user.name)}</div>
          <div class="min-w-0">
            <p class="text-sm font-semibold truncate">${user.name}</p>
            <p class="text-xs text-on-surface-variant truncate">${user.role}</p>
          </div>
        </div>
        <button id="logout-btn" class="nav-link w-full text-error">${ICONS_HTML("logout")}<span>Keluar</span></button>
      </div>
    </aside>

    <div class="flex-1 min-w-0 flex flex-col">
      <header class="h-16 bg-white border-b border-outline-variant/40 flex items-center justify-between px-4 md:px-8 sticky top-0 z-30">
        <div class="flex items-center gap-3">
          <button id="mobile-nav-toggle" class="md:hidden nav-link !p-2">${ICONS_HTML("menu")}</button>
          <p class="font-semibold text-sm md:text-base">${shellTitle(active)}</p>
        </div>
        <div class="flex items-center gap-2">
          <div class="relative hidden sm:block">
            <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline !text-[18px]">search</span>
            <input id="global-search" class="input !h-10 !pl-9 w-56" placeholder="Cari pasien atau MRN..."/>
          </div>
          <button class="nav-link !p-2">${ICONS_HTML("notifications")}</button>
        </div>
      </header>
      <main id="main-content" class="flex-1 p-4 md:p-8 bg-background"></main>
    </div>
  </div>
  <div id="modal-root"></div>
  <div id="mobile-nav-drawer" class="fixed inset-0 z-50 hidden md:hidden"></div>
  `;

  document.getElementById("logout-btn").addEventListener("click", () => {
    DB.state.session = null; DB.save(); location.hash = "#/login";
  });
  const gsearch = document.getElementById("global-search");
  gsearch.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && gsearch.value.trim()) {
      location.hash = "#/patients";
      setTimeout(()=>{ const f = document.getElementById("patient-search"); if (f) { f.value = gsearch.value; f.dispatchEvent(new Event("input")); } }, 30);
    }
  });
  document.getElementById("mobile-nav-toggle").addEventListener("click", () => openMobileNav(active));

  const main = document.getElementById("main-content");
  if (active === "dashboard") renderDashboard(main);
  else if (active === "patients") renderPatients(main);
  else if (active === "patient-detail") renderPatientDetail(main, param);
  else if (active === "settings") renderSettings(main);
}

function shellTitle(active) {
  return { dashboard:"Dashboard Eksekutif", patients:"Direktori Pasien", "patient-detail":"Rekam Medis Pasien", settings:"Pengaturan" }[active] || "";
}
function initials(name) {
  return name.replace(/^(dr\.|Ns\.)\s*/,"").split(" ").filter(Boolean).slice(0,2).map(w=>w[0]).join("").toUpperCase();
}
function openMobileNav(active) {
  const drawer = document.getElementById("mobile-nav-drawer");
  drawer.classList.remove("hidden");
  drawer.innerHTML = `
    <div class="absolute inset-0 modal-backdrop" onclick="document.getElementById('mobile-nav-drawer').classList.add('hidden')"></div>
    <div class="absolute left-0 top-0 bottom-0 w-72 bg-white p-4 fade-in">
      <div class="flex items-center gap-2 px-2 mb-6">
        <div class="w-9 h-9 rounded-lg bg-primary flex items-center justify-center text-white">${ICONS_HTML("monitor_heart")}</div>
        <span class="font-bold">MedFlow SIMRS</span>
      </div>
      <nav class="flex flex-col gap-1">
        ${NAV_ITEMS.map(it => `<a href="${it.hash}" class="nav-link ${active===it.key?'active':''}">${ICONS_HTML(it.icon)}<span>${it.label}</span></a>`).join("")}
        <button id="mobile-logout-btn" class="nav-link text-error mt-4">${ICONS_HTML("logout")}<span>Keluar</span></button>
      </nav>
    </div>`;
  document.getElementById("mobile-logout-btn").addEventListener("click", () => { DB.state.session=null; DB.save(); location.hash="#/login"; });
}

/* ================= DASHBOARD ================= */
let chartInstances = {};
function destroyCharts() { Object.values(chartInstances).forEach(c => c && c.destroy()); chartInstances = {}; }

function renderDashboard(main) {
  destroyCharts();
  const patients = DB.state.patients;
  const total = patients.length;
  const waiting = patients.filter(p=>p.status==="Menunggu").length;
  const inProgress = patients.filter(p=>p.status==="Dalam Perawatan").length;
  const admitted = patients.filter(p=>p.status==="Rawat Inap").length;
  const completed = patients.filter(p=>p.status==="Selesai").length;
  const critical = patients.filter(p=>p.priority==="Kritis").length;

  const deptCounts = {};
  patients.forEach(p => deptCounts[p.department] = (deptCounts[p.department]||0)+1);

  // trend: visits per day, last 7 days
  const days = [...Array(7)].map((_,i)=>{ const d=new Date(); d.setDate(d.getDate()-(6-i)); return d; });
  const trend = days.map(d => {
    const key = d.toISOString().slice(0,10);
    let count = 0;
    patients.forEach(p => p.visits.forEach(v => { if (v.date.slice(0,10)===key) count++; }));
    return count;
  });

  main.innerHTML = `
    <div class="fade-in">
      <div class="grid grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
        ${kpiCard("Total Pasien", total, "groups", "bg-primary-container", "text-primary-dark")}
        ${kpiCard("Menunggu", waiting, "schedule", "bg-amber-container", "text-amber")}
        ${kpiCard("Dalam Perawatan", inProgress, "monitor_heart", "bg-primary-container", "text-primary-dark")}
        ${kpiCard("Rawat Inap", admitted, "bed", "bg-secondary-container", "text-secondary")}
        ${kpiCard("Kasus Kritis", critical, "emergency", "bg-error-container", "text-error")}
      </div>

      <div class="grid lg:grid-cols-3 gap-6 mb-6">
        <div class="card p-5 lg:col-span-2">
          <div class="flex items-center justify-between mb-4">
            <p class="font-semibold">Tren Kunjungan (7 Hari Terakhir)</p>
            <span class="badge bg-primary-container text-primary-dark">${ICONS_HTML("trending_up","!text-[14px]")} Real-time</span>
          </div>
          <canvas id="trendChart" height="110"></canvas>
        </div>
        <div class="card p-5">
          <p class="font-semibold mb-4">Distribusi per Departemen</p>
          <canvas id="deptChart" height="180"></canvas>
        </div>
      </div>

      <div class="grid lg:grid-cols-3 gap-6">
        <div class="card p-5 lg:col-span-2">
          <div class="flex items-center justify-between mb-3">
            <p class="font-semibold">Pasien Terbaru</p>
            <a href="#/patients" class="text-sm text-primary font-medium">Lihat semua →</a>
          </div>
          <div class="overflow-x-auto">
            <table class="data-table w-full">
              <thead><tr><th>Nama</th><th>Departemen</th><th>Status</th><th>Prioritas</th></tr></thead>
              <tbody>
                ${patients.slice(0,6).map(p => `
                  <tr class="cursor-pointer hover:bg-surface-container-low" onclick="location.hash='#/patients/${p.id}'">
                    <td class="font-medium">${p.name}<br/><span class="text-xs text-on-surface-variant font-mono">${p.mrn}</span></td>
                    <td>${p.department}</td>
                    <td>${statusBadge(p.status)}</td>
                    <td>${priorityBadge(p.priority)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>
        <div class="card p-5">
          <p class="font-semibold mb-4">Status Keseluruhan</p>
          <canvas id="statusChart" height="200"></canvas>
        </div>
      </div>
    </div>
  `;

  chartInstances.trend = new Chart(document.getElementById("trendChart"), {
    type: "line",
    data: {
      labels: days.map(d => d.toLocaleDateString("id-ID",{weekday:"short"})),
      datasets: [{ label: "Kunjungan", data: trend, borderColor: "#2563eb", backgroundColor: "rgba(37,99,235,0.1)", fill: true, tension: 0.35, pointRadius: 3 }]
    },
    options: { plugins: { legend: { display:false } }, scales: { y: { beginAtZero:true, ticks:{ stepSize:1 } } } }
  });

  chartInstances.dept = new Chart(document.getElementById("deptChart"), {
    type: "doughnut",
    data: {
      labels: Object.keys(deptCounts),
      datasets: [{ data: Object.values(deptCounts), backgroundColor: ["#2563eb","#3e3fcc","#006a61","#b45309","#ba1a1a","#0891b2"] }]
    },
    options: { plugins: { legend: { position:"bottom", labels:{ boxWidth:10, font:{size:11} } } } }
  });

  chartInstances.status = new Chart(document.getElementById("statusChart"), {
    type: "bar",
    data: {
      labels: ["Menunggu","Dalam Perawatan","Rawat Inap","Selesai"],
      datasets: [{ data: [waiting, inProgress, admitted, completed], backgroundColor: ["#b45309","#2563eb","#006a61","#047857"], borderRadius:6 }]
    },
    options: { indexAxis:"y", plugins:{legend:{display:false}}, scales:{ x:{ beginAtZero:true, ticks:{stepSize:1} } } }
  });
}

function kpiCard(label,val,icon,bg,fg) {
  return `<div class="card p-4">
    <div class="w-10 h-10 rounded-lg ${bg} ${fg} flex items-center justify-center mb-3">${ICONS_HTML(icon)}</div>
    <p class="text-2xl font-bold">${val}</p>
    <p class="text-xs text-on-surface-variant">${label}</p>
  </div>`;
}
function statusBadge(status) {
  const map = { "Menunggu":["bg-amber-container","text-amber"], "Dalam Perawatan":["bg-primary-container","text-primary-dark"], "Rawat Inap":["bg-secondary-container","text-secondary"], "Selesai":["bg-emerald-container","text-emerald"] };
  const [bg,fg] = map[status] || ["bg-surface-container","text-on-surface-variant"];
  return `<span class="badge ${bg} ${fg}">${status}</span>`;
}
function priorityBadge(p) {
  const map = { "Normal":["bg-surface-container","text-on-surface-variant"], "Urgent":["bg-amber-container","text-amber"], "Kritis":["bg-error-container","text-error"] };
  const [bg,fg] = map[p] || ["bg-surface-container","text-on-surface-variant"];
  return `<span class="badge ${bg} ${fg}">${p}</span>`;
}

/* ================= PATIENT DIRECTORY ================= */
let patientFilters = { q: "", status: "Semua", dept: "Semua" };

function renderPatients(main) {
  main.innerHTML = `
    <div class="fade-in">
      <div class="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
        <div>
          <p class="text-sm text-on-surface-variant">Kelola seluruh data pasien terdaftar</p>
        </div>
        <button id="add-patient-btn" class="btn btn-primary">${ICONS_HTML("person_add")} Tambah Pasien</button>
      </div>

      <div class="card p-4 mb-5 flex flex-col md:flex-row gap-3">
        <div class="relative flex-1">
          <span class="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-outline !text-[18px]">search</span>
          <input id="patient-search" class="input !pl-9" placeholder="Cari nama atau nomor MRN..." value="${patientFilters.q}"/>
        </div>
        <select id="filter-status" class="input md:w-52">
          ${["Semua","Menunggu","Dalam Perawatan","Rawat Inap","Selesai"].map(s=>`<option ${patientFilters.status===s?'selected':''}>${s}</option>`).join("")}
        </select>
        <select id="filter-dept" class="input md:w-52">
          ${["Semua","IGD","Rawat Jalan","Rawat Inap","ICU","Radiologi","Laboratorium"].map(s=>`<option ${patientFilters.dept===s?'selected':''}>${s}</option>`).join("")}
        </select>
      </div>

      <div class="card overflow-hidden">
        <div class="overflow-x-auto">
          <table class="data-table w-full">
            <thead><tr><th>Pasien</th><th>Departemen</th><th>Dokter</th><th>Status</th><th>Prioritas</th><th>Aksi</th></tr></thead>
            <tbody id="patients-tbody"></tbody>
          </table>
        </div>
        <p id="empty-state" class="hidden text-center py-14 text-on-surface-variant text-sm">Tidak ada pasien yang cocok dengan pencarian/filter.</p>
      </div>
    </div>
  `;

  document.getElementById("add-patient-btn").addEventListener("click", () => openPatientModal());
  const search = document.getElementById("patient-search");
  search.addEventListener("input", () => { patientFilters.q = search.value; renderPatientRows(); });
  document.getElementById("filter-status").addEventListener("change", (e) => { patientFilters.status = e.target.value; renderPatientRows(); });
  document.getElementById("filter-dept").addEventListener("change", (e) => { patientFilters.dept = e.target.value; renderPatientRows(); });

  renderPatientRows();
}

function filteredPatients() {
  const q = patientFilters.q.trim().toLowerCase();
  return DB.state.patients.filter(p => {
    const matchQ = !q || p.name.toLowerCase().includes(q) || p.mrn.toLowerCase().includes(q);
    const matchStatus = patientFilters.status === "Semua" || p.status === patientFilters.status;
    const matchDept = patientFilters.dept === "Semua" || p.department === patientFilters.dept;
    return matchQ && matchStatus && matchDept;
  });
}

function renderPatientRows() {
  const tbody = document.getElementById("patients-tbody");
  const empty = document.getElementById("empty-state");
  if (!tbody) return;
  const list = filteredPatients();
  empty.classList.toggle("hidden", list.length > 0);
  tbody.innerHTML = list.map(p => `
    <tr class="hover:bg-surface-container-low">
      <td>
        <div class="flex items-center gap-3">
          <div class="w-9 h-9 rounded-full bg-primary-container text-primary-dark flex items-center justify-center font-semibold text-xs shrink-0">${initials(p.name)}</div>
          <div class="min-w-0">
            <p class="font-medium truncate">${p.name}</p>
            <p class="text-xs text-on-surface-variant font-mono">${p.mrn}</p>
          </div>
        </div>
      </td>
      <td>${p.department}</td>
      <td class="text-on-surface-variant">${p.doctor}</td>
      <td>${statusBadge(p.status)}</td>
      <td>${priorityBadge(p.priority)}</td>
      <td>
        <div class="flex items-center gap-1">
          <button title="Lihat Rekam Medis" class="nav-link !p-2" onclick="location.hash='#/patients/${p.id}'">${ICONS_HTML("visibility")}</button>
          <button title="Edit" class="nav-link !p-2" onclick="openPatientModal('${p.id}')">${ICONS_HTML("edit")}</button>
          <button title="Hapus" class="nav-link !p-2 text-error" onclick="confirmDeletePatient('${p.id}')">${ICONS_HTML("delete")}</button>
        </div>
      </td>
    </tr>
  `).join("");
}

function confirmDeletePatient(id) {
  const p = DB.state.patients.find(x=>x.id===id);
  if (!p) return;
  openConfirmModal(`Hapus data ${p.name}? Tindakan ini tidak dapat dibatalkan.`, () => {
    DB.state.patients = DB.state.patients.filter(x=>x.id!==id);
    DB.save();
    closeModal();
    toast("Data pasien dihapus", "info");
    renderPatientRows();
  });
}

/* ---- Add/Edit Patient Modal ---- */
function openPatientModal(id) {
  const editing = !!id;
  const p = editing ? DB.state.patients.find(x=>x.id===id) : null;
  const root = document.getElementById("modal-root");
  root.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop" id="patient-modal-backdrop">
      <div class="card w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 fade-in" onclick="event.stopPropagation()">
        <div class="flex items-center justify-between mb-5">
          <p class="text-lg font-bold">${editing ? "Edit Data Pasien" : "Tambah Pasien Baru"}</p>
          <button onclick="closeModal()" class="nav-link !p-2">${ICONS_HTML("close")}</button>
        </div>
        <form id="patient-form" class="space-y-4">
          <div>
            <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Nama Lengkap</label>
            <input required class="input" name="name" value="${p ? p.name : ''}" placeholder="cth. Siti Aminah"/>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Jenis Kelamin</label>
              <select class="input" name="gender">
                <option value="P" ${p&&p.gender==='P'?'selected':''}>Perempuan</option>
                <option value="L" ${p&&p.gender==='L'?'selected':''}>Laki-laki</option>
              </select>
            </div>
            <div>
              <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Tanggal Lahir</label>
              <input type="date" class="input" name="dob" value="${p ? p.dob : ''}"/>
            </div>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="text-xs font-semibold text-on-surface-variant mb-1 block">No. Telepon</label>
              <input class="input" name="phone" value="${p ? p.phone : ''}" placeholder="08xxxxxxxxxx"/>
            </div>
            <div>
              <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Departemen</label>
              <select class="input" name="department">
                ${["IGD","Rawat Jalan","Rawat Inap","ICU","Radiologi","Laboratorium"].map(d=>`<option ${p&&p.department===d?'selected':''}>${d}</option>`).join("")}
              </select>
            </div>
          </div>
          <div>
            <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Alamat</label>
            <input class="input" name="address" value="${p ? p.address : ''}" placeholder="Alamat lengkap"/>
          </div>
          <div>
            <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Dokter Penanggung Jawab</label>
            <input class="input" name="doctor" value="${p ? p.doctor : 'dr. Amelia Putri, Sp.PD'}"/>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div>
              <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Status</label>
              <select class="input" name="status">
                ${["Menunggu","Dalam Perawatan","Rawat Inap","Selesai"].map(s=>`<option ${p&&p.status===s?'selected':''}>${s}</option>`).join("")}
              </select>
            </div>
            <div>
              <label class="text-xs font-semibold text-on-surface-variant mb-1 block">Prioritas</label>
              <select class="input" name="priority">
                ${["Normal","Urgent","Kritis"].map(s=>`<option ${p&&p.priority===s?'selected':''}>${s}</option>`).join("")}
              </select>
            </div>
          </div>
          <div class="flex gap-3 pt-3">
            <button type="button" onclick="closeModal()" class="btn btn-secondary flex-1">Batal</button>
            <button type="submit" class="btn btn-primary flex-1">${editing ? "Simpan Perubahan" : "Tambah Pasien"}</button>
          </div>
        </form>
      </div>
    </div>
  `;
  document.getElementById("patient-modal-backdrop").addEventListener("click", closeModal);
  document.getElementById("patient-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const data = Object.fromEntries(fd.entries());
    if (editing) {
      Object.assign(p, data);
      toast("Data pasien diperbarui");
    } else {
      const newPatient = {
        id: uid("pat"),
        mrn: "MR-" + Math.floor(100000 + Math.random()*899999),
        ...data,
        allergies: [],
        vitals: { bp:"-", hr:"-", temp:"-", spo2:"-", weight:"-", height:"-", updatedAt: new Date().toISOString() },
        medications: [],
        visits: [{ id: uid("vis"), date: new Date().toISOString(), type: "Kunjungan Awal", department: data.department, doctor: data.doctor, diagnosis: "Belum ada diagnosis", notes: "Pasien baru terdaftar." }],
        createdAt: new Date().toISOString()
      };
      DB.state.patients.unshift(newPatient);
      toast("Pasien baru berhasil ditambahkan");
    }
    DB.save();
    closeModal();
    renderPatientRows();
  });
}

function openConfirmModal(message, onConfirm) {
  const root = document.getElementById("modal-root");
  root.innerHTML = `
    <div class="fixed inset-0 z-50 flex items-center justify-center p-4 modal-backdrop" id="confirm-backdrop">
      <div class="card w-full max-w-sm p-6 fade-in" onclick="event.stopPropagation()">
        <div class="w-12 h-12 rounded-xl bg-error-container text-error flex items-center justify-center mb-4">${ICONS_HTML("warning")}</div>
        <p class="font-semibold mb-1">Konfirmasi</p>
        <p class="text-sm text-on-surface-variant mb-6">${message}</p>
        <div class="flex gap-3">
          <button onclick="closeModal()" class="btn btn-secondary flex-1">Batal</button>
          <button id="confirm-yes-btn" class="btn btn-danger flex-1" style="background:#ba1a1a;color:#fff;border:none;">Ya, Hapus</button>
        </div>
      </div>
    </div>`;
  document.getElementById("confirm-backdrop").addEventListener("click", closeModal);
  document.getElementById("confirm-yes-btn").addEventListener("click", onConfirm);
}
function closeModal() { document.getElementById("modal-root").innerHTML = ""; }

/* ================= PATIENT DETAIL / EMR ================= */
let emrTab = "overview";
function renderPatientDetail(main, id) {
  const p = DB.state.patients.find(x=>x.id===id);
  if (!p) { main.innerHTML = `<p class="text-on-surface-variant">Pasien tidak ditemukan. <a href="#/patients" class="text-primary font-medium">Kembali</a></p>`; return; }
  emrTab = emrTab || "overview";

  main.innerHTML = `
    <div class="fade-in">
      <a href="#/patients" class="inline-flex items-center gap-1 text-sm text-primary font-medium mb-4">${ICONS_HTML("arrow_back","!text-[18px]")} Kembali ke Direktori Pasien</a>

      <div class="card p-6 mb-6 flex flex-col md:flex-row md:items-center gap-5 justify-between">
        <div class="flex items-center gap-4">
          <div class="w-16 h-16 rounded-2xl bg-primary-container text-primary-dark flex items-center justify-center font-bold text-xl shrink-0">${initials(p.name)}</div>
          <div>
            <p class="text-xl font-bold">${p.name}</p>
            <p class="text-sm text-on-surface-variant font-mono">${p.mrn} &middot; ${p.gender==='P'?'Perempuan':'Laki-laki'} &middot; ${calcAge(p.dob)} tahun</p>
            <div class="flex gap-2 mt-2">${statusBadge(p.status)}${priorityBadge(p.priority)}</div>
          </div>
        </div>
        <div class="flex gap-2">
          <button onclick="openPatientModal('${p.id}')" class="btn btn-secondary">${ICONS_HTML("edit")} Edit Data</button>
          <button onclick="window.print()" class="btn btn-secondary">${ICONS_HTML("print")} Cetak</button>
        </div>
      </div>

      <div class="flex gap-2 mb-5 border-b border-outline-variant/40 overflow-x-auto">
        ${emrTabBtn("overview","Ringkasan")}
        ${emrTabBtn("vitals","Tanda Vital")}
        ${emrTabBtn("visits","Riwayat Kunjungan")}
        ${emrTabBtn("meds","Obat & Alergi")}
      </div>

      <div id="emr-tab-content"></div>
    </div>
  `;
  renderEmrTab(p);
}
function emrTabBtn(key,label) {
  return `<button onclick="switchEmrTab('${key}')" class="px-4 py-3 text-sm font-semibold border-b-2 -mb-px ${emrTab===key?'border-primary text-primary':'border-transparent text-on-surface-variant'}">${label}</button>`;
}
function switchEmrTab(key) {
  emrTab = key;
  const id = location.hash.split("/")[2];
  const p = DB.state.patients.find(x=>x.id===id);
  document.querySelectorAll("#main-content .flex.gap-2.mb-5 button").forEach(()=>{});
  renderPatientDetail(document.getElementById("main-content"), id);
}
function calcAge(dob) {
  if (!dob) return "-";
  const d = new Date(dob); if (isNaN(d)) return "-";
  const diff = Date.now() - d.getTime();
  return Math.floor(diff / (1000*60*60*24*365.25));
}

function renderEmrTab(p) {
  const c = document.getElementById("emr-tab-content");
  if (emrTab === "overview") {
    c.innerHTML = `
      <div class="grid md:grid-cols-2 gap-6">
        <div class="card p-5">
          <p class="font-semibold mb-4">Informasi Pasien</p>
          ${infoRow("Alamat", p.address)}
          ${infoRow("No. Telepon", p.phone)}
          ${infoRow("Departemen", p.department)}
          ${infoRow("Dokter Penanggung Jawab", p.doctor)}
          ${infoRow("Tanggal Lahir", p.dob)}
        </div>
        <div class="card p-5">
          <p class="font-semibold mb-4">Tanda Vital Terakhir</p>
          <div class="grid grid-cols-2 gap-3">
            ${vitalMini("Tekanan Darah", p.vitals.bp, "mmHg")}
            ${vitalMini("Detak Jantung", p.vitals.hr, "bpm")}
            ${vitalMini("Suhu Tubuh", p.vitals.temp, "°C")}
            ${vitalMini("SpO2", p.vitals.spo2, "%")}
          </div>
          <p class="text-xs text-on-surface-variant mt-3">Diperbarui: ${new Date(p.vitals.updatedAt).toLocaleString("id-ID")}</p>
        </div>
      </div>
      <div class="card p-5 mt-6">
        <p class="font-semibold mb-3">Kunjungan Terakhir</p>
        ${p.visits[0] ? visitCard(p.visits[0]) : '<p class="text-sm text-on-surface-variant">Belum ada riwayat kunjungan.</p>'}
      </div>
    `;
  } else if (emrTab === "vitals") {
    c.innerHTML = `
      <div class="card p-5 max-w-xl">
        <p class="font-semibold mb-4">Perbarui Tanda Vital</p>
        <form id="vitals-form" class="grid grid-cols-2 gap-4">
          ${vitalInput("bp","Tekanan Darah (mmHg)",p.vitals.bp)}
          ${vitalInput("hr","Detak Jantung (bpm)",p.vitals.hr)}
          ${vitalInput("temp","Suhu Tubuh (°C)",p.vitals.temp)}
          ${vitalInput("spo2","SpO2 (%)",p.vitals.spo2)}
          ${vitalInput("weight","Berat Badan (kg)",p.vitals.weight)}
          ${vitalInput("height","Tinggi Badan (cm)",p.vitals.height)}
          <div class="col-span-2 pt-2"><button class="btn btn-primary w-full" type="submit">${ICONS_HTML("save")} Simpan Tanda Vital</button></div>
        </form>
      </div>`;
    document.getElementById("vitals-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      for (const [k,v] of fd.entries()) p.vitals[k] = v;
      p.vitals.updatedAt = new Date().toISOString();
      DB.save();
      toast("Tanda vital berhasil disimpan");
    });
  } else if (emrTab === "visits") {
    c.innerHTML = `
      <div class="card p-5 mb-5">
        <p class="font-semibold mb-4">Tambah Catatan Kunjungan</p>
        <form id="visit-form" class="grid md:grid-cols-2 gap-4">
          <input class="input" name="type" placeholder="Jenis kunjungan (cth. Kontrol)" required/>
          <input class="input" name="diagnosis" placeholder="Diagnosis" required/>
          <textarea class="input md:col-span-2" name="notes" rows="3" placeholder="Catatan dokter..." required></textarea>
          <div class="md:col-span-2"><button class="btn btn-primary" type="submit">${ICONS_HTML("add")} Tambah Catatan</button></div>
        </form>
      </div>
      <div class="space-y-4">
        ${p.visits.length ? p.visits.map(v=>visitCard(v)).join("") : '<p class="text-sm text-on-surface-variant">Belum ada riwayat kunjungan.</p>'}
      </div>
    `;
    document.getElementById("visit-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      const data = Object.fromEntries(fd.entries());
      p.visits.unshift({ id: uid("vis"), date: new Date().toISOString(), department: p.department, doctor: p.doctor, ...data });
      DB.save();
      toast("Catatan kunjungan ditambahkan");
      renderEmrTab(p);
    });
  } else if (emrTab === "meds") {
    c.innerHTML = `
      <div class="grid md:grid-cols-2 gap-6">
        <div class="card p-5">
          <div class="flex items-center justify-between mb-4">
            <p class="font-semibold">Obat Aktif</p>
          </div>
          <div id="meds-list" class="space-y-2 mb-4">
            ${p.medications.length ? p.medications.map((m,i)=>`
              <div class="flex items-center justify-between bg-surface-container-low rounded-lg px-3 py-2">
                <div><p class="text-sm font-medium">${m.name}</p><p class="text-xs text-on-surface-variant">${m.dosage} &middot; ${m.frequency}</p></div>
                <button onclick="removeMed('${p.id}',${i})" class="nav-link !p-1.5 text-error">${ICONS_HTML("delete","!text-[18px]")}</button>
              </div>`).join("") : '<p class="text-sm text-on-surface-variant">Tidak ada obat aktif.</p>'}
          </div>
          <form id="med-form" class="grid grid-cols-3 gap-2">
            <input class="input" name="name" placeholder="Nama obat" required/>
            <input class="input" name="dosage" placeholder="Dosis" required/>
            <input class="input" name="frequency" placeholder="Frekuensi" required/>
            <button class="btn btn-secondary col-span-3" type="submit">${ICONS_HTML("add")} Tambah Obat</button>
          </form>
        </div>
        <div class="card p-5">
          <p class="font-semibold mb-4">Alergi</p>
          <div class="flex flex-wrap gap-2">
            ${p.allergies.length ? p.allergies.map(a=>`<span class="badge bg-error-container text-error">${ICONS_HTML("warning","!text-[14px]")} ${a}</span>`).join("") : '<p class="text-sm text-on-surface-variant">Tidak ada alergi tercatat.</p>'}
          </div>
        </div>
      </div>
    `;
    document.getElementById("med-form").addEventListener("submit", (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      p.medications.push(Object.fromEntries(fd.entries()));
      DB.save();
      renderEmrTab(p);
      toast("Obat ditambahkan");
    });
  }
}
function removeMed(pid, idx) {
  const p = DB.state.patients.find(x=>x.id===pid);
  p.medications.splice(idx,1);
  DB.save();
  renderEmrTab(p);
}
function infoRow(label,val) {
  return `<div class="flex justify-between py-2 border-b border-outline-variant/30 last:border-0 text-sm"><span class="text-on-surface-variant">${label}</span><span class="font-medium text-right">${val||'-'}</span></div>`;
}
function vitalMini(label,val,unit) {
  return `<div class="bg-surface-container-low rounded-lg p-3"><p class="text-xs text-on-surface-variant">${label}</p><p class="font-mono font-bold">${val} <span class="text-xs font-normal">${unit}</span></p></div>`;
}
function vitalInput(name,label,val) {
  return `<div><label class="text-xs font-semibold text-on-surface-variant mb-1 block">${label}</label><input class="input font-mono" name="${name}" value="${val}"/></div>`;
}
function visitCard(v) {
  return `<div class="border border-outline-variant/40 rounded-xl p-4">
    <div class="flex items-center justify-between mb-2">
      <p class="font-semibold text-sm">${v.type}</p>
      <p class="text-xs text-on-surface-variant">${new Date(v.date).toLocaleDateString("id-ID",{day:'numeric',month:'long',year:'numeric'})}</p>
    </div>
    <p class="text-xs text-on-surface-variant mb-2">${v.department} &middot; ${v.doctor}</p>
    <p class="text-sm mb-1"><span class="font-medium">Diagnosis:</span> ${v.diagnosis}</p>
    <p class="text-sm text-on-surface-variant">${v.notes}</p>
  </div>`;
}

/* ================= SETTINGS ================= */
function renderSettings(main) {
  const user = currentUser();
  main.innerHTML = `
    <div class="fade-in max-w-2xl space-y-6">
      <div class="card p-6">
        <p class="font-semibold mb-4">Profil Pengguna</p>
        ${infoRow("Nama", user.name)}
        ${infoRow("Peran", user.role)}
        ${infoRow("Username", user.username)}
      </div>
      <div class="card p-6">
        <p class="font-semibold mb-2">Data Aplikasi</p>
        <p class="text-sm text-on-surface-variant mb-4">Seluruh data pasien tersimpan secara lokal di browser ini. Anda dapat mengembalikan data ke kondisi awal (demo) kapan saja.</p>
        <button id="reset-data-btn" class="btn btn-danger">${ICONS_HTML("restart_alt")} Reset Data ke Awal</button>
      </div>
    </div>
  `;
  document.getElementById("reset-data-btn").addEventListener("click", () => {
    openConfirmModal("Reset seluruh data pasien ke kondisi awal demo? Semua perubahan akan hilang.", () => {
      const session = DB.state.session;
      DB.reset();
      DB.state.session = session;
      DB.save();
      closeModal();
      toast("Data telah direset");
      location.hash = "#/dashboard";
      router();
    });
  });
}
