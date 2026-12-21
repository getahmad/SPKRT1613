const SpkrtApi = {
  async request(action, payload = {}) {
    const res = await fetch(SPKRT_CONFIG.API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, apiKey: SPKRT_CONFIG.API_KEY, ...payload })
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); }
    catch (e) { throw new Error('Respons server bukan JSON yang valid.'); }
    if (!res.ok || (json && json.ok === false)) {
      throw new Error((json && json.message) || 'Permintaan gagal.');
    }
    return json;
  },
  login(email, password) {
    return this.request('loginUser', { email, password });
  },
  getInitialData(user, forceRefresh = false) {
    return this.request('getInitialData', { user, forceRefresh });
  },
  saveKunjungan(payload) {
    return this.request('saveKunjungan', { payload });
  },
  saveProfil(payload) {
    return this.request('saveProfil', { payload });
  },
  saveKomoditasBatch(items, meta) {
    return this.request('saveKomoditasBatch', { items, meta });
  }
};
