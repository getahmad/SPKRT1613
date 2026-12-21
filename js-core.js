const STORAGE_KEYS = {
  USER: 'spkrt1613_user',
  LOGGED_IN: 'spkrt1613_logged_in',
  SAVED_CREDS: 'spkrt1613_saved_creds',
  SAMPLE_META: 'spkrt1613_sample_meta'
};

const STEPPERS = [
  { id: 'pfBayi', key: 'Bayi 0-2 Th', label: 'Bayi 0–2 tahun' },
  { id: 'pfBalita', key: 'Balita 3-5 Th (PAUD/TK)', label: 'Balita 3–5 th (PAUD/TK)' },
  { id: 'pfSd', key: 'Anak SD', label: 'Anak SD' },
  { id: 'pfSmpSma', key: 'Anak SMP/SMA', label: 'Anak SMP/SMA' },
  { id: 'pfKuliah', key: 'Kuliah (Diploma/S1 ke atas)', label: 'Kuliah (D1/S1+)' },
  { id: 'pfP10', key: 'Perempuan >10 Th', label: 'Perempuan >10 th' },
  { id: 'pfL15', key: 'Laki-laki Dewasa 15-59 Th', label: 'Laki-laki 15–59 th' },
  { id: 'pfLansia', key: 'Lansia 60+ Th', label: 'Lansia 60+ th' }
];

const NAV_ICONS = {
  home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 9.5L12 3l9 6.5V20a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z"/></svg>',
  check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/></svg>',
  user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>',
  chart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/></svg>',
  users: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>'
};

let currentUser = null;
let appData = { alokasi: [], sampel: [], jadwal: [], kunjungan: [], profil: [], refProfil: [], komoditas: [], stats: {} };
let fotoBase64 = '', pmlFotoBase64 = '';
let activeSampleId = '', activeProfilId = '';
let isReadOnlyEditor = false;
let groupedProbing = { bl: [], hr: [] };
let riwayatFilter = 'all';

const norm = v => String(v || '').trim().toLowerCase();
const normText = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
const normCode = v => String(v || '').trim().replace(/^0+/, '').toLowerCase();
const normProbeStatus = v => {
  const s = String(v || '').trim().toLowerCase();
  return (s === 'ada' || s === 'dicentang' || s === 'ya' || s === '1') ? 'Ada' : 'Tidak Ada';
};

function nowDateLabel() { return new Date().toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' }); }
function formatShortDate(raw) {
  if (!raw) return '-';
  const d = new Date(String(raw).replace(' ', 'T'));
  return isNaN(d.getTime()) ? String(raw) : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}
function toast(msg) {
  const el = document.getElementById('toast'); if (!el) return;
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(window.__t); window.__t = setTimeout(() => el.classList.add('hidden'), 2600);
}
function setLoading(show, text) {
  const ov = document.getElementById('loadingOverlay');
  const txt = document.getElementById('loadingText');
  if (text && txt) txt.textContent = text;
  if (ov) ov.classList.toggle('hidden', !show);
}
function fillSavedCredentials() {
  try {
    const creds = JSON.parse(localStorage.getItem(STORAGE_KEYS.SAVED_CREDS) || '{}');
    if (creds.email) document.getElementById('loginEmail').value = creds.email;
    if (creds.password) document.getElementById('loginPass').value = creds.password;
  } catch (e) {}
}
function parseRowTime(row, idKey) {
  const rawTs = String((row && row['Timestamp']) || '').trim();
  const parsed = Date.parse(rawTs.replace(' ', 'T'));
  if (!isNaN(parsed)) return parsed;
  const digits = String((idKey && row && row[idKey]) || (row && row['ID Log']) || '').replace(/\D/g, '');
  return digits ? Number(digits.slice(0, 14)) : 0;
}
function getLatestProfilRow(idSampel) {
  const id = String(idSampel || '').trim();
  const rows = (appData.profil || [])
    .filter(p => String(p['ID Sampel'] || '').trim() === id)
    .sort((a, b) => parseRowTime(b, 'ID Profil') - parseRowTime(a, 'ID Profil'));
  return rows[0] || null;
}
function isHrKomoditasRow(c) {
  return /HR|LK/i.test(String(c['Kelompok Kuesioner'] || '')) || /\b(HR|HRP|LK)\b/i.test(String(c['Jenis Kuesioner'] || ''));
}
function getLatestKomoditasGroupRows(idSampel, groupType) {
  const id = normText(idSampel);
  const rows = (appData.komoditas || [])
    .filter(c => normText(c['ID Sampel']) === id)
    .filter(c => (groupType === 'hr' ? isHrKomoditasRow(c) : !isHrKomoditasRow(c)))
    .sort((a, b) => parseRowTime(b, 'ID Log') - parseRowTime(a, 'ID Log'));
  if (!rows.length) return [];
  const getBatchKey = r => {
    const ts = String(r['Timestamp'] || '').trim();
    if (ts) return ts;
    const m = String(r['ID Log'] || '').match(/^(PRB-\d{14})/);
    return m ? m[1] : String(r['ID Log'] || '');
  };
  const latestBatchKey = getBatchKey(rows[0]);
  return rows.filter(r => getBatchKey(r) === latestBatchKey);
}
function buildSampleStatusMaps(idSampel) {
  const id = normText(idSampel);
  const rows = (appData.komoditas || [])
    .filter(c => normText(c['ID Sampel']) === id)
    .sort((a, b) => parseRowTime(b, 'ID Log') - parseRowTime(a, 'ID Log'));
  const byExact = {}, byNorm = {}, byCode = {}, byItem = {};
  rows.forEach(c => {
    const st = normProbeStatus(c['Status Probing']);
    const kodeRaw = String(c['Kode Komoditas'] || '').trim(), kodeClean = normCode(kodeRaw);
    const itemRaw = String(c['Item Rekomendasi'] || '').trim(), itemClean = normText(itemRaw);
    if (kodeRaw && itemRaw && !(`${kodeRaw}|${itemRaw}` in byExact)) byExact[`${kodeRaw}|${itemRaw}`] = st;
    if (kodeClean && itemClean && !(`${kodeClean}|${itemClean}` in byNorm)) byNorm[`${kodeClean}|${itemClean}`] = st;
    if (kodeClean && !(kodeClean in byCode)) byCode[kodeClean] = st;
    if (itemClean && !(itemClean in byItem)) byItem[itemClean] = st;
  });
  return { byExact, byNorm, byCode, byItem };
}
function resolveSavedStatus(maps, kode, item) {
  const kodeRaw = String(kode || '').trim(), kodeClean = normCode(kodeRaw);
  const itemRaw = String(item || '').trim(), itemClean = normText(itemRaw);
  if (kodeRaw && itemRaw && maps.byExact[`${kodeRaw}|${itemRaw}`]) return maps.byExact[`${kodeRaw}|${itemRaw}`];
  if (kodeClean && itemClean && maps.byNorm[`${kodeClean}|${itemClean}`]) return maps.byNorm[`${kodeClean}|${itemClean}`];
  if (kodeClean && maps.byCode[kodeClean]) return maps.byCode[kodeClean];
  if (itemClean && maps.byItem[itemClean]) return maps.byItem[itemClean];
  return 'Tidak Ada';
}

function applyRoleBodyClass() {
  if (!currentUser) { document.body.className = ''; return; }
  const role = String(currentUser.role || '').toUpperCase();
  const isAdminDesktop = role === 'ADMIN' && window.innerWidth >= 900;
  document.body.classList.toggle('role-admin', isAdminDesktop);
  document.body.classList.toggle('role-mobile', !isAdminDesktop);
  document.body.classList.toggle('readonly-editor', isReadOnlyEditor);
}

async function doLogin() {
  const email = (document.getElementById('loginEmail').value || '').trim();
  const pass = (document.getElementById('loginPass').value || '').trim();
  const errEl = document.getElementById('loginErr');
  const btn = document.getElementById('btnLogin');
  errEl.textContent = '';
  if (!email || !pass) { errEl.textContent = 'Email dan password wajib diisi.'; return; }
  btn.disabled = true; btn.textContent = 'Memproses...';
  setLoading(true, 'Memverifikasi akun...');
  try {
    const res = await SpkrtApi.login(email, pass);
    if (!res || !res.ok) { errEl.textContent = (res && res.message) || 'Gagal login.'; return; }
    currentUser = res.user;
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(currentUser));
    localStorage.setItem(STORAGE_KEYS.LOGGED_IN, '1');
    localStorage.setItem(STORAGE_KEYS.SAVED_CREDS, JSON.stringify({ email, password: pass }));
    enterApp();
  } catch (err) {
    errEl.textContent = (err && err.message) || 'Gagal login.';
  } finally {
    btn.disabled = false; btn.textContent = 'Masuk Aplikasi';
    setLoading(false);
  }
}

function doLogout() {
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.setItem(STORAGE_KEYS.LOGGED_IN, '0');
  currentUser = null;
  isReadOnlyEditor = false;
  document.body.className = '';
  document.getElementById('appView').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
  document.getElementById('loginErr').textContent = '';
  fillSavedCredentials();
}

function setEditorReadOnly(ro) {
  isReadOnlyEditor = !!ro;
  document.body.classList.toggle('readonly-editor', isReadOnlyEditor);
  document.querySelectorAll('#panelProfile input, #panelProfile select, #panelProfile textarea').forEach(el => { el.disabled = isReadOnlyEditor; });
}

function enterApp() {
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');
  applyRoleBodyClass();

  const role = String(currentUser.role || '').toUpperCase();
  const topName = document.getElementById('topName');
  const topMeta = document.getElementById('topMeta');
  if (role === 'ADMIN') {
    topName.textContent = 'Ringkasan Dashboard';
    topMeta.classList.add('hidden');
    const nama = currentUser.nama || 'Bps1613';
    document.getElementById('admUserName').textContent = nama;
    document.getElementById('admUserRole').textContent = currentUser.role || 'Admin';
    document.getElementById('admAvatar').textContent = nama.charAt(0).toUpperCase() || 'A';
  } else {
    topName.textContent = currentUser.nama;
    topMeta.textContent = currentUser.role;
    topMeta.classList.remove('hidden');
  }

  const bnav = document.getElementById('bottomNav');
  if (role === 'ADMIN') {
    bnav.innerHTML = `
      <div class="bnav-item active" data-tab="admin-overview" onclick="switchAdminTab('admin-overview')">${NAV_ICONS.chart}<span>Dashboard</span></div>
      <div class="bnav-item" data-tab="admin-hierarchy" onclick="switchAdminTab('admin-hierarchy')">${NAV_ICONS.users}<span>Alokasi</span></div>
      <div class="bnav-item" data-tab="admin-profil" onclick="switchAdminTab('admin-profil')">${NAV_ICONS.user}<span>Profil</span></div>
      <div class="bnav-item" data-tab="admin-kunjungan" onclick="switchAdminTab('admin-kunjungan')">${NAV_ICONS.check}<span>Log</span></div>`;
    switchAdminTab('admin-overview');
  } else if (role === 'PML') {
    bnav.innerHTML = `
      <div class="bnav-item active" data-tab="pml-dashboard" onclick="switchTab('pml-dashboard')">${NAV_ICONS.home}<span>Beranda</span></div>
      <div class="bnav-item" data-tab="pml-kunjungan" onclick="switchTab('pml-kunjungan')">${NAV_ICONS.check}<span>Kunjungan</span></div>
      <div class="bnav-item" data-tab="pml-profil" onclick="switchTab('pml-profil')">${NAV_ICONS.user}<span>Profil Sampel</span></div>`;
    switchTab('pml-dashboard');
  } else {
    bnav.innerHTML = `
      <div class="bnav-item active" data-tab="dashboard" onclick="switchTab('dashboard')">${NAV_ICONS.home}<span>Beranda</span></div>
      <div class="bnav-item" data-tab="kunjungan" onclick="switchTab('kunjungan')">${NAV_ICONS.check}<span>Kunjungan</span></div>
      <div class="bnav-item" data-tab="profil" onclick="switchTab('profil')">${NAV_ICONS.user}<span>Profil Sampel</span></div>`;
    switchTab('dashboard');
  }
  loadData(false);
}

function switchTab(tab) {
  document.querySelectorAll('section[id^="tab-"]').forEach(s => s.classList.toggle('hidden', s.id !== 'tab-' + tab));
  document.querySelectorAll('[data-tab]').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
  if (tab === 'profil') {
    document.getElementById('profilEditorView').classList.add('hidden');
    document.getElementById('profilListView').classList.remove('hidden');
  }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function loadData(forceRefresh = true) {
  if (!currentUser) return;
  setLoading(true, 'Memuat data monitoring...');
  try {
    const res = await SpkrtApi.getInitialData(currentUser, forceRefresh);
    appData = (res && res.data) || res || appData;
    const role = String(currentUser.role || '').toUpperCase();
    if (role === 'ADMIN') renderAdmin();
    else if (role === 'PML') renderPml();
    else renderPpl();
  } catch (err) {
    toast('Gagal memuat: ' + ((err && err.message) || ''));
  } finally {
    setLoading(false);
  }
}

function getSampleMeta(id) {
  const map = JSON.parse(localStorage.getItem(STORAGE_KEYS.SAMPLE_META) || '{}');
  return map[id] || {};
}
function setSampleMeta(id, patch) {
  const map = JSON.parse(localStorage.getItem(STORAGE_KEYS.SAMPLE_META) || '{}');
  map[id] = { ...(map[id] || {}), ...patch };
  localStorage.setItem(STORAGE_KEYS.SAMPLE_META, JSON.stringify(map));
}
function computeSampleSummary(idSampel, profilObj) {
  const id = String(idSampel || '').trim();
  const m = getSampleMeta(id);
  const blLatest = getLatestKomoditasGroupRows(id, 'bl');
  const hrLatest = getLatestKomoditasGroupRows(id, 'hr');
  const blAda = blLatest.filter(c => normProbeStatus(c['Status Probing']) === 'Ada').length;
  const hrAda = hrLatest.filter(c => normProbeStatus(c['Status Probing']) === 'Ada').length;
  const blDate = blLatest.length ? formatShortDate(blLatest[0]['Timestamp']) : (m.blDate || '-');
  const hrDate = hrLatest.length ? formatShortDate(hrLatest[0]['Timestamp']) : (m.hrDate || '-');
  const latestProfil = profilObj || getLatestProfilRow(id);
  const profileTs = (latestProfil && latestProfil['Timestamp']) ? formatShortDate(latestProfil['Timestamp']) : (m.profileDate || '-');
  return { profileTs, blText: blLatest.length ? `${blAda}/${blLatest.length} ada • ${blDate}` : '-', hrText: hrLatest.length ? `${hrAda}/${hrLatest.length} ada • ${hrDate}` : '-' };
}
function renderJadwalAktifHtml() {
  const aktifList = (appData.jadwal || []).filter(j => norm(j['Tampilkan']) === 'iya');
  if (!aktifList.length) return `<div class="jadwal-hero"><div class="jadwal-hero-tag">Jadwal Aktif</div><div class="jadwal-hero-work">Tidak ada jadwal aktif.</div></div>`;
  return aktifList.map(j => `
    <div class="jadwal-hero">
      <div class="jadwal-hero-top">
        <span class="jadwal-hero-tag">Jadwal Aktif • ${j['ID Jadwal'] || ''}</span>
        <span class="badge badge-ok">${j['Periode'] || 'Triwulan I'}</span>
      </div>
      <div class="jadwal-hero-date">${j['Tanggal Mulai'] || ''} – ${j['Tanggal Selesai'] || ''}</div>
      <div class="jadwal-hero-work">${j['Kerjaan'] || ''}</div>
      ${j['Deskripsi'] ? `<div class="jadwal-hero-sub">${j['Deskripsi']}</div>` : ''}
    </div>`).join('');
}
function renderSampleCardHtml(s, readOnlyBadge) {
  const id = String(s['ID Sampel'] || '');
  const latest = getLatestProfilRow(id);
  const sum = computeSampleSummary(id, latest);
  const badgeHtml = readOnlyBadge ? `<span class="badge badge-warn">Lihat Saja</span>` : `<span class="badge ${latest ? 'badge-ok' : 'badge-warn'}">${latest ? 'Ada Data' : 'Baru'}</span>`;
  const clickFn = readOnlyBadge ? `openSampleProfileReadOnly('${id}')` : `openSampleProfile('${id}')`;
  return `
    <div class="sample-row-card" onclick="${clickFn}">
      <div class="sample-top"><span class="sample-id">${id}</span>${badgeHtml}</div>
      <div class="sample-name">${(latest && latest['Nama Kepala Rumah Tangga']) || s['Nama Rumah Tangga'] || '-'}</div>
      <div class="sample-meta">${s['Nama SLS'] || ''}</div>
      <div class="meta-dates">
        <span class="badge badge-ok">Profile: ${sum.profileTs}</span>
        <span class="badge">BL/BLp/S: ${sum.blText}</span>
        <span class="badge badge-warn">HR/HRp/LK: ${sum.hrText}</span>
      </div>
    </div>`;
}

window.addEventListener('resize', () => {
  applyRoleBodyClass();
  if (typeof dtInstances !== 'undefined') {
    Object.values(dtInstances).forEach(dt => { if (dt && dt.columns && dt.columns.adjust) dt.columns.adjust(); });
  }
});

function startApp() {
  if (typeof initSteppers === 'function') initSteppers();
  fillSavedCredentials();
  const loggedInFlag = localStorage.getItem(STORAGE_KEYS.LOGGED_IN);
  const savedUserRaw = localStorage.getItem(STORAGE_KEYS.USER);
  if (savedUserRaw && loggedInFlag !== '0') {
    try {
      currentUser = JSON.parse(savedUserRaw);
      if (currentUser && currentUser.email) { enterApp(); return; }
    } catch (e) {}
  }
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', startApp);
else startApp();
