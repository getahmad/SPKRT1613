async function apiPost(action, payload = {}) {
  const res = await fetch(APP_CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action, payload })
  });
  if (!res.ok) throw new Error('Gagal terhubung ke server (' + res.status + ').');
  const json = await res.json();
  if (!json || json.ok === false) {
    throw new Error((json && json.message) || 'Operasi gagal.');
  }
  return json;
}

const SpkrtApi = {
  login: (email, password) => apiPost('loginUser', { email, password }),
  getInitialData: (user, forceRefresh = false) => apiPost('getInitialData', { user, forceRefresh }),
  saveKunjungan: (payload) => apiPost('saveKunjungan', payload),
  saveProfil: (payload) => apiPost('saveProfil', payload),
  saveKomoditasBatch: (items, meta) => apiPost('saveKomoditasBatch', { items, meta })
};