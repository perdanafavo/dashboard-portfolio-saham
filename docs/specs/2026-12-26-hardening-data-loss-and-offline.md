# Spec & Plan: Hardening Anti-Data-Loss, True Offline PWA & Market Sync Guard

- **Tanggal:** 2026-12-26
- **Status:** Implemented & Verified (`ALL PASS 16/16`, 0 console errors, 0 request `www.gstatic.com`)
- **Ukuran Perubahan:** Kecil–Sedang (`js/storage.js`, `js/state.js`, `js/ui/analytics.js`, `js/market.js`, `tests/core.test.js`)
- **Sumber Audit:** `/critique` (Code / `3am` mode) pada commit `775d21c`

---

## 1. Tujuan & Masalah (Why)

Audit `3am` menemukan **3 risiko kehilangan data / crash total** dan **1 risiko korupsi harga**:
1. `loadInitialState()` (`js/storage.js:362-368`) menimpa seluruh `localStorage` dengan template default setiap kali `TEMPLATE_REV` berubah.
2. `js/storage.js:6-8` meng-import Firebase dari `https://www.gstatic.com` secara statis di top-level, sementara `sw.js` tidak men-cache `www.gstatic.com` → layar kosong saat offline/terblokir.
3. `handleYearRollover()` (`js/ui/analytics.js:163`) menghapus `state.mutations = []` tanpa mengarsipkan mutasi tahun lama.
4. Fallback CORS proxy publik di `js/market.js:81-158` menerima angka `> 0` berapa pun tanpa cek *outlier* maupun `finally { clearTimeout(timer) }`.

---

## 2. Rekomendasi Pendekatan (Approaches)

| Opsi | Cakupan | Trade-off | Keputusan |
| :--- | :--- | :--- | :--- |
| **Opsi A — Fix #1–#4 (Tanpa Allowlist #5)** | Fix `loadInitialState`, lazy `import()` Firebase, arsip `mutationsHistoryByYear`, dan *outlier guard* `market.js` + `clearTimeout` di `finally`. | Risiko data-loss & offline crash hilang total, diff tetap kecil & terukur, backward-compatible penuh dengan `localStorage` lama. #5 ditunda karena tidak ada celah XSS aktif hari ini. | **Direkomendasikan** |
| **Opsi B — Fix #1–#5 Sekaligus** | Sama seperti A + hardcoded allowlist ~50 fungsi di `executeDelegatedExpression()` (`js/app.js`). | Menambah layer defense-in-depth, tapi rawan tombol mati diam-diam jika ada 1 nama handler yang terlewat. Lebih aman di ticket terpisah. | Alternatif |
| **Opsi C — Fix #1–#2 Saja** | Hanya anti-data-wipe & offline Firebase lazy import. | Paling minimal, tapi riwayat mutasi tetap hilang saat tutup buku akhir tahun (tepat menjelang rollover 2026→2027!). | Terlalu sempit |

---

## 3. Plan & Tiket Eksekusi (Vertical Slices)

### Tiket 1 — Anti Data Wipe di `loadInitialState()` (`js/storage.js`)
- Cek `localStorage.getItem(STORAGE_KEY)` **terlebih dahulu**.
- Jika ada data valid, selalu load & normalisasi lewat `mergeWithDefaults()` — **jangan pernah overwrite** hanya karena `TEMPLATE_REV` berbeda.
- Hanya tulis `getInitialTemplateData()` dan `TEMPLATE_REV` saat `STORAGE_KEY` benar-benar kosong (pengguna baru).
- *Catatan:* Saat `TEMPLATE_REV` berubah tapi data lama ada, cukup perbarui `TEMPLATE_REV_KEY` tanpa menyentuh `STORAGE_KEY`.

### Tiket 2 — Lazy Dynamic Import Firebase (`js/storage.js`)
- Hapus 3 static top-level `import` dari `https://www.gstatic.com/firebasejs/11.6.1/...`.
- Pindahkan ke dalam `init()` menggunakan `await Promise.all([import(...), import(...), import(...)])` **hanya** setelah `globalThis.__firebase_config` terbukti ada.
- Hasil: `index.html` & PWA benar-benar bisa jalan 100% offline / tanpa `www.gstatic.com`, dan initial load jauh lebih ringan.

### Tiket 3 — Arsip Mutasi Saat Tutup Buku (`js/state.js` + `js/ui/analytics.js`)
- Tambah field opsional `mutationsHistoryByYear: {}` pada `mergeWithDefaults()` (default `{}` untuk data lama — 100% backward-compatible).
- Di `handleYearRollover()`, sebelum `state.mutations = []`, salin mutasi tahun lama ke `state.mutationsHistoryByYear[oldYear]` (jika ada).
- Tidak mengubah UI tabel mutasi tahun berjalan; data arsip otomatis ikut tersimpan di `localStorage` dan Export/Import JSON.

### Tiket 4 — Safety Net Fallback Market Sync (`js/market.js`)
- Bungkus `clearTimeout(timer)` dalam `finally` di `fetchGoogleFinanceQuote`, `fetchYahooChart`, dan `fetchStooqQuote`.
- Tambah pure helper `isPlausiblePrice(candidate, referencePrice, maxJumpPct = 40)` (opsional dipanggil hanya pada sumber fallback proxy `Google/Yahoo/Stooq`, **bukan** TradingView utama) — bila `referencePrice > 0` dan lonjakan/penurunan melebihi ±40% dalam 1x sync, abaikan quote proxy tersebut agar tidak merusak `currentNav`.
- *Catatan:* Tidak menyentuh batas ±40% pada harga TradingView resmi maupun input manual, sehingga stock split yang terpantau di TradingView / diinput manual tetap aman.

### Tiket 5 — Regression Tests & Verifikasi QA (`tests/core.test.js` + `/browser`)
- Tambah unit test untuk:
  - `mergeWithDefaults()` menjaga `mutationsHistoryByYear` (backward-compat saat kosong & saat terisi).
  - `isPlausiblePrice()` menolak outlier proxy (>±40%) dan tetap aman terhadap `0`, `NaN`, `null`.
- Verifikasi di `/browser`:
  - `tests/test-runner.html` → **`ALL PASS`**.
  - `index.html` → 0 console error, 0 request ke `gstatic.com` saat mode lokal.

---

## 4. Non-Goals & Anti-Goals
- **Non-Goals:** Tidak membuat UI penjelajah arsip `mutationsHistoryByYear` dulu (cukup amankan datanya di JSON & `localStorage`); tidak menambah allowlist `executeDelegatedExpression()` di batch ini.
- **Anti-Goals:** Tidak mengubah rumus `nav-engine.js`, tidak merusak format Export/Import JSON lama, dan tidak mengubah `css/tailwind.min.css`.

---

## 5. Kriteria Selesai (Done)
- [x] Bump `TEMPLATE_REV` tidak lagi menghapus data user di `localStorage`.
- [x] Tidak ada request ke `www.gstatic.com` saat mode lokal / tanpa `__firebase_config`.
- [x] `handleYearRollover()` mengarsipkan mutasi ke `mutationsHistoryByYear[oldYear]` sebelum mengosongkan `state.mutations`.
- [x] Fallback proxy `market.js` menolak harga *outlier* >±40% dan `clearTimeout` selalu dieksekusi di `finally`.
- [x] `tests/test-runner.html` `ALL PASS` & `index.html` 0 console error di `/browser`.
