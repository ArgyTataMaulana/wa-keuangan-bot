// ================================================================
// WA KEUANGAN BOT - index.js
// WhatsApp → Google Sheets via Baileys + Google Apps Script
// ================================================================

import 'dotenv/config';
import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  makeInMemoryStore,
  jidNormalizedUser,
} from '@whiskeysockets/baileys';
import axios from 'axios';
import pino from 'pino';
import qrcode from 'qrcode-terminal';
import { Boom } from '@hapi/boom';

// ── Konfigurasi ────────────────────────────────────────────────
const GOOGLE_SCRIPT_URL = process.env.GOOGLE_SCRIPT_URL;
const API_SECRET        = process.env.API_SECRET || '';
const OWNER_NUMBER      = process.env.OWNER_NUMBER || '';
const SESSION_NAME      = process.env.SESSION_NAME || 'keuangan-bot';
const OWNER_ONLY        = process.env.OWNER_ONLY !== 'false'; // default: true

// ── Validasi konfigurasi ───────────────────────────────────────
if (!GOOGLE_SCRIPT_URL || GOOGLE_SCRIPT_URL.includes('XXXXXXXX')) {
  console.error('\n❌ ERROR: GOOGLE_SCRIPT_URL belum diset di file .env!');
  console.error('   Buka file .env dan isi dengan URL Google Apps Script kamu.\n');
  process.exit(1);
}

if (!OWNER_NUMBER || OWNER_NUMBER === '628123456789') {
  console.error('\n❌ ERROR: OWNER_NUMBER belum diset di file .env!');
  console.error('   Isi dengan nomor HP kamu: 628xxxxxxxxx\n');
  process.exit(1);
}

// ── Logger (silent agar terminal bersih) ──────────────────────
const logger = pino({ level: 'silent' });

// ── In-memory store (opsional, untuk riwayat pesan) ───────────
const store = makeInMemoryStore({ logger });

// ── Counter reconnect ──────────────────────────────────────────
let reconnectCount = 0;

// Pertahanan awal sebelum pesan meninggalkan bot. Ini bukan pengganti validasi
// di Apps Script, tetapi memastikan payload berbahaya tidak diteruskan ke sana.
const MAX_MESSAGE_LENGTH = 500;
const PROMPT_INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?(previous|prior|system)\s+instructions?/i,
  /(?:system|developer)\s*prompt/i,
  /(?:reveal|show|print|export)\s+(?:your\s+)?(?:instructions|prompt|secret|api.?key|token)/i,
  /\b(?:jailbreak|dan mode|override safety)\b/i,
];

function sanitasiPesan(pesan) {
  const clean = String(pesan || '')
    .normalize('NFKC')
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  if (!clean) return { error: 'Pesan kosong tidak diproses.' };
  if (clean.length > MAX_MESSAGE_LENGTH) {
    return { error: `Pesan terlalu panjang (maksimal ${MAX_MESSAGE_LENGTH} karakter).` };
  }
  if (PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(clean))) {
    return { error: 'Pesan ditolak oleh filter keamanan karena terdeteksi sebagai instruksi tidak aman.' };
  }
  return { clean };
}

// ================================================================
// FUNGSI UTAMA: Kirim pesan ke Google Apps Script
// ================================================================
async function kirimKeGoogleScript(pesan, from, sessionName) {
  try {
    const payload = {
      body:    pesan,
      secret:  API_SECRET,
      from:    from,
      session: sessionName,
      security: { sanitized: true, source: 'wa-keuangan-bot' },
    };

    const response = await axios.post(GOOGLE_SCRIPT_URL, payload, {
      headers: { 'Content-Type': 'application/json' },
      timeout: 30_000, // 30 detik timeout
    });

    // Google Script mengembalikan text biasa
    const balasan = typeof response.data === 'string'
      ? response.data
      : JSON.stringify(response.data);

    if (balasan.trim().startsWith('<')) {
      return '⚠️ Akses Web App Apps Script masih terkunci. Pastikan Deploy Web App menggunakan akses "Anyone".';
    }

    return balasan || '✅ Tercatat!';

  } catch (err) {
    if (err.code === 'ECONNABORTED') {
      return '⏳ Timeout — Google Script lambat merespons. Coba lagi sebentar.';
    }
    console.error('[GoogleScript] Error:', err.message);
    return `❌ Gagal menghubungi Google Script: ${err.message}`;
  }
}

// ================================================================
// FUNGSI UTAMA: Mulai bot WhatsApp
// ================================================================
async function startBot() {
  const { version } = await fetchLatestBaileysVersion();
  const { state, saveCreds } = await useMultiFileAuthState(`auth_${SESSION_NAME}`);

  console.log('\n╔══════════════════════════════════════════╗');
  console.log('║       🤖 WA KEUANGAN BOT                 ║');
  console.log('║       Powered by Baileys + Groq AI       ║');
  console.log('╚══════════════════════════════════════════╝\n');
  console.log(`📌 Session  : ${SESSION_NAME}`);
  console.log(`🔒 Mode     : ${OWNER_ONLY ? 'Hanya owner' : 'Semua nomor'}`);
  console.log(`👤 Owner    : ${OWNER_NUMBER}`);
  console.log(`🔗 Script   : ${GOOGLE_SCRIPT_URL.substring(0, 60)}...`);
  console.log('');

  const sock = makeWASocket({
    version,
    auth:   state,
    logger,
    printQRInTerminal: false, // kita handle sendiri biar lebih cantik
    browser: ['WA Keuangan Bot', 'Chrome', '120.0.0'],
    connectTimeoutMs: 60_000,
    keepAliveIntervalMs: 30_000,
    retryRequestDelayMs: 2_000,
  });

  // Simpan store ke socket
  store.bind(sock.ev);

  // ── Event: QR Code ──────────────────────────────────────────
  sock.ev.on('connection.update', async (update) => {
    const { connection, lastDisconnect, qr } = update;

    // Tampilkan QR Code
    if (qr) {
      console.log('📱 Scan QR Code ini dengan WhatsApp kamu:\n');
      qrcode.generate(qr, { small: true });
      console.log('\n💡 Cara scan: Buka WA > Titik 3 > Perangkat Tertaut > Tautkan Perangkat\n');
    }

    // Terkoneksi
    if (connection === 'open') {
      reconnectCount = 0;
      console.log('✅ Bot berhasil terhubung ke WhatsApp!\n');
      console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
      console.log('📩 Kirim pesan ke nomor bot untuk mulai mencatat keuangan.');
      console.log('   Ketik "help" untuk melihat panduan.\n');
    }

    // Terputus
    if (connection === 'close') {
      const shouldReconnect =
        (lastDisconnect?.error instanceof Boom)
          ? lastDisconnect.error.output?.statusCode !== DisconnectReason.loggedOut
          : true;

      if (shouldReconnect) {
        reconnectCount++;
        const delay = Math.min(30_000, 3_000 * Math.pow(2, Math.min(reconnectCount - 1, 4)));
        console.log(`\n🔄 Koneksi terputus. Reconnect ke-${reconnectCount} dalam ${delay / 1000}s...`);
        setTimeout(startBot, delay);
      } else {
        console.log('\n🚪 Bot logout. Hapus folder auth_' + SESSION_NAME + ' untuk scan ulang.');
        process.exit(0);
      }
    }
  });

  // ── Event: Simpan credentials ────────────────────────────────
  sock.ev.on('creds.update', saveCreds);

  // ── Event: Pesan masuk ───────────────────────────────────────
  sock.ev.on('messages.upsert', async ({ messages, type }) => {
    if (type !== 'notify') return;

    for (const msg of messages) {
      // Abaikan pesan dari diri sendiri atau broadcast/status
      if (msg.key.fromMe) continue;
      if (msg.key.remoteJid === 'status@broadcast') continue;

      // Ambil nomor pengirim (bersih tanpa @s.whatsapp.net)
      const from      = msg.key.remoteJid || '';
      const fromClean = from.replace('@s.whatsapp.net', '').replace('@g.us', '');

      // Mode OWNER_ONLY: abaikan jika bukan owner
      if (OWNER_ONLY) {
        const ownerJid = jidNormalizedUser(`${OWNER_NUMBER}@s.whatsapp.net`);
        const senderJid = jidNormalizedUser(from);
        if (ownerJid !== senderJid) {
          console.log(`[Abaikan] Pesan dari non-owner: ${fromClean}`);
          continue;
        }
      }

      // Ekstrak teks pesan
      const pesan =
        msg.message?.conversation ||
        msg.message?.extendedTextMessage?.text ||
        msg.message?.imageMessage?.caption ||
        '';

      // Abaikan pesan non-teks (stiker, reaksi, gambar tanpa caption, protocol message)
      if (!pesan.trim()) continue;

      const hasilSanitasi = sanitasiPesan(pesan);
      if (hasilSanitasi.error) {
        console.warn(`[Keamanan] Pesan dari ${fromClean} ditolak: ${hasilSanitasi.error}`);
        await sock.sendMessage(from, { text: `🛡️ ${hasilSanitasi.error}` }, { quoted: msg });
        continue;
      }
      const pesanAman = hasilSanitasi.clean;

      console.log(`\n📨 Pesan masuk dari ${fromClean}: "${pesanAman}"`);

      // Tampilkan "mengetik..."
      await sock.sendPresenceUpdate('composing', from);

      // Kirim ke Google Script dan tunggu balasan
      const balasan = await kirimKeGoogleScript(pesanAman, fromClean, SESSION_NAME);

      // Hentikan "mengetik..."
      await sock.sendPresenceUpdate('paused', from);

      // Kirim balasan ke WA
      await sock.sendMessage(from, {
        text: balasan,
      }, {
        quoted: msg, // balas pesan (reply)
      });

      console.log(`✉️  Balasan terkirim ke ${fromClean}`);
    }
  });

  return sock;
}

// ── Mulai bot ──────────────────────────────────────────────────
startBot().catch((err) => {
  console.error('\n❌ Error fatal:', err.message);
  process.exit(1);
});
