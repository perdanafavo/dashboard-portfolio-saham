# DESIGN.md — Sistem Desain & Kontrak Komponen UI (No-Purge-Risk Minimalist)

Dokumen *Single Source of Truth* (SSOT) untuk arah visual, token warna (Dark & Light mode), tipografi finansial, komponen CSS semantik di `./css/styles.css`, serta aturan **Pre-compiled Static Tailwind Guard**. Wajib dibaca oleh UI/UX Designer, Frontend Developer, dan QA sebelum mengubah `index.html`, `./css/styles.css`, atau renderer DOM di `./js/ui/*.js`.

---

## 1. Arah Estetika: Quiet Minimalist Dark-First Ledger

- **Dial (`antislop`):** `ENERGY 1 / RHYTHM 2 / MOTION 1` — tenang, jelas, dan fokus pada angka finansial tanpa efek dekoratif berlebihan.
- **Prinsip Utama:**
  1. **Flat Hairline Surfaces:** Permukaan datar (`#141C24` di Dark, `#FFFFFF` di Light) dengan garis *hairline* tipis (`rgba(238, 242, 246, 0.08)` di Dark, `#E2E8F0` di Light).
  2. **Warna Berfungsi Sebagai Sinyal, Bukan Dekorasi:**
     - **Monochrome High-Contrast CTA (`.btn-primary`, `.modal-btn-primary`):** Tombol aksi primer lintas 6 tab & 13 modal memakai putih `#EEF2F6` (teks `#0C1117`) di Dark Mode dan `#0F172A` (teks putih) di Light Mode agar terpisah tegas dari warna sinyal finansial.
     - **Emerald (`#10B981`):** Khusus sinyal pertumbuhan NAV/TWR, status profit, dan indikator tab aktif (garis bawah).
     - **Rose (`#F43F5E` / `#E11D48`):** Aksi jual, aksi destruktif (Hapus/Reset), error, dan status rugi.
     - **Netral Slate/Muted:** Header ringkas (3 kontrol kanan: dropdown `<details>` `Data`, Privacy, Theme), tombol toolbar sekunder, segmented controls (`.seg-group`/`.seg-btn`), dan `.row-actions` (selalu `opacity: 1` agar tombol aksi jelas aktif, tidak tampak *disabled*).
  3. **Tab Garis Bawah (*Underline*) & Tap Target Mobile:** Navigasi 6 tab memakai class semantik `.tab-btn` / `.tab-btn.is-active` (`min-height: 44px` di mobile, tanpa kapsul hijau penuh).
  4. **Istilah Saham Familiar:** Pertahankan istilah bursa yang sudah umum di aplikasi sekuritas Indonesia (`Avg. Price`, `Valuation`, `TWR`, `Unrealized P/L`).

---

## 2. Token Warna Inti (`:root` di `./css/styles.css`)

| Token / Peran | Dark Mode (Default) | Light Mode | Penggunaan Utama |
| :--- | :--- | :--- | :--- |
| **Canvas (Latar Utama & Input)** | `#0C1117` (`--bg-canvas`) | `#F8FAFC` (`slate-50`) | Background `<body>`, field input form, dan kotak preview kalkulasi di dalam modal |
| **Surface (Kartu & Modal Shell)** | `#141C24` (`--bg-surface`) | `#FFFFFF` (`white`) | Panel kartu dashboard, tabel, header, dan kontainer utama modal (`.modal-shell`) |
| **Hairline Border** | `rgba(238, 242, 246, 0.08)` (`--border-hairline`) | `rgba(226, 232, 240, 0.85)` (`slate-200/80`) | Garis batas kartu, pemisah kolom metrik, header modal, dan border input |
| **Text Primary** | `#EEF2F6` (`--text-primary`) | `#0F172A` (`slate-900`) | Judul, nominal Rupiah utama, nilai NAV/Unit |
| **Text Muted** | `#8E9BA8` (`--text-muted`) | `#64748B` (`slate-500`) | Label metrik, subjudul modal, keterangan bantu |
| **Accent Primary** | `#10B981` (`--accent-primary`) | `#10B981` (`emerald-500/600`) | Tombol CTA utama, focus ring input (`focus:ring-[#10B981]`), indikator aktif |

---

## 3. Aturan Tipografi & Format Angka

1. **Font Sans (`Plus Jakarta Sans`):** Font default seluruh antarmuka.
2. **Wajib `tabular-nums` (`font-variant-numeric: tabular-nums`) untuk Seluruh Angka Finansial:**
   - Semua nominal Rupiah (`Rp`), Harga Unit (`NAV/Unit` 4 desimal), Jumlah Unit Penyertaan, Lembar, Lot, Persentase (`%`), Fee, dan Tanggal **wajib** memakai `font-sans tabular-nums` (atau class `.modal-input` / `.tabular-nums`).
   - **Jangan** gunakan `font-mono` untuk angka Rupiah atau input nominal di tabel maupun di dalam modal.
3. **Penggunaan `font-mono` (`JetBrains Mono`) Dibatasi Khusus Untuk:**
   - Badge shortcut keyboard (`<kbd>1</kbd>`..`<kbd>6</kbd>`, `/`, `R`).
   - ID Teknis / Storage Key (`portfolio_nav_tracker_favo_v1`) dan textarea payload JSON mentah.
4. **Grafik Chart.js Wajib Memakai `CHART_FONT_FAMILY` (`js/charts.js`):**
   - Seluruh label sumbu, legend, dan tooltip grafik wajib mengimpor `CHART_FONT_FAMILY` (`'Plus Jakarta Sans', system-ui, sans-serif`) agar seragam dengan tabel dan modal.

---

## 4. Kontrak Komponen Modal Semantik (`./css/styles.css`)

Seluruh 13 modal dialog (`#modal-buy`, `#modal-sell`, `#modal-dividend`, `#modal-dividend-schedule`, `#modal-bulk-price`, `#modal-cash`, `#modal-edit-holding`, `#modal-manual-journal`, `#modal-cloud`, `#modal-confirm`, `#modal-year-rollover`, `#modal-baseline`, `#modal-import`) wajib menggunakan sistem class semantik berikut agar konsisten di Dark & Light mode dan bebas dari risiko *Tailwind purge*:

| Class Semantik | Peran & Spesifikasi Visual |
| :--- | :--- |
| `.modal-backdrop` | Latar overlay modal (`rgba(2, 6, 23, 0.75)` + `backdrop-blur-sm`; menggantikan `bg-slate-950/75` yang tidak terkompilasi) |
| `.modal-shell` | Kontainer kartu modal (`rounded-xl`, Light `#FFFFFF` / Dark `#141C24`, hairline border, shadow halus) |
| `.modal-header` | Header modal (`px-5 py-4`, flex justify-between, hairline border-bottom) |
| `.modal-title` | Judul modal (`text-base font-bold`, Light `#0F172A` / Dark `#EEF2F6`) |
| `.modal-subtitle` | Subjudul penjelasan di bawah judul (`text-[11px]`, Light `#64748B` / Dark `#8E9BA8`) |
| `.modal-close-btn` | Tombol ikon `X` penutup modal (`p-1.5 rounded-lg`, warna muted dengan hover halus) |
| `.modal-label` | Label field form (`block text-xs font-semibold mb-1`, Light `#334155` / Dark `#8E9BA8`) |
| `.modal-input` | Input teks/angka/tanggal di modal (`w-full px-3 py-2 rounded-lg text-sm font-sans tabular-nums`, Light `#F8FAFC` / Dark `#0C1117`, hairline border, focus ring `#10B981`). Tambahkan `font-mono uppercase` hanya untuk input kode ticker |
| `.modal-select` | Dropdown `<select>` di modal (visual identik dengan `.modal-input`, `text-xs font-semibold`) |
| `.modal-preview-box` | Kotak ringkasan kalkulasi / *Live Trade Confirmation* (`p-3.5 rounded-xl text-xs font-sans tabular-nums`, Light `#F8FAFC` / Dark `#0C1117`, hairline border) |
| `.modal-subbox` | Sub-kotak rincian komponen fee di dalam `.modal-preview-box` (Light `#FFFFFF` / Dark `#141C24`, hairline border) |
| `.btn-primary` / `.modal-btn-primary` | Tombol aksi primer Monochrome High-Contrast (Dark: `#EEF2F6` teks `#0C1117`, Light: `#0F172A` teks `#FFFFFF`) |
| `.modal-btn-danger` | Tombol aksi jual / konfirmasi hapus (`px-4 py-2 rounded-lg text-xs font-bold`, `#e11d48` dengan hover `#be123c` kontras ≥6,1:1) |
| `.modal-btn-secondary` | Tombol Batal / Tutup (`px-4 py-2 rounded-lg text-xs font-semibold`, Light `#F1F5F9` / Dark `rgba(255,255,255,0.04)`, hairline border) |
| `.sticky-col-first` | Kolom pertama tabel lebar sticky pada `<1024px` (Mobile/Tablet) agar identitas emiten/tanggal tetap terlihat saat scroll horizontal |
| `.dot-sep`, `.kbd-hint`, `.touch-target-sm` | Separator netral Dark/Light, hint `<kbd>` kontras ≥5,8:1, dan target sentuh mobile `min-height: 40px` |

---

## 5. Aturan Pre-compiled Static Tailwind Guard & Strict CSP

1. **Jangan Mengandalkan Arbitrary Class Tailwind Baru Tanpa Cek:**
   Karena aplikasi menggunakan file statis `./css/tailwind.min.css` (tanpa runtime CDN), setiap penambahan komponen UI baru atau perubahan warna/layout **wajib**:
   - Memakai class semantik di `./css/styles.css` (seperti `.modal-*`), **ATAU**
   - Memakai utility class yang sudah terbukti ada di `./css/tailwind.min.css` (seperti `dark:bg-[#141C24]`, `dark:bg-[#0C1117]`, `dark:border-white/[0.08]`, `dark:text-[#EEF2F6]`, `dark:text-[#8E9BA8]`, `bg-[#10B981]`).
2. **Kursor Interaktif Global:**
   Seluruh elemen interaktif (`button`, `[role="button"]`, `[data-onclick]`, `select`, `input[type="checkbox"]`, `input[type="date"]`) otomatis mendapat `cursor: pointer` dari `./css/styles.css`.
3. **Strict CSP Compliance:**
   Dilarang menulis inline `style="..."` atau inline event handler (`onclick="..."`). Gunakan class CSS dan atribut delegasi `data-onclick`, `data-oninput`, `data-onchange`, `data-onsubmit`.
