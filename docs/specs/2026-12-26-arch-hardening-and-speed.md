# Spec: Architecture Hardening, Load Speed & Domain Split (Tahap A + B)

- **Date:** 2026-12-26
- **Status:** Implemented & Verified — Tahap A & Tahap B (`31/31 ALL PASS`, `0` console error)
- **Scope:** Low-risk hardening and speed improvements without introducing a build step or breaking GitHub Pages/Vercel static deployment.

## Goals
1. **Allowlisted Event Delegation (`js/delegation.js`):**
   - Extract `parseDelegatedArgs()` and `executeDelegatedExpression()` from `js/app.js` into a pure ES module `js/delegation.js`.
   - Enforce an explicit `ALLOWED_DELEGATED_ACTIONS` allowlist (86 actions) so `data-on*` can never invoke arbitrary `window` globals (`alert`, `eval`, `fetch`, `open`, etc.).
   - Emit `console.warn` for blocked or missing handlers instead of silent no-ops, plus a boot-time check in `initApp()`.
2. **Non-Blocking `<head>` & Scoped Icon Rendering (`index.html`, `js/app.js`):**
   - Add `defer` to `chart.js@4.4.4` and `lucide@0.460.0` `<script>` tags (maintaining execution order before `<script type="module" src="./js/app.js">`).
   - Add `<link rel="modulepreload" href="./js/delegation.js" />`.
   - Scope `renderIconsIn(rootEl)` to avoid redundant full-document icon rescans where supported, with safe fallback.
3. **Safe Cache-First for Version-Pinned CDNs (`sw.js`):**
   - Bump `CACHE_NAME` to `portfolio-nav-cache-v3` and add `./js/delegation.js` to `CORE_ASSETS`.
   - Serve immutable version-pinned CDN assets (`cdn.jsdelivr.net`, `fonts.gstatic.com`, `fonts.googleapis.com`) **Cache-First** (populating cache on miss).
   - Keep **Network-First** for local same-origin files (`./index.html`, `./js/*`, `./css/*`) to prevent HTML/JS version skew on zero-build deploys.
4. **Automated Security & Contract Tests (`tests/core.test.js`):**
   - Support async tests in `tests/core.test.js`.
   - Add Seam 13 verifying: (a) arbitrary globals are blocked, (b) allowlisted calls parse args properly, (c) every `data-on*` handler in `index.html` and `js/**/*.js` is in `ALLOWED_DELEGATED_ACTIONS`.

## Tahap B — Domain Modularization (Completed)
5. **Pure Formatting & CSV Module (`js/format.js`):**
   - Split formatting (`formatNum`, `formatIDR`, `formatSignedIDR`, `formatCompactIDR`, `formatPct`), Privacy Mode (`isPrivacyMode`, `setPrivacyMode`), `id-ID` live input parser/masker, `colorClass`, `escapeHTML`, and `buildCSV` out of `js/storage.js` into zero-dependency `js/format.js`.
   - Keep `js/storage.js` dedicated to WIB timezone/freshness, `localStorage`, Backup Reminder, AES-GCM crypto, and lazy Firebase sync.
6. **Portfolio Modals Split (`js/ui/portfolio-modals.js`):**
   - Extract Buy, Sell, Edit Holding, Stock Split, Delete Holding, Inline/Bulk Price, Cash, and Baseline modal handlers from `js/ui/portfolio.js` into `js/ui/portfolio-modals.js` via `registerPortfolioModals(ctx, { renderPortfolioTab })`.
7. **Static Assets & Contract Sync:**
   - Register `./js/format.js` and `./js/ui/portfolio-modals.js` in `<link rel="modulepreload">` (`index.html`), `CORE_ASSETS` (`sw.js`), and Seam 13 contract scan (`tests/core.test.js`).

## Out of Scope (Rejected)
- Splitting `index.html` into runtime HTML fragments (adds network waterfall & PWA complexity).
- Rewriting 39 `innerHTML` calls to manual `createElement` DOM diffing.
- Stale-while-revalidate on unhashed local `./js/*` files (risk of HTML/JS version skew).
