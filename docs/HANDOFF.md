# HANDOFF.md — Living Project State & Transfer Context

Dokumen konteks hidup (*living handoff document*) untuk proyek **Portfolio NAV Tracker** (`dashboard-portfolio-saham`). Selalu diperbarui setiap kali satu fase atau commit selesai agar sesi/akun/AI baru dapat langsung melanjutkan pekerjaan tanpa membuang kuota token.

---

## 1. Quick Resume Prompt (Copy-Paste di Akun / AI Baru)

```text
Baca AGENTS.md, docs/ARCHITECTURE.md, docs/DESIGN.md, dan docs/HANDOFF.md. Semua konteks proyek terbaru ada di sana. Sekarang kita siap masuk ke backlog berikutnya (Prioritas 4: Fitur Baru) atau task spesifik yang saya sebutkan di bawah ini.
```

*(Untuk transfer mendadak di tengah sesi sebelum commit, jalankan juga skill `/handoff` agar snapshot percakapan sementara tersimpan di `%TEMP%`.)*

---

## 2. Status Terkini Proyek (Last Updated: 2026-12-26)

- **Branch:** `main` (`sw.js` anti-version-skew `v4` & compact `<2` titik kurva NAV terverifikasi).
- **Arsitektur:** 100% statis (15 native ES Modules, tanpa build step wajib), kompatibel penuh **GitHub Pages & Vercel** menggunakan relative path (`./...`).
- **Unit Test:** `tests/test-runner.html` & `tests/core.test.js` — **33/33 ALL PASS** (Seam 1–14: `computeMetrics`, IPOT fees, `mergeWithDefaults`, `computeAllTimeMetrics`, `computeRebalancePlan`, `id-ID` number parser/formatter, `mutationsHistoryByYear` & `isPlausiblePrice`, `navHistory` & `buildCSV`, `mergeDividendPayouts`, `resolveRolloverMonthIndex`, `computeStockSplit`, `computeBuyOnlyDCAPlan` & `privacyMode`, `delegation.js` allowlist & HTML contract, serta `filterNavHistoryByRange`).

### Riwayat Commit Utama Terakhir
| Commit | Ringkasan Perubahan |
| :--- | :--- |
| `806654b` | Standardisasi format angka Indonesia (`id-ID`: titik `.` ribuan, koma `,` desimal) di seluruh input & output. |
| `b6f0ef0` | Fix tombol Edit & Hapus (ikon Lucide SVG) menghilang saat search/filter/sort parsial di Tab Portofolio. |
| `7046b1f` | **Prioritas 1 (Enhancement Performa):** Pre-compiled Tailwind CSS (`./css/tailwind.min.css`), PWA offline-first (`./manifest.json`, `./sw.js`, `./assets/icon.svg`), Chart.js in-place reuse (`upsertChart()`), dan lazy table row render (`renderPortfolioTableRows()`). |
| `1cf55df` | **Prioritas 2 (UI/UX Polish):** Pemisahan jelas **Invested Saham** vs **Uninvested Cash / Buying Power (RDN)** di KPI card & 2-row `<tfoot>`, bar horizontal P/L, dual progress bar Rebalancing (`Bobot Aktual vs Target`), sticky `<thead>`, dan Keyboard Shortcuts (`/`, `1`–`6`, `R`, `Esc`) + `aria-label`. |
| `a5e9d63` | **Prioritas 3 (Improvement Security):** Migrasi 121 inline event handler ke event delegation (`data-onclick`, `data-onchange`, `data-oninput`, `data-onsubmit`), Strict CSP `<meta>` tanpa `'unsafe-inline'` di `script-src`, SRI (`integrity` + `crossorigin`) pada CDN Chart.js & Lucide, timeout 5 detik & sanitasi ticker di `js/market.js`, allowlist `mergeWithDefaults` di `js/state.js`, Backup Reminder (`>30 hari`), serta **Encrypted JSON Export/Import (Web Crypto PBKDF2-SHA256 + AES-256-GCM)**. |
| `0895203` | **Copy Polish Bahasa Indonesia & Update Aturan Carbon:** Perapian 5 titik *copy* Tab Portofolio (`Total Valuasi Portofolio`, sub-teks `Saham • Kas` tanpa kotak *pill*, `Saldo Kas (RDN)`, `Subtotal Saham` & `Total Portofolio (Saham + Kas)`, serta Status Bar Sinkronisasi `Diperbarui ... • TradingView (8/8)` & `Bursa Tutup/Buka`) + penambahan panduan opsional **Carbon / Orchestrator Carbon** (dengan fallback otomatis ke Neon) di `AGENTS.md`. |
| `c158a26` | **Upgrade `AGENTS.md` (6-Stage Lifecycle, Phase/Model Guard & `frontend-design`) + Global Cursor Pointer Fix:** Penambahan Pre-Flight Model & Phase Guard, matriks 6 Tahap Product Lifecycle anti-tumpang-tindih skill (termasuk opsi `frontend-design` & aturan QA wajib pada Quick Task), serta aturan CSS global `cursor: pointer` untuk seluruh `<button>`, `[data-onclick]`, `<select>`, `checkbox`, `radio`, dan `summary` di `css/styles.css`. |
| `1832e7d` | **Design System SSOT (`docs/DESIGN.md`) & Revamp UI 13 Modal:** Pembuatan `docs/DESIGN.md` (Obsidian FinTech Surface: `#0C1117` canvas, `#141C24` surface, hairline border, Emerald `#10B981`, aturan `tabular-nums` vs `font-mono`, dan Pre-compiled Tailwind Guard), penambahan komponen semantik `.modal-*` di `css/styles.css`, serta perombakan seluruh 13 modal di `index.html`, input `#bulk-price-list` di `js/ui/portfolio.js`, dan state tombol tab aktif di `js/app.js`. |
| `bb67908` | **Tahap 1 Skill Routing Update (`graphify` + `reverse-engineer-anything`):** Perluasan cakupan `graphify` untuk pemetaan *external knowledge corpus* (URL/PDF/screenshot/riset) serta pendaftaran skill global `reverse-engineer-anything` (`morluto/rea`) khusus dekompilasi binary/APK/WASM & forensik bundle eksternal tertutup di `AGENTS.md`. |
| `775d21c` | **Update Model Tier `Argon` → `Helium` & Fix Double-Counting Dividen All-Time:** Penggantian seluruh referensi model `Argon` → `Helium` di `AGENTS.md`, perbaikan bug *double-counting* dividen di `computeAllTimeMetrics()` (`js/nav-engine.js`), perjelas label `All-Time Capital Gain (Exc. Dividen)` (`index.html`), dan regression test anti-double-count di `tests/core.test.js` (**14/14 ALL PASS** via `/browser`). |
| `ac6c498` | **Hardening Anti-Data-Loss, True Offline PWA & Market Sync Guard:** `loadInitialState()` di `js/storage.js` kini mengutamakan data `localStorage` (tidak lagi menimpa saat `TEMPLATE_REV` berubah), Firebase dipindah ke lazy dynamic `import()` (0 request ke `www.gstatic.com` saat mode lokal), `handleYearRollover()` mengarsipkan mutasi ke `mutationsHistoryByYear[oldYear]` (`js/state.js` + `js/ui/analytics.js`), fallback proxy `js/market.js` dilengkapi `isPlausiblePrice()` (±40%) & `finally { clearTimeout }`, dan regression test Seam 7 di `tests/core.test.js` (**16/16 ALL PASS**, 0 console error di `/browser`). |
| `beb051d` | **UI Polish Tabel Portofolio, `navHistory` Otomatis & Export CSV (UTF-8 BOM):** `whitespace-nowrap` & perapian padding tabel Portofolio (0 horizontal overflow di `1440×1080`, semua 4 tombol `Aksi` utuh), perataan divider 3 sub-KPI, pembersihan sisa `font-mono` → `font-sans tabular-nums`, perbaikan spasi `•` KPI 1 (`gap-2`), guard `syncAnnualTopUpForYear()` hanya untuk `activeYear`, perekam harian `navHistory` otomatis (`upsertDailyNavSnapshot` di `js/state.js` + `js/app.js`), `buildCSV()` UTF-8 BOM + guard formula injection (`js/storage.js`), tombol `CSV` di 4 tab (`index.html`), dan Seam 8 di `tests/core.test.js` (**19/19 ALL PASS**, download `portfolio-holdings-2026-12-26.csv` 826B terverifikasi via `/browser`). |
| `6dd3ed5` | **Jadwal Dividen Dinamis (Multi-Interim / Kuartalan) & Fix Audit `/critique`:** Modal `Atur Proyeksi Dividen` kini dinamis 1–12 baris (`+ Tambah Pembayaran` & tombol hapus `×`, scroll `max-h-72`), pure helper `mergeDividendPayouts()` (`js/state.js`, auto-merge bulan sama & sort ascending, zero ubah skema JSON), hapus asumsi diam-diam yield `6,5%` → `0` saat DPS kosong (`js/ui/dividends.js`), dedupe `monthlyEmitens[mo]` per ticker, `flex-wrap` badge jadwal, bersihkan `font-mono` di `#sched-ticker-label`, dan Seam 9 di `tests/core.test.js` (**21/21 ALL PASS**, BBCA 3× payout `Rp 366,00/lbr` / `Rp 915.000` / YOC `5,15%` terverifikasi via `/browser`). |
| `6eaeec6` | **Pengaman Tutup Buku & Viewer Arsip Mutasi (Read-Only):** Pure helper `resolveRolloverMonthIndex()` (`js/state.js`, kunci bulan Desember `11` jika eksekusi lewat tahun), ringkasan "Sebelum vs Sesudah" + tombol `Backup JSON Dulu` + checkbox konfirmasi wajib di `#modal-year-rollover` (`index.html` + `js/ui/analytics.js`), dropdown `#mut-year-select` & banner `#mut-archive-banner` mode baca arsip `mutationsHistoryByYear` di Tab Mutasi Dana (`js/ui/mutations.js`), dan Seam 10 di `tests/core.test.js` (**23/23 ALL PASS**, end-to-end Tutup Buku `2026 → 2027` & 10 mutasi arsip read-only terverifikasi via `/browser`). |
| `22dce37` | **Revamp Minimalist Modern (Batch 1 + Batch 2 — No-Purge-Risk):** Memuat **`Plus Jakarta Sans`** asli (`index.html` + override `css/styles.css`), menyeragamkan seluruh 29 titik Chart.js ke `CHART_FONT_FAMILY` (`js/charts.js`, `analytics.js`, `dividends.js`, `mutations.js`), mengganti tab kapsul hijau ke **tab garis bawah (*underline*)** `.tab-btn`/`.tab-btn.is-active` (`min-height: 44px`, sinkron di `js/app.js`), menenangkan ikon header kanan atas, badge `Unit Penyertaan`, toolbar, `#market-sync-badge`, angka KPI hero Tab 2–6 (`div-hero-yoc`, `div-proj-y5-monthly`, `mut-kpi-total-units`, `ana-kpi-total-topup`, `journal-kpi-winrate`), dan ticker modal (`font-sans`), menambah `prefers-reduced-motion`, serta memperbarui `docs/DESIGN.md` (**23/23 ALL PASS**, terverifikasi Desktop Dark/Light `1440×1080` & Mobile `390×844` di `/browser`, 0 console error). |
| `57d502c` | **Corporate Action Helper (Stock Split / Reverse Split):** Pure helper `computeStockSplit()` (`js/nav-engine.js`, menyesuaikan lembar, `avgPrice`, `currentPrice`, dan DPS `dividendSchedules` tanpa mengubah modal/valuasi/unit/NAV + deteksi `hasFractionalShares`), section lipat `<details>` di `#modal-edit-holding` (`index.html`), handler `updateStockSplitPreview()` & `applyStockSplit()` (`js/ui/portfolio.js`), dan Seam 11 di `tests/core.test.js` (**26/26 ALL PASS**, split `1:5` `BBNI` terverifikasi via `/browser`, 0 console error). |
| `50a1ed3` | **Buy-Only DCA Rebalancing, Privacy Mode & Filter Cepat Tabel Portofolio:** Pure helper `computeBuyOnlyDCAPlan()` (`js/nav-engine.js`), input `#rebalance-dca-budget` & ringkasan `#rebalance-dca-summary` (mode beli saja tanpa jual), flag `isPrivacyMode()`/`setPrivacyMode()` (`js/storage.js`, terpisah dari `STORAGE_KEY`) + tombol `#btn-toggle-privacy` (`index.html` + `js/app.js`), 4 filter cepat (`Semua`/`Untung`/`Rugi`/`Perlu Sync`) di header tabel Portofolio (`js/ui/portfolio.js`), dan Seam 12 di `tests/core.test.js` (**28/28 ALL PASS**, semua 3 fitur terverifikasi via `/browser`, 0 console error). |
| `3fc4029` | **Architecture Hardening, Load Speed & Domain Split (Tahap A + B):** Ekstraksi dispatcher event delegation ke `js/delegation.js` dengan explicit allowlist `ALLOWED_DELEGATED_ACTIONS` (86 handler) + cek handler hilang saat boot `findMissingDelegatedHandlers()`, pemisahan pure formatter/Privacy/CSV ke `js/format.js` (dari `js/storage.js`) dan pemisahan 6 modal Portofolio ke `js/ui/portfolio-modals.js` (dari `js/ui/portfolio.js`), penambahan `defer` pada CDN Chart.js & Lucide serta `<link rel="modulepreload">` untuk 3 modul baru di `index.html`, scoping `renderIconsIn(rootEl)` di `js/app.js`, strategi cache `sw.js` (`portfolio-nav-cache-v3`: Cache-First khusus CDN berversi pinned, Network-First untuk file lokal anti version-skew), sinkronisasi `docs/ARCHITECTURE.md` (15 modul), dan Seam 13 async contract test di `tests/core.test.js` (**31/31 ALL PASS**, seluruh 6 tab & 5 modal Portofolio terverifikasi via `/browser`, 0 console error). |
| `9466351` | **Historical NAV Curve, Cross-Tab Sync & Backup Status Clarity:** Pure helper `filterNavHistoryByRange()` (`js/state.js`), card `#nav-history-card` dengan rentang `30H`/`90H`/`1T`/`Semua` + Privacy Mode tooltip & notice `<2` titik (`index.html`, `js/ui/analytics.js`, `js/delegation.js`), listener `window.addEventListener("storage", ...)` untuk `STORAGE_KEY`, `PRIVACY_MODE_KEY`, dan tema (`js/format.js`, `js/app.js`), banner `#backup-overdue-banner` saat backup `>30` hari (`index.html`, `js/app.js`), dan Seam 14 di `tests/core.test.js` (**33/33 ALL PASS**, terverifikasi via `/browser`, 0 console error). |
| *(latest)* | **Fix `sw.js` HTML/JS Version-Skew (`v4`) & Compact `<2`-Point NAV Card:** Gunakan `{ cache: "no-cache" }` pada `fetch()` aset lokal & `install` precache, perbaiki dead branch `fonts.googleapis.com` di `sw.js`, registrasi `sw.js` dengan `{ updateViaCache: "none" }` + `reg.update()` di `js/app.js`, dan sembunyikan kotak canvas kosong saat snapshot `<2` titik di `js/ui/analytics.js` + `index.html` (**33/33 ALL PASS**, 0 console error). |

> **Dokumen Spec Terkait:** `docs/specs/2026-11-22-performance-ux-security-roadmap.md`, `docs/specs/2026-11-22-copy-polish-kas-dan-sync.md`, `docs/specs/2026-11-22-design-system-and-modal-revamp.md`, `docs/specs/2026-12-26-fix-alltime-dividend-double-count.md`, `docs/specs/2026-12-26-hardening-data-loss-and-offline.md`, `docs/specs/2026-12-26-nav-history-and-csv-export.md`, `docs/specs/2026-12-26-dynamic-dividend-schedule.md`, `docs/specs/2026-12-26-year-rollover-safeguards.md`, `docs/specs/2026-12-26-corporate-action-stock-split.md`, `docs/specs/2026-12-26-portfolio-dca-privacy-filters.md`, `docs/specs/2026-12-26-arch-hardening-and-speed.md`, `docs/specs/2026-12-26-nav-curve-and-crosstab-sync.md`

---

## 3. Batasan Teknis & Gotchas (WAJIB Dibaca AI Baru)

1. **Strict CSP — Dilarang Pakai Inline Event Handler:**
   - `index.html` kini memakai `<meta http-equiv="Content-Security-Policy">` tanpa `'unsafe-inline'` pada `script-src`.
   - Semua tombol/input/form baru di HTML maupun template literal JS **WAJIB** memakai atribut `data-onclick="..."`, `data-onchange="..."`, `data-oninput="..."`, atau `data-onsubmit="..."` yang otomatis ditangani `setupDelegatedEvents()` di `js/app.js`. Jangan pernah menulis `onclick="..."` secara langsung!
2. **Pre-compiled Static Tailwind CSS (`./css/tailwind.min.css`):**
   - CDN runtime `cdn.tailwindcss.com` sudah dihapus untuk menghilangkan layout flash.
   - Jika fitur baru menambahkan utility class Tailwind yang **belum ada** di `./css/tailwind.min.css`, tambahkan aturan CSS-nya ke `./css/styles.css` atau regenerasi `./css/tailwind.min.css`.
3. **Invarian Data & Keamanan:**
   - Skema `localStorage` (`portfolio_nav_tracker_favo_v1`) dan JSON Export/Import (baik plaintext maupun terenkripsi AES-GCM) wajib tetap backward-compatible.
   - Semua input user wajib di-sanitasi (`escapeHTML`) sebelum dirender; angka finansial wajib `tabular-nums` dan format `id-ID`.
4. **Lingkungan Windows & PowerShell:**
   - Jika membaca/menulis file via PowerShell 5.1, selalu pakai `[System.Text.UTF8Encoding]::new($false)` agar karakter UTF-8 (`—`, `•`, `↕`, `Rp`) tidak korup menjadi Windows-1252.
   - Uji runtime & unit test melalui server HTTP statis (ES Modules diblokir di `file://`), lalu verifikasi lewat Browser Subagent (`/browser`) pada `index.html` dan `tests/test-runner.html`.

---

## 4. Backlog Berikutnya (Next Up — Prioritas 4: Fitur Baru)

Seluruh item Prioritas 1–4 awal (Stock Split/Reverse Split, Export CSV, Historical NAV Curve, Cross-Tab Sync & Backup Banner) sudah selesai dan terverifikasi. Ide backlog berikutnya untuk fase PM (`/brainstorming`):
1. **Aksi 1-Klik:** Tombol Beli/Jual langsung dari rekomendasi Rebalancing/DCA (pre-fill modal) & 1-klik Reinvestasi Dividen ke Kas RDN.
2. **Overlay Benchmark Harian:** Garis pembanding IHSG/LQ45 terindeks 100 di Kurva Historis NAV (setelah data harian terkumpul beberapa bulan).
3. **Analitik Risiko & Target:** Metrik *max drawdown*, volatilitas bulanan, atau *goal tracker* nilai portofolio / dividen pasif.

---

## 5. Suggested Skills untuk Sesi Berikutnya

- **Fase PM / Perencanaan Fitur Baru:** `brainstorming`, `ponytail`
- **Fase Implementasi (Dev):** `tdd` (wajib untuk logika Corporate Action / NAV), `ponytail`, `caveman`
- **Fase Verifikasi (QA & Security):** `code-review-and-quality`, `security-review`, `web-design-guidelines`, `/browser`
- **Transfer Sesi Mendadak:** `/handoff` (terpasang di `C:\Users\AXIOO\.gemini\config\skills\handoff\SKILL.md`)
