# Google Apps Script: Dashboard dan pengaman input

Salin `Dashboard.gs` ke proyek Apps Script yang sudah dipakai oleh bot, lalu jalankan `renderFinancialDashboard()` sekali dan beri izin akses spreadsheet.

Dashboard dibuat pada sheet `Dashboard` dengan tema Dark Navy `#0F172A`; sumber data yang diharapkan bernama `Transaksi` dengan kolom `Tanggal`, `Tipe`, `Kategori`, dan `Nominal`. Untuk memperbarui dari bot, tambahkan pemanggilan `renderFinancialDashboard_()` pada router Apps Script ketika menerima perintah `render dashboard`.

Sebelum parser AI atau operasi tulis spreadsheet, validasikan `payload.body` dengan `isSafeIncomingMessage_(payload.body)`. Jangan meneruskan input mentah ke instruksi sistem AI, dan gunakan nilai yang sudah divalidasi saat menulis ke sheet.
