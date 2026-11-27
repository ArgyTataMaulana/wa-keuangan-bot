/* ================================================================
   KEUANGAN BOT — app.js
   Logic: Chat UI, Google Script API, Web Speech API (Voice), Persistence
   ================================================================ */

'use strict';

// ── Storage keys ──────────────────────────────────────────────────
const KEY_URL     = 'kb_script_url';
const KEY_HISTORY = 'kb_chat_history';
const MAX_HISTORY = 100; // maks pesan tersimpan

// ── DOM refs ──────────────────────────────────────────────────────
const setupModal   = document.getElementById('setup-modal');
const scriptInput  = document.getElementById('script-url-input');
const saveUrlBtn   = document.getElementById('save-url-btn');
const chatArea     = document.getElementById('chat-area');
const msgInput     = document.getElementById('message-input');
const sendBtn      = document.getElementById('send-btn');
const micBtn       = document.getElementById('mic-btn');
const botStatus    = document.getElementById('bot-status');
const dateBadge    = document.getElementById('date-badge');
const menuBtn      = document.getElementById('menu-btn');
const saldoBtn     = document.getElementById('saldo-btn');
const dropdownMenu = document.getElementById('dropdown-menu');
const changeUrlBtn = document.getElementById('change-url-btn');
const clearHistBtn = document.getElementById('clear-history-btn');
const confirmModal = document.getElementById('confirm-modal');
const confirmTitle = document.getElementById('confirm-title');
const confirmMessage = document.getElementById('confirm-message');
const confirmCancelBtn = document.getElementById('confirm-cancel-btn');
const confirmActionBtn = document.getElementById('confirm-action-btn');

// ── State ─────────────────────────────────────────────────────────
let scriptUrl   = localStorage.getItem(KEY_URL) || '';
let isSending   = false;
let typingEl    = null;
let recognition = null;
let isRecording = false;
let confirmCallback = null;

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
  if (INJECTION_PATTERNS.some((pattern) => pattern.test(text))) {
    return { error: 'Pesan ditolak karena terdeteksi sebagai instruksi yang tidak aman.' };
  }
  return { text };
}

// ================================================================
// INIT
// ================================================================
function init() {
  // Register Service Worker
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }

  // Set tanggal hari ini
  dateBadge.textContent = formatDate(new Date());

  // Load riwayat chat
  loadHistory();

  // Setup Web Speech API (Voice Recognition)
  setupSpeechRecognition();

  // Cek apakah URL sudah ada
  if (!scriptUrl) {
    showSetupModal();
  } else {
    showWelcome();
  }

  bindEvents();
}

// ── Speech Recognition Setup ─────────────────────────────────────
function setupSpeechRecognition() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

  if (!SpeechRecognition) {
    if (micBtn) micBtn.style.display = 'none'; // Sembunyikan mic jika browser tidak mendukung
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'id-ID'; // Bahasa Indonesia
  recognition.continuous = false;
  recognition.interimResults = false;

  recognition.onstart = () => {
    isRecording = true;
    if (micBtn) micBtn.classList.add('recording');
    setStatus('🎙️ Mendengarkan suara...', 'loading');
  };

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript;
    if (transcript) {
      msgInput.value = transcript;
      autoResize(msgInput);
      sendBtn.disabled = false;
      // Otomatis kirim pesan suara setelah terdeteksi
      handleSend();
    }
  };

  recognition.onerror = (event) => {
    console.error('Speech recognition error:', event.error);
    stopRecording();
    setStatus('⚠️ Suara tidak terdeteksi', 'error');
    setTimeout(() => setStatus('● Siap', ''), 3000);
  };

  recognition.onend = () => {
    stopRecording();
  };
}

function stopRecording() {
  isRecording = false;
  if (micBtn) micBtn.classList.remove('recording');
  setStatus('● Siap', '');
}

function toggleRecording() {
  if (!recognition) return;
  if (isRecording) {
    recognition.stop();
  } else {
    try {
      recognition.start();
    } catch (e) {
      console.error(e);
    }
  }
}

// ================================================================
// EVENT BINDING
// ================================================================
function bindEvents() {
  // Input URL setup
  scriptInput.addEventListener('input', () => {
    const val = scriptInput.value.trim();
    saveUrlBtn.disabled = !val.includes('script.google.com');
  });
  scriptInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') saveUrlBtn.click();
  });
  saveUrlBtn.addEventListener('click', saveScriptUrl);

  // Textarea auto-resize + enable/disable send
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

  // Send button
  sendBtn.addEventListener('click', handleSend);

  // Mic button (Voice Input)
  if (micBtn) {
    micBtn.addEventListener('click', toggleRecording);
  }

  // Quick commands / chips
  document.querySelectorAll('.chip').forEach((chip) => {
    chip.addEventListener('click', () => requestCommand(chip.dataset.cmd));
  });

  // Saldo shortcut
  saldoBtn.addEventListener('click', () => requestCommand('saldo'));

  // Dropdown menu toggle
  menuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    dropdownMenu.classList.toggle('hidden');
  });
  document.addEventListener('click', () => dropdownMenu.classList.add('hidden'));
  dropdownMenu.addEventListener('click', (e) => e.stopPropagation());

  // Dropdown items
  document.querySelectorAll('.dropdown-item[data-cmd]').forEach((btn) => {
    btn.addEventListener('click', () => {
      dropdownMenu.classList.add('hidden');
      requestCommand(btn.dataset.cmd);
    });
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
    const callback = confirmCallback;
    closeConfirm();
    callback?.();
  });
}

function requestCommand(command) {
  const normalized = sanitizeMessage(command);
  if (normalized.error) return showSafetyNotice(normalized.error);
  if (normalized.text === 'undo' || normalized.text === 'redo') {
    const action = normalized.text === 'undo' ? 'Undo' : 'Redo';
    showConfirm(
      `${action} transaksi terakhir?`,
      `${action} akan mengubah catatan terakhir di Google Sheets. Pastikan transaksi yang dipilih sudah benar sebelum melanjutkan.`,
      () => sendMessage(normalized.text),
      action,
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

// ================================================================
// SETUP MODAL
// ================================================================
function showSetupModal(editing = false) {
  if (editing && scriptUrl) scriptInput.value = scriptUrl;
  setupModal.classList.remove('hidden');
  setTimeout(() => scriptInput.focus(), 300);
}

function saveScriptUrl() {
  const val = scriptInput.value.trim();
  if (!val) return;
  scriptUrl = val;
  localStorage.setItem(KEY_URL, val);
  setupModal.classList.add('hidden');
  if (!loadHistory()) showWelcome();
}

// ================================================================
// WELCOME MESSAGE
// ================================================================
function showWelcome() {
  const el = document.createElement('div');
  el.className = 'welcome-card';
  el.innerHTML =
    '<strong>Halo! Bot keuangan v4 siap.</strong><br><br>' +
    '<strong>Langkah Pertama:</strong> Isi saldo awal dulu<br>' +
    '<code>isi saldo Cash 500000</code><br>' +
    '<code>isi saldo BCA 3000000</code><br><br>' +
    '<strong>Lalu catat transaksi:</strong><br>' +
    '\u2022 <em>"Makan siang 25rb"</em><br>' +
    '\u2022 <em>"Terima gaji 5jt BCA"</em><br>' +
    '\u2022 <em>"Invoice ke Budi 500rb jasa logo"</em><br><br>' +
    'Gunakan tombol \ud83c\udf99\ufe0f Mic atau ketik langsung.';
  chatArea.appendChild(el);
  scrollToBottom();
}

// ================================================================
// SEND MESSAGE
// ================================================================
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

  if (!scriptUrl) {
    showSetupModal();
    return;
  }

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
        body:    text,
        from:    'pwa-user',
        session: 'keuangan-pwa',
      }),
    });

    if (!response.ok) {
      throw new Error(`Server error: ${response.status}`);
    }

    const balasan = await response.text();

    hideTyping();
    addBubble(balasan || '✅ Tercatat!', 'bot');
    saveToHistory({ role: 'bot', text: balasan || '✅ Tercatat!', time: Date.now() });
    setStatus('● Siap', '');

  } catch (err) {
    hideTyping();

    let errMsg;
    if (!navigator.onLine) {
      errMsg = '📵 Tidak ada koneksi internet. Cek jaringan kamu.';
    } else if (err.message.includes('Failed to fetch') || err.name === 'TypeError') {
      errMsg =
        '⚠️ Tidak bisa terhubung ke Google Script.\n\n' +
        'Pastikan:\n' +
        '1. URL Script sudah benar\n' +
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
// CHAT BUBBLE & UTILITIES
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

function formatBotText(text) {
  // Escape HTML first for safety
  const escaped = text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');

  // Process formatting
  let html = escaped
    // Bold: *text* → <strong>text</strong>
    .replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
    // Separator line: --- → styled divider
    .replace(/^---$/gm, '<div class="bubble-divider"></div>')
    // Newlines → <br>
    .replace(/\n/g, '<br>');

  return html;
}

function showTyping() {
  if (typingEl) return;
  typingEl = document.createElement('div');
  typingEl.className = 'typing-row';
  typingEl.innerHTML =
    '<div class="typing-bubble">' +
    '<div class="typing-dot"></div>' +
    '<div class="typing-dot"></div>' +
    '<div class="typing-dot"></div>' +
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
  try {
    return JSON.parse(localStorage.getItem(KEY_HISTORY) || '[]');
  } catch (_) {
    return [];
  }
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
  const toRemove = chatArea.querySelectorAll('.msg-row, .welcome-card');
  toRemove.forEach((el) => el.remove());
  showWelcome();
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    chatArea.scrollTop = chatArea.scrollHeight;
  });
}

function setStatus(text, cls) {
  botStatus.textContent = text;
  botStatus.className = 'bot-status ' + (cls || '');
}

function autoResize(el) {
  el.style.height = 'auto';
  el.style.height = Math.min(el.scrollHeight, 120) + 'px';
}

function formatTime(date) {
  return date.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
}

function formatDate(date) {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(today.getDate() - 1);

  if (date.toDateString() === today.toDateString())     return 'Hari ini';
  if (date.toDateString() === yesterday.toDateString()) return 'Kemarin';

  return date.toLocaleDateString('id-ID', {
    weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
  });
}

document.addEventListener('DOMContentLoaded', init);
