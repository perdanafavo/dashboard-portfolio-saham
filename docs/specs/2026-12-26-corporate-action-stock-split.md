# Spec: Corporate Action Helper (Stock Split / Reverse Split)

- **Status:** Implemented & Verified (`26/26 ALL PASS`, 0 console error di `/browser`)
- **Tanggal:** 2026-12-26
- **Tujuan:** Memungkinkan penyesuaian rasio **Stock Split** (mis. `1:5`) dan **Reverse Split** (mis. `5:1`) secara aman tanpa mengubah total modal, valuasi, saldo kas RDN, jumlah unit penyertaan, atau NAV.

## Scope
1. **`js/nav-engine.js`:** Export pure helper `computeStockSplit(holding, oldRatio, newRatio, payouts)`.
   - Menyesuaikan `shares`, `avgPrice`, `currentPrice`, dan setiap `dps` pada `state.dividendSchedules[ticker].payouts` (agar proyeksi Rupiah dividen tahunan tetap sama).
   - Mendeteksi `hasFractionalShares` (peringatan pembulatan pada *reverse split*).
   - Aman terhadap rasio `0`, negatif, `NaN`, `Infinity`, dan `shares <= 0`.
2. **`index.html` (`#modal-edit-holding`):** Tambah bagian lipat `<details>` **"Corporate Action: Stock Split / Reverse Split"** (Strict CSP `data-on*`, tanpa memenuhi tabel utama).
3. **`js/ui/portfolio.js`:** Tambah `window.updateStockSplitPreview()` & `window.applyStockSplit()`.
4. **`tests/core.test.js`:** Tambah Seam 11 menguji `computeStockSplit()`.
