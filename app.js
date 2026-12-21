let currentUser = null;
let appData = {
  alokasi: [],
  sampel: [],
  jadwal: [],
  kunjungan: [],
  profil: [],
  refProfil: [],
  komoditas: [],
  stats: { totalSampel: 0, totalKunjungan: 0, totalProfil: 0, totalKomoditas: 0 }
};

let fotoBase64 = '';
let pmlFotoBase64 = '';
let activeTab = 'beranda';
let riwayatFilter = 'all';

function $(id) { return document.getElementById(id); }
function norm(v) { return String(v || '').trim().toLowerCase(); }

function toast(msg) {
  const el = $('toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => el.classList.add('hidden'), 2800);
}

function setLoading(show, text) {
  const ov = $('loadingOverlay');
  const lt = $('loadingText');
  if (!ov) return;
  if (lt && text) lt.textContent = text;
  ov.classList.toggle('hidden', !show);
}

function saveSession(user) {
  try { sessionStorage.setItem(APP_CONFIG.SESSION_KEY, JSON.stringify(user)); } catch (e) {}
}

function loadSession() {
  try {
    const raw = sessionStorage.getItem(APP_CONFIG.SESSION_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch (e) {
    return null;
  }
}

function clearSession() {
  try { sessionStorage.removeItem(APP_CONFIG.SESSION_KEY); } catch (e) {}
}

function getRoleLayoutClass(role) {
  const r = String(role || '').toUpperCase();
  if (r === 'ADMIN' && window.innerWidth >= 900) return 'role-admin';
  return 'role-mobile';
}

function applyLayoutMode() {
  document.body.classList.remove('role-admin', 'role-mobile');
  if (!currentUser) return;
  document.body.classList.add(getRoleLayoutClass(currentUser.role));
  renderNav();
}

function getTabsForRole(role) {
  const r = String(role || '').toUpperCase();
  if (r === 'ADMIN') {
    return [
      { id: 'beranda', label: 'Beranda', ico: '⌂' },
      { id: 'kunjungan', label: 'Kunjungan', ico: '◎' },
      { id: 'profil', label: 'Profil RT', ico: '▤' },
      { id: 'komoditas', label: 'Komoditas', ico: '◈' }
    ];
  }
  if (r === 'PML') {
    return [
      { id: 'beranda', label: 'Beranda', ico: '⌂' },
      { id: 'kunjungan', label: 'Pengawasan', ico: '◎' },
      { id: 'profil', label: 'Profil RT', ico: '▤' }
    ];
  }
  return [
    { id: 'beranda', label: 'Beranda', ico: '⌂' },
    { id: 'kunjungan', label: 'Kunjungan', ico: '◎' },
    { id: 'profil', label: 'Profil RT', ico: '▤' }
  ];
}

function renderNav() {
  const tabs = getTabsForRole(currentUser && currentUser.role);
  const side = $('sidebarNav');
  const bot = $('bottomNav');

  if (side) {
    side.innerHTML = tabs.map(t => `
      <div class="nav-item ${activeTab === t.id ? 'active' : ''}" onclick="switchTab('${t.id}')">
        <span class="nav-ico">${t.ico}</span>
        <span>${t.label}</span>
      </div>
    `).join('');
  }

  if (bot) {
    bot.classList.remove('hidden');
    bot.innerHTML = tabs.map(t => `
      <div class="bnav-item ${activeTab === t.id ? 'active' : ''}" onclick="switchTab('${t.id}')">
        <span>${t.label}</span>
      </div>
    `).join('');
  }
}

function switchTab(tabId) {
  activeTab = tabId;
  renderNav();
  renderMain();
}

function updateUserTopbar() {
  if (!currentUser) return;
  const initials = (currentUser.nama || 'AD').split(/\s+/).slice(0, 2).map(s => s[0]).join('').toUpperCase();
  if ($('userAvatar')) $('userAvatar').textContent = initials || 'AD';
  if ($('userName')) $('userName').textContent = currentUser.nama || '-';
  if ($('userRole')) $('userRole').textContent = currentUser.role || '-';
  if ($('topbarTitle')) $('topbarTitle').textContent = APP_CONFIG.APP_NAME;
  if ($('topbarSub')) $('topbarSub').textContent = `${currentUser.nama} • ${currentUser.role}`;
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const email = $('loginEmail').value.trim();
  const password = $('loginPassword').value.trim();
  const errEl = $('loginErr');
  const btn = $('btnLogin');

  errEl.classList.add('hidden');
  btn.disabled = true;
  btn.textContent = 'Memeriksa...';
  setLoading(true, 'Login ke sistem...');

  try {
    const res = await SpkrtApi.login(email, password);
    currentUser = res.user;
    saveSession(currentUser);
    $('loginView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    updateUserTopbar();
    applyLayoutMode();
    await loadData(false);
  } catch (err) {
    errEl.textContent = err.message || 'Gagal login.';
    errEl.classList.remove('hidden');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Masuk';
    setLoading(false);
  }
}

function logout() {
  clearSession();
  currentUser = null;
  $('appShell').classList.add('hidden');
  $('loginView').classList.remove('hidden');
  $('loginForm').reset();
}

async function loadData(forceRefresh = false) {
  if (!currentUser) return;
  setLoading(true, forceRefresh ? 'Menyegarkan data...' : 'Memuat data...');
  try {
    const res = await SpkrtApi.getInitialData(currentUser, forceRefresh);
    appData = res.data || appData;
    renderMain();
  } catch (err) {
    toast(err.message || 'Gagal memuat data.');
  } finally {
    setLoading(false);
  }
}

function refreshData(forceRefresh = true) {
  loadData(forceRefresh);
}

function compressImageFile(file, maxSide, quality, cb) {
  const reader = new FileReader();
  reader.onload = ev => {
    const img = new Image();
    img.onload = () => {
      const limit = maxSide || 1280;
      let { width, height } = img;
      if (width > height && width > limit) {
        height = Math.round((height * limit) / width);
        width = limit;
      } else if (height >= width && height > limit) {
        width = Math.round((width * limit) / height);
        height = limit;
      }
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      canvas.getContext('2d').drawImage(img, 0, 0, width, height);
      cb(canvas.toDataURL('image/jpeg', quality || 0.78));
    };
    img.onerror = () => cb(ev.target.result);
    img.src = ev.target.result;
  };
  reader.readAsDataURL(file);
}

function renderJadwalHtml() {
  const list = appData.jadwal || [];
  if (!list.length) return '<div class="sample-meta">Tidak ada jadwal aktif.</div>';
  return list.map(j => `
    <div class="jadwal-hero">
      <div class="jadwal-hero-top">
        <span class="jadwal-hero-tag">${j['ID Jadwal'] || 'JADWAL'}</span>
        <span class="badge">${j['Periode'] || 'TW I'}</span>
      </div>
      <div class="jadwal-hero-work">${j['Kerjaan'] || '-'}</div>
      <div class="jadwal-hero-date">${j['Tanggal Mulai'] || '-'} s.d. ${j['Tanggal Selesai'] || '-'}</div>
    </div>
  `).join('');
}

function renderMain() {
  const host = $('mainContent');
  if (!host || !currentUser) return;
  const role = String(currentUser.role || '').toUpperCase();

  if (activeTab === 'beranda') {
    const s = appData.stats || {};
    host.innerHTML = `
      <div class="kpi-2">
        <div class="kpi"><div class="num">${s.totalSampel || (appData.sampel || []).length}</div><div class="lbl">Sampel RT</div></div>
        <div class="kpi"><div class="num">${s.totalKunjungan || (appData.kunjungan || []).length}</div><div class="lbl">Log Kunjungan</div></div>
      </div>
      <div class="card">
        <div class="card-head"><div><h2>Jadwal Aktif</h2><div class="card-sub">Periode berjalan (${role})</div></div></div>
        <div class="jadwal-stack">${renderJadwalHtml()}</div>
      </div>
      <div class="card">
        <div class="card-head"><div><h2>Daftar Sampel</h2><div class="card-sub">Ringkasan wilayah aktif</div></div></div>
        ${(appData.sampel || []).slice(0, 30).map(x => `
          <div class="sample-row-card" style="cursor:default;">
            <div class="sample-top"><span class="sample-id">${x['ID Sampel'] || '-'}</span><span class="badge">${x['Periode'] || 'TW I'}</span></div>
            <div class="sample-name">${x['Nama Rumah Tangga'] || '-'}</div>
            <div class="sample-meta">${x['Nama SLS'] || ''} • ${x['Desa / Kelurahan / Nagari'] || ''}</div>
          </div>
        `).join('') || '<div class="sample-meta">Belum ada sampel.</div>'}
      </div>
    `;
    return;
  }

  if (activeTab === 'kunjungan') {
    const isPml = role === 'PML';
    host.innerHTML = `
      <div class="card">
        <div class="card-head"><div><h2>Form ${isPml ? 'Pengawasan PML' : 'Kunjungan Petugas'}</h2><div class="card-sub">Foto otomatis dikompres sebelum dikirim ke Drive</div></div></div>
        <form id="kjForm" onsubmit="submitKunjunganWeb(event)">
          <label>Jadwal <span class="req">*</span></label>
          <select id="kjJadwal" required>
            <option value="">-- Pilih Jadwal --</option>
            ${(appData.jadwal || []).map(j => `<option value="${j['ID Jadwal']}">${j['ID Jadwal']} — ${j['Kerjaan']}</option>`).join('')}
          </select>

          <label>Sampel RT <span class="req">*</span></label>
          <select id="kjSampel" required>
            <option value="">-- Pilih Sampel --</option>
            ${(appData.sampel || []).map(s => `<option value="${s['ID Sampel']}">${s['ID Sampel']} — ${s['Nama Rumah Tangga'] || ''}</option>`).join('')}
          </select>

          ${isPml ? `
            <label>Nama PPL yang Diawasi</label>
            <input id="kjPplDiawasi" type="text" placeholder="Nama PPL" />
          ` : ''}

          <div class="gps-box">
            <div class="row-2">
              <div><label>Latitude</label><input id="kjLat" type="text" readonly required /></div>
              <div><label>Longitude</label><input id="kjLng" type="text" readonly required /></div>
            </div>
            <div class="table-foot">
              <span id="kjGpsStatus">Belum dikunci</span>
              <button class="btn btn-outline btn-sm" type="button" onclick="ambilLokasiWeb()">Ambil GPS</button>
            </div>
          </div>

          <label>Foto Kunjungan <span class="req">*</span></label>
          <input type="file" accept="image/*" capture="environment" onchange="onFotoWebChange(this)" required />
          <img id="kjPreview" class="hidden" style="width:100%;max-height:240px;object-fit:cover;border-radius:10px;margin-top:8px;" />

          <label>Catatan / Kendala <span class="req">*</span></label>
          <textarea id="kjCatatan" rows="3" required placeholder="Tulis hasil kunjungan atau kendala"></textarea>

          <button id="btnSubmitKj" class="btn" type="submit">Simpan Kunjungan</button>
        </form>
      </div>
      <div class="card">
        <div class="card-head"><div><h2>Riwayat Kunjungan</h2><div class="card-sub">${(appData.kunjungan || []).length} catatan</div></div></div>
        ${(appData.kunjungan || []).slice(0, 25).map(k => `
          <div class="sample-row-card" style="cursor:default;">
            <div class="sample-top"><span class="sample-id">${k['ID Sampel'] || '-'}</span><span class="badge badge-ok">${k['Status Jadwal'] || ''}</span></div>
            <div class="sample-name">${k['Nama Petugas'] || '-'} — ${k['Kerjaan'] || ''}</div>
            <div class="sample-meta">${k['Timestamp'] || ''} ${k['Link Foto'] ? `• <a href="${k['Link Foto']}" target="_blank">Foto</a>` : ''}</div>
          </div>
        `).join('') || '<div class="sample-meta">Belum ada riwayat.</div>'}
      </div>
    `;
    return;
  }

  if (activeTab === 'profil') {
    const rows = appData.profil || [];
    host.innerHTML = `
      <div class="card">
        <div class="card-head"><div><h2>Data Profile Sampel</h2><div class="card-sub">${rows.length} rumah tangga tercatat</div></div></div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>ID Profil</th><th>ID Sampel</th><th>Nama KRT</th><th>Triwulan</th><th>PPL</th></tr></thead>
            <tbody>
              ${rows.slice(0, 50).map(p => `
                <tr>
                  <td>${p['ID Profil'] || '-'}</td>
                  <td>${p['ID Sampel'] || '-'}</td>
                  <td>${p['Nama KRT'] || '-'}</td>
                  <td>${p['Triwulan'] || '-'}</td>
                  <td>${p['Nama PPL'] || '-'}</td>
                </tr>
              `).join('') || '<tr><td colspan="5">Belum ada data profil.</td></tr>'}
            </tbody>
          </table>
        </div>
      </div>
    `;
    return;
  }

  const kom = appData.komoditas || [];
  host.innerHTML = `
    <div class="card">
      <div class="card-head"><div><h2>Rekap Komoditas Probing</h2><div class="card-sub">${kom.length} baris probing</div></div></div>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID Sampel</th><th>Jenis</th><th>Kode</th><th>Item</th><th>Status</th></tr></thead>
          <tbody>
            ${kom.slice(0, 80).map(c => `
              <tr>
                <td>${c['ID Sampel'] || '-'}</td>
                <td>${c['Jenis Kuesioner'] || '-'}</td>
                <td>${c['Kode Komoditas'] || '-'}</td>
                <td>${c['Item Rekomendasi'] || '-'}</td>
                <td><span class="badge ${c['Status Probing'] === 'Ada' ? 'badge-ok' : 'badge-warn'}">${c['Status Probing'] || 'Tidak Ada'}</span></td>
              </tr>
            `).join('') || '<tr><td colspan="5">Belum ada data probing.</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function ambilLokasiWeb() {
  if (!navigator.geolocation) { toast('GPS tidak didukung'); return; }
  navigator.geolocation.getCurrentPosition(
    pos => {
      $('kjLat').value = pos.coords.latitude.toFixed(6);
      $('kjLng').value = pos.coords.longitude.toFixed(6);
      $('kjGpsStatus').textContent = `Terkunci (±${Math.round(pos.coords.accuracy)} m)`;
    },
    () => { $('kjGpsStatus').textContent = 'Izin GPS ditolak.'; }
  );
}

function onFotoWebChange(input) {
  const file = input.files && input.files[0];
  if (!file) { fotoBase64 = ''; return; }
  compressImageFile(file, 1280, 0.78, dataUrl => {
    fotoBase64 = dataUrl;
    const img = $('kjPreview');
    img.src = fotoBase64;
    img.classList.remove('hidden');
  });
}

async function submitKunjunganWeb(e) {
  e.preventDefault();
  const lat = $('kjLat').value.trim();
  const lng = $('kjLng').value.trim();
  if (!lat || !lng || !fotoBase64) {
    toast('Lengkapi GPS dan foto.');
    return;
  }
  const btn = $('btnSubmitKj');
  btn.disabled = true;
  btn.textContent = 'Menyimpan...';
  setLoading(true, 'Mengunggah kunjungan...');
  try {
    const res = await SpkrtApi.saveKunjungan({
      emailPetugas: currentUser.email,
      namaPetugas: currentUser.nama,
      role: currentUser.role,
      namaPplDiawasi: ($('kjPplDiawasi') && $('kjPplDiawasi').value.trim()) || currentUser.nama,
      idJadwal: $('kjJadwal').value,
      idSampel: $('kjSampel').value,
      fotoBase64,
      latitude: lat,
      longitude: lng,
      catatan: $('kjCatatan').value.trim()
    });
    toast('Tersimpan (' + (res.statusJadwal || 'OK') + ')');
    $('kjForm').reset();
    fotoBase64 = '';
    $('kjPreview').classList.add('hidden');
    await loadData(true);
  } catch (err) {
    toast(err.message || 'Gagal menyimpan kunjungan.');
  } finally {
    btn.disabled = false;
    btn.textContent = 'Simpan Kunjungan';
    setLoading(false);
  }
}

window.addEventListener('resize', () => {
  if (currentUser) applyLayoutMode();
});

window.addEventListener('DOMContentLoaded', () => {
  const saved = loadSession();
  if (saved && saved.email) {
    currentUser = saved;
    $('loginView').classList.add('hidden');
    $('appShell').classList.remove('hidden');
    updateUserTopbar();
    applyLayoutMode();
    loadData(false);
  }
});
