import { computeAllTimeMetrics, computeDrawdownMetrics, buildIndexedComparisonSeries } from "../nav-engine.js";
import { MONTH_NAMES_ID, resolveRolloverMonthIndex, filterNavHistoryByRange } from "../state.js";
import {
  formatNum,
  formatIDR,
  formatSignedIDR,
  formatCompactIDR,
  formatPct,
  colorClass,
  isPrivacyMode,
  parseIDNumber,
  getNumInput,
  setNumInput
} from "../format.js";
import { getJakartaTimeInfo } from "../storage.js";
import {
  CHART_FONT_FAMILY,
  getChartTextColor,
  getChartGridColor,
  upsertChart
} from "../charts.js";

/**
 * Tab 4 (Analytics & Historical Tables) UI module.
 * Registers window.* handlers for inline HTML event bindings and returns renderAnalyticsTab().
 */
export function createAnalyticsUI(ctx) {
  const {
    getState,
    charts,
    computeMetrics,
    commitStateChange,
    showToast,
    openModal,
    closeModal,
    ensureYearStructure
  } = ctx;

  const updateOrCreateChart = (key, canvas, config) => upsertChart(charts, key, canvas, config);
  let selectedAnalyticsYear = null;
  let navHistoryRange = "ALL";
  let navHistoryMode = "nav";

  window.setNavHistoryRange = function (rangeKey) {
    navHistoryRange = ["30D", "90D", "1Y", "ALL"].includes(rangeKey) ? rangeKey : "ALL";
    document.querySelectorAll("[data-nav-range]").forEach((btn) => {
      const active = btn.getAttribute("data-nav-range") === navHistoryRange;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.className = active
        ? "px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981] border border-[#10B981]/30 transition-colors"
        : "px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-[#8E9BA8] hover:text-slate-900 dark:hover:text-[#EEF2F6] bg-slate-100 dark:bg-[#0C1117] border border-slate-200/70 dark:border-white/[0.08] transition-colors";
    });
    renderNavHistoryChart();
  };

  window.setNavHistoryMode = function (mode) {
    navHistoryMode = mode === "indexed" ? "indexed" : "nav";
    document.querySelectorAll("[data-nav-mode]").forEach((btn) => {
      const active = btn.getAttribute("data-nav-mode") === navHistoryMode;
      btn.setAttribute("aria-pressed", active ? "true" : "false");
      btn.className = active
        ? "px-2.5 py-1 rounded-md text-[11px] font-bold bg-[#10B981]/15 text-emerald-700 dark:text-[#10B981] border border-[#10B981]/30 transition-colors"
        : "px-2.5 py-1 rounded-md text-[11px] font-medium text-slate-600 dark:text-[#8E9BA8] hover:text-slate-900 dark:hover:text-[#EEF2F6] bg-slate-100 dark:bg-[#0C1117] border border-slate-200/70 dark:border-white/[0.08] transition-colors";
    });
    renderNavHistoryChart();
  };

  function renderNavHistoryChart() {
    const state = getState();
    const canvas = document.getElementById("chart-nav-history");
    const canvasWrap = document.getElementById("nav-history-canvas-wrap");
    const badgeEl = document.getElementById("nav-history-badge");
    const noteEl = document.getElementById("nav-history-empty-note");
    const ihsgNoteEl = document.getElementById("nav-history-ihsg-note");
    if (!canvas) return;

    const rows = filterNavHistoryByRange(state.navHistory, navHistoryRange, getJakartaTimeInfo().dateStr);
    const totalPoints = Array.isArray(state.navHistory) ? state.navHistory.length : 0;

    if (rows.length < 2) {
      if (badgeEl) {
        if (rows.length === 1) {
          badgeEl.textContent = `NAV ${formatNum(rows[0].nav, 4)} • 1 titik`;
          badgeEl.className = "px-2.5 py-0.5 rounded-md text-xs font-sans tabular-nums font-semibold bg-slate-100 dark:bg-[#0C1117] border border-slate-200/80 dark:border-white/[0.08] text-slate-600 dark:text-[#8E9BA8]";
        } else {
          badgeEl.textContent = "Belum ada snapshot harian";
          badgeEl.className = "px-2.5 py-0.5 rounded-md text-xs font-sans tabular-nums font-semibold bg-slate-100 dark:bg-[#0C1117] border border-slate-200/80 dark:border-white/[0.08] text-slate-500 dark:text-[#8E9BA8]";
        }
      }
      if (canvasWrap) canvasWrap.classList.add("hidden");
      if (ihsgNoteEl) ihsgNoteEl.classList.add("hidden");
      if (noteEl) {
        const latest = rows[0];
        const pointInfo = latest
          ? `Titik awal tercatat pada ${latest.date} (NAV ${formatNum(latest.nav, 4)}). `
          : "";
        noteEl.textContent = `${pointInfo}Kurva tren otomatis tampil mulai hari ke-2 saat ada ≥2 snapshot tanggal berbeda (saat ini ${totalPoints} titik). NAV tetap bergerak mengikuti harga saham & dividen meski tanpa top up.`;
        noteEl.classList.remove("hidden");
      }
      return;
    }

    if (canvasWrap) canvasWrap.classList.remove("hidden");
    if (noteEl) noteEl.classList.add("hidden");

    if (navHistoryMode === "indexed") {
      const series = buildIndexedComparisonSeries(rows);
      if (badgeEl) {
        if (series.hasEnoughIhsg) {
          badgeEl.textContent = `Porto ${formatPct(series.latestNavPct)} • Alpha ${formatPct(series.alphaPct)}`;
          badgeEl.className = `px-2.5 py-0.5 rounded-md text-xs font-sans tabular-nums font-semibold bg-slate-100 dark:bg-[#0C1117] border border-slate-200/80 dark:border-white/[0.08] ${colorClass(series.alphaPct)}`;
        } else {
          badgeEl.textContent = `Porto ${formatPct(series.latestNavPct)} • IHSG < 2 titik`;
          badgeEl.className = `px-2.5 py-0.5 rounded-md text-xs font-sans tabular-nums font-semibold bg-slate-100 dark:bg-[#0C1117] border border-slate-200/80 dark:border-white/[0.08] ${colorClass(series.latestNavPct)}`;
        }
      }
      if (ihsgNoteEl) {
        if (!series.hasEnoughIhsg) {
          ihsgNoteEl.textContent = "Data pembanding IHSG pada rentang ini masih < 2 titik. Lakukan Sync Harga secara berkala agar garis pembanding IHSG (%) tampil.";
          ihsgNoteEl.classList.remove("hidden");
        } else {
          ihsgNoteEl.classList.add("hidden");
        }
      }

      const datasets = [
        {
          label: "Portofolio (%)",
          data: series.navPctSeries,
          borderColor: "#10b981",
          backgroundColor: "rgba(16, 185, 129, 0.10)",
          fill: true,
          tension: 0.25,
          pointRadius: rows.length <= 14 ? 4 : 2,
          pointHoverRadius: 5,
          borderWidth: 2
        }
      ];
      if (series.hasEnoughIhsg) {
        datasets.push({
          label: "IHSG (%)",
          data: series.ihsgPctSeries,
          borderColor: "#f59e0b",
          backgroundColor: "transparent",
          borderDash: [5, 4],
          spanGaps: true,
          fill: false,
          tension: 0.25,
          pointRadius: rows.length <= 14 ? 3 : 1.5,
          pointHoverRadius: 5,
          borderWidth: 2
        });
      }

      updateOrCreateChart("navHistory", canvas, {
        type: "line",
        data: { labels: series.labels, datasets },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: {
              ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 }, maxTicksLimit: 8 },
              grid: { display: false }
            },
            y: {
              ticks: {
                color: getChartTextColor(),
                font: { family: CHART_FONT_FAMILY, size: 11 },
                callback: (v) => `${formatNum(v, 1)}%`
              },
              grid: { color: getChartGridColor() }
            }
          },
          plugins: {
            legend: {
              display: true,
              position: "top",
              labels: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 }, boxWidth: 12 }
            },
            tooltip: {
              callbacks: {
                label: (tCtx) => ` ${tCtx.dataset.label}: ${formatPct(tCtx.raw)}`
              }
            }
          }
        }
      });
      return;
    }

    if (ihsgNoteEl) ihsgNoteEl.classList.add("hidden");
    if (badgeEl) {
      const first = Number(rows[0].nav) || 0;
      const last = Number(rows[rows.length - 1].nav) || 0;
      const chg = first > 0 ? ((last - first) / first) * 100 : 0;
      badgeEl.textContent = `NAV ${formatNum(last, 4)} (${formatPct(chg)})`;
      badgeEl.className = `px-2.5 py-0.5 rounded-md text-xs font-sans tabular-nums font-semibold bg-slate-100 dark:bg-[#0C1117] border border-slate-200/80 dark:border-white/[0.08] ${colorClass(chg)}`;
    }

    const privacyOn = isPrivacyMode();
    updateOrCreateChart("navHistory", canvas, {
      type: "line",
      data: {
        labels: rows.map((r) => r.date),
        datasets: [
          {
            label: "NAV / Unit",
            data: rows.map((r) => Number(r.nav) || 0),
            borderColor: "#10b981",
            backgroundColor: "rgba(16, 185, 129, 0.12)",
            fill: true,
            tension: 0.25,
            pointRadius: rows.length <= 14 ? 4 : 2,
            pointHoverRadius: 5,
            borderWidth: 2
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 }, maxTicksLimit: 8 },
            grid: { display: false }
          },
          y: {
            ticks: {
              color: getChartTextColor(),
              font: { family: CHART_FONT_FAMILY, size: 11 },
              callback: (v) => formatNum(v, 2)
            },
            grid: { color: getChartGridColor() }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (tCtx) => {
                const row = rows[tCtx.dataIndex];
                const navText = ` NAV/Unit: ${formatNum(tCtx.raw, 4)}`;
                if (privacyOn || !row || !row.valuation) return navText;
                return [navText, ` Valuasi: ${formatIDR(row.valuation)}`];
              }
            }
          }
        }
      }
    });
  }

  window.onAnalyticsYearChange = function () {
    const yr = Number(document.getElementById("analytics-year-select").value);
    if (yr) {
      selectedAnalyticsYear = yr;
      renderAnalyticsTab();
    }
  };

  window.updateBenchmarkInputs = function () {
    const state = getState();
    const ihsgStart = getNumInput("bench-ihsg-start");
    const ihsgEnd = getNumInput("bench-ihsg-end");
    const lq45Start = getNumInput("bench-lq45-start");
    const lq45End = getNumInput("bench-lq45-end");

    if (
      !Number.isFinite(ihsgStart) || ihsgStart <= 0 ||
      !Number.isFinite(ihsgEnd) || ihsgEnd <= 0 ||
      !Number.isFinite(lq45Start) || lq45Start <= 0 ||
      !Number.isFinite(lq45End) || lq45End <= 0
    ) {
      if (typeof showToast === "function") {
        showToast("Nilai indeks IHSG & LQ45 harus berupa angka lebih dari 0.", "warning");
      }
      renderAnalyticsTab();
      return;
    }

    state.benchmark.ihsgStart = ihsgStart;
    state.benchmark.ihsgEnd = ihsgEnd;
    state.benchmark.lq45Start = lq45Start;
    state.benchmark.lq45End = lq45End;
    commitStateChange("Benchmark IHSG & LQ45 diperbarui");
  };

  window.updateMonthlyHistoryCell = function (year, monthIdx, field, rawVal) {
    const state = getState();
    ensureYearStructure(year);
    const row = state.monthlyHistoryByYear[year]?.[monthIdx];
    if (!row) return;
    const trimmed = String(rawVal ?? "").trim();
    row[field] = trimmed === "" || trimmed === "-" ? null : parseIDNumber(trimmed, "signed-dec");
    commitStateChange();
  };

  window.updateAnnualHistoryCell = function (year, field, rawVal) {
    const state = getState();
    ensureYearStructure(year);
    const ann = state.annualHistory.find((a) => Number(a.year) === Number(year));
    if (!ann) return;
    const trimmed = String(rawVal ?? "").trim();
    if (field === "topUp") {
      ann.topUp = parseIDNumber(trimmed, "signed-int");
    } else {
      ann[field] = trimmed === "" || trimmed === "-" ? null : parseIDNumber(trimmed, "signed-dec");
    }
    commitStateChange();
  };

  window.snapshotCurrentMonth = function () {
    const state = getState();
    const jkt = getJakartaTimeInfo();
    const activeYr = Number(state.meta.activeYear) || jkt.year;
    ensureYearStructure(activeYr);
    const m = computeMetrics();
    const row = state.monthlyHistoryByYear[activeYr][jkt.monthIndex];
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
    selectedAnalyticsYear = activeYr;
    commitStateChange(`Snapshot kinerja bulan ${MONTH_NAMES_ID[jkt.monthIndex]} ${activeYr} tersimpan`);
  };

  window.toggleYearRolloverSubmit = function () {
    const chk = document.getElementById("rollover-confirm-check");
    const btn = document.getElementById("rollover-submit-btn");
    if (btn) btn.disabled = !(chk && chk.checked);
  };

  window.openYearRolloverModal = function () {
    const state = getState();
    const m = computeMetrics();
    const oldYear = Number(state.meta.activeYear) || getJakartaTimeInfo().year;
    const nextYear = oldYear + 1;
    const mutCount = Array.isArray(state.mutations) ? state.mutations.length : 0;

    document.getElementById("rollover-new-year").value = nextYear;
    const oldYrEl = document.getElementById("rollover-old-year-label");
    if (oldYrEl) oldYrEl.textContent = String(oldYear);
    const mutEl = document.getElementById("rollover-old-mut-count");
    if (mutEl) mutEl.textContent = `${mutCount} transaksi diarsipkan (tetap aman)`;
    const ytdEl = document.getElementById("rollover-old-ytd");
    if (ytdEl) {
      ytdEl.textContent = `${formatPct(m.ytdReturnPct)} (IHSG ${formatPct(m.ihsgReturnPct)}, LQ45 ${formatPct(m.lq45ReturnPct)})`;
    }
    document.getElementById("rollover-prev-nav").textContent = formatNum(m.currentNav, 4);
    const unitsEl = document.getElementById("rollover-prev-units");
    if (unitsEl) unitsEl.textContent = `${formatNum(m.totalUnits, 4)} unit`;
    document.getElementById("rollover-prev-idx").textContent = `${formatNum(state.benchmark.ihsgEnd, 2)} / ${formatNum(state.benchmark.lq45End, 2)}`;

    const chk = document.getElementById("rollover-confirm-check");
    if (chk) chk.checked = false;
    window.toggleYearRolloverSubmit();
    openModal("modal-year-rollover");
  };

  window.handleYearRollover = function (e) {
    e.preventDefault();
    const chk = document.getElementById("rollover-confirm-check");
    if (!chk || !chk.checked) {
      if (typeof showToast === "function") {
        showToast("Centang kotak konfirmasi terlebih dahulu sebelum tutup buku.", "warning");
      }
      return;
    }
    const state = getState();
    const m = computeMetrics();
    const jkt = getJakartaTimeInfo();
    const oldYear = Number(state.meta.activeYear) || jkt.year;
    const newYear = Number(document.getElementById("rollover-new-year").value);

    if (!Number.isFinite(newYear) || newYear <= oldYear) {
      if (typeof showToast === "function") {
        showToast(`Tahun baru harus lebih besar dari tahun aktif saat ini (${oldYear}).`, "error");
      }
      return;
    }

    ensureYearStructure(oldYear);
    const oldAnn = state.annualHistory.find((a) => Number(a.year) === oldYear);
    if (oldAnn) {
      oldAnn.portfolio = Number(m.ytdReturnPct.toFixed(4));
      oldAnn.ihsg = Number(m.ihsgReturnPct.toFixed(4));
      oldAnn.lq45 = Number(m.lq45ReturnPct.toFixed(4));
    }
    const targetMonthIdx = resolveRolloverMonthIndex(oldYear, jkt.year, jkt.monthIndex);
    const oldLastMo = state.monthlyHistoryByYear[oldYear]?.[targetMonthIdx];
    if (oldLastMo && oldLastMo.portfolio === null) {
      oldLastMo.portfolio = Number(m.ytdReturnPct.toFixed(4));
      oldLastMo.ihsg = Number(m.ihsgReturnPct.toFixed(4));
      oldLastMo.lq45 = Number(m.lq45ReturnPct.toFixed(4));
    }

    state.meta.initialNav = m.currentNav > 0 ? m.currentNav : m.initNav;
    state.meta.initialUnits = m.totalUnits;
    state.meta.initialCapital = m.totalValuation;
    state.meta.activeYear = newYear;
    if (Array.isArray(state.mutations) && state.mutations.length > 0) {
      if (!state.mutationsHistoryByYear || typeof state.mutationsHistoryByYear !== "object" || Array.isArray(state.mutationsHistoryByYear)) {
        state.mutationsHistoryByYear = {};
      }
      state.mutationsHistoryByYear[oldYear] = state.mutations.map((mut) => ({ ...mut }));
    }
    state.mutations = [];

    state.benchmark.ihsgStart = state.benchmark.ihsgEnd;
    state.benchmark.lq45Start = state.benchmark.lq45End;
    ensureYearStructure(newYear);
    selectedAnalyticsYear = newYear;

    const divYearSel = document.getElementById("div-year-select");
    if (divYearSel) divYearSel.dataset.userPicked = "";
    const portoDivSel = document.getElementById("porto-div-recap-year-select");
    if (portoDivSel) portoDivSel.dataset.userPicked = "";
    if (typeof window.resetMutationsYearView === "function") window.resetMutationsYearView();

    closeModal("modal-year-rollover");
    commitStateChange(`Tutup buku ${oldYear} selesai. Tahun ${newYear} dimulai dari 0,00%`);
  };

  function renderAnalyticsTab() {
    const state = getState();
    const m = computeMetrics();
    const activeYr = Number(state.meta.activeYear) || getJakartaTimeInfo().year;
    ensureYearStructure(activeYr);

    const yearSel = document.getElementById("analytics-year-select");
    const allYears = Array.from(
      new Set([...state.annualHistory.map((a) => Number(a.year)), ...Object.keys(state.monthlyHistoryByYear).map(Number)])
    )
      .filter((y) => y >= 2000)
      .sort((a, b) => b - a);

    const viewYr = selectedAnalyticsYear && allYears.includes(selectedAnalyticsYear) ? selectedAnalyticsYear : activeYr;
    selectedAnalyticsYear = viewYr;
    ensureYearStructure(viewYr);

    if (yearSel) {
      yearSel.innerHTML = allYears.map((y) => `<option value="${y}">${y}</option>`).join("");
      yearSel.value = String(viewYr);
    }

    setNumInput("bench-ihsg-start", state.benchmark.ihsgStart, 2);
    setNumInput("bench-ihsg-end", state.benchmark.ihsgEnd, 2);
    setNumInput("bench-lq45-start", state.benchmark.lq45Start, 2);
    setNumInput("bench-lq45-end", state.benchmark.lq45End, 2);

    const ihsgBadge = document.getElementById("bench-ihsg-pct-badge");
    ihsgBadge.textContent = formatPct(m.ihsgReturnPct);
    ihsgBadge.className = `text-[11px] font-sans tabular-nums font-bold ${colorClass(m.ihsgReturnPct)}`;

    const lqBadge = document.getElementById("bench-lq45-pct-badge");
    lqBadge.textContent = formatPct(m.lq45ReturnPct);
    lqBadge.className = `text-[11px] font-sans tabular-nums font-bold ${colorClass(m.lq45ReturnPct)}`;

    ["ana-kpi-year-1", "ana-kpi-year-2", "ana-kpi-year-3", "monthly-chart-year-label", "monthly-table-year-label"].forEach((id) => {
      const el = document.getElementById(id);
      if (el) el.textContent = String(viewYr);
    });

    const annActive = state.annualHistory.find((a) => Number(a.year) === viewYr);
    const isViewingActiveYear = viewYr === activeYr;
    const portoDisplay = annActive && annActive.portfolio !== null ? annActive.portfolio : (isViewingActiveYear ? m.ytdReturnPct : 0);
    const ihsgDisplay = annActive && annActive.ihsg !== null ? annActive.ihsg : (isViewingActiveYear ? m.ihsgReturnPct : 0);
    const lq45Display = annActive && annActive.lq45 !== null ? annActive.lq45 : (isViewingActiveYear ? m.lq45ReturnPct : 0);

    const portoEl = document.getElementById("ana-kpi-porto-ytd");
    portoEl.textContent = formatPct(portoDisplay);
    portoEl.className = `text-2xl sm:text-3xl font-extrabold font-sans tabular-nums tracking-tight mt-2 ${colorClass(portoDisplay)}`;

    const ihsgEl = document.getElementById("ana-kpi-ihsg-ytd");
    ihsgEl.textContent = formatPct(ihsgDisplay);
    ihsgEl.className = `text-lg sm:text-xl font-bold font-sans tabular-nums tracking-tight mt-2 ${colorClass(ihsgDisplay)}`;
    const aIhsg = portoDisplay - ihsgDisplay;
    const aIhsgEl = document.getElementById("ana-kpi-ihsg-alpha");
    aIhsgEl.textContent = `Alpha: ${formatPct(aIhsg)}`;
    aIhsgEl.className = `text-xs font-sans tabular-nums mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.05] ${colorClass(aIhsg)}`;

    const lqEl = document.getElementById("ana-kpi-lq45-ytd");
    lqEl.textContent = formatPct(lq45Display);
    lqEl.className = `text-lg sm:text-xl font-bold font-sans tabular-nums tracking-tight mt-2 ${colorClass(lq45Display)}`;
    const aLq = portoDisplay - lq45Display;
    const aLqEl = document.getElementById("ana-kpi-lq45-alpha");
    aLqEl.textContent = `Alpha: ${formatPct(aLq)}`;
    aLqEl.className = `text-xs font-sans tabular-nums mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.05] ${colorClass(aLq)}`;

    const allTimeTopup = state.annualHistory.reduce((s, a) => s + (Number(a.topUp) || 0), 0);
    const activeYrTopup = annActive ? Number(annActive.topUp) || 0 : 0;
    document.getElementById("ana-kpi-total-topup").textContent = formatIDR(allTimeTopup);
    document.getElementById("ana-kpi-topup-year-sub").textContent = `Tahun ${viewYr}: ${formatIDR(activeYrTopup)}`;
    document.getElementById("annual-topup-chart-badge").textContent = `Total: ${formatIDR(allTimeTopup)}`;

    // All-Time Gain & Multi-Year CAGR Cards
    const allTime = computeAllTimeMetrics(state, m);
    const capGainEl = document.getElementById("ana-alltime-capgain");
    if (capGainEl) {
      capGainEl.textContent = formatSignedIDR(allTime.allTimeCapitalGain);
      capGainEl.className = `text-lg sm:text-xl font-extrabold font-sans tabular-nums tracking-tight mt-1.5 ${colorClass(allTime.allTimeCapitalGain)}`;
    }
    const capGainSub = document.getElementById("ana-alltime-capgain-sub");
    if (capGainSub) {
      capGainSub.textContent = `${formatPct(allTime.allTimeCapitalGainPct)} dari Modal ${formatCompactIDR(allTime.allTimePaidIn)}`;
    }

    const totRetEl = document.getElementById("ana-alltime-totalret");
    if (totRetEl) {
      totRetEl.textContent = formatSignedIDR(allTime.allTimeTotalReturn);
      totRetEl.className = `text-lg sm:text-xl font-extrabold font-sans tabular-nums tracking-tight mt-1.5 ${colorClass(allTime.allTimeTotalReturn)}`;
    }
    const totRetSub = document.getElementById("ana-alltime-totalret-sub");
    if (totRetSub) {
      let divShareSuffix = "";
      if (allTime.allTimeTotalReturn > 0 && m.totalDividendsReceived > 0) {
        divShareSuffix =
          m.totalDividendsReceived >= allTime.allTimeTotalReturn
            ? " (menopang penuh hasil bersih)"
            : ` (${formatNum((m.totalDividendsReceived / allTime.allTimeTotalReturn) * 100, 1)}% dari hasil bersih)`;
      }
      totRetSub.textContent = `${formatPct(allTime.allTimeTotalReturnPct)} • Dividen: ${formatCompactIDR(m.totalDividendsReceived)}${divShareSuffix}`;
    }

    const dd = computeDrawdownMetrics(state.navHistory, state.monthlyHistoryByYear);
    const ddEl = document.getElementById("ana-max-drawdown");
    const ddSubEl = document.getElementById("ana-max-drawdown-sub");
    if (ddEl) {
      if (dd.source === "none" || dd.maxDrawdownPct === null) {
        ddEl.textContent = "—";
        ddEl.className = "text-lg sm:text-xl font-extrabold font-sans tabular-nums tracking-tight mt-1.5 text-slate-400 dark:text-[#8E9BA8]";
      } else {
        ddEl.textContent = `${formatNum(dd.maxDrawdownPct, 2)}%`;
        ddEl.className = `text-lg sm:text-xl font-extrabold font-sans tabular-nums tracking-tight mt-1.5 ${dd.maxDrawdownPct < -0.0001 ? "text-rose-500" : "text-emerald-500"}`;
      }
    }
    if (ddSubEl) {
      if (dd.source === "none" || dd.currentDrawdownPct === null) {
        ddSubEl.textContent = "Butuh ≥2 data historis";
      } else {
        const basisLabel = dd.source === "daily" ? "Harian" : "Bulanan";
        ddSubEl.textContent = `Saat ini: ${formatNum(dd.currentDrawdownPct, 2)}% • Basis: ${basisLabel}`;
      }
    }

    const cagrEl = document.getElementById("ana-alltime-cagr");
    if (cagrEl) {
      cagrEl.textContent = `${formatPct(allTime.cagrPct)} / thn`;
      cagrEl.className = `text-lg sm:text-xl font-extrabold font-sans tabular-nums tracking-tight mt-1.5 ${colorClass(allTime.cagrPct)}`;
    }
    const cagrSub = document.getElementById("ana-alltime-cagr-sub");
    if (cagrSub) {
      const spanTxt = allTime.startYear && allTime.endYear ? `${allTime.startYear}–${allTime.endYear} (${allTime.yearsCount} thn)` : "Belum ada data";
      cagrSub.textContent = `Kumulatif: ${formatPct(allTime.cumulativeTwrPct)} • ${spanTxt}`;
    }

    const alphaEl = document.getElementById("ana-alltime-alpha");
    if (alphaEl) {
      alphaEl.textContent = formatPct(allTime.cagrAlphaIhsg);
      alphaEl.className = `text-lg sm:text-xl font-extrabold font-sans tabular-nums tracking-tight mt-1.5 ${colorClass(allTime.cagrAlphaIhsg)}`;
    }
    const alphaSub = document.getElementById("ana-alltime-alpha-sub");
    if (alphaSub) {
      alphaSub.textContent = `IHSG CAGR: ${formatPct(allTime.ihsgCagrPct)} / thn`;
    }

    // Historical Daily NAV Curve
    renderNavHistoryChart();

    // Monthly Chart & Editable Table
    const monthRows = state.monthlyHistoryByYear[viewYr] || [];
    const mBody = document.getElementById("monthly-history-table-body");
    mBody.innerHTML = monthRows
      .map((r) => {
        const aI = r.portfolio !== null && r.ihsg !== null ? r.portfolio - r.ihsg : null;
        const aL = r.portfolio !== null && r.lq45 !== null ? r.portfolio - r.lq45 : null;
        return `
          <tr class="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors">
            <td class="py-2.5 px-5 font-sans font-bold text-slate-900 dark:text-[#EEF2F6]">${MONTH_NAMES_ID[r.monthIndex]}</td>
            <td class="py-2 px-4 text-right">
              <input type="text" inputmode="decimal" data-num-input="signed-dec" data-num-decimals="2" data-num-min-decimals="2" value="${r.portfolio !== null ? formatNum(r.portfolio, 2) : ""}" placeholder="—" data-onchange="updateMonthlyHistoryCell(${viewYr}, ${r.monthIndex}, 'portfolio', this.value)" class="w-24 px-2 py-1 rounded-md text-right font-sans tabular-nums font-semibold bg-transparent hover:bg-slate-100 dark:hover:bg-[#0C1117] border border-transparent focus:border-[#10B981] focus:outline-none ${r.portfolio !== null ? colorClass(r.portfolio) : "text-slate-400 dark:text-[#8E9BA8]"}" />
            </td>
            <td class="py-2 px-4 text-right">
              <input type="text" inputmode="decimal" data-num-input="signed-dec" data-num-decimals="2" data-num-min-decimals="2" value="${r.ihsg !== null ? formatNum(r.ihsg, 2) : ""}" placeholder="—" data-onchange="updateMonthlyHistoryCell(${viewYr}, ${r.monthIndex}, 'ihsg', this.value)" class="w-24 px-2 py-1 rounded-md text-right font-sans tabular-nums bg-transparent hover:bg-slate-100 dark:hover:bg-[#0C1117] border border-transparent focus:border-sky-500 focus:outline-none ${r.ihsg !== null ? colorClass(r.ihsg) : "text-slate-400 dark:text-[#8E9BA8]"}" />
            </td>
            <td class="py-2 px-4 text-right">
              <input type="text" inputmode="decimal" data-num-input="signed-dec" data-num-decimals="2" data-num-min-decimals="2" value="${r.lq45 !== null ? formatNum(r.lq45, 2) : ""}" placeholder="—" data-onchange="updateMonthlyHistoryCell(${viewYr}, ${r.monthIndex}, 'lq45', this.value)" class="w-24 px-2 py-1 rounded-md text-right font-sans tabular-nums bg-transparent hover:bg-slate-100 dark:hover:bg-[#0C1117] border border-transparent focus:border-amber-500 focus:outline-none ${r.lq45 !== null ? colorClass(r.lq45) : "text-slate-400 dark:text-[#8E9BA8]"}" />
            </td>
            <td class="py-2.5 px-4 text-right font-sans tabular-nums font-semibold ${aI !== null ? colorClass(aI) : "text-slate-400 dark:text-[#8E9BA8]"}">${aI !== null ? formatPct(aI) : "—"}</td>
            <td class="py-2.5 px-5 text-right font-sans tabular-nums font-semibold ${aL !== null ? colorClass(aL) : "text-slate-400 dark:text-[#8E9BA8]"}">${aL !== null ? formatPct(aL) : "—"}</td>
          </tr>
        `;
      })
      .join("");

    const moCanvas = document.getElementById("chart-monthly-performance");
    if (moCanvas) {
      updateOrCreateChart("monthlyPerf", moCanvas, {
        type: "line",
        data: {
          labels: monthRows.map((r) => r.month),
          datasets: [
            { label: "Portofolio (%)", data: monthRows.map((r) => r.portfolio), borderColor: "#10b981", backgroundColor: "#10b981", tension: 0.25, spanGaps: true },
            { label: "IHSG (%)", data: monthRows.map((r) => r.ihsg), borderColor: "#38bdf8", backgroundColor: "#38bdf8", tension: 0.25, spanGaps: true },
            { label: "LQ45 (%)", data: monthRows.map((r) => r.lq45), borderColor: "#f59e0b", backgroundColor: "#f59e0b", tension: 0.25, spanGaps: true }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 } }, grid: { display: false } },
            y: { ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 }, callback: (v) => `${formatNum(v, 1)}%` }, grid: { color: getChartGridColor() } }
          },
          plugins: {
            legend: { labels: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 } } },
            tooltip: { callbacks: { label: (tCtx) => ` ${tCtx.dataset.label}: ${formatPct(tCtx.raw)}` } }
          }
        }
      });
    }

    // Annual Charts & Table
    const annList = [...state.annualHistory].sort((a, b) => a.year - b.year);
    let cumTopUp = 0;
    const cumSeries = [];
    const aBody = document.getElementById("annual-history-table-body");
    aBody.innerHTML = annList
      .map((a) => {
        const top = Number(a.topUp) || 0;
        cumTopUp += top;
        cumSeries.push(cumTopUp);
        const alphaI = a.portfolio !== null && a.ihsg !== null ? a.portfolio - a.ihsg : null;
        return `
          <tr class="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors">
            <td class="py-2.5 px-5 font-sans tabular-nums font-bold text-slate-900 dark:text-[#EEF2F6]">${a.year}</td>
            <td class="py-2.5 px-4 text-right font-sans tabular-nums font-bold ${a.portfolio !== null ? colorClass(a.portfolio) : "text-slate-400 dark:text-[#8E9BA8]"}">${a.portfolio !== null ? formatPct(a.portfolio) : "—"}</td>
            <td class="py-2.5 px-4 text-right font-sans tabular-nums ${a.ihsg !== null ? colorClass(a.ihsg) : "text-slate-400 dark:text-[#8E9BA8]"}">${a.ihsg !== null ? formatPct(a.ihsg) : "—"}</td>
            <td class="py-2.5 px-4 text-right font-sans tabular-nums ${a.lq45 !== null ? colorClass(a.lq45) : "text-slate-400 dark:text-[#8E9BA8]"}">${a.lq45 !== null ? formatPct(a.lq45) : "—"}</td>
            <td class="py-2.5 px-4 text-right font-sans tabular-nums font-semibold ${alphaI !== null ? colorClass(alphaI) : "text-slate-400 dark:text-[#8E9BA8]"}">${alphaI !== null ? formatPct(alphaI) : "—"}</td>
            <td class="py-2 px-4 text-right">
              <input type="text" inputmode="numeric" data-num-input="signed-int" value="${Math.round(top).toLocaleString("id-ID")}" data-onchange="updateAnnualHistoryCell(${a.year}, 'topUp', this.value)" class="w-32 px-2 py-1 rounded-md text-right font-sans tabular-nums text-slate-800 dark:text-[#EEF2F6] bg-transparent hover:bg-slate-100 dark:hover:bg-[#0C1117] border border-transparent focus:border-[#10B981] focus:outline-none" />
            </td>
            <td class="py-2.5 px-5 text-right font-sans tabular-nums font-bold text-indigo-600 dark:text-indigo-400">${formatIDR(cumTopUp)}</td>
          </tr>
        `;
      })
      .join("");

    document.getElementById("annual-history-table-foot").innerHTML = `
      <tr>
        <td colspan="5" class="py-3.5 px-5 text-slate-900 dark:text-[#EEF2F6]">Total Akumulasi Setoran Modal Bersih</td>
        <td class="py-3.5 px-4 text-right font-sans tabular-nums text-slate-900 dark:text-[#EEF2F6]">${formatIDR(allTimeTopup)}</td>
        <td class="py-3.5 px-5 text-right font-sans tabular-nums text-indigo-600 dark:text-indigo-400">${formatIDR(cumTopUp)}</td>
      </tr>
    `;

    const annPerfCanvas = document.getElementById("chart-annual-performance");
    if (annPerfCanvas) {
      const perfYears = annList.filter((a) => a.portfolio !== null || a.ihsg !== null);
      updateOrCreateChart("annualPerf", annPerfCanvas, {
        type: "bar",
        data: {
          labels: perfYears.map((a) => String(a.year)),
          datasets: [
            { label: "Portofolio", data: perfYears.map((a) => a.portfolio), backgroundColor: "#10b981", borderRadius: 4 },
            { label: "IHSG", data: perfYears.map((a) => a.ihsg), backgroundColor: "#38bdf8", borderRadius: 4 },
            { label: "LQ45", data: perfYears.map((a) => a.lq45), backgroundColor: "#f59e0b", borderRadius: 4 }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 } }, grid: { display: false } },
            y: { ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 }, callback: (v) => `${formatNum(v, 1)}%` }, grid: { color: getChartGridColor() } }
          },
          plugins: {
            legend: { labels: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 } } },
            tooltip: { callbacks: { label: (tCtx) => ` ${tCtx.dataset.label}: ${formatPct(tCtx.raw)}` } }
          }
        }
      });
    }

    const annTopCanvas = document.getElementById("chart-annual-topup");
    if (annTopCanvas) {
      updateOrCreateChart("annualTopup", annTopCanvas, {
        data: {
          labels: annList.map((a) => String(a.year)),
          datasets: [
            {
              type: "bar",
              label: "Top Up Tahunan",
              data: annList.map((a) => Number(a.topUp) || 0),
              backgroundColor: "rgba(99, 102, 241, 0.75)",
              borderRadius: 5,
              yAxisID: "y"
            },
            {
              type: "line",
              label: "Akumulasi Kumulatif",
              data: cumSeries,
              borderColor: "#10b981",
              backgroundColor: "#10b981",
              tension: 0.25,
              yAxisID: "y"
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 } }, grid: { display: false } },
            y: { ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 10 }, callback: (v) => formatCompactIDR(v) }, grid: { color: getChartGridColor() } }
          },
          plugins: {
            legend: { labels: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 } } },
            tooltip: { callbacks: { label: (tCtx) => ` ${tCtx.dataset.label}: ${formatIDR(tCtx.raw)}` } }
          }
        }
      });
    }
  }

  return { renderAnalyticsTab };
}
