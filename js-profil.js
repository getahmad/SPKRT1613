function initSteppers() {
  const g = document.getElementById('stepperGroup');
  if (!g) return;
  g.innerHTML = STEPPERS.map(st => `
    <div class="stepper-row">
      <span>${st.label}</span>
      <div class="stepper">
        <button type="button" class="step-btn" onclick="stepChange('${st.id}', -1)">−</button>
        <span class="step-val" id="${st.id}">0</span>
        <button type="button" class="step-btn" onclick="stepChange('${st.id}', 1)">+</button>
      </div>
    </div>`).join('');
}
function stepChange(id, delta) {
  if (isReadOnlyEditor) return;
  const el = document.getElementById(id);
  el.textContent = Math.max(0, Number(el.textContent || 0) + delta);
}
function openSampleProfile(idSampel) {
  isReadOnlyEditor = false;
  openEditorCommon(idSampel);
}
function openSampleProfileReadOnly(idSampel) {
  isReadOnlyEditor = true;
  openEditorCommon(idSampel);
}
function openEditorCommon(idSampel) {
  activeSampleId = idSampel;
  document.body.classList.toggle('readonly-editor', isReadOnlyEditor);
  const s = (appData.sampel || []).find(x => String(x['ID Sampel']) === String(idSampel)) || {};
  const p = getLatestProfilRow(idSampel) || {};
  document.getElementById('editorSampleId').textContent = idSampel;
  document.getElementById('editorSampleTitle').textContent = p['Nama Kepala Rumah Tangga'] || s['Nama Rumah Tangga'] || 'Profil';
  document.getElementById('pfNamaKrt').value = p['Nama Kepala Rumah Tangga'] || s['Nama Rumah Tangga'] || '';
  document.getElementById('pfSls').value = p['SLS'] || s['Nama SLS'] || '';
  document.getElementById('pfNks').value = p['NKS'] || '';
  STEPPERS.forEach(st => { document.getElementById(st.id).textContent = Number(p[st.key] || 0); });
  document.getElementById('profilListView').classList.add('hidden');
  document.getElementById('profilEditorView').classList.remove('hidden');
  switchProfilMenu('profile');
}
function closeProfilEditor() {
  document.getElementById('profilEditorView').classList.add('hidden');
  document.getElementById('profilListView').classList.remove('hidden');
}
function switchProfilMenu(menu) {
  ['profile', 'bl', 'hr'].forEach(m => {
    document.getElementById('panel' + m.charAt(0).toUpperCase() + m.slice(1)).classList.toggle('hidden', m !== menu);
    document.getElementById('pmenu' + m.charAt(0).toUpperCase() + m.slice(1)).classList.toggle('active', m === menu);
  });
}
async function saveProfileMenu() {
  if (isReadOnlyEditor) return;
  const payload = {
    idSampel: activeSampleId,
    namaKrt: document.getElementById('pfNamaKrt').value,
    sls: document.getElementById('pfSls').value,
    nks: document.getElementById('pfNks').value,
    emailPpl: currentUser.email
  };
  STEPPERS.forEach(st => { payload[st.key] = Number(document.getElementById(st.id).textContent || 0); });
  setLoading(true, 'Menyimpan profil...');
  try {
    await SpkrtApi.saveProfil(payload);
    toast('Profil tersimpan!');
    loadData(true);
  } catch (e) { toast('Gagal: ' + e.message); }
  finally { setLoading(false); }
}
async function saveGroupProbing(groupType) {
  if (isReadOnlyEditor) return;
  toast('Probing ' + groupType.toUpperCase() + ' siap disimpan.');
}
