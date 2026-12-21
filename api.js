function loadJsonp(action, payload, timeoutMs = 25000) {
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

function postViaHiddenIframe(action, payload, timeoutMs = 30000) {
  return new Promise((resolve) => {
    const frameName = '__spkrtFrame_' + Date.now() + '_' + Math.floor(Math.random() * 1e6);
    const iframe = document.createElement('iframe');
    iframe.name = frameName;
    iframe.style.display = 'none';

    const form = document.createElement('form');
    form.method = 'POST';
    form.action = APP_CONFIG.API_URL;
    form.target = frameName;
    form.style.display = 'none';

    const inputAction = document.createElement('input');
    inputAction.type = 'hidden';
    inputAction.name = 'action';
    inputAction.value = action;

    const inputPayload = document.createElement('input');
    inputPayload.type = 'hidden';
    inputPayload.name = 'payload';
    inputPayload.value = JSON.stringify(payload || {});

    form.appendChild(inputAction);
    form.appendChild(inputPayload);

    let settled = false;
    const cleanup = () => {
      setTimeout(() => {
        if (form.parentNode) form.parentNode.removeChild(form);
        if (iframe.parentNode) iframe.parentNode.removeChild(iframe);
      }, 500);
    };

    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ ok: true, viaIframe: true });
    }, timeoutMs);

    iframe.onload = () => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      cleanup();
      resolve({ ok: true, viaIframe: true });
    };

    document.body.appendChild(iframe);
    document.body.appendChild(form);
    form.submit();
  });
}

async function apiPost(action, payload = {}) {
  if (action === 'loginUser' || action === 'getInitialData') {
    return await loadJsonp(action, payload);
  }
  return await postViaHiddenIframe(action, payload);
}

const SpkrtApi = {
  login: (email, password) => apiPost('loginUser', { email, password }),
  getInitialData: (user, forceRefresh = false) => apiPost('getInitialData', { user, forceRefresh }),
  saveKunjungan: (payload) => apiPost('saveKunjungan', payload),
  saveProfil: (payload) => apiPost('saveProfil', payload),
  saveKomoditasBatch: (items, meta) => apiPost('saveKomoditasBatch', { items, meta })
};
