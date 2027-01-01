# Panduan Setup — Keuangan AI v5.0

Catat keuangan pribadi & bisnis cukup lewat chat/suara, otomatis masuk ke **Google Sheets**, lengkap dengan **Dashboard Visual di HP** dan **PDF Invoice otomatis** di Google Drive.

---

## Bagian 1: Setup Google Sheets & Apps Script (5 Menit, Gratis)

### 1. Buat Google Sheets Baru
1. Buka [sheets.new](https://sheets.new) dan beri nama bebas (misal: `Keuangan Saya`).
2. Salin **Spreadsheet ID** dari URL browser:
   ```
   https://docs.google.com/spreadsheets/d/INI_SPREADSHEET_ID_KAMU/edit
   ```

### 2. Ambil API Key Groq (Gratis)
1. Daftar/login di [console.groq.com](https://console.groq.com).
2. Buka menu **API Keys** → **Create API Key** → salin kodenya (`gsk_...`).

### 3. Pasang Engine Apps Script
1. Di Google Sheets kamu, klik menu **Extensions → Apps Script**.
2. Hapus semua kode bawaan di `Code.gs`.
3. Salin seluruh isi file `google-apps-script/FinanceEngine-v5.0.gs` dan tempel ke `Code.gs`, lalu tekan **Ctrl+S** (Simpan).

### 4. Atur Script Properties
1. Klik ikon **Gerigi (Project Settings)** di sidebar kiri Apps Script.
2. Scroll ke bagian **Script Properties** → klik **Add script property**, tambahkan:

| Property | Nilai | Wajib? |
|---|---|---|
| `SPREADSHEET_ID` | ID Google Sheets dari langkah 1 | Wajib |
| `GROQ_API_KEY` | API Key dari langkah 2 | Wajib |
| `API_SECRET` | Buat kode rahasia sendiri (misal: `rahasia2026!`) | Sangat disarankan |
| `BUSINESS_NAME` | Nama usaha/pribadi untuk header PDF Invoice | Opsional |
| `PAYMENT_INFO` | Info rekening di PDF Invoice (misal: `BCA 1234567 a.n Budi`) | Opsional |

3. Klik **Save script properties**.

### 5. Aktifkan Izin Sekali Klik
1. Kembali ke tab **Editor (`Code.gs`)**.
2. Di toolbar atas, pilih fungsi **`setupAwal`** lalu klik **Run**.
3. Klik **Review Permissions** → pilih akun Google kamu → **Advanced** → **Go to ... (unsafe)** → **Allow**.
4. Tunggu selesai. Sheet `Transaksi`, `Rekening`, `Invoice`, `Dashboard`, dan folder Drive `Invoice Keuangan AI` akan otomatis terbuat.

### 6. Deploy Sebagai Web App
1. Klik tombol **Deploy** (kanan atas) → **New deployment**.
2. Klik ikon gerigi → pilih **Web app**.
3. Atur:
   * **Execute as:** `Me`
   * **Who has access:** `Anyone`
4. Klik **Deploy** lalu salin **Web App URL** (`https://script.google.com/macros/s/.../exec`).

> **Catatan keamanan:** Karena `API_SECRET` sudah dipasang, walaupun akses Web App adalah `Anyone`, siapa pun tanpa kode rahasia akan otomatis ditolak.

---

## Bagian 2: Menggunakan Aplikasi HP (PWA) — Tanpa Coding & Tanpa VPS

1. Buka link Aplikasi Web (yang di-deploy di Vercel/Netlify dari folder `app/`).
2. Saat pertama kali dibuka, masukkan:
   * **URL Google Apps Script** (dari langkah 6)
   * **Kode Rahasia (API Secret)** (sama dengan yang kamu buat di langkah 4)
3. Klik **Tes & Hubungkan**.
4. **Install di Layar Utama HP:**
   * **Android (Chrome):** Menu titik 3 → *Tambahkan ke layar utama / Install app*.
   * **iPhone (Safari):** Tombol *Share* → *Add to Home Screen*.
5. *(Opsional)* Buka menu titik 3 di pojok kanan atas aplikasi → **Atur PIN Kunci** untuk mengunci aplikasi dengan PIN 4–6 digit.

---

## Bagian 3: Menjalankan Bot WhatsApp (Opsional / Tier Pro)

Jika kamu juga ingin mencatat langsung dari WhatsApp:

1. Pastikan **Node.js v18+** sudah terpasang.
2. Salin `.env.example` menjadi `.env` lalu isi:
   ```env
   GOOGLE_SCRIPT_URL=https://script.google.com/macros/s/.../exec
   API_SECRET=kode-rahasia-kamu
   OWNER_NUMBER=628123456789
   SESSION_NAME=keuangan-bot
   OWNER_ONLY=true
   ```
3. Jalankan di terminal:
   ```bash
   npm install
   npm start
   ```
4. Scan QR Code yang muncul di terminal lewat **WhatsApp → Perangkat Tertaut → Tautkan Perangkat**.

---

## Daftar Perintah Lengkap

| Kategori | Contoh Perintah |
|---|---|
| **Atur Saldo Awal** | `isi saldo Cash 500000` / `isi saldo BCA 3000000` |
| **Catat Transaksi** | `makan siang 25rb` / `terima gaji 5jt BCA` |
| **Multi-Transaksi** | `kopi 20rb, parkir 5rb, bensin 50rb BCA` |
| **Transfer Rekening** | `transfer 500rb dari BCA ke Cash` |
| **Cek Saldo** | `saldo` / `saldo BCA` |
| **Laporan** | `laporan hari ini` / `laporan minggu ini` / `laporan bulan ini` / `laporan bulan lalu` |
| **Buat Invoice (Auto PDF)** | `invoice ke Budi 500rb desain logo tempo 14 hari` |
| **Cek & Lunasi Invoice** | `cek invoice` / `lunas INV-202611-001 BCA` |
| **Batalkan / Pulihkan** | `undo` / `redo` |
| **Perbarui Sheet Dashboard** | `dashboard` |

---

## Troubleshooting Cepat

* **Muncul "🔒 Akses ditolak: Kode Rahasia tidak cocok":** Pastikan `API_SECRET` di Apps Script sama persis dengan yang dimasukkan di PWA atau `.env`.
* **PDF Invoice tidak muncul:** Jalankan fungsi `setupAwal` sekali di editor Apps Script agar izin Google Drive aktif.
* **Gagal terhubung dari PWA:** Pastikan saat Deploy Web App, pilihan *Who has access* adalah **Anyone** (bukan *Only myself*).
* **Muncul "Respons tidak valid" / "bukan format FinanceEngine v5.0":** Link Web App masih menjalankan deployment versi lama atau proyek lain. Tempel seluruh isi `google-apps-script/FinanceEngine-v5.0.gs` ke `Code.gs`, simpan, lalu klik **Deploy → Manage deployments → Edit (ikon pensil) → Version: New version → Deploy**.
