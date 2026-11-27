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
const saveUrlBtn       = document.getElementById('save-url-btn');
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
const dashRecentList   = document.getElementById('dash-recent-list');

// ── State ─────────────────────────────────────────────────────────
let scriptUrl       = localStorage.getItem(KEY_URL) || '';
let apiSecret       = localStorage.getItem(KEY_SECRET) || '';
let isSending       = false;
let typingEl        = null;
let recognition     = null;
let isRecording     = false;
let confirmCallback = null;
let pinMode         = 'unlock'; // 'unlock' | 'set' | 'remove'
let dashboardLoaded = false;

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

async function hashPin(pin) {
  const data = new TextEncoder().encode('keuangan-ai-pin:' + pin);
  const buf = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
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
    showSetupModal();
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
    setTimeout(() => setStatus('● Siap', ''), 3000);
  };

  recognition.onend = stopRecording;
}

function stopRecording() {
  isRecording = false;
  micBtn?.classList.remove('recording');
  setStatus('● Siap', '');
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
  scriptInput.addEventListener('input', () => {
    saveUrlBtn.disabled = !scriptInput.value.trim().includes('script.google.com');
  });
  scriptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') secretInput.focus();
  });
  secretInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !saveUrlBtn.disabled) saveScriptUrl();
  });
  saveUrlBtn.addEventListener('click', saveScriptUrl);

  // PIN modal
  pinSubmitBtn.addEventListener('click', handlePinSubmit);
  pinCancelBtn.addEventListener('click', () => pinModal.classList.add('hidden'));
  pinInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handlePinSubmit();
  });

  // Tabs
  tabBtns.forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });
  dashRefreshBtn.addEventListener('click', () => loadDashboard(true));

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
  if (showLoading) dashUpdated.textContent = 'Memuat data terbaru...';
  dashRefreshBtn.disabled = true;

  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      body: JSON.stringify({
        action: 'dashboard_data',
        secret: apiSecret,
        from: 'pwa-user',
        session: 'keuangan-pwa',
      }),
    });
    const text = await res.text();
    let data;
    try { data = JSON.parse(text); } catch (_) {
      throw new Error(text || 'Respons bukan JSON valid');
    }
    if (!data || !data.ok) throw new Error('Gagal memuat data dashboard.');

    renderDashboard(data);
    dashboardLoaded = true;
  } catch (err) {
    dashUpdated.textContent = '⚠️ ' + err.message;
  } finally {
    dashRefreshBtn.disabled = false;
  }
}

function renderDashboard(data) {
  dashUpdated.textContent = 'Diperbarui: ' + (data.updatedAt || '-');
  dashTotalSaldo.textContent = 'Rp ' + formatRupiah(data.totalSaldo);
  dashMasuk.textContent = 'Rp ' + formatRupiah(data.bulanIni?.masuk || 0);
  dashKeluar.textContent = 'Rp ' + formatRupiah(data.bulanIni?.keluar || 0);

  const bersih = data.bulanIni?.bersih || 0;
  dashNet.textContent = (bersih >= 0 ? '+' : '-') + 'Rp ' + formatRupiah(Math.abs(bersih));
  dashNet.style.color = bersih >= 0 ? 'var(--accent)' : '#fb7185';

  // Piutang
  if (data.piutang && data.piutang.count > 0) {
    dashPiutangCard.classList.remove('hidden');
    dashPiutangVal.textContent = 'Rp ' + formatRupiah(data.piutang.total);
    dashPiutangCount.textContent = data.piutang.count + ' invoice';
  } else {
    dashPiutangCard.classList.add('hidden');
  }

  // Rekening
  if (data.rekening && data.rekening.length) {
    dashRekList.innerHTML = '';
    data.rekening.forEach((r) => {
      const row = document.createElement('div');
      row.className = 'dash-row';
      row.innerHTML =
        `<span class="dash-row-title">${escapeHtml(r.nama)}</span>` +
        `<span class="dash-row-amt">Rp ${formatRupiah(r.saldo)}</span>`;
      dashRekList.appendChild(row);
    });
  } else {
    dashRekList.innerHTML = '<div class="dash-empty">Belum ada rekening. Ketik "isi saldo Cash 500000" di Chat.</div>';
  }

  // Kategori Pengeluaran
  if (data.kategoriKeluar && data.kategoriKeluar.length) {
    dashCatBars.innerHTML = '';
    const maxVal = data.kategoriKeluar[0].total || 1;
    data.kategoriKeluar.forEach((c) => {
      const pct = Math.max(4, Math.round((c.total / maxVal) * 100));
      const item = document.createElement('div');
      item.className = 'bar-item';
      item.innerHTML =
        `<div class="bar-meta"><span>${escapeHtml(c.kategori)}</span><strong>Rp ${formatRupiah(c.total)}</strong></div>` +
        `<div class="bar-track"><div class="bar-fill" style="width:${pct}%"></div></div>`;
      dashCatBars.appendChild(item);
    });
  } else {
    dashCatBars.innerHTML = '<div class="dash-empty">Belum ada pengeluaran bulan ini.</div>';
  }

  // Transaksi Terbaru
  if (data.transaksiTerbaru && data.transaksiTerbaru.length) {
    dashRecentList.innerHTML = '';
    data.transaksiTerbaru.forEach((t) => {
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
  } else {
    dashRecentList.innerHTML = '<div class="dash-empty">Belum ada transaksi tercatat.</div>';
  }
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
  setTimeout(() => setStatus('● Siap', ''), 3000);
  scrollToBottom();
}

function showSetupModal(editing = false) {
  if (editing) {
    scriptInput.value = scriptUrl;
    secretInput.value = apiSecret;
    saveUrlBtn.disabled = !scriptUrl.includes('script.google.com');
  }
  setupModal.classList.remove('hidden');
  setTimeout(() => scriptInput.focus(), 200);
}

function saveScriptUrl() {
  const val = scriptInput.value.trim();
  if (!val) return;
  scriptUrl = val;
  apiSecret = secretInput.value.trim();
  localStorage.setItem(KEY_URL, scriptUrl);
  localStorage.setItem(KEY_SECRET, apiSecret);
  setupModal.classList.add('hidden');
  dashboardLoaded = false;
  if (!chatArea.querySelector('.msg-row, .welcome-card')) showWelcome();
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

  try {
    const response = await fetch(scriptUrl, {
      method: 'POST',
      body: JSON.stringify({
        body: text,
        secret: apiSecret,
        from: 'pwa-user',
        session: 'keuangan-pwa',
      }),
    });

    if (!response.ok) throw new Error(`Server error: ${response.status}`);
    const balasan = await response.text();

    hideTyping();
    addBubble(balasan || '✅ Tercatat!', 'bot');
    saveToHistory({ role: 'bot', text: balasan || '✅ Tercatat!', time: Date.now() });
    setStatus('● Siap', '');
    dashboardLoaded = false; // refresh otomatis saat buka tab Dashboard
  } catch (err) {
    hideTyping();
    let errMsg;
    if (!navigator.onLine) {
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
    setStatus('● Error', 'error');
    setTimeout(() => setStatus('● Siap', ''), 3000);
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
  if (!confirm('Hapus semua riwayat chat?')) return;
  localStorage.removeItem(KEY_HISTORY);
  chatArea.querySelectorAll('.msg-row, .welcome-card').forEach((el) => el.remove());
  showWelcome();
}

function scrollToBottom() {
  requestAnimationFrame(() => { chatArea.scrollTop = chatArea.scrollHeight; });
}

function setStatus(text, cls) {
  botStatus.textContent = text;
  botStatus.className = 'bot-status ' + (cls || '');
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
