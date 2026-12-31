# ARCHITECTURE.md — Peta Kode & Blueprint Modularisasi

Dokumen referensi *on-demand* untuk Developer, UI/UX Designer, dan QA sebelum mengedit `index.html` atau modul `./js/*`. Seluruh modularisasi Tahap 1, 2, 3A, 3B, serta Architecture Hardening & Domain Split (Tahap A + B) telah **selesai** — `index.html` kini murni shell HTML (~2.594 baris) dan seluruh logika JS berada di `./js/*.js` (15 modul ES6).

---

## 1. Peta Lokasi `index.html` (~2.594 Baris — Pure HTML Shell)

### A. Head, Styling & Navigasi
| Bagian | Rentang Baris | Isi Utama |
| :--- | :---: | :--- |
| Head & CDN Libraries | `1–55` | Strict CSP `<meta>`, PWA `manifest.json`, Pre-compiled `./css/tailwind.min.css`, Chart.js v4.4.4 (`defer` + SRI), Lucide Icons v0.460.0 (`defer` + SRI), `<link rel="modulepreload">` |
| Header & Tab Navigation | `56–240` | Navbar, tombol Privacy Mode, tema Dark/Light, tombol 6 tab underline (`#tab-btn-*`) |

### B. Konten 6 Tab, Modals & Entry Point
| Bagian | Rentang Baris | Elemen Utama |
| :--- | :---: | :--- |
| Tab 1: Portfolio & Kinerja | `242–613` | `#tab-panel-portfolio` — ringkasan NAV, unit penyertaan, filter cepat, tabel holdings, alokasi, Buy-Only DCA rebalancing |
| Tab 2: Dividen & Proyeksi | `614–884` | `#tab-panel-dividends` — jadwal dividen dinamis (1–12 pembayaran), proyeksi tahunan, realisasi dividen |
| Tab 3: Mutasi Dana | `885–1111` | `#tab-panel-mutations` — top up & withdraw unitization, viewer arsip mutasi read-only |
| Tab 4: Grafik & Historis | `1112–1458` | `#tab-panel-analytics` — performa bulanan/tahunan, benchmark IHSG/LQ45, Rollback Banner, **Buku Tutup Tahun**, filter tahun kurva NAV, tutup buku tahunan |
| Tab 5: Jurnal TP / CL | `1459–1560` | `#tab-panel-journal` — catatan realized profit/loss + filter tahun `#journal-year-select` |
| Tab 6: Kalkulator Average | `1561–1690` | `#tab-panel-calculator` — simulasi average down/up & chart target |
| Modals & Toast Container | `1691–2588` | 13 modal (`role="dialog" aria-modal="true" aria-labelledby="..."`, focus trap & restore focus) & `#toast-container` (`aria-live="polite"`) |
| ES Module Entry Point | `2592` | `<script type="module" src="./js/app.js"></script>` |

### C. Peta Modul JavaScript (`./js/**`, 15 Modul ES6 Aktif)
| Modul | Peran Utama | Tahap |
| :--- | :--- | :---: |
| `./js/nav-engine.js` | Pure functions: `computeMetrics`, `calculateIPOTBuyFee`, `calculateIPOTSellFee`, `computeAllTimeMetrics`, `computeRebalancePlan`, `computeBuyOnlyDCAPlan`, `computeStockSplit` | Tahap 1+ |
| `./js/state.js` | Konstanta (`STORAGE_KEY`, `MONTH_*`, preset dividen/sektor), template awal, normalizer (`closingBooksByYear`, `lastRolloverUndo`, `topUp: 0`), `mergeDividendPayouts`, `resolveRolloverMonthIndex`, `resolveEffectiveMonthIndexForSync`, `buildClosingBookSnapshot`, `applyYearRolloverState`, `rollbackYearRolloverState`, `upsertDailyNavSnapshot`, `filterNavHistoryByRange`, `ensureYearStructureForState` | Tahap 2+ |
| `./js/format.js` | Pure formatting (`formatNum`, `formatIDR`, `formatSignedIDR`, `formatCompactIDR`, `formatPct`), Privacy Mode, live `id-ID` input parser/masker, `colorClass`, `escapeHTML`, `buildCSV` | Hardening B |
| `./js/storage.js` | Timezone WIB & freshness, `localStorage` load/save, Backup Reminder, AES-GCM crypto & lazy `createCloudSyncController` | Tahap 2+ |
| `./js/market.js` | Fetcher live harga saham BEI, IHSG & LQ45 (`fetchMarketQuotes`) + `isPlausiblePrice` guard | Tahap 2+ |
| `./js/charts.js` | Helper warna & font tema chart (`CHART_FONT_FAMILY`), `destroyChart`, `upsertChart`, `renderAllocationChart`, `renderBenchmarkBars` | Tahap 3A+ |
| `./js/delegation.js` | Allowlisted CSP-safe event delegation dispatcher (`ALLOWED_DELEGATED_ACTIONS`, `parseDelegatedArgs`, `executeDelegatedExpression`, `extractDelegatedActionNames`, `findMissingDelegatedHandlers`) | Hardening A |
| `./js/ui/journal.js` | Tab 5: CRUD & renderer Jurnal Realized P/L | Tahap 3A |
| `./js/ui/calculator.js` | Tab 6: Simulasi Average Down/Up & chart proyeksi | Tahap 3A |
| `./js/ui/mutations.js` | Tab 3: Top Up / Withdraw Unit Penyertaan, arsip mutasi read-only & chart arus kas | Tahap 3A+ |
| `./js/ui/analytics.js` | Tab 4: Benchmark IHSG/LQ45, tabel bulanan/tahunan, rollover tahun & 3 chart | Tahap 3B+ |
| `./js/ui/dividends.js` | Tab 2: Kalender 12 bulan, jadwal DPS dinamis, simulasi DRIP 10Y, realisasi & 4 chart | Tahap 3B+ |
| `./js/ui/portfolio.js` | Tab 1: Renderer KPI, tabel holdings, filter cepat, sort, alokasi & Buy-Only DCA rebalancing | Tahap 3B+ |
| `./js/ui/portfolio-modals.js` | Tab 1 Modals & CRUD: Buy, Sell, Edit Holding, Stock Split, Bulk/Inline Price, Cash & Baseline NAV | Hardening B |
| `./js/app.js` | Master orchestrator: state runtime, `appContext`, Market Auto-Sync scheduler, navigasi tab, Privacy Mode, theme, Export/Import JSON & CSV, `window.renderAll` & `initApp()` | Tahap 3B+ |

---

## 2. Blueprint Modularisasi Bertahap (Native ES Modules)

Saat memecah `index.html`, gunakan **native ES Modules** tanpa bundler agar tetap 100% statis untuk **GitHub Pages & Vercel**. Semua import wajib menggunakan **relative path (`./...`)**.

```text
dashboard-portfolio-saham/
├── index.html               # Shell HTML + Strict CSP + <script type="module" src="./js/app.js">
├── manifest.json            # PWA Web App Manifest (relative paths)
├── sw.js                    # PWA Service Worker (portfolio-nav-cache-v5: Network-First lokal + Cache-First CDN)
├── AGENTS.md                # Aturan operasional multi-agent
├── assets/
│   └── icon.svg             # Ikon aplikasi PWA
├── css/
│   ├── tailwind.min.css     # Pre-compiled static Tailwind CSS (tanpa runtime CDN)
│   └── styles.css           # Custom styling & utility tambahan
├── js/
│   ├── state.js             # Constants, STORAGE_KEY, state, presets & allowlisted normalizer
│   ├── nav-engine.js        # Pure functions: computeMetrics, NAV, IPOT fees, DCA, Stock Split
│   ├── format.js            # Pure id-ID formatters, Privacy Mode, input masker, escapeHTML, CSV
│   ├── storage.js           # WIB timezone, localStorage, Firebase sync, Backup Reminder, AES-GCM Crypto
│   ├── market.js            # TradingView/Yahoo/Google/Stooq sync + timeout & ticker sanitizer
│   ├── charts.js            # Chart.js helpers, upsertChart() reuse & chart renderers
│   ├── delegation.js        # Allowlisted CSP-safe event delegation dispatcher & contract verifier
│   ├── ui/
│   │   ├── portfolio.js        # Tab 1 renderer, filter/sort, Buying Power & Buy-Only DCA rebalancing
│   │   ├── portfolio-modals.js # Tab 1 modals & CRUD (Buy, Sell, Edit, Split, Price, Cash, Baseline)
│   │   ├── dividends.js     # Tab 2 actions & renderer
│   │   ├── mutations.js     # Tab 3 actions & renderer
│   │   ├── analytics.js     # Tab 4 actions & renderer
│   │   ├── journal.js       # Tab 5 actions & renderer
│   │   └── calculator.js    # Tab 6 actions & renderer
│   └── app.js               # Master orchestrator, Event Delegation (CSP-safe), Keyboard Shortcuts, initApp
├── tests/
│   ├── test-runner.html     # Browser unit test runner
│   └── core.test.js         # 48 unit & contract tests (Seam 1–21: NAV, fees, id-ID, XSS, CSV, split, DCA, delegation allowlist, rollover/rollback, CSS guard & modal ARIA)
├── api/                     # (Opsional — khusus Vercel Serverless Functions)
│   └── market.js            # Proxy harga saham IDX/IHSG dengan env vars aman
└── docs/
    ├── ARCHITECTURE.md      # Dokumen peta arsitektur ini
    ├── DESIGN.md            # Single Source of Truth sistem desain (Obsidian FinTech Surface & .modal-*)
    ├── HANDOFF.md           # Living Handoff Document untuk transfer sesi/akun/AI
    └── specs/               # Design doc, spec & tiket dari fase PM
```

### Urutan Migrasi yang Aman (Low-Risk)
1. **Tahap 1 — Pure Logic & Styles:** Pindahkan `css/styles.css` dan `js/nav-engine.js` (fungsi murni tanpa dependensi DOM) → paling aman dan langsung bisa diuji terpisah.
2. **Tahap 2 — Data & Network:** Pindahkan `js/state.js`, `js/storage.js`, dan `js/market.js`.
3. **Tahap 3 — Charts & UI per Tab:** Pindahkan `js/charts.js` lalu pecah renderer/aksi per tab ke `js/ui/*.js`. Setelah tahap ini, `/teamwork` dapat menjalankan beberapa Developer secara paralel pada file tab berbeda tanpa konflik.

---

## 3. Catatan Penting Deploy Ganda (GitHub Pages & Vercel)

1. **Relative Path Wajib:** Gunakan `./css/styles.css` dan `./js/app.js` (JANGAN `/css/...` atau `/js/...`) agar tidak 404 di subpath GitHub Pages (`/dashboard-portfolio-saham/`) maupun root Vercel (`/`).
2. **Pengujian Lokal ES Modules (`CORS`):** Browser memblokir `<script type="module">` jika dibuka langsung lewat protokol `file://`. Setelah mulai memecah ke `./js/*.js`, uji lokal lewat server HTTP statis (atau preview deployment Vercel/GitHub Pages).
3. **Pola Fallback Vercel `/api/market.js`:** Jika kelak membuat proxy serverless di Vercel, panggil `./api/market` terlebih dahulu dengan `try/catch`; jika gagal/404 (di GitHub Pages), otomatis *fallback* ke fetcher client-side yang sudah ada.
