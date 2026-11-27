/*
 * PATCH UNTUK FINANCE ENGINE v4.1
 * Tempelkan fungsi-fungsi ini ke proyek Apps Script, lalu ikuti perubahan
 * kecil pada doPost, appendTransaksiRow_, handleLaporan_, dan dashboard yang
 * dijelaskan di README.md pada folder ini.
 */

function ensureTransactionStatusColumn_(sheet) {
  if (sheet.getLastColumn() < 9) {
    sheet.getRange(1, 9).setValue('Status');
    sheet.getRange(1, 9).setFontWeight('bold').setBackground('#0F172A').setFontColor('#FFFFFF');
  }
}

function handleUndo_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_TRANSAKSI);
  if (!sheet || sheet.getLastRow() <= 1) return 'Tidak ada transaksi yang dapat di-undo.';
  ensureTransactionStatusColumn_(sheet);

  const lastRow = sheet.getLastRow();
  const row = sheet.getRange(lastRow, 1, 1, 9).getValues()[0];
  const status = String(row[8] || 'AKTIF').toUpperCase();
  if (status === 'DIBATALKAN') return 'Transaksi terakhir sudah di-undo. Ketik redo untuk mengembalikannya.';
  if (String(row[4]) === 'Pelunasan Invoice') {
    return 'Pelunasan invoice tidak bisa di-undo lewat perintah ini. Batalkan status invoice secara manual agar catatan tetap konsisten.';
  }

  const amount = Number(row[5]) || 0;
  const type = String(row[6]);
  const account = String(row[7] || CONFIG.DEFAULT_REKENING);
  if (!amount || (type !== 'Masuk' && type !== 'Keluar')) return 'Data transaksi terakhir tidak lengkap; undo dibatalkan untuk menjaga saldo.';

  // Balikkan dampak saldo, tetapi simpan jejak audit pada baris transaksi.
  updateRekeningBalance_(ss, account, amount, type === 'Masuk' ? 'Keluar' : 'Masuk');
  sheet.getRange(lastRow, 9).setValue('DIBATALKAN');
  updateDashboardSheet_(ss);
  SpreadsheetApp.flush();
  return 'UNDO BERHASIL\n---\nTransaksi: ' + row[4] + '\nJumlah: Rp ' + formatRupiah_(amount) + '\nRekening: ' + account + '\n---\nSaldo sudah dikembalikan. Ketik redo bila ingin membatalkan undo ini.';
}

function handleRedo_(ss) {
  const sheet = ss.getSheetByName(CONFIG.SHEET_TRANSAKSI);
  if (!sheet || sheet.getLastRow() <= 1) return 'Tidak ada transaksi yang dapat di-redo.';
  ensureTransactionStatusColumn_(sheet);

  const lastRow = sheet.getLastRow();
  const row = sheet.getRange(lastRow, 1, 1, 9).getValues()[0];
  if (String(row[8] || 'AKTIF').toUpperCase() !== 'DIBATALKAN') {
    return 'Tidak ada undo terakhir yang dapat dikembalikan. Redo hanya tersedia tepat setelah undo.';
  }

  const amount = Number(row[5]) || 0;
  const type = String(row[6]);
  const account = String(row[7] || CONFIG.DEFAULT_REKENING);
  if (!amount || (type !== 'Masuk' && type !== 'Keluar')) return 'Data transaksi terakhir tidak lengkap; redo dibatalkan untuk menjaga saldo.';

  updateRekeningBalance_(ss, account, amount, type);
  sheet.getRange(lastRow, 9).setValue('AKTIF');
  updateDashboardSheet_(ss);
  SpreadsheetApp.flush();
  return 'REDO BERHASIL\n---\nTransaksi: ' + row[4] + '\nJumlah: Rp ' + formatRupiah_(amount) + '\nRekening: ' + account + '\n---\nTransaksi dan saldo telah dipulihkan.';
}

function isActiveTransaction_(row) {
  return String(row[8] || 'AKTIF').toUpperCase() !== 'DIBATALKAN';
}
