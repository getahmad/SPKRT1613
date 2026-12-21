async function doLogin() {
  const emailEl = document.getElementById('loginEmail');
  const passEl = document.getElementById('loginPass');
  const errEl = document.getElementById('loginErr');
  const btn = document.getElementById('btnLogin');

  const email = (emailEl ? emailEl.value : '').trim();
  const pass = (passEl ? passEl.value : '').trim();

  if (errEl) errEl.textContent = '';
  if (!email || !pass) {
    if (errEl) errEl.textContent = 'Email dan password wajib diisi.';
    return;
  }

  if (!window.SPKRT_CONFIG || !SPKRT_CONFIG.API_URL || SPKRT_CONFIG.API_URL.includes('GANTI_DENGAN_DEPLOYMENT_ID')) {
    if (errEl) errEl.textContent = 'API_URL di config.js belum diatur.';
    return;
  }

  if (btn) { btn.disabled = true; btn.textContent = 'Memproses...'; }
  setLoading(true, 'Memverifikasi akun...');

  try {
    const res = await SpkrtApi.login(email, pass);
    if (!res || !res.ok || !res.user) {
      throw new Error((res && res.message) || 'Login gagal.');
    }
    currentUser = res.user;
    localStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(currentUser));
    localStorage.setItem(STORAGE_KEYS.LOGGED_IN, '1');
    enterApp();
  } catch (e) {
    if (errEl) errEl.textContent = (e && e.message) || 'Gagal login.';
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = 'Masuk Aplikasi'; }
    setLoading(false);
  }
}
