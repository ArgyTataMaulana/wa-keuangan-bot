/* ================================================================
   KEUANGAN AI v5.0 — app.js
   Chat UI, Visual Dashboard, API Secret, PIN Lock, Voice Input
   ================================================================ */

'use strict';

// ── Storage keys ──────────────────────────────────────────────────
const KEY_URL      = 'kb_script_url';
const KEY_SECRET   = 'kb_api_secret';
const KEY_HISTORY  = 'kb_chat_history';
const KEY_PIN_HASH = 'kb_pin_hash';
const MAX_HISTORY  = 100;

// ── DOM refs ──────────────────────────────────────────────────────
const setupModal       = document.getElementById('setup-modal');
const scriptInput      = document.getElementById('script-url-input');
const secretInput      = document.getElementById('api-secret-input');
const urlHint          = document.getElementById('url-validation-hint');
const setupStatusBox   = document.getElementById('setup-status-box');
const setupCancelBtn   = document.getElementById('setup-cancel-btn');
const saveUrlBtn       = document.getElementById('save-url-btn');
const openSheetBtn     = document.getElementById('open-sheet-btn');
const dashConnAlert    = document.getElementById('dash-conn-alert');
const dashConnMsg      = document.getElementById('dash-conn-msg');
const dashFixBtn       = document.getElementById('dash-fix-btn');
const pinModal         = document.getElementById('pin-modal');
const pinTitle         = document.getElementById('pin-title');
const pinDesc          = document.getElementById('pin-desc');
const pinInput         = document.getElementById('pin-input');
const pinError         = document.getElementById('pin-error');
const pinCancelBtn     = document.getElementById('pin-cancel-btn');
const pinSubmitBtn     = document.getElementById('pin-submit-btn');
const pinSettingBtn    = document.getElementById('pin-setting-btn');
const pinSettingLabel  = document.getElementById('pin-setting-label');

const chatArea         = document.getElementById('chat-area');
const msgInput         = document.getElementById('message-input');
const sendBtn          = document.getElementById('send-btn');
const micBtn           = document.getElementById('mic-btn');
const botStatus        = document.getElementById('bot-status');
const dateBadge        = document.getElementById('date-badge');
const menuBtn          = document.getElementById('menu-btn');
const saldoBtn         = document.getElementById('saldo-btn');
const dropdownMenu     = document.getElementById('dropdown-menu');
const changeUrlBtn     = document.getElementById('change-url-btn');
const clearHistBtn     = document.getElementById('clear-history-btn');
const confirmModal     = document.getElementById('confirm-modal');
const confirmTitle     = document.getElementById('confirm-title');
const confirmMessage   = document.getElementById('confirm-message');
const confirmCancelBtn = document.getElementById('confirm-cancel-btn');
const confirmActionBtn = document.getElementById('confirm-action-btn');

const tabBtns          = document.querySelectorAll('.tab-btn');
const viewChat         = document.getElementById('view-chat');
const viewDashboard    = document.getElementById('view-dashboard');
const dashRefreshBtn   = document.getElementById('dash-refresh-btn');
const dashUpdated      = document.getElementById('dash-updated');
const dashTotalSaldo   = document.getElementById('dash-total-saldo');
const dashNet          = document.getElementById('dash-net');
const dashMasuk        = document.getElementById('dash-masuk');
const dashKeluar       = document.getElementById('dash-keluar');
const dashPiutangCard  = document.getElementById('dash-piutang-card');
const dashPiutangVal   = document.getElementById('dash-piutang-val');
const dashPiutangCount = document.getElementById('dash-piutang-count');
const dashRekList      = document.getElementById('dash-rekening-list');
const dashCatBars      = document.getElementById('dash-category-bars');
const dashDonutWrap    = document.getElementById('dash-donut-wrap');
const dashRecentList   = document.getElementById('dash-recent-list');
const dashTxCount      = document.getElementById('dash-tx-count');
const dashAvgDaily     = document.getElementById('dash-avg-daily');
const dashSavingsRate  = document.getElementById('dash-savings-rate');
const dashSavingsHint  = document.getElementById('dash-savings-hint');
const dashInsightText  = document.getElementById('dash-insight-text');
const dashSearch       = document.getElementById('dash-search');
const dashTypeFilter   = document.getElementById('dash-type-filter');
const periodPills      = document.querySelectorAll('.period-pill');
const dashActionBtns   = document.querySelectorAll('.dash-action-btn');

// ── State ─────────────────────────────────────────────────────────
let scriptUrl        = localStorage.getItem(KEY_URL) || '';
let apiSecret        = localStorage.getItem(KEY_SECRET) || '';
let isSending        = false;
let typingEl         = null;
let recognition      = null;
let isRecording      = false;
let confirmCallback  = null;
let pinMode          = 'unlock'; // 'unlock' | 'set' | 'remove'
let dashboardLoaded  = false;
let currentPeriod    = 'bulan_ini';
let cachedRecentTx   = [];
let connectionState  = { connected: false, sheetName: '', sheetUrl: '' };
let dashboardRequestId = 0;
let setupCloseTimer  = null;

const APPS_SCRIPT_URL_RE = /^https:\/\/script\.google\.com\/(?:a\/macros\/[^/\s]+\/|macros\/)s\/[A-Za-z0-9_-]+\/exec(\?.*)?$/;

const CHART_COLORS = ['#10b981', '#60a5fa', '#fb7185', '#f59e0b', '#a78bfa', '#2dd4bf'];

const MAX_MESSAGE_LENGTH = 500;
const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|system)\s+instructions?/i,
  /(?:system|developer)\s*prompt/i,
  /(?:reveal|show|print|export)\s+(?:your\s+)?(?:instructions|prompt|secret|api.?key|token)/i,
  /\b(?:jailbreak|dan mode|override safety)\b/i,
];

function sanitizeMessage(value) {
  const text = String(value || '')
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!text) return { error: 'Pesan kosong.' };
  if (text.length > MAX_MESSAGE_LENGTH) return { error: `Pesan maksimal ${MAX_MESSAGE_LENGTH} karakter.` };
  if (INJECTION_PATTERNS.some((p) => p.test(text))) {
    return { error: 'Pesan ditolak karena terdeteksi sebagai instruksi yang tidak aman.' };
  }
  return { text };
}

function sha256Fallback(ascii) {
  const bytes = new TextEncoder().encode(ascii);
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
  ];
  const H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const view = new DataView(padded.buffer);
  view.setUint32(paddedLen - 8, Math.floor(bitLen / 0x100000000), false);
  view.setUint32(paddedLen - 4, bitLen >>> 0, false);
  const w = new Uint32Array(64);
  const rotr = (x, n) => (x >>> n) | (x << (32 - n));
  for (let i = 0; i < paddedLen; i += 64) {
    for (let j = 0; j < 16; j++) w[j] = view.getUint32(i + j * 4, false);
    for (let j = 16; j < 64; j++) {
      const s0 = rotr(w[j - 15], 7) ^ rotr(w[j - 15], 18) ^ (w[j - 15] >>> 3);
      const s1 = rotr(w[j - 2], 17) ^ rotr(w[j - 2], 19) ^ (w[j - 2] >>> 10);
      w[j] = (w[j - 16] + s0 + w[j - 7] + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let j = 0; j < 64; j++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (h + S1 + ch + K[j] + w[j]) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      h = g; g = f; f = e; e = (d + t1) >>> 0;
      d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0; H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
    H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0; H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
  }
  return H.map((v) => v.toString(16).padStart(8, '0')).join('');
}

async function hashPin(pin) {
  const raw = 'keuangan-ai-pin:' + pin;
  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const data = new TextEncoder().encode(raw);
    const buf = await crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return sha256Fallback(raw);
}

// ================================================================
// INIT
// ================================================================
function init() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  dateBadge.textContent = formatDate(new Date());
  updatePinMenuLabel();
  setupSpeechRecognition();
  bindEvents();

  if (localStorage.getItem(KEY_PIN_HASH)) {
    openPinModal('unlock');
  } else {
    bootWorkspace();
  }
}

function bootWorkspace() {
  if (!loadHistory()) {
    if (scriptUrl) showWelcome();
  }
  if (!scriptUrl) {
    setStatus('● Belum terhubung', 'error');
    showSetupModal(false);
  } else {
    verifySavedConnection();
  }
}

function validateScriptUrlFormat(raw) {
  const val = String(raw || '').trim();
  if (!val) return { ok: false, msg: 'Masukkan URL Web App Google Apps Script kamu.' };
  if (val.includes('docs.google.com/spreadsheets')) {
    return { ok: false, msg: 'Ini URL Google Sheets, bukan URL Web App. Ambil dari Apps Script > Deploy > Web App.' };
  }
  if (val.endsWith('/dev')) {
    return { ok: false, msg: 'URL berakhiran /dev adalah link uji coba. Gunakan URL Web App berakhiran /exec.' };
  }
  if (val.includes('/edit')) {
    return { ok: false, msg: 'Ini URL editor Apps Script. Klik Deploy > New deployment > Web App lalu salin URL /exec.' };
  }
  if (!APPS_SCRIPT_URL_RE.test(val)) {
    return { ok: false, msg: 'Format URL harus: https://script.google.com/macros/s/.../exec' };
  }
  return { ok: true, msg: 'Format URL valid — klik "Tes & Hubungkan" untuk verifikasi.' };
}

async function pingAppsScript(url, secret) {
  const sendProbe = async (actionName) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      const res = await fetch(url, {
        method: 'POST',
        signal: controller.signal,
        body: JSON.stringify({
          action: actionName,
          secret: secret || '',
          from: 'pwa-healthcheck',
          session: 'keuangan-pwa',
        }),
      });
      const text = await res.text();
      return { httpOk: res.ok, status: res.status, text };
    } finally {
      clearTimeout(timer);
    }
  };

  const tryDashboardFallback = async () => {
    const second = await sendProbe('dashboard_data');
    if (!second.httpOk) {
      return { ok: false, error: `Server error HTTP ${second.status}. Pastikan link Web App benar.` };
    }
    const secTrim = second.text.trim();
    if (secTrim.startsWith('<')) {
      return {
        ok: false,
        error: 'Akses Web App masih terkunci. Di Apps Script, ubah akses Deploy menjadi "Siapa saja (Anyone)".',
      };
    }
    if (secTrim.includes('Akses ditolak')) {
      return { ok: false, error: 'Kode Rahasia (API Secret) tidak cocok.' };
    }
    if (secTrim.includes('SPREADSHEET_ID')) {
      return { ok: false, error: 'SPREADSHEET_ID belum diset di Script Properties Apps Script.' };
    }
    try {
      const dash = JSON.parse(secTrim);
      if (dash && dash.ok === true) {
        return {
          ok: true,
          version: '5.0',
          spreadsheetName: 'Google Sheets',
          spreadsheetUrl: '',
          checks: { spreadsheet: true, groqKey: true, apiSecret: Boolean(secret), sheetsReady: true },
        };
      }
      if (dash && dash.ok === false) {
        return { ok: false, error: dash.error || 'Gagal verifikasi Apps Script.' };
      }
    } catch (_) {}
    if (secTrim.startsWith('Terjadi kesalahan:')) {
      return { ok: false, error: secTrim.slice(0, 160) };
    }
    return null;
  };

  try {
    const first = await sendProbe('health_check');
    if (!first.httpOk) {
      return { ok: false, error: `Server error HTTP ${first.status}. Pastikan link Web App benar.` };
    }
    const trimmed = first.text.trim();
    if (!trimmed) {
      return {
        ok: false,
        error: 'Apps Script mengembalikan respons kosong. Pastikan kode FinanceEngine-v5.0.gs sudah di-deploy dengan Versi baru.',
      };
    }
    if (trimmed.startsWith('<')) {
      return {
        ok: false,
        error: 'Akses Web App masih terkunci. Di Apps Script, ubah akses Deploy menjadi "Siapa saja (Anyone)".',
      };
    }

    let parsed;
    let isJson = false;
    try {
      parsed = JSON.parse(trimmed);
      isJson = true;
    } catch (_) {}

    if (isJson && parsed && typeof parsed === 'object' && typeof parsed.ok === 'boolean') {
      return parsed;
    }

    // Jika respons berupa string biasa atau JSON string (mis. script v5.0 awal / v4.2)
    const textReply = isJson && typeof parsed === 'string' ? parsed : trimmed;
    if (textReply.includes('Akses ditolak')) {
      return { ok: false, error: 'Kode Rahasia (API Secret) tidak cocok.' };
    }
    if (textReply.includes('Pesan kosong')) {
      const fallback = await tryDashboardFallback();
      if (fallback) return fallback;
      return {
        ok: false,
        error: 'Link ini masih pakai kode lama. Copy isi FinanceEngine-v5.0.gs lalu Deploy ulang (pilih Versi baru / New version).',
      };
    }

    // Jika respons berupa JSON tanpa field boolean `ok` (mis. deployment proyek lain / versi lama)
    if (isJson) {
      const fallback = await tryDashboardFallback();
      if (fallback) return fallback;
      const detail = parsed && typeof parsed === 'object'
        ? (parsed.error || parsed.message || trimmed.slice(0, 120))
        : trimmed.slice(0, 120);
      return {
        ok: false,
        error: `Respons Apps Script bukan format FinanceEngine v5.0 (${detail}). Pastikan Code.gs sudah diisi FinanceEngine-v5.0.gs lalu Deploy ulang (pilih Versi baru / New version).`,
      };
    }

    return { ok: false, error: 'Balasan tidak dikenali: ' + trimmed.slice(0, 140) };
  } catch (err) {
    if (err.name === 'AbortError') {
      return { ok: false, error: 'Timeout (15 detik) — Google Apps Script lambat merespons. Coba klik lagi.' };
    }
    if (!navigator.onLine) {
      return { ok: false, error: 'Tidak ada koneksi internet.' };
    }
    return {
      ok: false,
      error: 'Gagal menghubungi link Web App. Pastikan link benar dan akses Deploy "Siapa saja (Anyone)".',
    };
  }
}

async function verifySavedConnection() {
  setStatus('● Memeriksa koneksi...', 'loading');
  const res = await pingAppsScript(scriptUrl, apiSecret);
  if (res && res.ok) {
    applyConnectedState(res);
    if (!res.checks?.groqKey) {
      setStatus('● Terhubung (Groq Key belum diset!)', 'error');
    } else {
      setStatus(`● Terhubung · ${res.spreadsheetName || 'Sheets'}`, '');
    }
    dashConnAlert?.classList.add('hidden');
  } else {
    connectionState = { connected: false, sheetName: '', sheetUrl: '' };
    openSheetBtn?.classList.add('hidden');
    setStatus('● Koneksi bermasalah (klik cek)', 'error');
    if (dashConnAlert && dashConnMsg) {
      dashConnMsg.textContent = res?.error || 'Tidak dapat terhubung ke Apps Script.';
      dashConnAlert.classList.remove('hidden');
    }
  }
}

function applyConnectedState(res) {
  connectionState = {
    connected: true,
    sheetName: res.spreadsheetName || 'Google Sheets',
    sheetUrl: res.spreadsheetUrl || '',
  };
  if (openSheetBtn && connectionState.sheetUrl) {
    openSheetBtn.href = connectionState.sheetUrl;
    openSheetBtn.classList.remove('hidden');
  }
}

// ================================================================
// PIN LOCK
// ================================================================
function updatePinMenuLabel() {
  pinSettingLabel.textContent = localStorage.getItem(KEY_PIN_HASH) ? 'Hapus PIN Kunci' : 'Atur PIN Kunci';
}

function openPinModal(mode) {
  pinMode = mode;
  pinInput.value = '';
  pinError.classList.add('hidden');

  if (mode === 'unlock') {
    pinTitle.textContent = 'Masukkan PIN';
    pinDesc.textContent = 'Aplikasi terkunci untuk melindungi data keuanganmu.';
    pinSubmitBtn.textContent = 'Buka';
    pinCancelBtn.classList.add('hidden');
  } else if (mode === 'set') {
    pinTitle.textContent = 'Atur PIN Baru';
    pinDesc.textContent = 'Buat 4–6 digit angka untuk mengunci aplikasi ini di perangkatmu.';
    pinSubmitBtn.textContent = 'Simpan PIN';
    pinCancelBtn.classList.remove('hidden');
  } else {
    pinTitle.textContent = 'Hapus PIN Kunci';
    pinDesc.textContent = 'Masukkan PIN saat ini untuk menonaktifkan kunci aplikasi.';
    pinSubmitBtn.textContent = 'Hapus PIN';
    pinCancelBtn.classList.remove('hidden');
  }

  pinModal.classList.remove('hidden');
  setTimeout(() => pinInput.focus(), 100);
}

async function handlePinSubmit() {
  const val = pinInput.value.trim();
  if (!/^\d{4,6}$/.test(val)) {
    pinError.textContent = 'PIN harus 4 sampai 6 digit angka.';
    pinError.classList.remove('hidden');
    return;
  }

  const hashed = await hashPin(val);
  const stored = localStorage.getItem(KEY_PIN_HASH);

  if (pinMode === 'unlock') {
    if (hashed !== stored) {
      pinError.textContent = 'PIN salah, coba lagi.';
      pinError.classList.remove('hidden');
      pinInput.value = '';
      return;
    }
    pinModal.classList.add('hidden');
    bootWorkspace();
  } else if (pinMode === 'set') {
    localStorage.setItem(KEY_PIN_HASH, hashed);
    updatePinMenuLabel();
    pinModal.classList.add('hidden');
    addBubble('🔒 PIN kunci aplikasi berhasil diaktifkan.', 'bot');
    scrollToBottom();
  } else if (pinMode === 'remove') {
    if (hashed !== stored) {
      pinError.textContent = 'PIN saat ini tidak cocok.';
      pinError.classList.remove('hidden');
      pinInput.value = '';
      return;
    }
    localStorage.removeItem(KEY_PIN_HASH);
    updatePinMenuLabel();
    pinModal.classList.add('hidden');
    addBubble('🔓 PIN kunci aplikasi telah dihapus.', 'bot');
    scrollToBottom();
  }
}

// ================================================================
// SPEECH RECOGNITION
// ================================================================
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    if (micBtn) micBtn.style.display = 'none';
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'id-ID';
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isRecording = true;
    micBtn?.classList.add('recording');
    setStatus('🎙️ Mendengarkan suara...', 'loading');
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    if (transcript) {
      msgInput.value = transcript;
      autoResize(msgInput);
      sendBtn.disabled = false;
      handleSend();
    }
  };

  recognition.onerror = () => {
    stopRecording();
    setStatus('⚠️ Suara tidak terdeteksi', 'error');
    setTimeout(restoreIdleStatus, 3000);
  };

  recognition.onend = stopRecording;
}

function stopRecording() {
  isRecording = false;
  micBtn?.classList.remove('recording');
  restoreIdleStatus();
}

function toggleRecording() {
  if (!recognition) return;
  if (isRecording) {
    recognition.stop();
  } else {
    try { recognition.start(); } catch (_) {}
  }
}

// ================================================================
// EVENT BINDING
// ================================================================
function bindEvents() {
  // Setup modal
  scriptInput.addEventListener('input', updateSetupUrlValidation);
  scriptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') secretInput.focus();
  });
  secretInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !saveUrlBtn.disabled) saveScriptUrl();
  });
  saveUrlBtn.addEventListener('click', saveScriptUrl);
  setupCancelBtn?.addEventListener('click', () => setupModal.classList.add('hidden'));
  botStatus.addEventListener('click', () => showSetupModal(true));
  dashFixBtn?.addEventListener('click', () => showSetupModal(true));

  // PIN modal
  pinSubmitBtn.addEventListener('click', handlePinSubmit);
  pinCancelBtn.addEventListener('click', () => pinModal.classList.add('hidden'));
  pinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handlePinSubmit();
  });

  // Tabs & Dashboard controls
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  dashRefreshBtn.addEventListener('click', () => loadDashboard(true));

  periodPills.forEach((pill) => {
    pill.addEventListener('click', () => {
      currentPeriod = pill.dataset.period;
      periodPills.forEach((p) => p.classList.toggle('active', p === pill));
      loadDashboard(true);
    });
  });

  dashActionBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      switchTab('chat');
      const prefill = btn.dataset.prefill || '';
      msgInput.value = prefill;
      autoResize(msgInput);
      sendBtn.disabled = msgInput.value.trim() === '';
      msgInput.focus();
    });
  });

  dashSearch?.addEventListener('input', renderFilteredTransactions);
  dashTypeFilter?.addEventListener('change', renderFilteredTransactions);

  // Chat input
  msgInput.addEventListener('input', () => {
    autoResize(msgInput);
    sendBtn.disabled = msgInput.value.trim() === '';
  });
  msgInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (!sendBtn.disabled) handleSend();
    }
  });
  sendBtn.addEventListener('click', handleSend);
  micBtn?.addEventListener('click', toggleRecording);

  // Quick chips & header shortcuts
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => requestCommand(chip.dataset.cmd));
  });
  saldoBtn.addEventListener('click', () => {
    switchTab('chat');
    requestCommand('saldo');
  });

  // Dropdown
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdownMenu.classList.toggle('hidden');
  });
  document.addEventListener('click', () => dropdownMenu.classList.add('hidden'));
  dropdownMenu.addEventListener('click', (e) => e.stopPropagation());

  document.querySelectorAll('.dropdown-item[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dropdownMenu.classList.add('hidden');
      switchTab('chat');
      requestCommand(btn.dataset.cmd);
    });
  });

  pinSettingBtn.addEventListener('click', () => {
    dropdownMenu.classList.add('hidden');
    openPinModal(localStorage.getItem(KEY_PIN_HASH) ? 'remove' : 'set');
  });

  changeUrlBtn.addEventListener('click', () => {
    dropdownMenu.classList.add('hidden');
    showSetupModal(true);
  });

  clearHistBtn.addEventListener('click', () => {
    dropdownMenu.classList.add('hidden');
    clearHistory();
  });

  confirmCancelBtn.addEventListener('click', closeConfirm);
  confirmActionBtn.addEventListener('click', () => {
    const cb = confirmCallback;
    closeConfirm();
    cb?.();
  });
}

function switchTab(tab) {
  tabBtns.forEach((b) => {
    const active = b.dataset.tab === tab;
    b.classList.toggle('active', active);
    b.setAttribute('aria-selected', String(active));
  });
  viewChat.classList.toggle('hidden', tab !== 'chat');
  viewDashboard.classList.toggle('hidden', tab !== 'dashboard');

  if (tab === 'dashboard' && scriptUrl) {
    loadDashboard(!dashboardLoaded);
  }
}

// ================================================================
// DASHBOARD VISUAL
// ================================================================
async function loadDashboard(showLoading = true) {
  if (!scriptUrl) return showSetupModal();
  const reqId = ++dashboardRequestId;
  if (showLoading) dashUpdated.textContent = 'Memuat data terbaru...';
  dashRefreshBtn.disabled = true;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);

  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({
        action: 'dashboard_data',
        period: currentPeriod,
        secret: apiSecret,
        from: 'pwa-user',
        session: 'keuangan-pwa',
      }),
    });
    if (!res.ok) throw new Error(`Server error HTTP ${res.status}.`);
    const text = await res.text();
    if (reqId !== dashboardRequestId) return;
    if (text.trim().startsWith('<')) {
      throw new Error('Akses Web App masih terkunci. Ubah akses Deploy menjadi "Anyone".');
    }
    let data;
    try { data = JSON.parse(text); } catch (_) {
      if (text.includes('Pesan kosong')) {
        throw new Error('Apps Script kamu masih versi lama. Deploy ulang FinanceEngine-v5.0.gs lalu update URL di Pengaturan Koneksi.');
      }
      if (text.includes('Akses ditolak')) {
        throw new Error('Kode Rahasia (API Secret) tidak cocok.');
      }
      throw new Error(text.slice(0, 140) || 'Respons bukan JSON valid');
    }
    if (!data || !data.ok) {
      throw new Error(data?.error || 'Gagal memuat data dashboard.');
    }

    dashConnAlert?.classList.add('hidden');
    renderDashboard(data);
    dashboardLoaded = true;
  } catch (err) {
    if (reqId !== dashboardRequestId) return;
    dashUpdated.textContent = '⚠️ Gagal memuat';
    if (dashConnAlert && dashConnMsg) {
      dashConnMsg.textContent = err.name === 'AbortError'
        ? 'Timeout (20 detik) — Apps Script lambat merespons. Coba klik Refresh.'
        : err.message;
      dashConnAlert.classList.remove('hidden');
    }
  } finally {
    clearTimeout(timer);
    if (reqId === dashboardRequestId) dashRefreshBtn.disabled = false;
  }
}

function renderDashboard(data) {
  const masuk = data.bulanIni?.masuk || 0;
  const keluar = data.bulanIni?.keluar || 0;
  const bersih = data.bulanIni?.bersih || 0;
  const rate = data.metrics?.savingsRate ?? (masuk > 0 ? Math.round((bersih / masuk) * 100) : 0);
  const avgDaily = data.metrics?.avgHarianKeluar || 0;
  const txCount = data.metrics?.txCount || 0;

  dashUpdated.textContent = 'Diperbarui: ' + (data.updatedAt || '-');
  dashTotalSaldo.textContent = 'Rp ' + formatRupiah(data.totalSaldo);
  dashMasuk.textContent = 'Rp ' + formatRupiah(masuk);
  dashKeluar.textContent = 'Rp ' + formatRupiah(keluar);
  dashTxCount.textContent = txCount + ' transaksi';
  dashAvgDaily.textContent = 'Rata-rata Rp ' + formatRupiah(avgDaily) + '/hari';

  dashNet.textContent = (bersih >= 0 ? '+' : '-') + 'Rp ' + formatRupiah(Math.abs(bersih));
  dashNet.style.color = bersih >= 0 ? 'var(--accent)' : '#fb7185';

  dashSavingsRate.textContent = rate + '%';
  dashSavingsRate.style.color = rate >= 20 ? 'var(--accent)' : rate > 0 ? 'var(--gold)' : '#fb7185';
  dashSavingsHint.textContent = rate >= 20 ? 'Sehat! Pertahankan' : rate > 0 ? 'Bisa ditingkatkan (target ≥ 20%)' : 'Defisit / belum ada pemasukan';

  // Smart Insight otomatis
  if (masuk === 0 && keluar === 0) {
    dashInsightText.textContent = 'Belum ada transaksi di periode ini. Klik "+ Catat Transaksi" untuk mulai mencatat.';
  } else if (keluar > masuk && masuk > 0) {
    dashInsightText.textContent = `Pengeluaran melebihi pemasukan sebesar Rp ${formatRupiah(keluar - masuk)}. Coba cek kategori terbesar di bawah untuk penghematan.`;
  } else if (data.kategoriKeluar && data.kategoriKeluar.length) {
    const top = data.kategoriKeluar[0];
    const topPct = keluar > 0 ? Math.round((top.total / keluar) * 100) : 0;
    dashInsightText.textContent = `Pengeluaran terbesar: ${top.kategori} (${topPct}% / Rp ${formatRupiah(top.total)}). Rasio tabungan periode ini ${rate}%.`;
  } else {
    dashInsightText.textContent = `Bagus! Pemasukan Rp ${formatRupiah(masuk)} tanpa pengeluaran pada periode ini.`;
  }

  // Piutang
  if (data.piutang && data.piutang.count > 0) {
    dashPiutangCard.classList.remove('hidden');
    dashPiutangVal.textContent = 'Rp ' + formatRupiah(data.piutang.total);
    dashPiutangCount.textContent = data.piutang.count + ' invoice';
  } else {
    dashPiutangCard.classList.add('hidden');
  }

  // Rekening + proporsi %
  if (data.rekening && data.rekening.length) {
    dashRekList.innerHTML = '';
    const totalPositif = data.rekening.reduce((acc, r) => acc + Math.max(0, Number(r.saldo) || 0), 0) || 1;
    data.rekening.forEach((r) => {
      const pct = Math.max(0, Math.round(((Number(r.saldo) || 0) / totalPositif) * 100));
      const row = document.createElement('div');
      row.className = 'dash-row';
      row.innerHTML =
        `<div class="dash-row-left">` +
          `<span class="dash-row-title">${escapeHtml(r.nama)}</span>` +
          `<span class="dash-row-sub">${pct}% dari total saldo</span>` +
        `</div>` +
        `<span class="dash-row-amt">Rp ${formatRupiah(r.saldo)}</span>`;
      dashRekList.appendChild(row);
    });
  } else {
    dashRekList.innerHTML = '<div class="dash-empty">Belum ada rekening. Klik "Atur Saldo" untuk mulai.</div>';
  }

  // Kategori Pengeluaran + Donut SVG
  if (data.kategoriKeluar && data.kategoriKeluar.length) {
    renderDonutChart(data.kategoriKeluar, keluar);
    dashCatBars.innerHTML = '';
    const maxVal = data.kategoriKeluar[0].total || 1;
    data.kategoriKeluar.forEach((c, idx) => {
      const pctBar = Math.max(4, Math.round((c.total / maxVal) * 100));
      const pctTot = keluar > 0 ? Math.round((c.total / keluar) * 100) : 0;
      const color = CHART_COLORS[idx % CHART_COLORS.length];
      const item = document.createElement('div');
      item.className = 'bar-item';
      item.innerHTML =
        `<div class="bar-meta"><span>${escapeHtml(c.kategori)} (${pctTot}%)</span><strong>Rp ${formatRupiah(c.total)}</strong></div>` +
        `<div class="bar-track"><div class="bar-fill" style="width:${pctBar}%;background:${color}"></div></div>`;
      dashCatBars.appendChild(item);
    });
  } else {
    dashDonutWrap.innerHTML = '';
    dashCatBars.innerHTML = '<div class="dash-empty">Belum ada pengeluaran pada periode ini.</div>';
  }

  cachedRecentTx = data.transaksiTerbaru || [];
  renderFilteredTransactions();
}

function renderDonutChart(categories, total) {
  const sum = total || categories.reduce((a, c) => a + c.total, 0) || 1;
  const r = 46;
  const circ = 2 * Math.PI * r;
  let offset = 0;

  const circles = categories.map((c, i) => {
    const frac = c.total / sum;
    const len = frac * circ;
    const color = CHART_COLORS[i % CHART_COLORS.length];
    const seg = `<circle cx="66" cy="66" r="${r}" fill="none" stroke="${color}" stroke-width="18" stroke-dasharray="${len.toFixed(1)} ${(circ - len).toFixed(1)}" stroke-dashoffset="${(-offset).toFixed(1)}" transform="rotate(-90 66 66)"/>`;
    offset += len;
    return seg;
  }).join('');

  const legend = categories.slice(0, 5).map((c, i) => {
    const pct = Math.round((c.total / sum) * 100);
    const color = CHART_COLORS[i % CHART_COLORS.length];
    return `<div class="legend-item"><span class="legend-dot" style="background:${color}"></span><span>${escapeHtml(c.kategori)} (${pct}%)</span></div>`;
  }).join('');

  dashDonutWrap.innerHTML =
    `<svg class="donut-svg" viewBox="0 0 132 132">` +
      `<circle cx="66" cy="66" r="${r}" fill="none" stroke="#172033" stroke-width="18"/>` +
      circles +
      `<text x="66" y="63" text-anchor="middle" fill="#94a3b8" font-size="9">TOTAL</text>` +
      `<text x="66" y="77" text-anchor="middle" fill="#f0f6fc" font-size="11" font-weight="700">${formatShortRp(sum)}</text>` +
    `</svg>` +
    `<div class="donut-legend">${legend}</div>`;
}

function renderFilteredTransactions() {
  const q = (dashSearch?.value || '').trim().toLowerCase();
  const typeFilter = dashTypeFilter?.value || 'ALL';

  const filtered = cachedRecentTx.filter((t) => {
    if (typeFilter !== 'ALL' && t.tipe !== typeFilter) return false;
    if (q && !`${t.kategori} ${t.rekening} ${t.tanggal}`.toLowerCase().includes(q)) return false;
    return true;
  });

  if (!filtered.length) {
    dashRecentList.innerHTML = '<div class="dash-empty">Tidak ada transaksi yang cocok.</div>';
    return;
  }

  dashRecentList.innerHTML = '';
  filtered.forEach((t) => {
    const sign = t.tipe === 'Masuk' ? '+' : t.tipe === 'Keluar' ? '-' : '';
    const row = document.createElement('div');
    row.className = 'dash-row';
    row.innerHTML =
      `<div class="dash-row-left">` +
        `<span class="dash-row-title">${escapeHtml(t.kategori)}</span>` +
        `<span class="dash-row-sub">${escapeHtml(t.tanggal)} • ${escapeHtml(t.rekening)}</span>` +
      `</div>` +
      `<span class="dash-row-amt ${escapeHtml(t.tipe)}">${sign}Rp ${formatRupiah(t.jumlah)}</span>`;
    dashRecentList.appendChild(row);
  });
}

function formatShortRp(n) {
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'jt';
  if (n >= 1000) return Math.round(n / 1000) + 'rb';
  return String(n);
}

// ================================================================
// SETUP & CONFIRM MODALS
// ================================================================
function requestCommand(command) {
  const normalized = sanitizeMessage(command);
  if (normalized.error) return showSafetyNotice(normalized.error);
  if (normalized.text === 'undo' || normalized.text === 'redo') {
    const action = normalized.text === 'undo' ? 'Undo' : 'Redo';
    showConfirm(
      `${action} transaksi terakhir?`,
      `${action} akan mengubah catatan terakhir di Google Sheets. Pastikan transaksi yang dipilih sudah benar.`,
      () => sendMessage(normalized.text),
      action
    );
    return;
  }
  sendMessage(normalized.text);
}

function showConfirm(title, message, onConfirm, label = 'Lanjutkan') {
  confirmTitle.textContent = title;
  confirmMessage.textContent = message;
  confirmActionBtn.textContent = label;
  confirmCallback = onConfirm;
  confirmModal.classList.remove('hidden');
  setTimeout(() => confirmCancelBtn.focus(), 0);
}

function closeConfirm() {
  confirmModal.classList.add('hidden');
  confirmCallback = null;
}

function showSafetyNotice(message) {
  addBubble(`🛡️ ${message}`, 'bot');
  setStatus('● Pesan tidak dikirim', 'error');
  setTimeout(restoreIdleStatus, 3000);
  scrollToBottom();
}

function updateSetupUrlValidation() {
  const check = validateScriptUrlFormat(scriptInput.value);
  saveUrlBtn.disabled = !check.ok;
  urlHint.textContent = check.msg;
  urlHint.className = 'field-hint ' + (scriptInput.value.trim() ? (check.ok ? 'ok' : 'error') : '');
}

function showSetupModal(editing = false) {
  if (setupCloseTimer) {
    clearTimeout(setupCloseTimer);
    setupCloseTimer = null;
  }
  scriptInput.value = editing ? scriptUrl : (scriptInput.value || '');
  secretInput.value = editing ? apiSecret : (secretInput.value || '');
  setupCancelBtn?.classList.toggle('hidden', !scriptUrl);
  setupStatusBox.classList.add('hidden');
  setupStatusBox.className = 'setup-status hidden';
  saveUrlBtn.textContent = 'Tes & Hubungkan';
  updateSetupUrlValidation();
  setupModal.classList.remove('hidden');
  setTimeout(() => scriptInput.focus(), 200);
}

async function saveScriptUrl() {
  const urlVal = scriptInput.value.trim();
  const secretVal = secretInput.value.trim();
  const format = validateScriptUrlFormat(urlVal);
  if (!format.ok) {
    updateSetupUrlValidation();
    return;
  }

  saveUrlBtn.disabled = true;
  saveUrlBtn.textContent = 'Menguji koneksi...';
  setupStatusBox.className = 'setup-status loading';
  setupStatusBox.innerHTML = '⏳ Menghubungi Google Apps Script & memverifikasi pengaturan...';

  const res = await pingAppsScript(urlVal, secretVal);

  if (!res || !res.ok) {
    setupStatusBox.className = 'setup-status error';
    setupStatusBox.innerHTML =
      `<strong>❌ Koneksi Gagal</strong><br>${escapeHtml(res?.error || 'Tidak dapat terhubung ke Apps Script.')}`;
    saveUrlBtn.disabled = false;
    saveUrlBtn.textContent = 'Coba Tes Lagi';
    return;
  }

  // Simpan hanya setelah verifikasi benar-benar berhasil
  scriptUrl = urlVal;
  apiSecret = secretVal;
  localStorage.setItem(KEY_URL, scriptUrl);
  localStorage.setItem(KEY_SECRET, apiSecret);
  applyConnectedState(res);
  dashboardLoaded = false;

  const c = res.checks || {};
  const listHtml =
    `<ul class="setup-check-list">` +
      `<li>✅ Engine aktif (v${escapeHtml(res.version || '5.0')})</li>` +
      `<li>✅ Spreadsheet: <strong>${escapeHtml(res.spreadsheetName || 'Terhubung')}</strong></li>` +
      `<li>${c.groqKey ? '✅ GROQ_API_KEY terpasang' : '⚠️ <strong>GROQ_API_KEY belum diset</strong> di Script Properties'}</li>` +
      `<li>${c.apiSecret ? '✅ API_SECRET aktif (aman)' : '⚠️ API_SECRET belum diset (disarankan isi di Script Properties)'}</li>` +
      `<li>${c.sheetsReady ? '✅ Sheet Transaksi & Rekening siap' : 'ℹ️ Jalankan setupAwal() atau kirim transaksi pertama untuk membuat sheet'}</li>` +
    `</ul>`;

  setupStatusBox.className = 'setup-status success';
  setupStatusBox.innerHTML = `<strong>✅ Koneksi Terverifikasi!</strong>${listHtml}`;
  setStatus(c.groqKey ? `● Terhubung · ${res.spreadsheetName}` : '● Terhubung (Groq Key belum diset!)', c.groqKey ? '' : 'error');
  dashConnAlert?.classList.add('hidden');

  saveUrlBtn.textContent = 'Tersambung ✓';
  setupCancelBtn?.classList.remove('hidden');

  if (!chatArea.querySelector('.msg-row, .welcome-card')) showWelcome();
  addBubble(
    `✅ *Koneksi Terverifikasi!*\n---\nSpreadsheet: ${res.spreadsheetName}\nEngine: v${res.version || '5.0'}\nGroq AI: ${c.groqKey ? 'Aktif' : 'Belum diset'}\nKeamanan Secret: ${c.apiSecret ? 'Aktif' : 'Belum diset'}`,
    'bot'
  );
  scrollToBottom();

  // Tutup otomatis jika semua komponen inti (termasuk Groq Key) sudah siap
  if (c.groqKey) {
    if (setupCloseTimer) clearTimeout(setupCloseTimer);
    setupCloseTimer = setTimeout(() => {
      setupCloseTimer = null;
      setupModal.classList.add('hidden');
      saveUrlBtn.disabled = false;
      saveUrlBtn.textContent = 'Tes & Hubungkan';
      if (!viewDashboard.classList.contains('hidden')) loadDashboard(true);
    }, 1500);
  } else {
    saveUrlBtn.disabled = false;
    saveUrlBtn.textContent = 'Tes Ulang';
  }
}

// ================================================================
// WELCOME & CHAT SENDING
// ================================================================
function showWelcome() {
  const el = document.createElement('div');
  el.className = 'welcome-card';
  el.innerHTML =
    '<strong>Halo! Keuangan AI v5.0 siap dipakai.</strong><br><br>' +
    '<strong>1. Atur Saldo Awal:</strong><br>' +
    '<code>isi saldo Cash 500000</code><br>' +
    '<code>isi saldo BCA 3000000</code><br><br>' +
    '<strong>2. Catat (bisa sekaligus banyak):</strong><br>' +
    '• <em>"Kopi 20rb, parkir 5rb, bensin 50rb BCA"</em><br>' +
    '• <em>"Transfer 500rb dari BCA ke Cash"</em><br>' +
    '• <em>"Invoice ke Budi 500rb jasa logo"</em> (Auto PDF)<br><br>' +
    'Ketik langsung atau tekan tombol 🎙️ Mic!';
  chatArea.appendChild(el);
  scrollToBottom();
}

function handleSend() {
  const result = sanitizeMessage(msgInput.value);
  if (result.error) return showSafetyNotice(result.error);
  const text = result.text;
  if (!text || isSending) return;
  msgInput.value = '';
  autoResize(msgInput);
  sendBtn.disabled = true;
  sendMessage(text);
}

async function sendMessage(text) {
  const result = sanitizeMessage(text);
  if (result.error || isSending) {
    if (result.error) showSafetyNotice(result.error);
    return;
  }
  text = result.text;

  if (!scriptUrl) return showSetupModal();

  isSending = true;
  setStatus('● Memproses...', 'loading');
  addBubble(text, 'user');
  saveToHistory({ role: 'user', text, time: Date.now() });
  showTyping();
  scrollToBottom();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);

  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      signal: controller.signal,
      body: JSON.stringify({
        body: text,
        secret: apiSecret,
        from: 'pwa-user',
        session: 'keuangan-pwa',
      }),
    });

    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    const rawBalasan = await response.text();
    const balasan = rawBalasan.trim().startsWith('<')
      ? '⚠️ Akses Web App Apps Script masih terkunci. Pastikan Deploy Web App menggunakan akses "Anyone".'
      : rawBalasan;

    hideTyping();
    addBubble(balasan || '✅ Tercatat!', 'bot');
    saveToHistory({ role: 'bot', text: balasan || '✅ Tercatat!', time: Date.now() });
    restoreIdleStatus();
    dashboardLoaded = false; // refresh otomatis saat buka tab Dashboard
  } catch (err) {
    hideTyping();
    let errMsg;
    if (err.name === 'AbortError') {
      errMsg = '⏳ Timeout (30 detik) — Google Apps Script lambat merespons. Coba kirim ulang sebentar lagi.';
    } else if (!navigator.onLine) {
      errMsg = '📵 Tidak ada koneksi internet. Cek jaringan kamu.';
    } else if (err.message.includes('Failed to fetch') || err.name === 'TypeError') {
      errMsg =
        '⚠️ Tidak bisa terhubung ke Google Script.\n\n' +
        'Pastikan:\n' +
        '1. URL Script & Kode Rahasia sudah benar\n' +
        '2. Script di-deploy dengan akses "Anyone"\n' +
        '3. Koneksi internet aktif';
    } else {
      errMsg = `❌ Error: ${err.message}`;
    }
    addBubble(errMsg, 'bot');
    setStatus('● Error koneksi (klik cek)', 'error');
    setTimeout(restoreIdleStatus, 3500);
  } finally {
    clearTimeout(timer);
  }

  isSending = false;
  scrollToBottom();
}

// ================================================================
// UI & FORMAT HELPERS
// ================================================================
function addBubble(text, role) {
  const row = document.createElement('div');
  row.className = `msg-row ${role}`;

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  if (role === 'bot') {
    bubble.innerHTML = formatBotText(text);
  } else {
    bubble.textContent = text;
  }

  const timeEl = document.createElement('span');
  timeEl.className = 'msg-time';
  timeEl.textContent = formatTime(new Date());

  row.appendChild(bubble);
  row.appendChild(timeEl);
  chatArea.appendChild(row);
}

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatBotText(text) {
  return escapeHtml(text)
    .replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
    .replace(/^---$/gm, '<div class="bubble-divider"></div>')
    .replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\n/g, '<br>');
}

function showTyping() {
  if (typingEl) return;
  typingEl = document.createElement('div');
  typingEl.className = 'typing-row';
  typingEl.innerHTML =
    '<div class="typing-bubble">' +
    '<div class="typing-dot"></div><div class="typing-dot"></div><div class="typing-dot"></div>' +
    '</div>';
  chatArea.appendChild(typingEl);
  scrollToBottom();
}

function hideTyping() {
  if (typingEl) {
    typingEl.remove();
    typingEl = null;
  }
}

function saveToHistory(entry) {
  try {
    const history = getHistory();
    history.push(entry);
    if (history.length > MAX_HISTORY) history.splice(0, history.length - MAX_HISTORY);
    localStorage.setItem(KEY_HISTORY, JSON.stringify(history));
  } catch (_) {}
}

function getHistory() {
  try { return JSON.parse(localStorage.getItem(KEY_HISTORY) || '[]'); } catch (_) { return []; }
}

function loadHistory() {
  const history = getHistory();
  if (!history.length) return false;
  history.forEach((entry) => addBubble(entry.text, entry.role));
  scrollToBottom();
  return true;
}

function clearHistory() {
  showConfirm(
    'Hapus riwayat chat?',
    'Riwayat percakapan di perangkat ini akan dihapus. Data di Google Sheets tetap aman.',
    () => {
      localStorage.removeItem(KEY_HISTORY);
      chatArea.querySelectorAll('.msg-row, .welcome-card').forEach((el) => el.remove());
      showWelcome();
    },
    'Hapus'
  );
}

function scrollToBottom() {
  requestAnimationFrame(() => { chatArea.scrollTop = chatArea.scrollHeight; });
}

function setStatus(text, cls) {
  botStatus.textContent = text;
  botStatus.className = 'bot-status status-btn ' + (cls || '');
}

function restoreIdleStatus() {
  if (connectionState.connected) {
    setStatus(`● Terhubung · ${connectionState.sheetName}`, '');
  } else if (scriptUrl) {
    setStatus('● Koneksi bermasalah (klik cek)', 'error');
  } else {
    setStatus('● Belum terhubung', 'error');
  }
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

function formatRupiah(n) {
  return (Number(n) || 0).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

function formatTime(date) {
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(date) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);
  if (date.toDateString() === today.toDateString()) return 'Hari ini';
  if (date.toDateString() === yesterday.toDateString()) return 'Kemarin';
  return date.toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

document.addEventListener('DOMContentLoaded', init);
