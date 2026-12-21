const SpkrtApi = {
  async request(action, payload = {}) {
    const url = (window.SPKRT_CONFIG && SPKRT_CONFIG.API_URL || '').trim();
    if (!url || url.includes('GANTI_DENGAN_DEPLOYMENT_ID')) {
      throw new Error('API_URL di config.js belum diisi.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 25000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action,
          apiKey: (window.SPKRT_CONFIG && SPKRT_CONFIG.API_KEY) || '',
          ...payload
        }),
        signal: controller.signal
      });

      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        throw new Error('Respons server bukan JSON valid (cek izin akses Web App: Anyone).');
      }

      if (!res.ok || (json && json.ok === false)) {
        throw new Error((json && json.message) || 'Permintaan ke server gagal.');
      }
      return json;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Koneksi ke server timeout.');
      }
      if (err instanceof TypeError) {
        throw new Error('Gagal resolve/terhubung ke Apps Script (cek DNS/jaringan/blokir script.googleusercontent.com).');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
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
