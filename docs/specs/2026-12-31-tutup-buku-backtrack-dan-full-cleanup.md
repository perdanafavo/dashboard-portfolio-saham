# Spec: Tutup Buku Aman, Backtrack Penuh (Buku Tutup Tahun) & Full Cleanup (`/impeccable`)

- **Tanggal:** 2026-12-31
- **Status:** Implemented & Verified (**48/48 ALL PASS**, 0 console error, 0 `low-contrast` di `impeccable detect`)
- **Keputusan User:**
  1. **Scope:** Opsi C — Full Cleanup (Bug logika Tutup Buku/Sync + P0 + P1 + P2)
  2. **Kedalaman Backtrack:** Opsi B — Penuh (*Buku Tutup Tahun* termasuk snapshot komposisi `holdings` per akhir tahun + arsip mutasi utuh + filter tahun lintas tab + Undo/Rollback Tutup Buku)
  3. **Privacy Mode:** Opsi B — Samarkan seluruh teks/KPI/tabel/chart (perbaiki kebocoran `"Rp 0"` & Kalkulator), biarkan `<input>` tetap terbaca agar mudah diedit
  4. **Standar UI/UX:** Menjalankan urutan `/impeccable harden` → `/impeccable audit` → `/impeccable adapt` → `/impeccable polish` dengan `craft-floor.md` + verifikasi `impeccable detect --json` dan `/browser` (Dark/Light, Desktop `1440×900` & `1280×800`, Mobile `390×844`)

---

## 1. Tujuan & Invarian Wajib

1. **Tutup Buku Aman Hari Ini (31 Des 2026):**
   - Menutup buku pada tanggal 31 Desember **tidak** mencemari bulan `DES` tahun baru saat auto-sync / `Sync Harga` / `Snapshot Bulan Ini` berjalan di hari yang sama.
   - Bulan penutup (`DES 2026`) **selalu** terkunci sinkron dengan `annualHistory[2026]`, meskipun sebelumnya sudah terisi hasil sync parsial.
   - Tersedia **Rollback / Batalkan Tutup Buku** 1-klik (snapshot pra-rollover) jika ada transaksi akhir tahun yang tertinggal atau salah klik.
2. **Sinkronisasi 100% Lintas Tab:**
   - Tab 1 (Portofolio) dan Tab 4 (Analitik, CAGR, Grafik Tahunan) selalu menampilkan angka YTD & Alpha yang identik secara *live* untuk tahun aktif.
   - `topUp: 0` tidak pernah tertimpa angka template bawaan saat reload/import.
   - Rasio dividen Tab 1 memakai `allTimePaidIn` (konsisten dengan Tab 4), bukan `totalPaidInCapital` tahun berjalan yang bergeser setelah Tutup Buku.
   - Hapus Mutasi (`deleteMutation`) menyinkronkan `Saldo Kas RDN` secara konsisten dengan Hapus Dividen (`deleteDividend`).
3. **Backtrack Penuh (Buku Tutup Tahun):**
   - Data lama tetap 100% backward-compatible (`mergeWithDefaults` allowlist + JSON plaintext & AES-256-GCM Export/Import).
   - Semua path tetap relatif (`./...`), Strict CSP tetap ketat (0 inline JS/handler, semua aksi terdaftar di `ALLOWED_DELEGATED_ACTIONS`).

---

## 2. Kontrak Skema Baru (Backward-Compatible di `js/state.js`)

### A. `state.closingBooksByYear[year]` (Read-Only Snapshot Penutupan Tahun)
```json
{
  "year": 2026,
  "closedAt": "2026-12-31T10:30:00.000Z",
  "closedDateWIB": "2026-12-31",
  "summary": {
    "initialCapital": 211094375,
    "initialNav": 1199.7647,
    "initialUnits": 175946.4797,
    "endingValuation": 251583000,
    "endingStockVal": 251363527,
    "endingStockCost": 265000000,
    "endingCash": 219473,
    "endingNav": 1130.9663,
    "endingUnits": 222450,
    "ytdReturnPct": -5.6663,
    "ihsgReturnPct": -40.0812,
    "lq45ReturnPct": -36.3986,
    "netTopUp": 53505000,
    "dividendsTotal": 0,
    "realizedPLTotal": 0
  },
  "benchmark": {
    "ihsgStart": 8646.94,
    "ihsgEnd": 5181.14,
    "lq45Start": 846.57,
    "lq45End": 538.43
  },
  "holdings": [
    {
      "ticker": "BBRI",
      "name": "Bank Rakyat Indonesia Tbk",
      "sector": "Keuangan",
      "shares": 30006,
      "avgPrice": 3478.2312,
      "closingPrice": 3050,
      "cost": 104367805,
      "valuation": 91518300,
      "unrealizedPL": -12849505,
      "unrealizedPLPct": -12.31,
      "weightPct": 36.38
    }
  ]
}
```

### B. `state.lastRolloverUndo` (1-Slot Snapshot Pra-Rollover)
Menyimpan state minimal yang dibutuhkan untuk membalikkan Tutup Buku terakhir secara presisi:
`{ oldYear, newYear, closedAt, meta, benchmark, mutations, oldAnnualRow, oldMonthlyRow, prevArchiveMutations, prevClosingBook }`.

---

## 3. Breakdown Tiket Vertical-Slice & Urutan Eksekusi

### Tiket 1 — Core Math, Rollover State Machine & Bug Sync (TDD First)
- **File:** `js/state.js`, `js/nav-engine.js`, `js/app.js`, `js/ui/analytics.js`, `js/ui/portfolio.js`, `js/ui/mutations.js`, `tests/core.test.js`
- **Cakupan:**
  1. Pure helper `resolveEffectiveMonthIndexForSync(activeYear, currentYear, currentMonthIndex)`: mengembalikan `11` jika `currentYear > activeYear`, **`-1` (skip tulis)** jika `currentYear < activeYear` (melindungi `DES 2027` saat tutup buku 31 Des 2026), dan `currentMonthIndex` jika tahun sama. Dipakai di `syncMarketData()` (`js/app.js`) dan `snapshotCurrentMonth()` (`js/ui/analytics.js`).
  2. Pure helpers `buildClosingBookSnapshot()`, `applyYearRolloverState()`, dan `rollbackYearRolloverState()` di `js/state.js`:
     - Selalu mengunci `monthlyHistoryByYear[oldYear][targetMonthIdx]` (hapus syarat `=== null`) dan merekonsiliasi `oldAnn.topUp` sebelum mengarsipkan mutasi.
     - Menyimpan `closingBooksByYear[oldYear]` lengkap dengan `holdings`, `benchmark`, `summary`, serta `lastRolloverUndo`.
     - Memvalidasi dan menormalisasi kedua field baru di `mergeWithDefaults()`.
  3. Fix `mergeWithDefaults()` (`js/state.js`): pertahankan `topUp === 0` (jangan fallback ke angka template bawaan).
  4. Fix desync Tab 1 vs Tab 4 & CAGR:
     - `computeAllTimeMetrics()` (`js/nav-engine.js`) dan `renderAnalyticsTab()` (`js/ui/analytics.js`) selalu memakai angka live `metrics.ytdReturnPct`, `ihsgReturnPct`, `lq45ReturnPct` untuk `activeYear` (sinkron real-time saat edit harga manual, transaksi, dividen, kas, atau benchmark).
  5. Fix rasio dividen Tab 1 (`js/ui/portfolio.js`): pakai `computeAllTimeMetrics(state, m).allTimePaidIn`.
  6. Fix `deleteMutation()` (`js/ui/mutations.js`): tambah opsi tercentang default untuk membalikkan dampak `Saldo Kas RDN` saat mutasi dihapus; perkuat `confirmResetTemplate()` (`js/app.js`) dengan ringkasan jumlah data + tombol `Backup JSON Dulu`.
  7. Unit test **Seam 19 & Seam 20** di `tests/core.test.js` (rollover 31 Des, anti-polusi `DES 2027`, rollback presisi, `topUp: 0`, live active-year sync, dan closing book normalization).

### Tiket 2 — UI Backtrack Penuh Lintas Tab (Tab 2, Tab 3, Tab 4, Tab 5 & CSV)
- **File:** `index.html`, `js/ui/analytics.js`, `js/ui/mutations.js`, `js/ui/dividends.js`, `js/ui/journal.js`, `js/app.js`, `js/delegation.js`
- **Cakupan:**
  1. **Tab 4 (Buku Tutup Tahun + Rollback + Kurva NAV per Tahun):**
     - Kartu **Buku Tutup Tahun `{viewYr}`** (tampil saat melihat tahun yang punya `closingBooksByYear[viewYr]`): strip KPI penutupan + tabel read-only komposisi saham penutupan 31 Des + tombol `Export CSV Arsip {viewYr}`.
     - Banner/tombol **Batalkan Tutup Buku (Rollback ke `{oldYear}`)** saat `state.lastRolloverUndo` tersedia (dengan konfirmasi & peringatan jika sudah ada mutasi baru di tahun baru).
     - Saat melihat tahun arsip di Tab 4, kotak benchmark menampilkan benchmark historis `closingBook.benchmark` (read-only) agar tidak tertukar dengan benchmark tahun aktif.
     - Filter tahun pada `#nav-history-card` (di samping `30H`/`90H`/`1T`/`Semua`) saat `navHistory` memiliki >1 tahun.
  2. **Tab 3 (Arsip Mutasi Sinkron Penuh):**
     - Saat melihat `year (Arsip)`, muat Saldo Awal (`initialCapital`, `initialNav`, `initialUnits`) dari `closingBooksByYear[year]` (fallback `0` untuk arsip lama), perbarui ke-4 KPI atas + chart mutasi sesuai tahun terpilih, dan `exportTableCSV('mutations')` mengekspor tahun yang sedang dilihat.
  3. **Tab 2 (Filter Riwayat Dividen per Tahun):**
     - Sinkronkan tabel `#dividend-history-body`, badge jumlah catatan, dan `exportTableCSV('dividends')` dengan `#div-year-select` (tambah opsi `"Semua Tahun"`).
  4. **Tab 5 (Filter Tahun Jurnal TP/CL):**
     - Tambah `#journal-year-select` (`Semua Tahun`, `2027`, `2026`, ...) yang memfilter KPI (`Total Realized P/L`, `Win Rate`, `Total Transaksi`), tabel, dan `exportTableCSV('journal')`.
  5. Daftarkan seluruh handler baru di `ALLOWED_DELEGATED_ACTIONS` (`js/delegation.js`).

### Tiket 3 — `/impeccable harden` & `/impeccable audit` (9 Class CSS Hilang, Privacy Mode Opsi B & WCAG A11y)
- **File:** `css/styles.css`, `index.html`, `js/app.js`, `js/charts.js`, `js/ui/portfolio.js`, `js/ui/dividends.js`, `js/ui/mutations.js`, `js/ui/calculator.js`, `tests/core.test.js`
- **Cakupan:**
  1. **9 Utility Class Tailwind Hilang:** Tambah `.modal-backdrop` (`rgba(2, 6, 23, 0.75)`), `.dot-sep`, dan ganti sisa class hilang (`mb-0`, `bg-slate-100/80`, `border-[#10B981]/20`, `opacity-65`, `my-1`, `hover:bg-amber-500/30`) ke class valid/semantik; tambah **Seam 21 CSS Class Guard** di `tests/core.test.js`.
  2. **Privacy Mode (Opsi B — teks/KPI/chart saja, `<input>` tetap terbaca):**
     - Masking Tab 1 `Kas` P/L (`formatIDR(0)`), Tab 2 bulan nol (`formatCompactIDR(0)`), Tab 3 simulasi netralitas (`formatCompactIDR(10000000)`), dan Tab 6 `#calc-res-new-avg` + tooltip `renderCalculatorChart`.
  3. **WCAG A11y:**
     - `role="dialog" aria-modal="true" aria-labelledby="..."` di semua 13 modal + focus trap (`Tab`/`Shift+Tab`) & restore focus pada `openModal()`/`closeModal()` (`js/app.js`).
     - `role="status" aria-live="polite"` di `#toast-container`.
     - `aria-label` pada tombol tema dan atribut `for` pada ke-17 `<label>` di Tab 3, Tab 4, & modal.

### Tiket 4 — `/impeccable adapt` & `/impeccable polish` (Kontras, Teks Mikro, Chart Ticks, Mobile `390×844` & Microcopy)
- **File:** `css/styles.css`, `index.html`, `js/app.js`, `js/charts.js`, `js/ui/portfolio.js`, `js/ui/portfolio-modals.js`, `js/ui/dividends.js`, `js/ui/mutations.js`, `js/ui/analytics.js`, `docs/DESIGN.md`
- **Cakupan:**
  1. **Kontras & Tipografi:** Naikkan kontras `.modal-input::placeholder` (`≥4,5:1`), `#rebalance-dca-budget` placeholder, dan `.modal-btn-danger:hover`; naikkan teks fungsional `9–10px` (`LIVE`/`CACHE`, `lbr`, freshness, pills) ke minimal `11px`.
  2. **Layout & Chart Fixes:**
     - Perbaiki clipping tombol `Catat Cair` Tab 2 di `1280px` dan select `Bulanan (Tahun Terpilih)` wrap.
     - Perbaiki Y-axis `#chart-mutations` agar tidak mencetak tick berulang `Rp 1` / `Rp 0` saat arus kas nol (`suggestedMax: 1_000_000`).
     - Perbaiki bullet `•` yatim hero Tab 1 di mobile, `whitespace-nowrap` di `Selisih Nilai (Rp)` Rebalancing, tinggi kartu `All-Time Capital Gain` Tab 4, dan gaya tombol `Reset` Rebalancing.
  3. **Mobile `390×844` Ergonomics:**
     - Auto-scroll `.tab-btn.is-active` ke viewport saat `switchTab()`.
     - Naikkan target sentuh tombol kecil mobile (`Backup JSON`, chip `+1 Jt`, `Gunakan NAV Terkini`, `CSV`) menjadi `min-h-[38px]`–`44px`.
     - Tambah kolom pertama `sticky left-0` (`.sticky-col-first`) pada tabel lebar (Tab 1, Tab 3, Tab 4, Tab 5).
     - Pendekkan placeholder yang terpotong (`#backup-crypto-password`, `#portfolio-search-input`).
  4. **Microcopy & Docs:**
     - `modal-cloud`: `"Export JSON di header"` → `"menu Data di header"`.
     - Tab 1 benchmark pill: `Porto +X%` → `Alpha +X%`.
     - Highlight error inline di `updateBenchmarkInputs` + catatan singkat di `<details>` Stock Split.
     - Sinkronkan `docs/DESIGN.md` (`.row-actions` `opacity: 1` & `.modal-backdrop`).

---

## 4. Urutan Rekomendasi `/impeccable` & Verifikasi Akhir (Definition of Done)

1. Implementasi **Tiket 1 + Tiket 2** (Core Logic, Tutup Buku, Backtrack Penuh & TDD Seam 19–20).
2. Baca `.agents/skills/impeccable/reference/craft-floor.md` sebelum edit UI, lalu jalankan:
   - **`/impeccable harden`** (Tiket 3: Privacy Mode, Undo/Reset/Delete guard)
   - **`/impeccable audit`** (Tiket 3: 13 modal ARIA/focus trap, 17 labels, `#toast-container`)
   - **`/impeccable adapt`** (Tiket 4: mobile `390×844` touch targets, active-tab scroll, sticky table col, Tab 2 1280px fit)
   - **`/impeccable polish`** (Tiket 3–4: 9 missing Tailwind classes + Seam 21 guard, contrast, micro-text, Tab 3 ticks, microcopy)
3. Verifikasi akhir:
   - `tests/test-runner.html` **ALL PASS** (Seam 1–21)
   - `impeccable detect --json` pada `index.html` & URL live (`1440×900`, `390×844`) — 0 `low-contrast`, 0 `undersized-ui-text` (`9–10px`), 0 missing CSS class
   - Simulasi end-to-end **Tutup Buku `2026 → 2027` → cek Backtrack Buku Tutup Tahun 2026 + Arsip Mutasi + Dividen + Jurnal → Rollback ke `2026`** lewat `/browser` (Dark & Light, Desktop & Mobile, 0 console error)
   - Update `docs/HANDOFF.md` & `docs/ARCHITECTURE.md` (bump `CACHE_NAME` `sw.js` ke `v5`).
