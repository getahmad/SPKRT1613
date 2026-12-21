const STORAGE_KEYS = { USER: 'spkrt1613_user', LOGGED_IN: 'spkrt1613_logged_in' };
const STEPPERS = [
  { id: 'pfBayi', key: 'Bayi 0-2 Th', label: 'Bayi 0–2 th' },
  { id: 'pfBalita', key: 'Balita 3-5 Th (PAUD/TK)', label: 'Balita 3–5 th' },
  { id: 'pfSd', key: 'Anak SD', label: 'Anak SD' },
  { id: 'pfSmpSma', key: 'Anak SMP/SMA', label: 'Anak SMP/SMA' },
  { id: 'pfKuliah', key: 'Kuliah (Diploma/S1 ke atas)', label: 'Kuliah (D1/S1+)' },
  { id: 'pfP10', key: 'Perempuan >10 Th', label: 'Perempuan >10 th' },
  { id: 'pfL15', key: 'Laki-laki Dewasa 15-59 Th', label: 'Laki-laki 15–59 th' },
  { id: 'pfLansia', key: 'Lansia 60+ Th', label: 'Lansia 60+ th' }
];

let currentUser = null;
let appData = { alokasi: [], sampel: [], jadwal: [], kunjungan: [], profil: [], refProfil: [], komoditas: [] };
let fotoBase64 = '', pmlFotoBase64 = '', activeSampleId = '', isReadOnlyEditor = false;
let groupedProbing = { bl: [], hr: [] }, riwayatFilter = 'all';

const norm = v => String(v || '').trim().toLowerCase();
const normText = v => String(v || '').trim().toLowerCase().replace(/\s+/g, ' ');
const normProbeStatus = v => /^(ada|dicentang|ya|1)$/i.test(String(v || '').trim()) ? 'Ada' : 'Tidak Ada';
function toast(msg) {
  const el = document.getElementById('toast');
  if (!el) return;
  el.textContent = msg; el.classList.remove('hidden');
  clearTimeout(window.__t); window.__t = setTimeout(() => el.classList.add('hidden'), 2600);
}
function setLoading(show, text) {
  const ov = document.getElementById('loadingOverlay');
  if (text) document.getElementById('loadingText').textContent = text;
  if (ov) ov.classList.toggle('hidden', !show);
}
function formatShortDate(raw) {
  if (!raw) return '-';
  const d = new Date(String(raw).replace(' ', 'T'));
  return isNaN(d.getTime()) ? String(raw) : d.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
}
function getLatestProfilRow(idSampel) {
  return (appData.profil || [])
    .filter(p => String(p['ID Sampel'] || '').trim() === String(idSampel || '').trim())
    .sort((a, b) => String(b['Timestamp'] || '').localeCompare(String(a['Timestamp'] || '')))[0] || null;
}
function applyRoleBodyClass() {
  if (!currentUser) { document.body.className = ''; return; }
  const isAdminDesktop = String(currentUser.role || '').toUpperCase() === 'ADMIN' && window.innerWidth >= 900;
  document.body.classList.toggle('role-admin', isAdminDesktop);
  document.body.classList.toggle('role-mobile', !isAdminDesktop);
  document.body.classList.toggle('readonly-editor', isReadOnlyEditor);
}
async function doLogin() {
  const email = document.getElementById('loginEmail').value.trim();
  const pass = document.getElementById('loginPass').value.trim();
  const errEl = document.getElementById('loginErr');
  errEl.textContent = '';
  setLoading(true, 'Memverifikasi akun...');
  try {
    const res = await SpkrtApi.login(email, pass);
    currentUser = res.user;
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(currentUser));
    localStorage.setItem(STORAGE_KEYS.LOGGED_IN, '1');
    enterApp();
  } catch (e) { errEl.textContent = e.message; }
  finally { setLoading(false); }
}
function doLogout() {
  localStorage.removeItem(STORAGE_KEYS.USER);
  localStorage.setItem(STORAGE_KEYS.LOGGED_IN, '0');
  currentUser = null;
  document.body.className = '';
  document.getElementById('appView').classList.add('hidden');
  document.getElementById('loginView').classList.remove('hidden');
}
function enterApp() {
  document.getElementById('loginView').classList.add('hidden');
  document.getElementById('appView').classList.remove('hidden');
  applyRoleBodyClass();
  const role = String(currentUser.role || '').toUpperCase();
  const bnav = document.getElementById('bottomNav');
  if (role === 'ADMIN') {
    document.getElementById('admUserName').textContent = currentUser.nama || 'Admin';
    document.getElementById('admAvatar').textContent = (currentUser.nama || 'A').charAt(0).toUpperCase();
    bnav.innerHTML = `
      <div class="bnav-item active" data-tab="admin-overview" onclick="switchAdminTab('admin-overview')">Dashboard</div>
      <div class="bnav-item" data-tab="admin-hierarchy" onclick="switchAdminTab('admin-hierarchy')">Alokasi</div>
      <div class="bnav-item" data-tab="admin-profil" onclick="switchAdminTab('admin-profil')">Profil</div>
      <div class="bnav-item" data-tab="admin-kunjungan" onclick="switchAdminTab('admin-kunjungan')">Log</div>`;
    switchAdminTab('admin-overview');
  } else if (role === 'PML') {
    document.getElementById('topName').textContent = currentUser.nama;
    document.getElementById('topMeta').textContent = 'PML';
    document.getElementById('topMeta').classList.remove('hidden');
    bnav.innerHTML = `
      <div class="bnav-item active" data-tab="pml-dashboard" onclick="switchTab('pml-dashboard')">Beranda</div>
      <div class="bnav-item" data-tab="pml-kunjungan" onclick="switchTab('pml-kunjungan')">Kunjungan</div>
      <div class="bnav-item" data-tab="pml-profil" onclick="switchTab('pml-profil')">Profil</div>`;
    switchTab('pml-dashboard');
  } else {
    document.getElementById('topName').textContent = currentUser.nama;
    document.getElementById('topMeta').textContent = 'PPL';
    document.getElementById('topMeta').classList.remove('hidden');
    bnav.innerHTML = `
      <div class="bnav-item active" data-tab="dashboard" onclick="switchTab('dashboard')">Beranda</div>
      <div class="bnav-item" data-tab="kunjungan" onclick="switchTab('kunjungan')">Kunjungan</div>
      <div class="bnav-item" data-tab="profil" onclick="switchTab('profil')">Profil</div>`;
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
    appData = res.data || res;
    const role = String(currentUser.role || '').toUpperCase();
    if (role === 'ADMIN') renderAdmin();
    else if (role === 'PML') renderPml();
    else renderPpl();
  } catch (e) { toast('Gagal memuat: ' + e.message); }
  finally { setLoading(false); }
}
function renderJadwalAktifHtml() {
  const list = (appData.jadwal || []).filter(j => norm(j['Tampilkan']) === 'iya');
  if (!list.length) return `<div class="jadwal-hero">Tidak ada jadwal aktif.</div>`;
  return list.map(j => `<div class="jadwal-hero"><b>${j['Kerjaan'] || ''}</b><div style="font-size:11.5px;color:var(--muted);">${j['Tanggal Mulai'] || ''} – ${j['Tanggal Selesai'] || ''}</div></div>`).join('');
}
function renderSampleCardHtml(s, readOnly) {
  const id = String(s['ID Sampel'] || '');
  const latest = getLatestProfilRow(id);
  const fn = readOnly ? `openSampleProfileReadOnly('${id}')` : `openSampleProfile('${id}')`;
  return `<div class="sample-row-card" onclick="${fn}">
    <div class="sample-top"><span class="sample-id">${id}</span><span class="badge ${latest ? 'badge-ok' : 'badge-warn'}">${latest ? 'Ada Data' : 'Baru'}</span></div>
    <div class="sample-name">${(latest && latest['Nama Kepala Rumah Tangga']) || s['Nama Rumah Tangga'] || '-'}</div>
    <div class="sample-meta">${s['Nama SLS'] || ''}</div>
  </div>`;
}
window.addEventListener('resize', applyRoleBodyClass);
document.addEventListener('DOMContentLoaded', () => {
  initSteppers();
  if (localStorage.getItem(STORAGE_KEYS.LOGGED_IN) === '1') {
    try {
      currentUser = JSON.parse(localStorage.getItem(STORAGE_KEYS.USER) || 'null');
      if (currentUser && currentUser.email) enterApp();
    } catch (e) {}
  }
});
