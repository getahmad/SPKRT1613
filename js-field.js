function renderPpl() {
  document.getElementById('jadwalAktifList').innerHTML = renderJadwalAktifHtml();
  const sampel = appData.sampel || [];
  const kj = appData.kunjungan || [];
  document.getElementById('kpiSampel').textContent = sampel.length;
  document.getElementById('kpiKunjungan').textContent = kj.length;
  document.getElementById('badgeSampelCount').textContent = sampel.length + ' RT';
  document.getElementById('berandaSampelCards').innerHTML = sampel.map(s => renderSampleCardHtml(s, false)).join('');
  document.getElementById('profilSampelCards').innerHTML = sampel.map(s => renderSampleCardHtml(s, false)).join('');
  document.getElementById('kjJadwal').innerHTML = (appData.jadwal || []).map(j => `<option value="${j['ID Jadwal']}">${j['ID Jadwal']} - ${j['Kerjaan']}</option>`).join('');
  document.getElementById('kjSampel').innerHTML = sampel.map(s => `<option value="${s['ID Sampel']}">${s['ID Sampel']} - ${s['Nama Rumah Tangga']}</option>`).join('');
  document.getElementById('riwayatCards').innerHTML = kj.map(k => `<div class="sample-row-card"><b>${k['Nama Rumah Tangga'] || k['ID Sampel']}</b><div class="sample-meta">${formatShortDate(k['Timestamp'])} • ${k['Status Ketepatan'] || '-'}</div></div>`).join('') || '<p style="font-size:12px;color:var(--muted);">Belum ada kunjungan.</p>';
}
function switchKunjunganSub(sub) {
  document.getElementById('formKunjungan').classList.toggle('hidden', sub !== 'form');
  document.getElementById('riwayatCard').classList.toggle('hidden', sub !== 'riwayat');
  document.getElementById('subtabForm').classList.toggle('active', sub === 'form');
  document.getElementById('subtabRiwayat').classList.toggle('active', sub === 'riwayat');
}
function previewFoto(input) {
  const f = input.files && input.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = e => { fotoBase64 = e.target.result; const img = document.getElementById('kjFotoPreview'); img.src = fotoBase64; img.classList.remove('hidden'); };
  r.readAsDataURL(f);
}
function ambilLokasi() {
  navigator.geolocation.getCurrentPosition(p => {
    document.getElementById('kjLat').value = p.coords.latitude.toFixed(6);
    document.getElementById('kjLng').value = p.coords.longitude.toFixed(6);
    document.getElementById('gpsStatus').textContent = 'Lokasi berhasil diambil.';
  }, () => { document.getElementById('gpsStatus').textContent = 'Gagal mengambil GPS.'; });
}
async function submitKunjungan() {
  setLoading(true, 'Menyimpan kunjungan...');
  try {
    await SpkrtApi.saveKunjungan({
      email: currentUser.email, nama: currentUser.nama, role: 'PPL',
      idJadwal: document.getElementById('kjJadwal').value,
      idSampel: document.getElementById('kjSampel').value,
      lat: document.getElementById('kjLat').value,
      lng: document.getElementById('kjLng').value,
      catatan: document.getElementById('kjCatatan').value,
      fotoBase64
    });
    toast('Kunjungan tersimpan!');
    loadData(true);
  } catch (e) { toast('Gagal: ' + e.message); }
  finally { setLoading(false); }
}

function renderPml() {
  document.getElementById('pmlJadwalList').innerHTML = renderJadwalAktifHtml();
  const pplList = (appData.alokasi || []).filter(a => norm(a['Email PML']) === norm(currentUser.email));
  document.getElementById('pmlKpiPpl').textContent = pplList.length;
  document.getElementById('pmlBadgePpl').textContent = pplList.length + ' PPL';
  document.getElementById('pmlTargetPpl').innerHTML = pplList.map(p => `<option value="${p['Email PPL']}">${p['Nama PPL']}</option>`).join('');
  document.getElementById('pmlKjJadwal').innerHTML = (appData.jadwal || []).map(j => `<option value="${j['ID Jadwal']}">${j['ID Jadwal']} - ${j['Kerjaan']}</option>`).join('');
  document.getElementById('pmlBerandaCards').innerHTML = pplList.map(p => `<div class="sample-row-card"><b>${p['Nama PPL']}</b><div class="sample-meta">${p['Email PPL']}</div></div>`).join('');
  document.getElementById('pmlProfilCards').innerHTML = pplList.map(p => {
    const ss = (appData.sampel || []).filter(s => norm(s['Email PPL']) === norm(p['Email PPL']));
    return `<div class="ppl-card"><div class="ppl-head"><b>${p['Nama PPL']}</b><span class="badge">${ss.length} RT</span></div><div class="ppl-body">${ss.map(s => renderSampleCardHtml(s, true)).join('')}</div></div>`;
  }).join('');
  onPmlTargetPplChange();
}
function onPmlTargetPplChange() {
  const emailPpl = document.getElementById('pmlTargetPpl').value;
  const ss = (appData.sampel || []).filter(s => norm(s['Email PPL']) === norm(emailPpl));
  document.getElementById('pmlKjSampel').innerHTML = ss.map(s => `<option value="${s['ID Sampel']}">${s['ID Sampel']} - ${s['Nama Rumah Tangga']}</option>`).join('');
}
function switchPmlKunjunganSub(sub) {
  document.getElementById('formPmlKunjungan').classList.toggle('hidden', sub !== 'form');
  document.getElementById('pmlRiwayatCard').classList.toggle('hidden', sub !== 'riwayat');
  document.getElementById('pmlSubForm').classList.toggle('active', sub === 'form');
  document.getElementById('pmlSubRiwayat').classList.toggle('active', sub === 'riwayat');
}
function previewPmlFoto(input) {
  const f = input.files && input.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = e => { pmlFotoBase64 = e.target.result; const img = document.getElementById('pmlKjFotoPreview'); img.src = pmlFotoBase64; img.classList.remove('hidden'); };
  r.readAsDataURL(f);
}
function ambilLokasiPml() {
  navigator.geolocation.getCurrentPosition(p => {
    document.getElementById('pmlKjLat').value = p.coords.latitude.toFixed(6);
    document.getElementById('pmlKjLng').value = p.coords.longitude.toFixed(6);
    document.getElementById('pmlGpsStatus').textContent = 'Lokasi berhasil diambil.';
  }, () => { document.getElementById('pmlGpsStatus').textContent = 'Gagal mengambil GPS.'; });
}
function setRiwayatFilter(f) { riwayatFilter = f; }
async function submitPmlKunjungan() {
  setLoading(true, 'Menyimpan pengawasan...');
  try {
    await SpkrtApi.saveKunjungan({
      email: currentUser.email, nama: currentUser.nama, role: 'PML',
      idJadwal: document.getElementById('pmlKjJadwal').value,
      idSampel: document.getElementById('pmlKjSampel').value,
      lat: document.getElementById('pmlKjLat').value,
      lng: document.getElementById('pmlKjLng').value,
      catatan: document.getElementById('pmlKjCatatan').value,
      fotoBase64: pmlFotoBase64
    });
    toast('Pengawasan tersimpan!');
    loadData(true);
  } catch (e) { toast('Gagal: ' + e.message); }
  finally { setLoading(false); }
}
