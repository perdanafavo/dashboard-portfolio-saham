# Spec: Perekam `navHistory` Harian & Export CSV (UTF-8 BOM)

- **Status:** Implemented & Verified (`19/19 ALL PASS`, 0 console error di `/browser`)
- **Tanggal:** 2026-12-26
- **Tujuan:** (1) Mulai merekam snapshot NAV/unit harian riil otomatis di `state.navHistory` agar grafik kurva NAV di masa depan memakai data nyata, dan (2) menyediakan ekspor CSV per tabel (Holdings, Dividen, Mutasi, Jurnal) yang aman terhadap formula injection dan rapi dibuka di Excel Indonesia.

## Scope
1. **`js/state.js`:**
   - Tambah field opsional backward-compatible `navHistory: []` di `getInitialTemplateData()` dan `mergeWithDefaults()`.
   - Normalisasi & deduplikasi berdasarkan `date` (`YYYY-MM-DD`), urut menaik, simpan maksimal `1825` hari (~5 tahun).
   - Export pure helper `upsertDailyNavSnapshot(portfolioState, snapshot)`.
2. **`js/storage.js`:**
   - Export pure helper `buildCSV(headers, rows)` dengan UTF-8 BOM (`\uFEFF`), RFC 4180 escaping, dan guard formula injection (`=`, `+`, `@`, `\t`, `\r`, serta `-` non-angka di-prefix `'`).
3. **`js/app.js`:**
   - Panggil `recordDailyNavSnapshot()` pada `commitStateChange()` dan `initApp()` (hanya jika `currentNav > 0`).
   - Tambah parameter opsional `mimeType` di `triggerDownloadBlob()` dan handler `window.exportTableCSV(kind)` untuk `holdings`, `dividends`, `mutations`, `journal`.
4. **`index.html`:**
   - Tambah tombol **CSV** ringkas (`data-onclick="exportTableCSV('...')"`, patuh Strict CSP) pada header 4 tabel: Portofolio, Dividen, Mutasi, Jurnal.
5. **`tests/core.test.js`:**
   - Tambah Seam 8 untuk `navHistory`, `upsertDailyNavSnapshot()`, dan `buildCSV()`.

## Non-Goals
- Belum membuat chart UI untuk `navHistory` sampai data riil terkumpul (atau diminta terpisah).
- Tidak menambah dependensi eksternal / library CSV.
