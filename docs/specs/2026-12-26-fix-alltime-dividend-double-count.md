# Spec: Fix Double-Counting Dividen di `computeAllTimeMetrics`

- **Tanggal:** 2026-12-26
- **Status:** Disetujui & Diimplementasikan (2026-12-26)
- **Ukuran Perubahan:** Kecil (`js/nav-engine.js`, `tests/core.test.js`, label minor `index.html` line 1127)
- **Referensi:** `docs/ARCHITECTURE.md`, `AGENTS.md` (Invarian #1 Integritas Matematika NAV)

---

## 1. Tujuan & Masalah (Why)

Saat ini, `handleAddDividend()` di `js/ui/dividends.js` selalu menambahkan dividen tunai langsung ke `state.cash` — sehingga dividen otomatis sudah masuk ke `totalValuation = stockValTotal + cashBalance`.

Namun, `computeAllTimeMetrics()` di `js/nav-engine.js` menghitung:
```js
const allTimeCapitalGain = totalValuation - allTimePaidIn;
const allTimeTotalReturn = allTimeCapitalGain + totalDividends; // BUG: double-count!
```
Setiap Rp 1 dividen yang diterima/direinvestasikan dihitung **dua kali** pada `All-Time Total Return`, dan unit test Seam 4 di `tests/core.test.js` ikut mengunci asumsi salah tersebut.

---

## 2. Scope (Goals / Non-Goals / Anti-Goals)

- **Goals:**
  1. Menghilangkan *double-counting* dividen di `computeAllTimeMetrics()` agar selaras dengan perilaku `state.cash += amount` dan konsep Excel `(Inc Dividen + Kas)`.
  2. Memisahkan kontribusi *price/capital gain* murni vs *total return* termasuk dividen:
     - `allTimeTotalReturn = totalValuation - allTimePaidIn`
     - `allTimeTotalReturnPct = allTimePaidIn > 0 ? (allTimeTotalReturn / allTimePaidIn) * 100 : 0`
     - `allTimeCapitalGain = totalValuation - totalDividends - allTimePaidIn`
     - `allTimeCapitalGainPct = allTimePaidIn > 0 ? (allTimeCapitalGain / allTimePaidIn) * 100 : 0`
  3. Menambahkan keterangan `(Exc. Dividen)` pada label kartu `All-Time Capital Gain` di `index.html` baris 1127 agar tidak membingungkan.
  4. Memperbarui unit test Seam 4 di `tests/core.test.js` untuk memvalidasi bahwa dividen Rp 10 jt yang masuk RDN menghasilkan `allTimeCapitalGain` = Rp 30 jt dan `allTimeTotalReturn` = Rp 40 jt (bukan Rp 50 jt).
  5. *Bonus defensif:* Pastikan `totalPaidInCapital` di `computeMetrics()` tetap aman terhadap `NaN`/negatif tanpa mengubah perilaku `currentNav` (catatan: jika *withdraw* melebihi modal disetor, `totalPaidInCapital` di-clamp `Math.max(0, totalPaidInCapital)` atau tetap apa adanya — **keputusan builder:** clamp `Math.max(0, totalPaidInCapital)` hanya untuk display? Sebaiknya tetap nilai bersih tanpa clamp agar tidak menyembunyikan over-withdraw; cukup pastikan `allTimePaidIn` aman via `Math.max(0, ...)` seperti sekarang — tidak perlu ubah `computeMetrics()` untuk menjaga diff minimal).

- **Non-Goals:**
  - Tidak menambah checkbox `addToCash` pada modal dividen (tidak mengubah skema `localStorage`).
  - Tidak mengubah template angka default di `js/state.js` (selisih Nov vs Oct diabaikan sesuai arahan user).
  - Tidak mengubah denominator `P/L (%)` di Tab Portofolio (tetap mengikuti konsep Excel `stockCost + cash`).

- **Anti-Goals:**
  - Jangan memodifikasi rumus unitisasi `currentNav`, `ytdReturnPct`, atau `calculateIPOT*Fee`.
  - Jangan memutus kompatibilitas skema JSON Export/Import maupun `localStorage`.

---

## 3. Pendekatan yang Dipertimbangkan (Approaches)

| Opsi | Ringkasan | Trade-off | Keputusan |
| :--- | :--- | :--- | :--- |
| **Opsi A** | Fix rumus `computeAllTimeMetrics()` dengan asumsi dividen selalu masuk RDN + update unit test Seam 4 + label `(Exc. Dividen)`. | Diff sangat kecil, nol ubah skema data, cocok 100% dengan kebiasaan reinvestasi dividen. Tidak bisa mencatat dividen yang langsung ditarik keluar RDN tanpa lewat menu `Withdraw`. | **Dipilih user** |
| **Opsi B** | Tambah flag `addToCash: boolean` per dividen di modal & skema `dividends[]`. | Lebih fleksibel, tapi menambah field skema, logika migrasi, dan percabangan hapus dividen. | Ditolak (tidak perlu) |
| **Opsi C** | Pisahkan penuh Kas dari `P/L (%)` saham + ledger arus kas pro-rata. | Standar akuntansi paling ketat, tapi berbeda dari konsep Excel user & berisiko merombak banyak tampilan. | Ditolak (over-engineering) |

---

## 4. Tiket Eksekusi (Vertical Slices)

1. **`nav-engine.js`** — Ubah 2 baris rumus `allTimeTotalReturn` dan `allTimeCapitalGain` di `computeAllTimeMetrics()` (baris 199–202).
2. **`index.html`** — Perjelas teks label baris 1127: `All-Time Capital Gain` → `All-Time Capital Gain (Exc. Dividen)`.
3. **`tests/core.test.js`** — Update ekspektasi Seam 4:
   - `totalValuation` = `140_000_000` (sudah termasuk `cash: 20_000_000` yang di dalamnya ada dividen `10_000_000`).
   - `allTimePaidIn` = `100_000_000`.
   - Assert `allTimeCapitalGain === 30_000_000` (`30%`), `allTimeTotalReturn === 40_000_000` (`40%`).
   - Tambah 1 test edge-case: `dividends > totalValuation` (tidak terjadi di kondisi normal, tapi tidak boleh menghasilkan `NaN`/`Infinity`).
4. **Verifikasi QA:** Jalankan `tests/test-runner.html` di `/browser` (target: `ALL PASS`), cek Tab Analytics tidak ada console error.

---

## 5. Kriteria Selesai (Done)
- [x] Unit test `tests/core.test.js` `ALL PASS` (14/14, termasuk regression test anti *double-counting* dividen).
- [x] `computeAllTimeMetrics()` tidak menambahkan `totalDividends` ke `totalValuation - allTimePaidIn`.
- [x] Tidak ada console error di `/browser` pada Tab Analytics.
- [x] `docs/HANDOFF.md` diperbarui (menunggu commit manual karena `git` CLI tidak tersedia di PATH).
