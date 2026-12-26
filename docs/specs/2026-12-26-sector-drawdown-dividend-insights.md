# Spec: Komposisi Sektor, Max Drawdown, Overlay IHSG 0% & Stacked Multi-Year Dividen

**Tanggal:** 2026-12-26
**Pendekatan:** Pendekatan A — *In-Place Surgical Upgrade* (0 tab baru, 0 perubahan breaking `STORAGE_KEY`, diff minimal/YAGNI)
**Status:** Implemented & Verified (39/39 ALL PASS, 0 console errors)

---

## 1. Tujuan & Non-Goals

### Tujuan
1. **Komposisi Sektor (Tab Portofolio):** Menampilkan alokasi portofolio berdasarkan sektor IDX-IC (dengan toggle `Emiten | Sektor` di kartu Donut Alokasi + input opsional `Sektor` di modal Beli & Edit Holding).
2. **Max Drawdown & Overlay IHSG `0%` (Tab Grafik & Historis):** Menampilkan risiko penurunan maksimum (*Max Drawdown* berbasis harian `>= 5` titik atau fallback YTD bulanan lintas tahun), perbandingan `NAV | % vs IHSG` terindeks `0%` dengan badge `Alpha`, serta atribusi kontribusi dividen terhadap total return bersih.
3. **Stacked Multi-Year Dividen + Top Kontributor (Tab Dividen & Proyeksi):** Mengubah grafik realisasi dividen mode `ANNUAL` menjadi *stacked bar* per emiten (maks. 7 teratas + `"Lainnya"`) lengkap dengan *summary strip* 1 baris (`Total`, `Rata-rata /thn`, `Tahun Puncak`, `Top Kontributor`).

### Non-Goals & Batasan Keras
- **TIDAK** menambah Beta Posisi, kurva harian *Harga Saja* (dual-ledger), widget Passive Income Harian ("Makan Siang"), atau tab baru.
- **Strict CSP:** Dilarang menulis `onclick="..."` / `onchange="..."` inline; seluruh aksi memakai `data-on*` dan terdaftar di `ALLOWED_DELEGATED_ACTIONS` (`js/delegation.js`).
- **Pre-compiled Tailwind Guard:** Gunakan hanya class yang sudah ada di `./css/tailwind.min.css` atau tambah aturan di `./css/styles.css`.
- **Tipografi & Sanitasi:** Semua angka finansial wajib `font-sans tabular-nums` dan format `id-ID`; semua teks dinamis wajib di-sanitasi dengan `escapeHTML`.

---

## 2. Kontrak Pure Logic & Tiket Eksekusi

### Tiket 1 — Core Pure Logic & Unit Test (TDD First — Seam 15)
- `js/state.js`:
  - `SECTOR_PRESETS`: peta emiten IDX populer ke sektor IDX-IC ringkas (minimal mencakup seluruh emiten `DIVIDEND_PRESETS` & template default: `BBRI/BMRI/BBCA/BBNI/BJTM/BJBR/BNGA/NISP` → `"Keuangan"`, `TLKM` → `"Infrastruktur"`, `INDF/ICBP/SIDO` → `"Konsumer Non-Primer"`, `ASII/UNTR` → `"Perindustrian"`, `ADRO/ITMG/PTBA/PGAS` → `"Energi"`).
  - `resolveHoldingSector(holding)`: prioritas `holding.sector` (non-kosong) → `SECTOR_PRESETS[ticker]` → `"Lainnya"`.
  - Pertahankan field opsional `holding.sector` di `mergeWithDefaults()` (dihapus/`undefined` bila kosong).
- `js/nav-engine.js`:
  - `computeDrawdownMetrics(navHistory, monthlyHistoryByYear)`:
    - `source: "daily"` jika `navHistory` memiliki `>= 5` titik valid (`nav > 0`); running peak `dd = ((nav - peak) / peak) * 100`.
    - `source: "monthly"` jika harian `< 5`; rangkai indeks kumulatif dari `monthlyHistoryByYear` lintas tahun (`index = yearBase * (1 + ytd_m / 100)`, `yearBase` tahun berikutnya dikali faktor akhir tahun sebelumnya); butuh `>= 2` titik non-null.
    - `source: "none"` jika `< 2` titik; aman terhadap `0`, negatif, `NaN`, `Infinity`, data kosong.
  - `buildIndexedComparisonSeries(rows)`:
    - Normalisasi `nav` ke `0%` dari titik pertama valid (`nav > 0`); `ihsg` ke `0%` dari titik pertama di rentang dengan `ihsg > 0` (`null` jika tidak ada agar `spanGaps` Chart.js aman).
    - Return `{ labels, navPctSeries, ihsgPctSeries, latestNavPct, latestIhsgPct, alphaPct, hasEnoughIhsg }` (`hasEnoughIhsg` = titik `ihsg > 0` berjumlah `>= 2`).
- `tests/core.test.js`: **Seam 15** (unit test `resolveHoldingSector`, `computeDrawdownMetrics`, `buildIndexedComparisonSeries`).

### Tiket 2 — Slice 1: Komposisi Sektor (Tab Portofolio)
- `js/charts.js`: `renderAllocationChart({ charts, state, getEmitenColor, mode = "emiten" }, m)` — mode `"sector"` mempertahankan `"KAS"` (`#64748b`), agregasi `state.holdings` via `resolveHoldingSector(h)`, urut descending, tooltip `Sektor: Rp X (Y%)` patuh `isPrivacyMode()`.
- `index.html` & `js/ui/portfolio.js`: toggle `Emiten | Sektor` (`setAllocationViewMode('emiten'|'sector')`, state ephemeral).
- `index.html` & `js/ui/portfolio-modals.js`: input opsional `Sektor` + `<datalist>` IDX-IC pada `#modal-buy` & `#modal-edit-holding`.
- `js/delegation.js`: daftar `setAllocationViewMode` ke `ALLOWED_DELEGATED_ACTIONS`.

### Tiket 3 — Slice 2 & 3A: Drawdown, Overlay IHSG 0%, & Atribusi Dividen (Tab Grafik & Historis)
- `index.html` & `js/ui/analytics.js`:
  - Kartu ringkas **Max Drawdown** (`tabular-nums`, rose saat negatif, `—` saat `source === "none"`, subteks `Saat ini: -X,XX% • Basis: Harian/Bulanan`).
  - Toggle `NAV | % vs IHSG` (`setNavHistoryMode('nav'|'indexed')`) di `#nav-history-card`; mode `indexed` plot `Portofolio (%)` (hijau) + `IHSG (%)` (kuning putus-putus) + badge `Alpha`; pesan informatif bila `!hasEnoughIhsg`.
  - `#ana-alltime-totalret-sub`: tambah `(${formatNum((m.totalDividendsReceived / allTime.allTimeTotalReturn) * 100, 1)}% dari hasil bersih)` hanya saat `allTime.allTimeTotalReturn > 0 && m.totalDividendsReceived > 0`.
- `js/delegation.js`: daftar `setNavHistoryMode` ke `ALLOWED_DELEGATED_ACTIONS`.

### Tiket 4 — Slice 3B: Stacked Multi-Year Dividen + Top Kontributor & QA Akhir
- `js/ui/dividends.js` & `index.html`:
  - `renderActualDividendsSection` mode `ANNUAL`: stacked bar per emiten (top 7 all-time + `"Lainnya"`).
  - *Summary strip* 1 baris saat mode `ANNUAL` & ada data: `Total`, `Rata-rata /thn`, `Tahun Puncak` (`↗ YYYY`), `Top Kontributor` (`TICKER XX%`), patuh `isPrivacyMode()`.
- `tests/core.test.js`: **Seam 16** (verifikasi `setAllocationViewMode` & `setNavHistoryMode` terdaftar di `ALLOWED_DELEGATED_ACTIONS` dan sinkron dengan `index.html`).
- QA `/browser` (`tests/test-runner.html` ALL PASS + `index.html` Desktop `1440×1080` Dark/Light + Mobile `390×844` + Privacy Mode + 0 console error) & update `docs/HANDOFF.md`.
