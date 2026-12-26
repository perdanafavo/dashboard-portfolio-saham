# Spec: Pengaman Tutup Buku & Viewer Arsip Mutasi (Read-Only)

- **Status:** Implemented & Verified (`23/23 ALL PASS`, 0 console error di `/browser`)
- **Tanggal:** 2026-12-26
- **Tujuan:** Membuat alur **Tutup Buku (`handleYearRollover`)** akurat, jelas bagi user awam, aman dari salah klik, serta menyediakan viewer *read-only* untuk melihat arsip `mutationsHistoryByYear` di Tab Mutasi Dana.

## Scope
1. **`js/state.js`:** Export pure helper `resolveRolloverMonthIndex(oldYear, currentYear, currentMonthIndex)` (mengembalikan `11` / Desember jika `currentYear > oldYear`).
2. **`js/ui/analytics.js`:**
   - Pakai `resolveRolloverMonthIndex()` saat mengunci bulan akhir tahun lama.
   - Isi ringkasan "Sebelum vs Sesudah" (YTD, jumlah mutasi diarsipkan, NAV & unit awal tahun baru).
   - Tambah `window.toggleYearRolloverSubmit()` untuk mengaktifkan tombol eksekusi hanya setelah checkbox konfirmasi dicentang.
3. **`index.html`:**
   - Perbarui `#modal-year-rollover` (ringkasan jelas, tombol `Download Backup JSON`, checkbox konfirmasi wajib).
   - Tambah dropdown `#mut-year-select` (muncul saat ada arsip) & banner `#mut-archive-banner` di Tab Mutasi Dana.
4. **`js/ui/mutations.js`:**
   - Dukung mode baca arsip `mutationsHistoryByYear[year]` (input NAV & tombol hapus dinonaktifkan, tampil banner *Mode Arsip*).
5. **`tests/core.test.js`:** Tambah Seam 10 menguji `resolveRolloverMonthIndex()`.
