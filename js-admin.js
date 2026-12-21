let adminLogStatusFilter = 'all';
let adminDiffOnly = false;

function switchAdminTab(tab) {
  document.querySelectorAll('section[id^="tab-"]').forEach(s => s.classList.toggle('hidden', s.id !== 'tab-' + tab));
  document.querySelectorAll('[data-tab]').forEach(el => el.classList.toggle('active', el.dataset.tab === tab));
  const titles = {
    'admin-overview': 'Ringkasan Dashboard',
    'admin-hierarchy': 'Alokasi PML & PPL',
    'admin-profil': 'Data Profile Sampel',
    'admin-kunjungan': 'Log Kunjungan'
  };
  document.getElementById('topName').textContent = titles[tab] || 'Dashboard Admin';
  if (tab === 'admin-profil') renderAdminProfil();
  if (tab === 'admin-kunjungan') renderAdminKunjungan();
}

function renderAdmin() {
  const sampel = appData.sampel || [];
  const kj = appData.kunjungan || [];
  const alokasi = appData.alokasi || [];
  const jadwal = appData.jadwal || [];
  const pplSet = new Set(alokasi.map(a => a['Email PPL']).filter(Boolean));
  const pmlSet = new Set(alokasi.map(a => a['Email PML']).filter(Boolean));

  document.getElementById('admKpiSampel').textContent = sampel.length;
  document.getElementById('admKpiKunjungan').textContent = kj.length;
  document.getElementById('admKpiPpl').textContent = pplSet.size;
  document.getElementById('admKpiPml').textContent = pmlSet.size;
  document.getElementById('admBadgeJadwal').textContent = jadwal.length + ' Jadwal';
  document.getElementById('admPeriodeSub').textContent = jadwal.filter(j => norm(j['Tampilkan']) === 'iya').length + ' jadwal aktif';

  document.getElementById('admJadwalCards').innerHTML = jadwal.map(j => `
    <div class="jadwal-card-item">
      <div style="display:flex;justify-content:space-between;"><b>${j['Kerjaan'] || '-'}</b><span class="badge">${j['ID Jadwal'] || ''}</span></div>
      <div style="font-size:11px;color:var(--muted);margin-top:4px;">${j['Tanggal Mulai'] || ''} – ${j['Tanggal Selesai'] || ''}</div>
    </div>`).join('') || '<p style="font-size:12px;color:var(--muted);">Belum ada jadwal.</p>';

  document.getElementById('admProgressCards').innerHTML = jadwal.map(j => {
    const done = new Set(kj.filter(k => String(k['ID Jadwal']) === String(j['ID Jadwal'])).map(k => k['ID Sampel'])).size;
    const pct = sampel.length ? Math.round((done / sampel.length) * 100) : 0;
    return `<div class="progress-card-item">
      <div style="display:flex;justify-content:space-between;font-size:12px;"><b>${j['Kerjaan'] || '-'}</b><span>${done}/${sampel.length} (${pct}%)</span></div>
      <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
    </div>`;
  }).join('');

  renderAdminHierarchy();
  renderAdminProfil();
  renderAdminKunjungan();
}

function renderAdminHierarchy() {
  const q = norm(document.getElementById('searchPml').value);
  const map = {};
  (appData.alokasi || []).forEach(a => {
    const pml = a['Nama PML'] || a['Email PML'] || 'Tanpa PML';
    if (!map[pml]) map[pml] = [];
    map[pml].push(a['Nama PPL'] || a['Email PPL'] || '-');
  });
  const keys = Object.keys(map).filter(k => !q || norm(k).includes(q) || map[k].some(p => norm(p).includes(q)));
  document.getElementById('admBadgeHierarchy').textContent = `${keys.length} PML`;
  document.getElementById('hierarchyList').innerHTML = keys.map(k => `
    <div class="pml-box">
      <div class="pml-box-head"><b>${k}</b><span class="badge">${map[k].length} PPL</span></div>
      <div class="ppl-list">${map[k].map(p => `<div>• ${p}</div>`).join('')}</div>
    </div>`).join('');
}

function onAdminProfilPplChange() { renderAdminProfil(); }
function toggleDiffOnlyCompare() {
  adminDiffOnly = !adminDiffOnly;
  document.getElementById('btnToggleDiffOnly').classList.toggle('active', adminDiffOnly);
  renderAdminProfil();
}

function renderAdminProfil() {
  const sel = document.getElementById('admProfilPplFilter');
  const current = sel.value;
  const pplList = [...new Set((appData.alokasi || []).map(a => a['Email PPL']).filter(Boolean))];
  if (sel.options.length <= 1) {
    pplList.forEach(e => { const opt = document.createElement('option'); opt.value = e; opt.textContent = e; sel.appendChild(opt); });
  }
  const rows = (appData.profil || []).filter(p => !current || norm(p['Email PPL']) === norm(current));
  document.getElementById('admBadgeInputCount').textContent = rows.length + ' Input';
  document.getElementById('admBadgeCompareRt').textContent = rows.length + ' RT';
  document.getElementById('admAvgGrid').innerHTML = STEPPERS.slice(0, 4).map(st => {
    const avg = rows.length ? (rows.reduce((s, r) => s + Number(r[st.key] || 0), 0) / rows.length).toFixed(1) : '0.0';
    return `<div class="avg-card"><div class="avg-val">${avg}</div><div class="avg-lbl">${st.label}</div></div>`;
  }).join('');
  document.getElementById('admAssetGrid').innerHTML = ['Mobil', 'Sepeda motor', 'AC', 'Internet'].map(k => {
    const cnt = rows.filter(r => /ya|1|true/i.test(String(r[k] || ''))).length;
    const pct = rows.length ? Math.round((cnt / rows.length) * 100) : 0;
    return `<div class="asset-card"><b>${pct}%</b><div class="asset-track"><div class="asset-fill" style="width:${pct}%"></div></div><div class="asset-lbl">${k} (${cnt}/${rows.length})</div></div>`;
  }).join('');

  if (!rows.length) {
    document.getElementById('admCompareTableWrap').innerHTML = '<p style="padding:12px;font-size:12px;color:var(--muted);">Belum ada data profil.</p>';
    return;
  }
  const cols = ['ID Sampel', 'Nama Kepala Rumah Tangga', ...STEPPERS.slice(0, 4).map(s => s.key)];
  document.getElementById('admCompareTableWrap').innerHTML = `
    <table>
      <thead><tr>${cols.map(c => `<th>${c}</th>`).join('')}</tr></thead>
      <tbody>${rows.map(r => `<tr>${cols.map(c => `<td>${r[c] ?? '-'}</td>`).join('')}</tr>`).join('')}</tbody>
    </table>`;
}

function setAdminLogStatus(st) {
  adminLogStatusFilter = st;
  document.querySelectorAll('#admLogChips .chip-btn').forEach(b => b.classList.toggle('active', b.dataset.status === st));
  renderAdminKunjungan();
}

function renderAdminKunjungan() {
  const q = norm(document.getElementById('searchKj').value);
  const all = appData.kunjungan || [];
  const filtered = all.filter(k => {
    const st = norm(k['Status Ketepatan']);
    const matchSt = adminLogStatusFilter === 'all' || st === adminLogStatusFilter;
    const matchQ = !q || norm(k['Nama Petugas']).includes(q) || norm(k['ID Sampel']).includes(q) || norm(k['Nama Rumah Tangga']).includes(q);
    return matchSt && matchQ;
  });
  document.getElementById('admBadgeLogCount').textContent = all.length + ' Log';
  document.getElementById('admLogShowing').textContent = `Menampilkan ${filtered.length} dari ${all.length} kunjungan`;
  document.getElementById('admLogSync').textContent = 'Sinkronisasi: ' + new Date().toLocaleTimeString('id-ID');
  document.getElementById('admKjTbody').innerHTML = filtered.map(k => `
    <tr>
      <td>${formatShortDate(k['Timestamp'])}</td>
      <td>${k['Nama Petugas'] || '-'}</td>
      <td>${k['ID Sampel'] || '-'}</td>
      <td>${k['Kerjaan'] || '-'}</td>
      <td><span class="badge badge-ok">${k['Status Ketepatan'] || '-'}</span></td>
      <td>${k['Link Foto'] ? `<a class="foto-link-btn" href="${k['Link Foto']}" target="_blank">Foto</a>` : '-'}</td>
    </tr>`).join('') || '<tr><td colspan="6" style="text-align:center;color:var(--muted);">Belum ada data.</td></tr>';
}
