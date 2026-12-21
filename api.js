function buildQueryUrl(action, payload) {
  const url = new URL(APP_CONFIG.API_URL);
  url.searchParams.set('action', action);
  url.searchParams.set('payload', JSON.stringify(payload || {}));
  url.searchParams.set('_t', String(Date.now()));
  return url.toString();
}

function loadJsonp(action, payload, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const cbName = '__spkrtCb_' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      try { delete window[cbName]; } catch (e) { window[cbName] = undefined; }
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      reject(new Error('Timeout menghubungi server Apps Script.'));
    }, timeoutMs);

    window[cbName] = (data) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      if (!data || data.ok === false) {
        reject(new Error((data && data.message) || 'Operasi gagal.'));
        return;
      }
      resolve(data);
    };

    const url = new URL(APP_CONFIG.API_URL);
    url.searchParams.set('action', action);
    url.searchParams.set('callback', cbName);
    url.searchParams.set('payload', JSON.stringify(payload || {}));
    url.searchParams.set('_t', String(Date.now()));

    script.src = url.toString();
    script.async = true;
    script.onerror = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      reject(new Error('Gagal memuat respons dari Apps Script (JSONP).'));
    };

    document.body.appendChild(script);
  });
}

async function apiPost(action, payload = {}) {
  try {
    const res = await fetch(APP_CONFIG.API_URL, {
      method: 'POST',
      mode: 'cors',
      redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload })
    });

    if (!res.ok) {
      throw new Error('HTTP ' + res.status + ' saat menghubungi server.');
    }

    const text = await res.text();
    const json = JSON.parse(text);
    if (!json || json.ok === false) {
      throw new Error((json && json.message) || 'Operasi gagal.');
    }
    return json;
  } catch (err) {
    // Fallback untuk payload ringan (login / getInitialData) jika CORS memblokir POST
    if (action === 'loginUser' || action === 'getInitialData') {
      return await loadJsonp(action, payload);
    }
    throw err;
  }
}

const SpkrtApi = {
  login: (email, password) => apiPost('loginUser', { email, password }),
  getInitialData: (user, forceRefresh = false) => apiPost('getInitialData', { user, forceRefresh }),
  saveKunjungan: (payload) => apiPost('saveKunjungan', payload),
  saveProfil: (payload) => apiPost('saveProfil', payload),
  saveKomoditasBatch: (items, meta) => apiPost('saveKomoditasBatch', { items, meta })
};
