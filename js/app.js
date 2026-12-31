import { computeMetrics as computeMetricsEngine } from "./nav-engine.js";
import { executeDelegatedExpression, findMissingDelegatedHandlers } from "./delegation.js";
import {
  STORAGE_KEY,
  getInitialTemplateData,
  mergeWithDefaults,
  ensureYearStructureForState,
  upsertDailyNavSnapshot,
  resolveEffectiveMonthIndexForSync
} from "./state.js";
import {
  PRIVACY_MODE_KEY,
  initLiveNumberInputs,
  syncNumInputs,
  buildCSV,
  isPrivacyMode,
  setPrivacyMode
} from "./format.js";
import {
  getEmitenColorFromHoldings,
  getJakartaTimeInfo,
  getTodayISO,
  getLatestTradingDateWIB,
  loadInitialState,
  saveStateToLocalStorage,
  createCloudSyncController,
  recordBackupTimestamp,
  getBackupReminderStatus,
  encryptBackupPayload,
  decryptBackupPayload
} from "./storage.js";
import {
  formatUnixMarketDateWIB,
  formatIsoDateLabelWIB,
  fetchMarketQuotes
} from "./market.js";
import { createPortfolioUI } from "./ui/portfolio.js";
import { createDividendsUI } from "./ui/dividends.js";
import { createMutationsUI } from "./ui/mutations.js";
import { createAnalyticsUI } from "./ui/analytics.js";
import { createJournalUI } from "./ui/journal.js";
import { createCalculatorUI } from "./ui/calculator.js";

// =========================================================================
// 1. GLOBAL RUNTIME STATE & RENDER CACHE
// =========================================================================
let activeTab = "portfolio";
let isMarketSyncing = false;
const charts = {};
let state = loadInitialState();

let stateVersion = 1;
const renderedTabVersion = {};
let cachedMetricsVersion = 0;
let cachedMetricsResult = null;

function invalidateRenderCache() {
  stateVersion += 1;
}

function renderIconsIn(rootEl = null) {
  if (!window.lucide || typeof window.lucide.createIcons !== "function") return;
  const isScoped = rootEl instanceof HTMLElement;
  if (isScoped && !rootEl.querySelector("i[data-lucide]")) return;
  try {
    // Attempt scoped scan first; fall back to full scan if this Lucide build ignores `root`
    window.lucide.createIcons(isScoped ? { root: rootEl } : undefined);
    if (isScoped && rootEl.querySelector("i[data-lucide]")) {
      window.lucide.createIcons();
    }
  } catch {
    window.lucide.createIcons();
  }
}

// =========================================================================
// 2. CORE WRAPPERS & CLOUD SYNC
// =========================================================================
const computeMetrics = () => {
  if (cachedMetricsVersion === stateVersion && cachedMetricsResult) {
    return cachedMetricsResult;
  }
  cachedMetricsResult = computeMetricsEngine(state);
  cachedMetricsVersion = stateVersion;
  return cachedMetricsResult;
};
const getEmitenColor = (ticker) => getEmitenColorFromHoldings(ticker, state.holdings);
const ensureYearStructure = (year) => ensureYearStructureForState(state, year);
const saveToLocalStorage = () => {
  const ok = saveStateToLocalStorage(state);
  if (!ok) {
    showToast("Gagal menyimpan data ke browser (storage penuh atau mode privat).", "error");
  }
  return ok;
};

const cloudSync = createCloudSyncController({
  getState: () => state,
  setState: (incoming) => {
    state = incoming;
    invalidateRenderCache();
  },
  onRemoteUpdate: () => window.renderAll({ force: true }),
  onConnected: ({ userId }) => {
    const statusText = document.getElementById("cloud-status-text");
    if (statusText) statusText.textContent = "Cloud Sync Aktif";
    const modalStatus = document.getElementById("modal-cloud-status");
    if (modalStatus) modalStatus.textContent = "Cloud Sync Terhubung";
    const modalUid = document.getElementById("modal-cloud-userid");
    if (modalUid) modalUid.textContent = userId;
  }
});
const saveToCloudIfAvailable = () => cloudSync.save();
const initCloudStorage = () => cloudSync.init();

function showToast(message, type = "success") {
  const container = document.getElementById("toast-container");
  if (!container) return;
  const toast = document.createElement("div");
  const bgClass =
    type === "error"
      ? "bg-rose-600 text-white"
      : type === "warning"
      ? "bg-amber-500 text-slate-950"
      : "bg-slate-900 dark:bg-emerald-600 text-white";
  toast.className = `pointer-events-auto px-4 py-2.5 rounded-xl text-xs font-semibold shadow-lg transition-all duration-300 ${bgClass}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    setTimeout(() => toast.remove(), 300);
  }, 3200);
}

function recordDailyNavSnapshot() {
  const m = computeMetrics();
  if (!(m.currentNav > 0)) return false;
  return upsertDailyNavSnapshot(state, {
    date: getTodayISO(),
    nav: m.currentNav,
    units: m.totalUnits,
    valuation: m.totalValuation,
    ihsg: state.benchmark?.ihsgEnd,
    lq45: state.benchmark?.lq45End
  });
}

function commitStateChange(toastMsg = null) {
  invalidateRenderCache();
  recordDailyNavSnapshot();
  saveToLocalStorage();
  saveToCloudIfAvailable();
  window.renderAll({ force: false });
  if (toastMsg) showToast(toastMsg, "success");
}

// =========================================================================
// 3. MARKET AUTO-SYNC UI & SCHEDULER
// =========================================================================
function updateMarketSyncStatusUI() {
  const jkt = getJakartaTimeInfo();
  const clockEl = document.getElementById("market-wib-clock");
  if (clockEl) {
    clockEl.textContent = `${jkt.timeStr} WIB • ${jkt.isAfterMarketClose ? "Bursa Tutup" : "Bursa Buka"}`;
  }

  const toggleEl = document.getElementById("toggle-auto-market-sync");
  if (toggleEl) {
    toggleEl.checked = state.marketSync.autoSyncAfterClose !== false;
  }

  const badgeEl = document.getElementById("market-sync-badge");
  const dotEl = document.getElementById("market-sync-dot");
  const statusText = document.getElementById("market-sync-status-text");
  if (!statusText || isMarketSyncing) return;

  if (state.marketSync.lastSyncError) {
    if (badgeEl) {
      badgeEl.className = "inline-flex items-center gap-1.5 font-medium text-rose-600 dark:text-rose-400";
    }
    if (dotEl) dotEl.className = "w-1.5 h-1.5 rounded-full bg-rose-500 shrink-0";
    statusText.textContent = state.marketSync.lastSyncError;
  } else if (state.marketSync.lastSyncAt) {
    if (badgeEl) {
      badgeEl.className = "inline-flex items-center gap-1.5 font-medium text-slate-600 dark:text-[#EEF2F6]";
    }
    if (dotEl) dotEl.className = "w-1.5 h-1.5 rounded-full bg-[#10B981] shrink-0";
    const dt = new Date(state.marketSync.lastSyncAt);
    const timeFmt = new Intl.DateTimeFormat("id-ID", {
      timeZone: "Asia/Jakarta",
      day: "2-digit",
      month: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    }).format(dt);
    const cleanSource = String(state.marketSync.lastSyncSource || "")
      .replace(/\s*\([^)]*\)\s*$/, "")
      .replace(/\bTradingView IDX\b/g, "TradingView")
      .replace(/\s*•\s*(\d+\/\d+)\s*(?:live|emiten)\b/i, " ($1)")
      .trim();
    statusText.textContent = `Diperbarui ${timeFmt} WIB${cleanSource ? ` • ${cleanSource}` : ""}`;
  } else {
    if (badgeEl) {
      badgeEl.className = "inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-semibold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300";
    }
    if (dotEl) dotEl.className = "w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0";
    statusText.textContent = "Belum disinkronkan — klik Sync Harga & IHSG";
  }
}

window.toggleAutoMarketSync = function (enabled) {
  state.marketSync.autoSyncAfterClose = !!enabled;
  saveToLocalStorage();
  saveToCloudIfAvailable();
  showToast(enabled ? "Sinkron otomatis saat bursa tutup (16:15 WIB) aktif" : "Sinkron otomatis dinonaktifkan");
};

window.syncMarketData = async function ({ force = false, silent = false } = {}) {
  if (isMarketSyncing) return;
  isMarketSyncing = true;

  const btn = document.getElementById("btn-sync-market");
  const icon = document.getElementById("icon-sync-market");
  const label = document.getElementById("label-sync-market");
  const statusText = document.getElementById("market-sync-status-text");

  if (btn) btn.disabled = true;
  if (icon) icon.classList.add("animate-spin");
  if (label) label.textContent = "Menyinkronkan...";
  if (statusText) statusText.textContent = "Mengambil harga saham BEI, IHSG & LQ45...";

  let updatedStocks = 0;
  let updatedIndices = 0;
  let sourceProviderLabel = "IDX Real";
  const failedTickers = [];

  try {
    const jktNow = getJakartaTimeInfo();
    const isoNow = new Date().toISOString();
    const latestSessionWIB = getLatestTradingDateWIB();
    const latestSessionLabel = formatIsoDateLabelWIB(latestSessionWIB) || jktNow.dateStr;

    const tickers = state.holdings.map((h) => h.ticker.toUpperCase().trim());
    const referencePrices = {};
    for (const h of state.holdings) {
      const t = h.ticker.toUpperCase().trim();
      const ref = Number(h.currentPrice || h.prevClose || 0);
      if (t && ref > 0) referencePrices[t] = ref;
    }
    const refIhsg = Number(state.benchmark?.ihsgEnd || state.benchmark?.ihsgStart || 0);
    const refLq45 = Number(state.benchmark?.lq45End || state.benchmark?.lq45Start || 0);
    if (refIhsg > 0) referencePrices.__IHSG = refIhsg;
    if (refLq45 > 0) referencePrices.__LQ45 = refLq45;
    const marketSnapshot = await fetchMarketQuotes(tickers, referencePrices);
    sourceProviderLabel = marketSnapshot.sourceProviderLabel;

    for (const h of state.holdings) {
      const ticker = h.ticker.toUpperCase().trim();
      const quote = marketSnapshot.stockQuotes[ticker];
      if (quote && quote.price > 0) {
        const roundedPrice = Math.round(quote.price);
        const mktDateInfo = formatUnixMarketDateWIB(quote.lastTs);

        h.currentPrice = roundedPrice;
        if (quote.prevClose > 0) h.prevClose = Math.round(quote.prevClose);
        h.priceUpdatedAt = isoNow;
        h.priceUpdatedDateWIB = jktNow.dateStr;
        h.marketDateWIB = mktDateInfo?.dateWIB || latestSessionWIB;
        h.marketDateLabel = mktDateInfo?.labelWIB || latestSessionLabel;
        h.priceSource = "SYNC";
        h.lastSyncStatus = "LIVE";
        updatedStocks++;
      } else {
        h.lastSyncStatus = "CACHE";
        failedTickers.push(ticker);
      }
    }

    if (marketSnapshot.ihsgQuote && marketSnapshot.ihsgQuote.price > 0) {
      state.benchmark.ihsgEnd = Number(marketSnapshot.ihsgQuote.price.toFixed(2));
      updatedIndices++;
    }

    if (marketSnapshot.lq45Quote && marketSnapshot.lq45Quote.price > 0) {
      state.benchmark.lq45End = Number(marketSnapshot.lq45Quote.price.toFixed(2));
      updatedIndices++;
    }

    const totalHoldings = state.holdings.length;
    state.marketSync.lastSyncFailedTickers = failedTickers;

    if (updatedStocks > 0 || updatedIndices > 0) {
      state.marketSync.lastSyncAt = isoNow;
      state.marketSync.lastSyncDateWIB = jktNow.dateStr;
      state.marketSync.lastSyncError = null;
      const cacheNote = failedTickers.length > 0
        ? ` • Cache: ${failedTickers.slice(0, 4).join(", ")}${failedTickers.length > 4 ? "…" : ""}`
        : "";
      const shortProvider = String(sourceProviderLabel || "IDX").replace(/\bTradingView IDX\b/g, "TradingView");
      state.marketSync.lastSyncSource = `${shortProvider} (${updatedStocks}/${totalHoldings})${cacheNote}`;

      const activeYr = Number(state.meta.activeYear) || jktNow.year;
      ensureYearStructure(activeYr);
      invalidateRenderCache();
      const m = computeMetrics();
      const moIdx = resolveEffectiveMonthIndexForSync(activeYr, jktNow.year, jktNow.monthIndex);
      if (moIdx >= 0) {
        const row = state.monthlyHistoryByYear[activeYr]?.[moIdx];
        if (row) {
          row.portfolio = Number(m.ytdReturnPct.toFixed(4));
          row.ihsg = Number(m.ihsgReturnPct.toFixed(4));
          row.lq45 = Number(m.lq45ReturnPct.toFixed(4));
        }
        const ann = state.annualHistory.find((a) => Number(a.year) === activeYr);
        if (ann) {
          ann.portfolio = Number(m.ytdReturnPct.toFixed(4));
          ann.ihsg = Number(m.ihsgReturnPct.toFixed(4));
          ann.lq45 = Number(m.lq45ReturnPct.toFixed(4));
        }
      }

      recordDailyNavSnapshot();
      saveToLocalStorage();
      saveToCloudIfAvailable();
      if (!silent) {
        if (failedTickers.length === 0) {
          showToast(`Harga pasar diperbarui (${updatedStocks}/${totalHoldings} emiten live)`, "success");
        } else if (updatedStocks > 0) {
          showToast(`${updatedStocks}/${totalHoldings} emiten live • Harga terakhir (cache): ${failedTickers.join(", ")}`, "warning");
        } else {
          showToast(`Indeks diperbarui • ${failedTickers.length} emiten memakai harga terakhir (cache)`, "warning");
        }
      }
    } else {
      state.marketSync.lastSyncError = `Gagal sync live — memakai harga terakhir (${totalHoldings} emiten cache)`;
      if (!silent) {
        showToast(`Gagal memperbarui harga live • Memakai harga terakhir (${totalHoldings} emiten)`, "error");
      }
    }
  } catch (err) {
    console.error("Sync market error:", err);
    state.marketSync.lastSyncError = "Terjadi gangguan koneksi saat sinkronisasi harga";
    if (!silent) showToast("Gagal menyinkronkan harga pasar.", "error");
  } finally {
    isMarketSyncing = false;
    if (btn) btn.disabled = false;
    if (icon) icon.classList.remove("animate-spin");
    if (label) label.textContent = "Sync Harga & IHSG";
    invalidateRenderCache();
    window.renderAll({ force: false });
  }
};

function scheduleDailyMarketCloseSync() {
  setInterval(() => {
    updateMarketSyncStatusUI();
    const jkt = getJakartaTimeInfo();
    if (
      state.marketSync.autoSyncAfterClose !== false &&
      !jkt.isWeekend &&
      jkt.isAfterMarketClose &&
      state.marketSync.lastSyncDateWIB !== jkt.dateStr &&
      !isMarketSyncing
    ) {
      window.syncMarketData({ silent: true });
    }
  }, 60000);
}

// =========================================================================
// 4. TAB NAVIGATION, THEME & SHARED MODALS
// =========================================================================
window.switchTab = function (tabName) {
  activeTab = tabName;
  document.querySelectorAll(".tab-panel").forEach((el) => el.classList.add("hidden"));
  const panel = document.getElementById(`tab-panel-${tabName}`);
  if (panel) panel.classList.remove("hidden");

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    const isTarget = btn.id === `tab-btn-${tabName}`;
    btn.classList.toggle("is-active", isTarget);
    btn.setAttribute("aria-selected", isTarget ? "true" : "false");
    if (isTarget && typeof btn.scrollIntoView === "function") {
      try {
        btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
      } catch {
        btn.scrollIntoView();
      }
    }
  });

  if (renderedTabVersion[tabName] === stateVersion) {
    updateMarketSyncStatusUI();
    return;
  }

  window.renderAll({ force: false });
};

const modalTriggerFocusMap = new Map();

function getFocusableInModal(modalEl) {
  if (!modalEl) return [];
  return Array.from(
    modalEl.querySelectorAll(
      'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])'
    )
  ).filter((el) => el.offsetParent !== null || getComputedStyle(el).position === "fixed");
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  if (document.activeElement instanceof HTMLElement && !el.contains(document.activeElement)) {
    modalTriggerFocusMap.set(id, document.activeElement);
  }
  el.classList.remove("hidden");
  el.classList.add("flex");
  syncNumInputs(el);
  renderIconsIn(el);
  requestAnimationFrame(() => {
    const focusables = getFocusableInModal(el);
    const preferred = focusables.find((f) => !f.classList.contains("modal-close-btn")) || focusables[0];
    if (preferred && typeof preferred.focus === "function") {
      preferred.focus();
    }
  });
}

window.closeModal = function (id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add("hidden");
  el.classList.remove("flex");
  const prev = modalTriggerFocusMap.get(id);
  modalTriggerFocusMap.delete(id);
  if (prev && prev.isConnected && typeof prev.focus === "function") {
    prev.focus();
  }
};

function updatePrivacyButtonUI() {
  const hidden = isPrivacyMode();
  const btn = document.getElementById("btn-toggle-privacy");
  const iconOn = document.getElementById("icon-privacy-off");
  const iconOff = document.getElementById("icon-privacy-on");
  if (btn) {
    btn.setAttribute("aria-pressed", hidden ? "true" : "false");
    btn.title = hidden ? "Tampilkan nominal Rupiah" : "Sembunyikan nominal Rupiah (Privacy Mode)";
  }
  if (iconOn && iconOff) {
    iconOn.classList.toggle("hidden", !hidden);
    iconOff.classList.toggle("hidden", hidden);
  }
}

window.togglePrivacyMode = function () {
  const next = setPrivacyMode(!isPrivacyMode());
  updatePrivacyButtonUI();
  window.renderAll({ force: true });
  showToast(next ? "Privacy Mode aktif (nominal Rp disamarkan)" : "Privacy Mode nonaktif");
};

window.toggleTheme = function () {
  const isDark = document.documentElement.classList.toggle("dark");
  localStorage.setItem("portfolio_nav_theme", isDark ? "dark" : "light");
  invalidateRenderCache();
  window.renderAll({ force: false });
};

function askConfirm(title, message, onConfirm, options = {}) {
  document.getElementById("confirm-title").textContent = title;
  document.getElementById("confirm-message").textContent = message;

  const chkWrap = document.getElementById("confirm-checkbox-wrap");
  const chkInput = document.getElementById("confirm-checkbox");
  const chkLabel = document.getElementById("confirm-checkbox-label");
  if (chkWrap && chkInput && chkLabel) {
    if (options.checkboxLabel) {
      chkLabel.textContent = options.checkboxLabel;
      chkInput.checked = options.checkboxChecked !== false;
      chkWrap.classList.remove("hidden");
    } else {
      chkInput.checked = false;
      chkWrap.classList.add("hidden");
    }
  }

  const extraBtn = document.getElementById("confirm-extra-btn");
  if (extraBtn) {
    if (options.extraActionLabel && typeof options.onExtraAction === "function") {
      extraBtn.textContent = options.extraActionLabel;
      extraBtn.classList.remove("hidden");
      extraBtn.onclick = () => options.onExtraAction();
    } else {
      extraBtn.classList.add("hidden");
      extraBtn.onclick = null;
    }
  }

  const okBtn = document.getElementById("confirm-ok-btn");
  okBtn.textContent = options.confirmLabel || "Ya, Lanjutkan";
  okBtn.onclick = () => {
    const checked = Boolean(chkInput && options.checkboxLabel ? chkInput.checked : false);
    window.closeModal("modal-confirm");
    onConfirm({ checked });
  };
  openModal("modal-confirm");
}

// =========================================================================
// 5. JSON EXPORT / IMPORT (PLAIN & AES-GCM ENCRYPTED) / BACKUP REMINDER
// =========================================================================
function updateBackupReminderUI() {
  const status = getBackupReminderStatus();
  const dotEl = document.getElementById("backup-reminder-dot");
  const btnEl = document.getElementById("btn-export-json");
  const subEl = document.getElementById("backup-status-subtitle");
  const bannerEl = document.getElementById("backup-overdue-banner");
  const bannerTextEl = document.getElementById("backup-overdue-text");
  if (dotEl) {
    if (status.isDue) {
      dotEl.classList.remove("hidden");
    } else {
      dotEl.classList.add("hidden");
    }
  }
  if (bannerEl) {
    bannerEl.classList.toggle("hidden", !status.isDue);
  }
  if (bannerTextEl && status.label) {
    bannerTextEl.textContent = status.label;
  }
  if (btnEl && status.label) {
    btnEl.title = `Unduh backup data JSON (${status.label})`;
  }
  if (subEl && status.label) {
    subEl.textContent = `${status.label} • Mendukung AES-256-GCM`;
  }
}

function triggerDownloadBlob(contentStr, filename, mimeType = "application/json;charset=utf-8") {
  const blob = new Blob([contentStr], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

window.exportTableCSV = function (kind) {
  const dateTag = getTodayISO();
  const m = computeMetrics();
  let csv = "";
  let filename = `portfolio-${kind}-${dateTag}.csv`;
  if (kind === "holdings") {
    const headers = ["Ticker", "Nama", "Lembar", "Lot", "Avg Price", "Harga Terkini", "Modal", "Valuasi", "Unrealized P/L", "Bobot (%)"];
    const rows = state.holdings.map((h) => {
      const shares = Number(h.shares) || 0;
      const avg = Number(h.avgPrice) || 0;
      const cur = Number(h.currentPrice) || 0;
      const cost = shares * avg;
      const val = shares * cur;
      const weight = m.totalValuation > 0 ? (val / m.totalValuation) * 100 : 0;
      return [h.ticker, h.name || "", shares, Number((shares / 100).toFixed(2)), Number(avg.toFixed(2)), cur, Math.round(cost), Math.round(val), Math.round(val - cost), Number(weight.toFixed(2))];
    });
    rows.push(["KAS", "Saldo Kas (RDN)", "", "", "", "", Math.round(m.cashBalance), Math.round(m.cashBalance), 0, m.totalValuation > 0 ? Number(((m.cashBalance / m.totalValuation) * 100).toFixed(2)) : 0]);
    csv = buildCSV(headers, rows);
    filename = `portfolio-holdings-${dateTag}.csv`;
  } else if (kind === "dividends") {
    const divYr = document.getElementById("div-year-select")?.value || "ALL";
    const list = divYr === "ALL"
      ? state.dividends
      : state.dividends.filter((d) => String(d?.date || "").startsWith(divYr));
    const headers = ["Tanggal", "Emiten", "Nominal Bersih", "Keterangan"];
    const rows = list.map((d) => [d.date, d.ticker, Number(d.amount) || 0, d.note || ""]);
    csv = buildCSV(headers, rows);
    filename = `portfolio-dividends-${divYr === "ALL" ? "all" : divYr}-${dateTag}.csv`;
  } else if (kind === "mutations") {
    const viewYr = typeof window.getSelectedMutationsViewYear === "function" ? window.getSelectedMutationsViewYear() : null;
    const isArch = viewYr !== null && Array.isArray(state.mutationsHistoryByYear?.[viewYr]);
    const list = isArch ? state.mutationsHistoryByYear[viewYr] : state.mutations;
    const yrTag = isArch ? String(viewYr) : String(state.meta?.activeYear || dateTag.slice(0, 4));
    const headers = ["Tanggal", "Tipe", "Nominal", "NAV Eksekusi", "Delta Unit", "Keterangan"];
    const rows = list.map((mut) => [mut.date, mut.type, Number(mut.amount) || 0, Number(mut.navAtTime) || 0, Number(mut.unitsDelta) || 0, mut.note || ""]);
    csv = buildCSV(headers, rows);
    filename = `portfolio-mutations-${yrTag}-${dateTag}.csv`;
  } else if (kind === "journal") {
    const jYr = typeof window.getSelectedJournalYear === "function" ? window.getSelectedJournalYear() : "ALL";
    const list = jYr === "ALL"
      ? state.journal
      : state.journal.filter((j) => String(j?.date || "").startsWith(`${jYr}-`));
    const headers = ["Tanggal", "Emiten", "Lembar", "Avg Cost", "Harga Jual", "Net Proceeds", "Realized P/L", "Return (%)", "Catatan"];
    const rows = list.map((j) => [j.date, j.ticker, Number(j.shares) || 0, Number(j.avgCost) || 0, Number(j.sellPrice) || 0, Number(j.netProceeds) || 0, Number(j.realizedPL) || 0, Number(j.realizedPLPct) || 0, j.note || ""]);
    csv = buildCSV(headers, rows);
    filename = `portfolio-journal-${jYr === "ALL" ? "all" : jYr}-${dateTag}.csv`;
  } else {
    showToast("Jenis export CSV tidak dikenali.", "error");
    return;
  }
  triggerDownloadBlob(csv, filename, "text/csv;charset=utf-8;");
  showToast(`Export CSV ${kind} berhasil diunduh`);
};

window.exportJSON = function () {
  try {
    const jsonStr = JSON.stringify(state, null, 2);
    triggerDownloadBlob(jsonStr, `portfolio-nav-backup-${getTodayISO()}.json`);
    recordBackupTimestamp();
    updateBackupReminderUI();
    showToast("File backup JSON berhasil diunduh");
  } catch (e) {
    showToast("Gagal mengekspor JSON", "error");
  }
};

window.exportEncryptedJSON = async function () {
  const pwdEl = document.getElementById("backup-crypto-password");
  const password = pwdEl ? pwdEl.value : "";
  if (!password || password.length < 4) {
    showImportFeedback("Masukkan password minimal 4 karakter untuk mengenkripsi backup AES-256-GCM.");
    if (pwdEl) pwdEl.focus();
    return;
  }
  try {
    const encryptedEnvelope = await encryptBackupPayload(state, password);
    const jsonStr = JSON.stringify(encryptedEnvelope, null, 2);
    triggerDownloadBlob(jsonStr, `portfolio-nav-backup-${getTodayISO()}.enc.json`);
    recordBackupTimestamp();
    updateBackupReminderUI();
    showImportFeedback("Backup terenkripsi (AES-256-GCM) berhasil diunduh.", false);
    showToast("Backup terenkripsi AES-256-GCM berhasil diunduh");
  } catch (err) {
    showImportFeedback(err.message || "Gagal mengenkripsi backup.");
  }
};

window.openImportModal = function () {
  const fb = document.getElementById("import-feedback-box");
  if (fb) fb.classList.add("hidden");
  const ta = document.getElementById("import-json-textarea");
  if (ta) ta.value = "";
  const fileInp = document.getElementById("import-json-file-input");
  if (fileInp) fileInp.value = "";
  updateBackupReminderUI();
  openModal("modal-import");
};

window.triggerImportFilePicker = function () {
  const inp = document.getElementById("import-json-file-input");
  if (inp) inp.click();
};

function showImportFeedback(msg, isError = true) {
  const fb = document.getElementById("import-feedback-box");
  if (!fb) return;
  fb.classList.remove("hidden");
  fb.className = isError
    ? "p-3 rounded-xl border text-xs leading-relaxed bg-rose-500/10 border-rose-500/30 text-rose-600 dark:text-rose-300"
    : "p-3 rounded-xl border text-xs leading-relaxed bg-emerald-500/10 border-emerald-500/30 text-emerald-700 dark:text-emerald-300";
  fb.textContent = msg;
}

async function applyImportedJSONText(rawText) {
  const cleaned = String(rawText || "").replace(/^\uFEFF/, "").trim();
  if (!cleaned) {
    showImportFeedback("Isi file atau teks JSON masih kosong.");
    return;
  }
  if (cleaned.length > 2 * 1024 * 1024) {
    showImportFeedback("Ukuran file JSON melebihi batas keamanan (maksimal 2 MB).");
    return;
  }

  let parsed;
  try {
    parsed = JSON.parse(cleaned);
  } catch (err) {
    showImportFeedback(`Format JSON tidak valid: ${err.message}`);
    return;
  }

  if (!parsed || typeof parsed !== "object") {
    showImportFeedback("Struktur data JSON tidak dikenali sebagai backup portofolio.");
    return;
  }

  if (parsed.encrypted === true) {
    const pwdEl = document.getElementById("backup-crypto-password");
    const password = pwdEl ? pwdEl.value : "";
    try {
      parsed = await decryptBackupPayload(parsed, password);
    } catch (decErr) {
      showImportFeedback(decErr.message || "Gagal mendekripsi file backup.");
      if (pwdEl) pwdEl.focus();
      return;
    }
  }

  const normalized = mergeWithDefaults(parsed);
  state = normalized;
  recordBackupTimestamp();
  updateBackupReminderUI();
  window.closeModal("modal-import");
  commitStateChange(`Data berhasil dipulihkan (${state.holdings.length} emiten)`);
}

window.handleImportFileSelected = function (event) {
  const file = event.target?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => applyImportedJSONText(ev.target?.result);
  reader.onerror = () => showImportFeedback("Gagal membaca file dari perangkat.");
  reader.readAsText(file);
};

window.handleImportFileDrop = function (event) {
  event.preventDefault();
  const dz = document.getElementById("import-dropzone");
  if (dz) dz.classList.remove("border-sky-500", "bg-sky-500/10");
  const file = event.dataTransfer?.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (ev) => applyImportedJSONText(ev.target?.result);
  reader.onerror = () => showImportFeedback("Gagal membaca file yang ditarik.");
  reader.readAsText(file);
};

window.handleImportPasteSubmit = function (event) {
  event.preventDefault();
  const raw = document.getElementById("import-json-textarea")?.value || "";
  applyImportedJSONText(raw);
};

window.copyCurrentJSONToClipboard = async function () {
  const ta = document.getElementById("import-json-textarea");
  if (!ta) return;
  const jsonStr = JSON.stringify(state, null, 2);
  ta.value = jsonStr;

  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    try {
      await navigator.clipboard.writeText(jsonStr);
      showImportFeedback("JSON portofolio saat ini disalin ke kotak teks & clipboard.", false);
      return;
    } catch {
      // Fallback to execCommand below
    }
  }

  ta.select();
  try {
    document.execCommand("copy");
    showImportFeedback("JSON portofolio saat ini disalin ke kotak teks & clipboard.", false);
  } catch (e) {
    showImportFeedback("JSON ditampilkan di kotak teks di bawah.", false);
  }
};

window.confirmResetTemplate = function () {
  const closedCount = Object.keys(state.closingBooksByYear || {}).length;
  const summary = `${state.holdings.length} emiten, ${state.mutations.length} mutasi aktif, ${state.dividends.length} dividen, ${state.journal.length} jurnal${closedCount > 0 ? `, ${closedCount} buku tutup tahun` : ""}`;
  askConfirm(
    "Reset ke Data Awal Template?",
    `Seluruh data lokal saat ini (${summary}) akan dihapus permanen dan diganti data awal bawaan template. Unduh backup JSON terlebih dahulu jika perlu.`,
    () => {
      state = getInitialTemplateData();
      commitStateChange("Data portofolio dikembalikan ke template awal");
    },
    {
      confirmLabel: "Ya, Reset Semua Data",
      extraActionLabel: "Backup JSON Dulu",
      onExtraAction: () => window.exportJSON()
    }
  );
};

window.openCloudModal = function () {
  openModal("modal-cloud");
};

// =========================================================================
// 6. UI MODULE WIRING & MASTER RENDER ORCHESTRATOR
// =========================================================================
const appContext = {
  getState: () => state,
  setState: (nextState) => {
    state = nextState;
    invalidateRenderCache();
  },
  charts,
  computeMetrics,
  commitStateChange,
  showToast,
  openModal,
  closeModal: (id) => window.closeModal(id),
  askConfirm,
  downloadCSV: (filename, headers, rows) => triggerDownloadBlob(buildCSV(headers, rows), filename, "text/csv;charset=utf-8;"),
  getEmitenColor,
  ensureYearStructure
};

const { renderPortfolioTab } = createPortfolioUI(appContext);
const { renderDividendsTab } = createDividendsUI(appContext);
const { renderMutationsTab } = createMutationsUI(appContext);
const { renderAnalyticsTab } = createAnalyticsUI(appContext);
const { renderJournalTab } = createJournalUI(appContext);
const { renderCalculatorTab } = createCalculatorUI(appContext);

window.renderAll = function ({ force = true } = {}) {
  if (force) {
    invalidateRenderCache();
  }
  updateMarketSyncStatusUI();
  if (activeTab === "portfolio") renderPortfolioTab();
  else if (activeTab === "dividends") renderDividendsTab();
  else if (activeTab === "mutations") renderMutationsTab();
  else if (activeTab === "analytics") renderAnalyticsTab();
  else if (activeTab === "journal") renderJournalTab();
  else if (activeTab === "calculator") renderCalculatorTab();

  renderedTabVersion[activeTab] = stateVersion;

  const activePanel = document.getElementById(`tab-panel-${activeTab}`);
  syncNumInputs(activePanel || document);
  renderIconsIn(activePanel);
};

function setupModalAccessibility() {
  const TAB_SHORTCUT_MAP = {
    "1": "portfolio",
    "2": "dividends",
    "3": "mutations",
    "4": "analytics",
    "5": "journal",
    "6": "calculator"
  };

  document.addEventListener("keydown", (e) => {
    if (e.key === "Tab") {
      const openModals = Array.from(document.querySelectorAll("div[id^='modal-']:not(.hidden)"));
      const topModal = openModals[openModals.length - 1];
      if (topModal) {
        const focusables = getFocusableInModal(topModal);
        if (focusables.length > 0) {
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey) {
            if (document.activeElement === first || !topModal.contains(document.activeElement)) {
              e.preventDefault();
              last.focus();
            }
          } else if (document.activeElement === last || !topModal.contains(document.activeElement)) {
            e.preventDefault();
            first.focus();
          }
        }
        return;
      }
    }

    if (e.key === "Escape") {
      const openMenus = Array.from(document.querySelectorAll("details.header-menu[open]"));
      if (openMenus.length > 0) {
        openMenus.forEach((m) => m.removeAttribute("open"));
        return;
      }
      const openModals = Array.from(document.querySelectorAll("div[id^='modal-']:not(.hidden)"));
      const topModal = openModals[openModals.length - 1];
      if (topModal) {
        window.closeModal(topModal.id);
        return;
      }
      const searchEl = document.getElementById("portfolio-search-input");
      if (searchEl && (document.activeElement === searchEl || searchEl.value)) {
        searchEl.value = "";
        searchEl.blur();
        if (typeof window.onPortfolioSearchInput === "function") {
          window.onPortfolioSearchInput("");
        }
      }
      return;
    }

    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const target = e.target;
    const isEditable =
      target instanceof HTMLElement &&
      (target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.tagName === "SELECT" ||
        target.isContentEditable);
    if (isEditable) return;

    const hasOpenModal = document.querySelector("div[id^='modal-']:not(.hidden)");
    if (hasOpenModal) return;

    if (e.key === "/") {
      e.preventDefault();
      if (activeTab !== "portfolio") {
        window.switchTab("portfolio");
      }
      const searchEl = document.getElementById("portfolio-search-input");
      if (searchEl) {
        searchEl.focus();
        searchEl.select();
      }
    } else if (TAB_SHORTCUT_MAP[e.key]) {
      e.preventDefault();
      window.switchTab(TAB_SHORTCUT_MAP[e.key]);
    } else if (e.key === "r" || e.key === "R") {
      e.preventDefault();
      window.syncMarketData({ force: true });
    }
  });

  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    document.querySelectorAll("details.header-menu[open]").forEach((menu) => {
      if (!menu.contains(t) || t.closest(".header-menu-item")) {
        menu.removeAttribute("open");
      }
    });
  });

  document.querySelectorAll("div[id^='modal-']").forEach((modalEl) => {
    if (modalEl.id === "modal-confirm") return;
    modalEl.addEventListener("click", (e) => {
      if (e.target === modalEl) {
        window.closeModal(modalEl.id);
      }
    });
  });
}

// =========================================================================
// 7. CSP-SAFE GLOBAL EVENT DELEGATION (Allowlisted via ./delegation.js)
// =========================================================================
let delegatedEventsInitialized = false;
function setupDelegatedEvents() {
  if (delegatedEventsInitialized) return;
  delegatedEventsInitialized = true;

  document.addEventListener("click", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const el = t.closest("[data-onclick]");
    if (!el) return;
    executeDelegatedExpression(el.getAttribute("data-onclick"), el, e);
  });

  document.addEventListener("change", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const el = t.closest("[data-onchange]");
    if (!el) return;
    executeDelegatedExpression(el.getAttribute("data-onchange"), el, e);
  });

  document.addEventListener("input", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const el = t.closest("[data-oninput]");
    if (!el) return;
    executeDelegatedExpression(el.getAttribute("data-oninput"), el, e);
  });

  document.addEventListener("submit", (e) => {
    const t = e.target;
    if (!(t instanceof Element)) return;
    const el = t.closest("form[data-onsubmit]");
    if (!el) return;
    executeDelegatedExpression(el.getAttribute("data-onsubmit"), el, e);
  });

  const dz = document.getElementById("import-dropzone");
  if (dz) {
    dz.addEventListener("dragover", (e) => {
      e.preventDefault();
      dz.classList.add("border-sky-500", "bg-sky-500/10");
    });
    dz.addEventListener("dragleave", () => {
      dz.classList.remove("border-sky-500", "bg-sky-500/10");
    });
    dz.addEventListener("drop", (e) => {
      if (typeof window.handleImportFileDrop === "function") {
        window.handleImportFileDrop(e);
      }
    });
  }
}

function initApp() {
  const today = getTodayISO();
  ["mut-date", "sell-date", "div-date", "mj-date"].forEach((id) => {
    const el = document.getElementById(id);
    if (el && !el.value) el.value = today;
  });

  setupDelegatedEvents();
  window.addEventListener("storage", (e) => {
    if (e.key === STORAGE_KEY && e.newValue) {
      try {
        state = mergeWithDefaults(JSON.parse(e.newValue), getTodayISO());
        invalidateRenderCache();
        window.renderAll({ force: false });
        showToast("Data disinkronkan dari tab lain", "info");
      } catch {
        // Ignore malformed external storage payload
      }
    } else if (e.key === PRIVACY_MODE_KEY) {
      setPrivacyMode(e.newValue === "1");
      updatePrivacyButtonUI();
      window.renderAll({ force: true });
    } else if (e.key === "portfolio_nav_theme") {
      document.documentElement.classList.toggle("dark", e.newValue !== "light");
      invalidateRenderCache();
      window.renderAll({ force: false });
    }
  });
  const missingActions = findMissingDelegatedHandlers(window);
  if (missingActions.length > 0) {
    console.warn("[Delegation] Missing handlers for allowlisted actions:", missingActions);
  }
  setupModalAccessibility();
  initLiveNumberInputs();
  updateBackupReminderUI();
  updatePrivacyButtonUI();
  renderIconsIn(document.body);
  if (recordDailyNavSnapshot()) saveToLocalStorage();
  window.renderAll({ force: false });
  scheduleDailyMarketCloseSync();
  initCloudStorage();

  if ("serviceWorker" in navigator && (location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1")) {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((reg) => reg.update().catch(() => {}))
      .catch(() => {});
  }

  const jkt = getJakartaTimeInfo();
  if (
    state.marketSync.autoSyncAfterClose !== false &&
    !jkt.isWeekend &&
    jkt.isAfterMarketClose &&
    state.marketSync.lastSyncDateWIB !== jkt.dateStr
  ) {
    window.syncMarketData({ silent: true });
  }
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initApp);
} else {
  initApp();
}
