# Spec: Buy-Only DCA Rebalancing, Privacy Mode & Filter Cepat Tabel Portofolio

- **Status:** Implemented & Verified (`28/28 ALL PASS`, 0 console error di `/browser`)
- **Tanggal:** 2026-12-26
- **Tujuan:** Menambah 3 peningkatan harian utama di Tab **Portofolio & Kinerja**:
  1. **Mode "Suntik Dana Baru" (*Buy-Only DCA*)** di Rebalancing Assistant — membagi dana baru ke emiten underweight dalam satuan Lot tanpa rekomendasi jual.
  2. **Privacy Mode** (`Sembunyikan Nominal Rp`) di header — menyamarkan semua `formatIDR` / `formatSignedIDR` / `formatCompactIDR` menjadi `Rp ••••••` di seluruh tab sementara `% return`, `NAV`, dan bobot `%` tetap tampil.
  3. **Filter Cepat Tabel** (`Semua`, `Untung`, `Rugi`, `Perlu Sync`) di samping kolom pencarian Portofolio.

## Scope
- `js/storage.js`: flag `privacyMode` (`isPrivacyMode()`, `setPrivacyMode()`) di `localStorage` terpisah (`portfolio_nav_privacy_mode_v1`, zero ubah `STORAGE_KEY`).
- `js/nav-engine.js`: pure helper `computeBuyOnlyDCAPlan(holdings, metrics, newBudget)`.
- `js/app.js`: `window.togglePrivacyMode()` & `updatePrivacyButtonUI()`.
- `js/ui/portfolio.js`: state `statusFilter` (`all`/`profit`/`loss`/`unsynced`), `dcaBudget`, handler `setPortfolioFilter()` & `onRebalanceDCAInput()`.
- `index.html`: tombol Privacy Mode di header, 4 tombol filter cepat di header tabel Portofolio, dan input `#rebalance-dca-budget` + `#rebalance-dca-summary` di panel Rebalancing.
- `tests/core.test.js`: Seam 12 (`computeBuyOnlyDCAPlan` & `privacyMode`).
