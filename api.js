window.SpkrtApi = {
  async request(action, payload = {}) {
    const url = (window.SPKRT_CONFIG && window.SPKRT_CONFIG.API_URL || '').trim();
    if (!url || url.includes('AKfycbyzHTHow_RhlsuXn53Fpnxr6vwzA8w-zzHq_DFcQeCTa-0t6vNAdKbMlZ3WTEDC4S3i')) {
      throw new Error('API_URL di config.js belum diisi dengan URL /exec Apps Script.');
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);

    try {
      const res = await fetch(url, {
        method: 'POST',
        mode: 'cors',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action,
          apiKey: (window.SPKRT_CONFIG && window.SPKRT_CONFIG.API_KEY) || '',
          ...payload
        }),
        signal: controller.signal
      });

      const text = await res.text();
      let json;
      try {
        json = JSON.parse(text);
      } catch (e) {
        throw new Error('Respons server bukan JSON valid (pastikan Web App diset "Who has access: Anyone").');
      }

      if (!res.ok || (json && json.ok === false)) {
        throw new Error((json && json.message) || 'Permintaan ke server gagal.');
      }
      return json;
    } catch (err) {
      if (err && err.name === 'AbortError') {
        throw new Error('Koneksi ke server timeout (30 detik).');
      }
      if (err instanceof TypeError) {
        throw new Error('Gagal terhubung ke Apps Script (cek jaringan/DNS script.googleusercontent.com atau URL /exec).');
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
