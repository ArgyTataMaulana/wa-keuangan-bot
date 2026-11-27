# Mengaktifkan Undo dan Redo

Tempel isi `UNDO_REDO_PATCH.gs` ke proyek Apps Script yang dikirim tadi. Lalu lakukan empat perubahan berikut pada kode yang ada.

## 1. Tambahkan router sebelum `saldo`

Di `doPost`, setelah `const pesanLower = ...`, tambahkan:

```javascript
if (pesanLower === 'undo') return respond_(handleUndo_(ss));
if (pesanLower === 'redo') return respond_(handleRedo_(ss));
```

## 2. Simpan status setiap transaksi

Ganti fungsi `appendTransaksiRow_` menjadi:

```javascript
function appendTransaksiRow_(ss, session, from, pesan, ai) {
  const sheet = getOrCreateSheet_(ss, CONFIG.SHEET_TRANSAKSI, [
    'Timestamp', 'Session', 'From', 'Pesan', 'Kategori', 'Jumlah', 'Tipe', 'Rekening', 'Status'
  ]);
  ensureTransactionStatusColumn_(sheet);
  const timestamp = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'dd/MM/yyyy HH:mm:ss');
  sheet.appendRow([timestamp, session, from, pesan, ai.cat, ai.amt, ai.type, ai.rek || CONFIG.DEFAULT_REKENING, 'AKTIF']);
}
```

## 3. Abaikan transaksi yang di-undo dari laporan dan Dashboard

Di dalam kedua loop `for` pada `handleLaporan_` dan `updateDashboardSheet_`, tepat setelah membaca `data[i]`, tambahkan:

```javascript
if (!isActiveTransaction_(data[i])) continue;
```

## 4. Deploy ulang

Simpan, lalu pilih **Deploy → Manage deployments → Edit → New version → Deploy**. Tombol Undo/Redo di aplikasi akan langsung bekerja setelah deployment baru aktif.

Desain ini tidak menghapus transaksi. Statusnya menjadi `DIBATALKAN`, sehingga jejak audit tetap ada dan Redo dapat mengaktifkannya kembali. Undo hanya berlaku untuk transaksi paling akhir; pelunasan invoice sengaja ditolak karena membatalkannya juga harus mengubah status invoice.
