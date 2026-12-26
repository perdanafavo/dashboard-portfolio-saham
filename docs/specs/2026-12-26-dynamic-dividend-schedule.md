# Spec: Jadwal Dividen Dinamis (Multi-Interim / Kuartalan)

- **Status:** Implemented & Verified (`21/21 ALL PASS`, 0 console error di `/browser`)
- **Tanggal:** 2026-12-26
- **Tujuan:** Mengizinkan input >2 pembayaran dividen per tahun (mis. 1× Final + 2× Interim, atau 4× kuartalan) tanpa mengubah skema `state.dividendSchedules[ticker].payouts` (`{ month, dps }`), sekaligus memperbaiki 3 temuan audit `/critique`: duplikasi badge bulan sama, asumsi diam-diam yield `6,5%` saat DPS kosong, dan overflow badge/modal.

## Scope
1. **`js/state.js`:** Export pure helper `mergeDividendPayouts(rawPayouts, maxRows = 12)` (filter `dps > 0`, clamp `month` 0..11, gabung bulan duplikat, urutkan ascending berdasarkan bulan, batasi maks. 12 entri).
2. **`index.html`:** Ganti 2 slot statis di `#modal-dividend-schedule` menjadi `#sched-payouts-list` (`max-h-72 overflow-y-auto`) + tombol **`+ Tambah Pembayaran`**. Bersihkan `font-mono` pada `#sched-ticker-label`.
3. **`js/ui/dividends.js`:**
   - Render baris dinamis (`min 1`, `max 12`), Strict CSP (`data-on*`), tombol hapus (`×`) per baris.
   - `handleSaveDividendSchedule` memakai `mergeDividendPayouts()`.
   - Hapus fallback diam-diam `0.065` di `renderDividendProjectionSim()` → `0`.
   - Dedupe `monthlyEmitens[mo]` per ticker agar tidak muncul badge duplikat di kalender.
   - Ubah wadah `scheduleBadges` dari `flex-col` ke `flex-wrap`.
4. **`tests/core.test.js`:** Tambah Seam 9 menguji `mergeDividendPayouts()`.
