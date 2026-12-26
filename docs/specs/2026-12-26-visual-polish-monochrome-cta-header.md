# Spec: Polish Visual Terpadu (Monochrome CTA, Header `<details>` Menu & Anti-Slop Cleanup)

**Tanggal:** 2026-12-26
**Status:** Implemented & Verified (41/41 ALL PASS, 0 console errors)

## Ruang Lingkup (1 Batch Terpadu — 0 Modal Baru, 0 Perubahan ID DOM)
1. **Header Ringkas (`index.html`, `css/styles.css`):**
   - Kiri: hapus badge dekoratif `Unit Penyertaan` & subjudul `Time-Weighted Return (TWR) • Manajemen Aset Saham`.
   - Kanan: konsolidasi `Local Auto-Save` (Cloud Sync), `Export JSON`, `Backup & Import`, dan `Reset` ke 1 dropdown `<details>` ringan `Data` (dengan `#backup-reminder-dot` & `#cloud-status-dot` tetap terlihat di tombol trigger; 0 modal baru, 0 JS baru). Sisakan hanya 3 kontrol kanan: `Data`, `Privacy`, `Theme`.
2. **Pemisahan Warna Sinyal vs Aksi (`.btn-primary` & `.modal-btn-primary` di `css/styles.css`):**
   - Emerald (`#10B981`) & Rose (`#F43F5E`) murni untuk sinyal profit/rugi & indikator aktif.
   - Tombol CTA primer lintas 6 tab + 13 modal menggunakan **Monochrome High-Contrast** (Dark: `#EEF2F6` teks `#0C1117`; Light: `#0F172A` teks `#FFFFFF`).
3. **Hapus Sisa AI-Slop (`index.html`):**
   - Hapus seluruh `bg-gradient-to-br` dekoratif pada hero strip lintas tab.
   - Ganti label ALL-CAPS eyebrow di Tab 4 menjadi *sentence case* yang tenang.
4. **Progressive Disclosure Aman pada Tombol Aksi Tabel (`css/styles.css`, `js/ui/portfolio.js`):**
   - Tambah class `.row-actions`: di perangkat `@media (hover: hover)` idle `opacity: 0.48`, naik ke `1` pada `tr:hover` & `tr:focus-within`; di perangkat sentuh tetap `opacity: 1`.
5. **Update SSOT:** Perbarui `docs/DESIGN.md` & `docs/HANDOFF.md`.
