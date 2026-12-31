import { computeAllTimeMetrics, computeRebalancePlan, computeBuyOnlyDCAPlan } from "../nav-engine.js";
import { resolveHoldingSector } from "../state.js";
import {
  formatNum,
  formatIDR,
  formatSignedIDR,
  formatCompactIDR,
  formatPct,
  colorClass,
  escapeHTML,
  parseIDNumber,
  formatIDInputValue
} from "../format.js";
import {
  getJakartaTimeInfo,
  getPriceFreshnessInfo
} from "../storage.js";
import {
  renderAllocationChart as renderAllocationChartShared,
  renderBenchmarkBars as renderBenchmarkBarsShared
} from "../charts.js";
import { registerPortfolioModals } from "./portfolio-modals.js";

/**
 * Tab 1 (Portfolio & NAV Renderer, Filter/Sort & Rebalancing/DCA) UI module.
 * Modals & CRUD handlers live in ./portfolio-modals.js.
 */
export function createPortfolioUI(ctx) {
  const {
    getState,
    charts,
    computeMetrics,
    commitStateChange,
    showToast,
    getEmitenColor
  } = ctx;

  // Ephemeral UI state for Portfolio Table Search, Filter & Sort (does not mutate localStorage order)
  let searchQuery = "";
  let statusFilter = "all";
  let allocationViewMode = "emiten";
  let dcaBudget = 0;
  let sortField = null;
  let sortDir = "desc";

  window.setAllocationViewMode = function (mode) {
    allocationViewMode = mode === "sector" ? "sector" : "emiten";
    document.querySelectorAll("[data-alloc-mode]").forEach((btn) => {
      const active = btn.getAttribute("data-alloc-mode") === allocationViewMode;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.classList.toggle("is-active", active);
    });
    renderAllocationChartShared({ charts, state: getState(), getEmitenColor, mode: allocationViewMode }, computeMetrics());
  };

  window.onPortfolioSearchInput = function (val) {
    searchQuery = String(val || "").trim().toLowerCase();
    renderPortfolioTableRows();
  };

  window.setPortfolioFilter = function (filterKey) {
    statusFilter = ["all", "profit", "loss", "unsynced"].includes(filterKey) ? filterKey : "all";
    document.querySelectorAll("[data-portfolio-filter]").forEach((btn) => {
      const active = btn.getAttribute("data-portfolio-filter") === statusFilter;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.classList.toggle("is-active", active);
    });
    renderPortfolioTableRows();
  };

  window.onRebalanceDCAInput = function (val) {
    dcaBudget = Math.max(0, parseIDNumber(val, "int"));
    renderRebalancingPanel(computeMetrics());
  };

  window.togglePortfolioSort = function (field) {
    if (sortField !== field) {
      sortField = field;
      sortDir = field === "ticker" ? "asc" : "desc";
    } else if ((field === "ticker" && sortDir === "asc") || (field !== "ticker" && sortDir === "desc")) {
      sortDir = field === "ticker" ? "desc" : "asc";
    } else {
      sortField = null;
      sortDir = "desc";
    }
    renderPortfolioTableRows();
  };

  window.updateHoldingTargetWeight = function (holdingId, rawVal) {
    const state = getState();
    const h = state.holdings.find((item) => item.id === holdingId);
    if (!h) return;
    const parsed = parseIDNumber(rawVal, "dec");
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      showToast("Target alokasi harus antara 0% sampai 100%.", "warning");
      renderPortfolioTab();
      return;
    }
    h.targetWeight = Number(parsed.toFixed(2));
    commitStateChange();
  };

  window.syncTargetsToCurrentWeights = function () {
    const state = getState();
    const m = computeMetrics();
    if (m.totalValuation <= 0) {
      showToast("Valuasi portofolio masih Rp 0.", "warning");
      return;
    }
    for (const h of state.holdings) {
      const val = (Number(h.shares) || 0) * (Number(h.currentPrice) || 0);
      const w = (val / m.totalValuation) * 100;
      h.targetWeight = Number(w.toFixed(1));
    }
    commitStateChange("Target alokasi disamakan dengan bobot valuasi saat ini");
  };

  window.resetAllTargetWeights = function () {
    const state = getState();
    for (const h of state.holdings) {
      h.targetWeight = 0;
    }
    commitStateChange("Target alokasi seluruh emiten direset ke 0%");
  };

  registerPortfolioModals(ctx, { renderPortfolioTab });

  window.selectPortfolioDividendYear = function (yr) {
    const yearSelectEl = document.getElementById("porto-div-recap-year-select");
    const targetYr = String(yr || "").trim();
    if (!yearSelectEl || !targetYr) return;
    yearSelectEl.dataset.userPicked = "1";
    yearSelectEl.value = targetYr;
    renderPortfolioDividendRecap(computeMetrics());
  };

  function renderPortfolioDividendRecap(m) {
    const state = getState();
    const allTimeEl = document.getElementById("porto-div-recap-alltime");
    const countEl = document.getElementById("porto-div-recap-count");
    const yearLabelEl = document.getElementById("porto-div-recap-year-label");
    const yearSelectEl = document.getElementById("porto-div-recap-year-select");
    const yearTotalEl = document.getElementById("porto-div-recap-year-total");
    const yieldPaidInEl = document.getElementById("porto-div-recap-yield-paidin");
    const breakdownLabelEl = document.getElementById("porto-div-recap-breakdown-label");
    const breakdownEl = document.getElementById("porto-div-recap-breakdown");

    if (!allTimeEl) return;

    const activeYear = String(state.meta.activeYear || getJakartaTimeInfo().year);
    const byYear = {};
    let allTimeTotal = 0;

    for (const d of state.dividends) {
      const amt = Number(d.amount) || 0;
      const yr = String(d.date || "").slice(0, 4) || activeYear;
      const t = String(d.ticker || "LAINNYA").toUpperCase();
      allTimeTotal += amt;
      if (!byYear[yr]) byYear[yr] = { total: 0, count: 0, byTicker: {} };
      byYear[yr].total += amt;
      byYear[yr].count += 1;
      byYear[yr].byTicker[t] = (byYear[yr].byTicker[t] || 0) + amt;
    }

    const yearSet = new Set([activeYear, String(getJakartaTimeInfo().year), ...Object.keys(byYear)]);
    const sortedYears = Array.from(yearSet).filter((y) => y.length === 4).sort((a, b) => Number(b) - Number(a));

    if (yearSelectEl) {
      const prevPicked = yearSelectEl.dataset.userPicked === "1" ? yearSelectEl.value : activeYear;
      yearSelectEl.innerHTML = sortedYears
        .map((y) => `<option value="${y}">${y}</option>`)
        .join("");
      yearSelectEl.value = sortedYears.includes(prevPicked) ? prevPicked : activeYear;
    }

    const selectedYr = yearSelectEl ? yearSelectEl.value : activeYear;
    const yearData = byYear[selectedYr] || { total: 0, count: 0, byTicker: {} };
    const yearTotal = yearData.total;
    const yearCount = yearData.count;
    const allTime = computeAllTimeMetrics(state, m);
    const paidInRatio = allTime.allTimePaidIn > 0 ? (allTimeTotal / allTime.allTimePaidIn) * 100 : 0;

    allTimeEl.textContent = formatIDR(allTimeTotal);
    if (countEl) {
      countEl.textContent = `${state.dividends.length}x cair • ${formatNum(paidInRatio, 2)}% dari Modal Disetor`;
    }
    if (yearLabelEl) yearLabelEl.textContent = `Dividen Tahun ${selectedYr}`;
    if (yearTotalEl) yearTotalEl.textContent = formatIDR(yearTotal);
    if (yieldPaidInEl) {
      yieldPaidInEl.textContent = yearCount > 0
        ? `${yearCount}x pencairan di ${selectedYr}`
        : `Belum ada pencairan di ${selectedYr}`;
    }
    if (breakdownLabelEl) breakdownLabelEl.textContent = `Rincian Emiten (${selectedYr})`;

    if (breakdownEl) {
      const tickerEntries = Object.entries(yearData.byTicker)
        .filter(([, amt]) => amt > 0)
        .sort((a, b) => b[1] - a[1]);

      if (tickerEntries.length === 0) {
        const latestOtherYear = Object.keys(byYear)
          .filter((yr) => yr !== selectedYr && byYear[yr].total > 0)
          .sort((a, b) => Number(b) - Number(a))[0];

        if (latestOtherYear) {
          breakdownEl.innerHTML = `
            <p class="text-slate-500 dark:text-[#8E9BA8]">Belum ada dividen cair di ${escapeHTML(selectedYr)}.</p>
            <button type="button" data-onclick="selectPortfolioDividendYear('${escapeHTML(latestOtherYear)}')" class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
              <span>Lihat riwayat ${escapeHTML(latestOtherYear)} (${formatCompactIDR(byYear[latestOtherYear].total)})</span>
            </button>
          `;
        } else {
          breakdownEl.innerHTML = `
            <p class="text-slate-500 dark:text-[#8E9BA8]">Belum ada dividen tunai tercatat.</p>
            <button type="button" data-onclick="switchTab('dividends')" class="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 hover:underline">
              <span>Catat atau atur jadwal dividen</span>
            </button>
          `;
        }
      } else {
        const topEntries = tickerEntries.slice(0, 3);
        const restEntries = tickerEntries.slice(3);
        const rows = topEntries.map(([tk, amt]) => {
          const pct = yearTotal > 0 ? Math.round((amt / yearTotal) * 100) : 0;
          return `
            <div class="flex items-center justify-between gap-2">
              <span class="font-semibold text-slate-800 dark:text-[#EEF2F6]">${escapeHTML(tk)}</span>
              <span class="font-medium text-slate-700 dark:text-[#EEF2F6]">${formatIDR(amt)} <span class="font-normal text-slate-500 dark:text-[#8E9BA8]">(${pct}%)</span></span>
            </div>
          `;
        });
        if (restEntries.length > 0) {
          const restTotal = restEntries.reduce((s, [, amt]) => s + amt, 0);
          const restPct = yearTotal > 0 ? Math.round((restTotal / yearTotal) * 100) : 0;
          rows.push(`
            <div class="flex items-center justify-between gap-2 text-slate-500 dark:text-[#8E9BA8]">
              <span>+${restEntries.length} emiten lainnya</span>
              <span>${formatIDR(restTotal)} (${restPct}%)</span>
            </div>
          `);
        }
        breakdownEl.innerHTML = rows.join("");
      }
    }
  }

  function renderPortfolioTab() {
    const state = getState();
    const m = computeMetrics();

    document.getElementById("kpi-total-valuation").textContent = formatIDR(m.totalValuation);
    const cashPct = m.totalValuation > 0 ? (m.cashBalance / m.totalValuation) * 100 : 0;
    const stockPct = m.totalValuation > 0 ? (m.stockValTotal / m.totalValuation) * 100 : 0;
    document.getElementById("kpi-total-valuation-sub").innerHTML = `
      <span class="whitespace-nowrap">Saham: <strong class="text-slate-700 dark:text-[#EEF2F6]">${formatIDR(m.stockValTotal)}</strong> (${formatNum(stockPct, 2)}%)</span>
      <span class="dot-sep hidden sm:inline px-1" aria-hidden="true">&bull;</span>
      <span class="whitespace-nowrap">Kas: <strong class="text-slate-700 dark:text-[#EEF2F6]">${formatIDR(m.cashBalance)}</strong> (${formatNum(cashPct, 2)}%)</span>
    `;

    document.getElementById("kpi-nav-unit").textContent = formatNum(m.currentNav, 4);
    const navDiff = m.currentNav - m.initNav;
    document.getElementById("kpi-nav-unit-sub").innerHTML = `Awal: ${formatNum(m.initNav, 4)} <span class="font-sans tabular-nums whitespace-nowrap ${colorClass(navDiff)}">(${navDiff >= 0 ? "+" : ""}${formatNum(navDiff, 2)})</span>`;

    document.getElementById("kpi-total-units").textContent = formatNum(m.totalUnits, 4);
    const unitDiff = m.totalUnits - m.initUnits;
    document.getElementById("kpi-total-units-sub").innerHTML = `Awal: ${formatNum(m.initUnits, 2)} <span class="font-sans tabular-nums whitespace-nowrap text-sky-500">(${unitDiff >= 0 ? "+" : ""}${formatNum(unitDiff, 2)})</span>`;

    const ytdEl = document.getElementById("kpi-ytd-return");
    ytdEl.textContent = formatPct(m.ytdReturnPct);
    ytdEl.className = `text-xl sm:text-2xl font-bold font-sans tabular-nums tracking-tight mt-0.5 ${colorClass(m.ytdReturnPct)}`;

    document.getElementById("kpi-alpha-sub").innerHTML = `
      <span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#0C1117] border border-slate-200/60 dark:border-white/[0.06] ${colorClass(m.alphaIhsg)}">vs IHSG: ${formatPct(m.alphaIhsg)}</span>
      <span class="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-[#0C1117] border border-slate-200/60 dark:border-white/[0.06] ${colorClass(m.alphaLq45)}">vs LQ45: ${formatPct(m.alphaLq45)}</span>
    `;

    document.getElementById("kpi-cash-balance").textContent = formatIDR(m.cashBalance);
    document.getElementById("kpi-cash-sub").innerHTML = `Porsi Kas: <strong class="text-slate-700 dark:text-[#EEF2F6]">${formatNum(cashPct, 2)}%</strong> &bull; Dividen: <span class="tabular-nums text-[#10B981]">${formatCompactIDR(m.totalDividendsReceived)}</span>`;

    document.getElementById("table-total-paidin").textContent = formatIDR(m.totalPaidInCapital);

    const verifiedCount = state.holdings.filter((h) => getPriceFreshnessInfo(h).status === "VERIFIED_SYNC").length;
    const freshBadge = document.getElementById("table-price-freshness-badge");
    if (freshBadge) {
      const allVerified = state.holdings.length > 0 && verifiedCount === state.holdings.length;
      freshBadge.className = allVerified
        ? "inline-flex items-center gap-1.5 text-xs font-sans tabular-nums bg-[#10B981]/10 border border-[#10B981]/25 px-3 py-1.5 rounded-lg text-[#10B981]"
        : "inline-flex items-center gap-1.5 text-xs font-sans tabular-nums bg-amber-500/10 border border-amber-500/25 px-3 py-1.5 rounded-lg text-amber-500 dark:text-amber-400";
      freshBadge.innerHTML = `<span class="w-1.5 h-1.5 rounded-full ${allVerified ? "bg-[#10B981]" : "bg-amber-400"}"></span> Terverifikasi Real: <strong>${verifiedCount}/${state.holdings.length}</strong>`;
    }

    renderPortfolioTableRows(m);
    renderAllocationChartShared({ charts, state, getEmitenColor, mode: allocationViewMode }, m);
    renderBenchmarkBarsShared({ state }, m);
    renderPortfolioDividendRecap(m);
    renderRebalancingPanel(m);
  }

  function renderPortfolioTableRows(passedMetrics = null) {
    const state = getState();
    const m = passedMetrics || computeMetrics();
    const cashPct = m.totalValuation > 0 ? (m.cashBalance / m.totalValuation) * 100 : 0;
    const tbody = document.getElementById("portfolio-table-body");
    if (!tbody) return;
    const totalPL = m.totalValuation - m.totalCost;
    const totalPLPct = m.totalCost > 0 ? (totalPL / m.totalCost) * 100 : 0;

    let rowsHTML = `
      <tr class="bg-slate-50/50 dark:bg-[#0C1117]/35">
        <td class="sticky-col-first py-3.5 px-3">
          <div class="flex items-center gap-2">
            <span class="w-8 h-8 rounded-lg bg-[#10B981]/10 border border-[#10B981]/25 text-[#10B981] font-sans font-bold text-xs flex items-center justify-center shrink-0">Kas</span>
            <div>
              <div class="font-bold text-slate-900 dark:text-[#EEF2F6] text-xs sm:text-sm">Saldo Kas (RDN)</div>
              <div class="text-[11px] text-slate-500 dark:text-[#8E9BA8]">Dana siap beli saham</div>
            </div>
          </div>
        </td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-400 dark:text-[#8E9BA8]">—</td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-400 dark:text-[#8E9BA8]">—</td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-400 dark:text-[#8E9BA8]">—</td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-700 dark:text-[#EEF2F6]">${formatIDR(m.cashBalance)}</td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap font-semibold text-slate-900 dark:text-[#EEF2F6]">${formatIDR(m.cashBalance)}</td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-400 dark:text-[#8E9BA8]">${formatIDR(0)} (0,00%)</td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-700 dark:text-[#8E9BA8]">${m.totalCost > 0 ? formatNum((m.cashBalance / m.totalCost) * 100, 2) : "0,00"}%</td>
        <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-700 dark:text-[#8E9BA8]">${formatNum(cashPct, 2)}%</td>
        <td class="py-3.5 px-2 text-center whitespace-nowrap">
          <button type="button" data-onclick="openCashModal()" class="px-2.5 py-1 rounded-lg text-[11px] font-medium bg-slate-100 dark:bg-[#0C1117] hover:bg-slate-200 dark:hover:bg-white/[0.06] text-slate-700 dark:text-[#EEF2F6] border border-slate-200/70 dark:border-white/[0.08] transition-colors">Edit Kas</button>
        </td>
      </tr>
    `;

    const sortFields = ["ticker", "valuation", "pl", "weight"];
    for (const f of sortFields) {
      const ind = document.getElementById(`sort-ind-${f}`);
      if (!ind) continue;
      if (sortField === f) {
        ind.textContent = sortDir === "asc" ? "↑" : "↓";
        ind.className = "text-[11px] text-[#10B981] font-bold opacity-100";
      } else {
        ind.textContent = "↕";
        ind.className = "text-[11px] opacity-60";
      }
    }

    let displayedHoldings = state.holdings.filter((h) => {
      if (searchQuery) {
        const haystack = `${h.ticker || ""} ${h.name || ""} ${resolveHoldingSector(h)}`.toLowerCase();
        if (!haystack.includes(searchQuery)) return false;
      }
      if (statusFilter !== "all") {
        const pl = (Number(h.shares) || 0) * ((Number(h.currentPrice) || 0) - (Number(h.avgPrice) || 0));
        if (statusFilter === "profit" && !(pl > 0)) return false;
        if (statusFilter === "loss" && !(pl < 0)) return false;
        if (statusFilter === "unsynced" && getPriceFreshnessInfo(h).status === "VERIFIED_SYNC") return false;
      }
      return true;
    });

    if (sortField) {
      displayedHoldings = [...displayedHoldings].sort((a, b) => {
        const aVal = (Number(a.shares) || 0) * (Number(a.currentPrice) || 0);
        const bVal = (Number(b.shares) || 0) * (Number(b.currentPrice) || 0);
        const aCost = (Number(a.shares) || 0) * (Number(a.avgPrice) || 0);
        const bCost = (Number(b.shares) || 0) * (Number(b.avgPrice) || 0);
        let cmp = 0;
        if (sortField === "ticker") {
          cmp = String(a.ticker || "").localeCompare(String(b.ticker || ""));
        } else if (sortField === "valuation" || sortField === "weight") {
          cmp = aVal - bVal;
        } else if (sortField === "pl") {
          cmp = (aVal - aCost) - (bVal - bCost);
        }
        return sortDir === "asc" ? cmp : -cmp;
      });
    }

    if ((searchQuery || statusFilter !== "all") && displayedHoldings.length === 0) {
      const msg = searchQuery
        ? `Tidak ada emiten yang cocok dengan pencarian "<strong>${escapeHTML(searchQuery)}</strong>".`
        : "Tidak ada emiten pada filter status ini.";
      rowsHTML += `
        <tr>
          <td colspan="10" class="py-6 px-4 text-center text-xs text-slate-500 dark:text-[#8E9BA8]">
            ${msg}
          </td>
        </tr>
      `;
    }

    const maxAbsPL = Math.max(
      1,
      ...displayedHoldings.map((item) => {
        const s = Number(item.shares) || 0;
        return Math.abs(s * (Number(item.currentPrice) || 0) - s * (Number(item.avgPrice) || 0));
      })
    );

    for (const h of displayedHoldings) {
      const shares = Number(h.shares) || 0;
      const avg = Number(h.avgPrice) || 0;
      const cur = Number(h.currentPrice) || 0;
      const cost = shares * avg;
      const val = shares * cur;
      const pl = val - cost;
      const plPct = cost > 0 ? (pl / cost) * 100 : 0;
      const plBarWidth = Math.max(4, Math.min(100, Math.round((Math.abs(pl) / maxAbsPL) * 100)));
      const fundAlloc = m.totalCost > 0 ? (cost / m.totalCost) * 100 : 0;
      const valWeight = m.totalValuation > 0 ? (val / m.totalValuation) * 100 : 0;
      const valEffect = valWeight - fundAlloc;

      const freshness = getPriceFreshnessInfo(h);
      const isSyncCache = h.lastSyncStatus === "CACHE";
      const isSyncLive = h.lastSyncStatus === "LIVE";
      const priceInputStyle = isSyncCache
        ? "border-amber-500/40 bg-amber-500/5 text-amber-700 dark:text-amber-300"
        : freshness.status === "VERIFIED_SYNC"
        ? "border-[#10B981]/40 bg-[#10B981]/5 text-emerald-700 dark:text-[#10B981]"
        : "border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-[#0C1117] text-slate-900 dark:text-[#EEF2F6]";

      const dailyChgHTML =
        freshness.changePct !== null
          ? `<span class="font-sans tabular-nums ${colorClass(freshness.changePct)}">(${formatPct(freshness.changePct)})</span>`
          : "";

      const shortDateLabel = String(freshness.label || "").replace(/\s+20\d{2}$/, "");

      const priceBadgeHTML = isSyncCache
        ? `<div title="Sinkronisasi terakhir gagal untuk ${escapeHTML(h.ticker)} — memakai harga tersimpan (cache)" class="mt-1 inline-flex items-center justify-end gap-1 whitespace-nowrap text-[11px] font-medium text-amber-600 dark:text-amber-400">
            <span class="px-1.5 py-0.5 rounded bg-amber-500/15 text-[11px] font-bold leading-none">CACHE</span>
            <span>${escapeHTML(shortDateLabel || "Terakhir")}</span>
          </div>`
        : freshness.status === "VERIFIED_SYNC" || isSyncLive
        ? `<div title="${escapeHTML(freshness.tooltip)}" class="mt-1 inline-flex items-center justify-end gap-1 whitespace-nowrap text-[11px] font-medium text-emerald-600 dark:text-[#10B981]">
            <span class="px-1.5 py-0.5 rounded bg-[#10B981]/15 text-[11px] font-bold leading-none">LIVE</span>
            <span>${escapeHTML(shortDateLabel)}</span>${dailyChgHTML}
          </div>`
        : freshness.status === "STALE_SYNC"
        ? `<div title="${escapeHTML(freshness.tooltip)}" class="mt-1 inline-flex items-center justify-end gap-1 whitespace-nowrap text-[11px] font-medium text-amber-600 dark:text-amber-400">
            <span class="w-1.5 h-1.5 rounded-full bg-amber-500 shrink-0"></span>
            <span>${escapeHTML(shortDateLabel)}</span>${dailyChgHTML}
          </div>`
        : freshness.status === "MANUAL"
        ? `<div title="${escapeHTML(freshness.tooltip)}" class="mt-1 inline-flex items-center justify-end gap-1 whitespace-nowrap text-[11px] font-medium text-sky-600 dark:text-sky-400">
            <span class="w-1.5 h-1.5 rounded-full bg-sky-500 shrink-0"></span>
            <span>${escapeHTML(shortDateLabel)}</span>
          </div>`
        : `<div title="${escapeHTML(freshness.tooltip)}" class="mt-1 inline-flex items-center justify-end gap-1 whitespace-nowrap text-[11px] text-amber-600 dark:text-amber-400">
            <span class="w-1.5 h-1.5 rounded-full bg-amber-400 shrink-0"></span>
            <span>Belum Sync</span>
          </div>`;

      const safeId = escapeHTML(h.id);
      rowsHTML += `
        <tr class="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors">
          <td class="sticky-col-first py-3.5 px-3">
            <div class="flex items-center gap-2">
              <span class="w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#0C1117] border border-slate-200 dark:border-white/[0.08] font-sans font-bold text-xs flex items-center justify-center text-slate-900 dark:text-[#EEF2F6] shrink-0">
                ${escapeHTML(h.ticker)}
              </span>
              <div class="min-w-0">
                <div class="font-bold text-slate-900 dark:text-[#EEF2F6] text-xs sm:text-sm">${escapeHTML(h.ticker)}</div>
                <div class="text-[11px] text-slate-500 dark:text-[#8E9BA8] truncate" style="max-width:96px">${escapeHTML(h.name || "")}</div>
              </div>
            </div>
          </td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap">
            <div class="font-semibold text-slate-900 dark:text-[#EEF2F6]">${shares.toLocaleString("id-ID")} <span class="text-[11px] text-slate-500 dark:text-[#8E9BA8]">lbr</span></div>
            <div class="text-[11px] text-slate-500 dark:text-[#8E9BA8]">${formatNum(shares / 100, 2)} lot</div>
          </td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-700 dark:text-[#8E9BA8]">
            ${formatNum(avg, 2)}
          </td>
          <td class="py-3.5 px-2 text-right whitespace-nowrap">
            <div class="inline-flex flex-col items-end">
              <input
                type="text"
                inputmode="numeric"
                data-num-input="int"
                value="${Math.round(cur).toLocaleString("id-ID")}"
                data-onchange="updateSinglePrice('${safeId}', this.value)"
                class="w-20 px-2 py-1.5 rounded-lg text-right font-sans tabular-nums font-bold text-xs sm:text-sm border ${priceInputStyle} focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                title="Klik untuk edit harga manual"
              />
              ${priceBadgeHTML}
            </div>
          </td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-700 dark:text-[#8E9BA8]">
            ${formatIDR(cost)}
          </td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap font-semibold text-slate-900 dark:text-[#EEF2F6]">
            ${formatIDR(val)}
          </td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap">
            <div class="font-bold ${colorClass(pl)}">${formatSignedIDR(pl)}</div>
            <div class="flex items-center justify-end gap-1.5 mt-0.5">
              <div class="w-12 h-1.5 rounded-full bg-slate-200/80 dark:bg-[#0C1117] overflow-hidden flex ${pl >= 0 ? "justify-start" : "justify-end"}" title="Proporsi P/L terhadap posisi terbesar">
                <div class="h-full rounded-full ${pl >= 0 ? "bg-[#10B981]" : "bg-rose-500"}" style="width:${plBarWidth}%"></div>
              </div>
              <span class="inline-block px-1.5 py-0.5 rounded text-[11px] font-semibold ${pl >= 0 ? "bg-[#10B981]/15 text-emerald-600 dark:text-[#10B981]" : "bg-rose-500/15 text-rose-600 dark:text-rose-400"}">
                ${formatPct(plPct)}
              </span>
            </div>
          </td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-700 dark:text-[#8E9BA8]">
            ${formatNum(fundAlloc, 2)}%
          </td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap">
            <div class="font-semibold text-slate-900 dark:text-[#EEF2F6]">${formatNum(valWeight, 2)}%</div>
            <div class="text-[11px] ${colorClass(valEffect)}">${formatPct(valEffect)}</div>
          </td>
          <td class="py-3.5 px-2 text-center whitespace-nowrap">
            <div class="row-actions inline-flex items-center gap-1">
              <button type="button" data-onclick="openBuyModal('${safeId}')" aria-label="Beli atau tambah ${escapeHTML(h.ticker)}" class="px-2 py-1 rounded-md text-[11px] font-semibold bg-[#10B981]/15 hover:bg-[#10B981]/25 text-emerald-600 dark:text-[#10B981]" title="Tambah / Average">Beli</button>
              <button type="button" data-onclick="openSellModal('${safeId}')" aria-label="Jual ${escapeHTML(h.ticker)}" class="px-2 py-1 rounded-md text-[11px] font-semibold bg-amber-500/15 hover:bg-amber-500/25 text-amber-600 dark:text-amber-400" title="Jual / TP / CL">Jual</button>
              <button type="button" data-onclick="openEditHoldingModal('${safeId}')" aria-label="Edit data emiten ${escapeHTML(h.ticker)}" class="p-1.5 rounded-md bg-slate-100 dark:bg-[#0C1117] hover:bg-slate-200 dark:hover:bg-white/[0.06] text-slate-600 dark:text-[#8E9BA8] hover:text-[#EEF2F6]" title="Edit Data Emiten">
                <i data-lucide="pencil" class="w-3.5 h-3.5"></i>
              </button>
              <button type="button" data-onclick="deleteHolding('${safeId}')" aria-label="Hapus emiten ${escapeHTML(h.ticker)}" class="p-1.5 rounded-md hover:bg-rose-500/15 text-slate-400 dark:text-[#8E9BA8] hover:text-rose-400" title="Hapus Emiten">
                <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
              </button>
            </div>
          </td>
        </tr>
      `;
    }
    tbody.innerHTML = rowsHTML;

    const tfoot = document.getElementById("portfolio-table-foot");
    if (tfoot) {
      const stockPL = m.stockValTotal - m.stockCostTotal;
      const stockPLPct = m.stockCostTotal > 0 ? (stockPL / m.stockCostTotal) * 100 : 0;
      const stockCostAlloc = m.totalCost > 0 ? (m.stockCostTotal / m.totalCost) * 100 : 0;
      const stockValWeight = m.totalValuation > 0 ? (m.stockValTotal / m.totalValuation) * 100 : 0;
      tfoot.innerHTML = `
        <tr class="border-b border-slate-200/70 dark:border-white/[0.06] text-slate-600 dark:text-[#8E9BA8] font-semibold">
          <td colspan="4" class="py-2.5 px-3">Subtotal Saham</td>
          <td class="py-2.5 px-2 text-right font-sans tabular-nums whitespace-nowrap">${formatIDR(m.stockCostTotal)}</td>
          <td class="py-2.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-800 dark:text-[#EEF2F6]">${formatIDR(m.stockValTotal)}</td>
          <td class="py-2.5 px-2 text-right font-sans tabular-nums whitespace-nowrap ${colorClass(stockPL)}">${formatSignedIDR(stockPL)} (${formatPct(stockPLPct)})</td>
          <td class="py-2.5 px-2 text-right font-sans tabular-nums whitespace-nowrap">${formatNum(stockCostAlloc, 2)}%</td>
          <td class="py-2.5 px-2 text-right font-sans tabular-nums whitespace-nowrap">${formatNum(stockValWeight, 2)}%</td>
          <td></td>
        </tr>
        <tr>
          <td colspan="4" class="py-3.5 px-3 text-slate-900 dark:text-[#EEF2F6]">Total Portofolio (Saham + Kas)</td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-800 dark:text-[#8E9BA8]">${formatIDR(m.totalCost)}</td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-900 dark:text-[#EEF2F6]">${formatIDR(m.totalValuation)}</td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap ${colorClass(totalPL)}">${formatSignedIDR(totalPL)} (${formatPct(totalPLPct)})</td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-700 dark:text-[#8E9BA8]">${m.totalCost > 0 ? "100,00%" : "0,00%"}</td>
          <td class="py-3.5 px-2 text-right font-sans tabular-nums whitespace-nowrap text-slate-900 dark:text-[#EEF2F6]">${m.totalValuation > 0 ? "100,00%" : "0,00%"}</td>
          <td></td>
        </tr>
      `;
    }
    window.lucide?.createIcons?.();
  }

  function renderRebalancingPanel(m) {
    const state = getState();
    const tbody = document.getElementById("rebalance-table-body");
    const badge = document.getElementById("rebalance-allocation-badge");
    if (!tbody) return;

    const isDcaMode = dcaBudget > 0;
    const plan = isDcaMode
      ? computeBuyOnlyDCAPlan(state.holdings, m, dcaBudget)
      : computeRebalancePlan(state.holdings, m);

    const dcaSummary = document.getElementById("rebalance-dca-summary");
    if (dcaSummary) {
      if (isDcaMode) {
        dcaSummary.classList.remove("hidden");
        dcaSummary.textContent = plan.totalTargetWeight > 0
          ? `Mode Beli Saja (DCA): Terpakai ${formatIDR(plan.totalAllocated)} • Sisa ${formatIDR(plan.remainingCash)}`
          : "Isi Target (%) minimal 1 emiten agar dana baru bisa dibagi.";
      } else {
        dcaSummary.classList.add("hidden");
      }
    }

    if (badge) {
      if (plan.isOverAllocated) {
        badge.className = "inline-flex items-center gap-1.5 text-xs font-sans tabular-nums px-3 py-1.5 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-400";
        badge.innerHTML = `Total Target Melebihi 100%: <strong>${formatNum(plan.totalTargetWeight, 2)}%</strong>`;
      } else if (plan.totalTargetWeight > 0) {
        badge.className = "inline-flex items-center gap-1.5 text-xs font-sans tabular-nums px-3 py-1.5 rounded-lg bg-[#10B981]/10 border border-[#10B981]/25 text-emerald-700 dark:text-[#10B981]";
        badge.innerHTML = `Target Saham: <strong>${formatNum(plan.totalTargetWeight, 2)}%</strong> &bull; Target Kas: <strong>${formatNum(plan.impliedCashTargetPct, 2)}%</strong>`;
      } else {
        badge.className = "inline-flex items-center gap-1.5 text-xs font-sans tabular-nums px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-[#0C1117] border border-slate-200/70 dark:border-white/[0.07] text-slate-600 dark:text-[#8E9BA8]";
        badge.innerHTML = `Target Saham: <strong>0,00%</strong> &bull; Sisa Kas: <strong>100,00%</strong>`;
      }
    }

    if (plan.items.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" class="py-5 px-4 text-center text-xs text-slate-500 dark:text-[#8E9BA8]">
            Belum ada saham di portofolio untuk disimulasikan rebalancing.
          </td>
        </tr>
      `;
      return;
    }

    const maxWeightScale = Math.max(
      25,
      ...plan.items.map((i) => Math.max(Number(i.actualWeight) || 0, Number(i.targetWeight) || 0))
    );

    tbody.innerHTML = plan.items
      .map((item) => {
        const safeId = escapeHTML(item.id);
        const actualBarPct = Math.min(100, Math.round(((Number(item.actualWeight) || 0) / maxWeightScale) * 100));
        const targetBarPct = Math.min(100, Math.round(((Number(item.targetWeight) || 0) / maxWeightScale) * 100));
        const actionBadge =
          item.action === "BUY"
            ? `<span class="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-sans tabular-nums font-bold bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981] border border-[#10B981]/25">Beli +${item.suggestedLots.toLocaleString("id-ID")} Lot</span>`
            : item.action === "SELL"
            ? `<span class="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-sans tabular-nums font-bold bg-rose-500/15 text-rose-600 dark:text-rose-400 border border-rose-500/25">Jual ${item.suggestedLots.toLocaleString("id-ID")} Lot</span>`
            : `<span class="inline-flex items-center px-2.5 py-1 rounded-md text-xs font-medium bg-slate-100 dark:bg-[#0C1117] text-slate-500 dark:text-[#8E9BA8]">On Target</span>`;

        const driftClass =
          Math.abs(item.driftPct) < 0.5
            ? "text-slate-500 dark:text-[#8E9BA8]"
            : item.driftPct > 0
            ? "text-amber-600 dark:text-amber-400"
            : "text-sky-600 dark:text-sky-400";

        return `
          <tr class="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors">
            <td class="py-2.5 px-4">
              <div class="font-bold text-slate-900 dark:text-[#EEF2F6]">${escapeHTML(item.ticker)}</div>
              <div class="text-[11px] text-slate-500 dark:text-[#8E9BA8] truncate max-w-[160px]">${escapeHTML(item.name)}</div>
            </td>
            <td class="py-2.5 px-3 text-right font-sans tabular-nums whitespace-nowrap">
              <div class="font-semibold text-slate-800 dark:text-[#EEF2F6]">${formatNum(item.actualWeight, 2)}% <span class="text-[11px] font-normal text-slate-500 dark:text-[#8E9BA8]">/ ${formatNum(item.targetWeight, 1)}%</span></div>
              <div class="w-28 ml-auto mt-1 space-y-0.5" title="Hijau: Bobot Aktual (${formatNum(item.actualWeight, 2)}%) • Biru: Target (${formatNum(item.targetWeight, 2)}%)">
                <div class="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-[#0C1117] overflow-hidden">
                  <div class="h-full rounded-full bg-[#10B981]" style="width:${actualBarPct}%"></div>
                </div>
                <div class="h-1 w-full rounded-full bg-slate-200/80 dark:bg-[#0C1117] overflow-hidden">
                  <div class="h-full rounded-full bg-sky-400" style="width:${targetBarPct}%"></div>
                </div>
              </div>
            </td>
            <td class="py-2.5 px-3 text-right whitespace-nowrap">
              <div class="inline-flex items-center gap-1 justify-end">
                <input
                  type="text"
                  inputmode="decimal"
                  data-num-input="dec"
                  data-num-decimals="2"
                  value="${formatIDInputValue(item.targetWeight, "dec", 2)}"
                  aria-label="Target bobot ${escapeHTML(item.ticker)}"
                  data-onchange="updateHoldingTargetWeight('${safeId}', this.value)"
                  class="w-20 px-2 py-1 rounded-lg text-right font-sans tabular-nums font-bold text-xs bg-slate-50 dark:bg-[#0C1117] border border-slate-200 dark:border-white/[0.1] text-slate-900 dark:text-[#EEF2F6] focus:outline-none focus:ring-1 focus:ring-[#10B981]"
                />
                <span class="text-xs text-slate-400">%</span>
              </div>
            </td>
            <td class="py-2.5 px-3 text-right font-sans tabular-nums font-semibold whitespace-nowrap ${driftClass}">
              ${formatPct(item.driftPct)}
            </td>
            <td class="py-2.5 px-3 text-right font-sans tabular-nums whitespace-nowrap ${colorClass(item.diffIDR)}">
              ${formatSignedIDR(item.diffIDR)}
            </td>
            <td class="py-2.5 px-4 text-right whitespace-nowrap">
              ${actionBadge}
            </td>
          </tr>
        `;
      })
      .join("");
  }

  return {
    renderPortfolioTab,
    renderPortfolioDividendRecap
  };
}
