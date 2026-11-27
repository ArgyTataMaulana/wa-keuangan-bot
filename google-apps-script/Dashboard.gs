/**
 * Dashboard Google Sheets untuk WA Keuangan Bot.
 *
 * Jalankan renderFinancialDashboard() sekali dari Apps Script atau panggil
 * renderFinancialDashboard_() dari router perintah Anda saat menerima
 * "render dashboard". Data transaksi diasumsikan ada pada sheet "Transaksi"
 * dengan kolom: Tanggal | Tipe | Kategori | Nominal.
 */
function renderFinancialDashboard() {
  renderFinancialDashboard_();
}

function renderFinancialDashboard_() {
  const ss = SpreadsheetApp.getActive();
  const source = ss.getSheetByName('Transaksi');
  if (!source) throw new Error('Sheet "Transaksi" tidak ditemukan.');

  const name = 'Dashboard';
  const dashboard = ss.getSheetByName(name) || ss.insertSheet(name);
  dashboard.clear();
  dashboard.clearFormats();
  dashboard.setHiddenGridlines(true);

  const navy = '#0F172A';
  const surface = '#1E293B';
  const border = '#334155';
  const text = '#E2E8F0';
  const muted = '#94A3B8';
  const green = '#34D399';
  const red = '#FB7185';
  const gold = '#FBBF24';

  dashboard.setTabColor('#34D399');
  dashboard.setColumnWidths(1, 8, 124);
  dashboard.setRowHeights(1, 28, 28);
  dashboard.getRange('A1:H28').setBackground(navy).setFontColor(text).setFontFamily('Arial');

  dashboard.getRange('A1:H2').merge()
    .setValue('DASHBOARD KEUANGAN')
    .setFontSize(20).setFontWeight('bold').setHorizontalAlignment('left')
    .setVerticalAlignment('middle');
  dashboard.getRange('A3:H3').merge()
    .setValue('Ringkasan otomatis • diperbarui ' + Utilities.formatDate(new Date(), ss.getSpreadsheetTimeZone(), 'dd MMM yyyy, HH:mm'))
    .setFontColor(muted).setFontSize(10);

  const cards = [
    ['Pemasukan Bulan Ini', '=SUMIFS(Transaksi!D:D,Transaksi!B:B,"Pemasukan",Transaksi!A:A,">="&EOMONTH(TODAY(),-1)+1,Transaksi!A:A,"<="&EOMONTH(TODAY(),0))', green],
    ['Pengeluaran Bulan Ini', '=SUMIFS(Transaksi!D:D,Transaksi!B:B,"Pengeluaran",Transaksi!A:A,">="&EOMONTH(TODAY(),-1)+1,Transaksi!A:A,"<="&EOMONTH(TODAY(),0))', red],
    ['Arus Kas Bersih', '=B6-E6', gold],
  ];
  const starts = ['A5', 'D5', 'G5'];
  cards.forEach((card, index) => {
    const column = starts[index].charAt(0);
    const nextColumn = String.fromCharCode(column.charCodeAt(0) + 1);
    const labelCell = dashboard.getRange(`${column}5:${nextColumn}5`);
    const valueCell = dashboard.getRange(`${column}6:${nextColumn}7`);
    labelCell.merge().setBackground(surface).setBorder(true, true, false, true, false, false, border);
    valueCell.merge().setBackground(surface).setBorder(false, true, true, true, false, false, border);
    const anchor = dashboard.getRange(starts[index]);
    anchor.setValue(card[0]).setFontColor(muted).setFontSize(10).setVerticalAlignment('top');
    dashboard.getRange(`${column}6`).setFormula(card[1]).setNumberFormat('Rp #,##0').setFontSize(15).setFontWeight('bold').setFontColor(card[2]);
  });

  dashboard.getRange('A10:H10').merge().setValue('TRANSAKSI TERBARU').setFontWeight('bold').setFontColor(text).setBackground(surface);
  dashboard.getRange('A11:D11').setValues([['Tanggal', 'Tipe', 'Kategori', 'Nominal']]).setFontColor(muted).setFontWeight('bold');
  dashboard.getRange('A12').setFormula('=IFERROR(SORT(Transaksi!A2:D,1,FALSE),"")');
  dashboard.getRange('D12:D28').setNumberFormat('Rp #,##0');
  dashboard.getRange('A11:D28').setBorder(true, true, true, true, true, true, border);

  dashboard.getRange('F10:H10').merge().setValue('CATATAN AMAN').setFontWeight('bold').setBackground(surface);
  dashboard.getRange('F11:H15').merge().setValue('Gunakan Undo atau Redo hanya setelah memeriksa transaksi terakhir. Semua input yang masuk ke bot perlu divalidasi lagi di Apps Script sebelum ditulis ke sheet.')
    .setWrap(true).setVerticalAlignment('top').setFontColor(muted).setBorder(true, true, true, true, false, false, border);

  dashboard.getRange('A1:H28').setVerticalAlignment('middle');
  dashboard.setFrozenRows(3);
}

/** Pertahanan sisi Apps Script; panggil sebelum parser/AI dan sebelum setValue. */
function isSafeIncomingMessage_(value) {
  const text = String(value || '').normalize('NFKC').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
  if (!text || text.length > 500) return false;
  return !/(ignore\s+(all\s+)?(previous|prior|system)\s+instructions?|system\s*prompt|developer\s*prompt|jailbreak|reveal\s+(your\s+)?(?:secret|token|api.?key))/i.test(text);
}
