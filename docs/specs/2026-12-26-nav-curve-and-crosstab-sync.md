# Spec: Historical NAV Curve Chart, Cross-Tab Sync & Backup Status Clarity

- **Date:** 2026-12-26
- **Status:** Implemented & Verified (`33/33 ALL PASS`, `0` console error)
- **Approach:** Opsi A (minimal diff, zero schema change, pure helper tested)

## Goals
1. **Historical NAV Curve Chart (`Tab Grafik & Historis`):**
   - Pure helper `filterNavHistoryByRange(navHistory, rangeKey, refDateStr)` in `js/state.js` supporting `30D`, `90D`, `1Y`, `ALL`.
   - New card `#nav-history-card` above the monthly YTD chart in `index.html` with range toggle buttons (`30H`, `90H`, `1T`, `Semua`), `<canvas id="chart-nav-history">`, summary badge (latest NAV & period change `%`), and clear `<2` point notice (`#nav-history-empty-note`).
   - Privacy Mode hides valuation Rupiah inside chart tooltip (keeps NAV/unit & `%`).
   - Register `setNavHistoryRange` in `js/delegation.js`.
2. **Cross-Tab `storage` Sync (`js/app.js`):**
   - Export `PRIVACY_MODE_KEY` from `js/format.js` and `STORAGE_KEY` from `js/state.js` (already exported).
   - Listen to `window.addEventListener("storage", ...)` for `STORAGE_KEY`, `PRIVACY_MODE_KEY`, and `portfolio_nav_theme` so multi-tab sessions stay synchronized without stale overwrites.
3. **Backup Status Clarity (`index.html`, `js/app.js`):**
   - Subtle 1-line `#backup-overdue-banner` at the top of `<main>` shown **only when `getBackupReminderStatus().isDue`** (`>30` days or never backed up), with a direct **Backup JSON** button (`exportJSON()`).

## Non-Goals
- Daily IHSG/LQ45 indexed overlay on NAV curve (deferred until enough multi-month daily points exist).
- Complex manual conflict-resolution dialog between browser tabs.
