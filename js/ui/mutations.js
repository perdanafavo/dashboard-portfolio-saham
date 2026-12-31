// =========================================================================
// TAB 3 UI MODULE: MUTATIONS / TOP UP & WITHDRAW (./js/ui/mutations.js)
// =========================================================================

import { MONTH_NAMES_ID, MONTH_SHORT_ID } from "../state.js";
import {
  formatNum,
  formatIDR,
  formatSignedIDR,
  formatCompactIDR,
  formatPct,
  escapeHTML,
  parseIDNumber,
  getNumInput,
  setNumInput
} from "../format.js";
import { getTodayISO } from "../storage.js";
import { CHART_FONT_FAMILY, upsertChart, getChartTextColor, getChartGridColor } from "../charts.js";

export function createMutationsUI(ctx) {
  let selectedMutationsYear = null;

  window.onMutationsYearChange = function (val) {
    selectedMutationsYear = val === "active" || !val ? null : Number(val);
    renderMutationsTab();
  };

  window.resetMutationsYearView = function () {
    selectedMutationsYear = null;
  };

  window.getSelectedMutationsViewYear = function () {
    return selectedMutationsYear;
  };

  function updateMutationPreview() {
    const m = ctx.computeMetrics();
    const type = document.getElementById("mut-type")?.value || "TOPUP";
    const amount = Math.max(0, getNumInput("mut-amount"));
    const rawNav = getNumInput("mut-nav-price");
    const nav = rawNav > 0 ? rawNav : (m.currentNav > 0 ? m.currentNav : m.initNav);
    const delta = nav > 0 ? amount / nav : 0;
    const signedDelta = type === "TOPUP" ? delta : -delta;
    const afterUnits = Math.max(0, m.totalUnits + signedDelta);

    const navEl = document.getElementById("mut-prev-nav");
    const deltaEl = document.getElementById("mut-prev-units-delta");
    const afterEl = document.getElementById("mut-prev-units-after");

    if (navEl) navEl.textContent = formatNum(nav, 4);
    if (deltaEl) {
      deltaEl.textContent = `${signedDelta >= 0 ? "+" : ""}${formatNum(signedDelta, 4)} unit`;
      deltaEl.className = `font-sans tabular-nums ${signedDelta >= 0 ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"}`;
    }
    if (afterEl) afterEl.textContent = `${formatNum(afterUnits, 4)} unit`;
  }

  function setMutationQuickAmount(val) {
    setNumInput("mut-amount", val);
    updateMutationPreview();
  }

  function onMutationNavInput() {
    const navInp = document.getElementById("mut-nav-price");
    if (navInp) navInp.dataset.userEdited = "1";
    updateMutationPreview();
  }

  function resetMutationNavToCurrent() {
    const m = ctx.computeMetrics();
    const navInp = document.getElementById("mut-nav-price");
    if (navInp) {
      navInp.dataset.userEdited = "";
      setNumInput(navInp, m.currentNav > 0 ? m.currentNav : m.initNav, 4);
    }
    updateMutationPreview();
  }

  function syncAnnualTopUpForYear(state, yr) {
    if (!yr || yr < 2000) return;
    const activeYr = Number(state.meta?.activeYear) || 0;
    if (activeYr && yr !== activeYr) return;
    ctx.ensureYearStructure(yr);
    const ann = state.annualHistory.find((a) => Number(a.year) === yr);
    if (!ann) return;
    const netYr = state.mutations
      .filter((m) => Number(String(m.date || "").slice(0, 4)) === yr)
      .reduce((s, m) => s + (m.type === "TOPUP" ? Number(m.amount) || 0 : -(Number(m.amount) || 0)), 0);
    ann.topUp = netYr;
  }

  function handleAddMutation(e) {
    e.preventDefault();
    const state = ctx.getState();
    const m = ctx.computeMetrics();
    const date = document.getElementById("mut-date").value || getTodayISO();
    const type = document.getElementById("mut-type").value;
    const amount = Math.max(0, getNumInput("mut-amount"));
    const navInp = document.getElementById("mut-nav-price");
    const inputNav = getNumInput(navInp);
    const note = (document.getElementById("mut-note").value || "").trim();
    const adjustCash = document.getElementById("mut-adjust-cash").checked;

    if (amount <= 0) {
      ctx.showToast("Masukkan nominal mutasi yang valid.", "error");
      return;
    }
    if (!Number.isFinite(inputNav) || inputNav <= 0) {
      ctx.showToast("Masukkan Harga Unit (NAV) Eksekusi yang valid.", "error");
      return;
    }

    const navAtTime = inputNav;
    const unitsDelta = amount / navAtTime;

    if (type === "WITHDRAW") {
      if (adjustCash && amount > (Number(state.cash) || 0)) {
        ctx.showToast("Saldo Kas RDN tidak mencukupi untuk penarikan (Withdraw) ini.", "error");
        return;
      }
      if (unitsDelta > m.totalUnits + 1e-6 || amount > m.totalValuation + 1) {
        ctx.showToast("Nominal penarikan melebihi total unit / valuasi portofolio yang tersedia.", "error");
        return;
      }
    }

    const moIdx = Math.max(0, Math.min(11, (parseInt(date.split("-")[1], 10) || 1) - 1));
    const defaultMonthNote = MONTH_NAMES_ID[moIdx].toUpperCase();

    state.mutations.push({
      id: `m-${Date.now()}`,
      date,
      type,
      amount,
      navAtTime,
      unitsDelta,
      note: note || defaultMonthNote
    });

    if (adjustCash) {
      state.cash = type === "TOPUP" ? (Number(state.cash) || 0) + amount : Math.max(0, (Number(state.cash) || 0) - amount);
    }

    const yr = Number(date.slice(0, 4)) || state.meta.activeYear;
    syncAnnualTopUpForYear(state, yr);

    document.getElementById("mut-amount").value = "";
    document.getElementById("mut-note").value = "";
    if (navInp) navInp.dataset.userEdited = "";
    ctx.commitStateChange(`${type === "TOPUP" ? "Top Up" : "Withdraw"} ${formatIDR(amount)} @ NAV ${formatNum(navAtTime, 4)} dicatat`);
  }

  function updateMutationNavInline(mutId, rawVal) {
    const state = ctx.getState();
    const item = state.mutations.find((m) => m.id === mutId);
    const newNav = parseIDNumber(rawVal, "dec");
    if (!item || !Number.isFinite(newNav) || newNav <= 0) {
      renderMutationsTab();
      return;
    }
    item.navAtTime = newNav;
    item.unitsDelta = (Number(item.amount) || 0) / newNav;
    ctx.commitStateChange(`Harga Unit mutasi diperbarui ke ${formatNum(newNav, 4)}`);
  }

  function deleteMutation(mutId) {
    const state = ctx.getState();
    const idx = state.mutations.findIndex((item) => item.id === mutId);
    if (idx < 0) return;
    const item = state.mutations[idx];
    const amt = Number(item.amount) || 0;
    const isTopup = item.type === "TOPUP";
    const cashActionLabel = isTopup
      ? `Sekalian kurangi Saldo Kas RDN sebesar ${formatIDR(amt)}`
      : `Sekalian kembalikan ${formatIDR(amt)} ke Saldo Kas RDN`;
    ctx.askConfirm(
      "Hapus Riwayat Mutasi Dana?",
      `Mutasi ${item.type} sebesar ${formatIDR(amt)} akan dihapus dan unit penyertaan akan dihitung ulang.`,
      ({ checked } = {}) => {
        const curState = ctx.getState();
        const curIdx = curState.mutations.findIndex((m) => m.id === mutId);
        if (curIdx < 0) return;
        const yr = Number(String(item.date || "").slice(0, 4));
        curState.mutations.splice(curIdx, 1);
        if (checked) {
          curState.cash = isTopup
            ? Math.max(0, (Number(curState.cash) || 0) - amt)
            : (Number(curState.cash) || 0) + amt;
        }
        syncAnnualTopUpForYear(curState, yr);
        ctx.commitStateChange(checked ? "Riwayat mutasi dihapus & Saldo Kas RDN disinkronkan" : "Riwayat mutasi dihapus (Kas RDN tidak diubah)");
      },
      {
        checkboxLabel: cashActionLabel,
        checkboxChecked: true
      }
    );
  }

  function renderMutationsTab() {
    const state = ctx.getState();
    const m = ctx.computeMetrics();
    const dateInput = document.getElementById("mut-date");
    if (dateInput && !dateInput.value) dateInput.value = getTodayISO();

    const activeYr = Number(state.meta?.activeYear) || new Date().getFullYear();
    const archiveMap = state.mutationsHistoryByYear && typeof state.mutationsHistoryByYear === "object" && !Array.isArray(state.mutationsHistoryByYear)
      ? state.mutationsHistoryByYear
      : {};
    const archiveYears = Object.keys(archiveMap)
      .map(Number)
      .filter((y) => Number.isInteger(y) && y >= 2000 && y !== activeYr && Array.isArray(archiveMap[y]) && archiveMap[y].length > 0)
      .sort((a, b) => b - a);
    const isArchiveView = selectedMutationsYear !== null && archiveYears.includes(selectedMutationsYear);
    if (!isArchiveView) selectedMutationsYear = null;

    const yearSel = document.getElementById("mut-year-select");
    if (yearSel) {
      if (archiveYears.length > 0) {
        yearSel.classList.remove("hidden");
        yearSel.innerHTML = [
          `<option value="active">${activeYr} (Aktif)</option>`,
          ...archiveYears.map((y) => `<option value="${y}">${y} (Arsip)</option>`)
        ].join("");
        yearSel.value = isArchiveView ? String(selectedMutationsYear) : "active";
      } else {
        yearSel.classList.add("hidden");
      }
    }

    const archiveBook = isArchiveView ? (state.closingBooksByYear?.[selectedMutationsYear] || null) : null;
    const archiveBanner = document.getElementById("mut-archive-banner");
    if (archiveBanner) {
      if (isArchiveView) {
        archiveBanner.classList.remove("hidden");
        archiveBanner.textContent = archiveBook
          ? `Mode Arsip Tahun ${selectedMutationsYear} (Hanya Baca) — dilengkapi Saldo Awal & Penutupan dari Buku Tutup Tahun ${selectedMutationsYear}.`
          : `Mode Arsip Tahun ${selectedMutationsYear} (Hanya Baca) — riwayat ini sudah dikunci saat Tutup Buku.`;
      } else {
        archiveBanner.classList.add("hidden");
      }
    }

    const activeList = isArchiveView ? archiveMap[selectedMutationsYear] : state.mutations;
    let totalTopup = 0;
    let topupCount = 0;
    let totalWithdraw = 0;
    let withdrawCount = 0;

    for (const mut of activeList) {
      const amt = Number(mut.amount) || 0;
      if (mut.type === "TOPUP") {
        totalTopup += amt;
        topupCount++;
      } else {
        totalWithdraw += amt;
        withdrawCount++;
      }
    }

    const startCap = isArchiveView ? (archiveBook ? Number(archiveBook.summary.initialCapital) || 0 : 0) : m.initCap;
    const startNav = isArchiveView ? (archiveBook ? Number(archiveBook.summary.initialNav) || 0 : 0) : m.initNav;
    const startUnits = isArchiveView ? (archiveBook ? Number(archiveBook.summary.initialUnits) || 0 : 0) : m.initUnits;

    const sorted = [...activeList].sort((a, b) => String(a.date).localeCompare(String(b.date)));
    let runningPaidIn = startCap;
    let runningUnits = startUnits;
    let viewTopup = 0;
    let viewWithdraw = 0;

    const tbody = document.getElementById("mutations-table-body");
    const showOpeningRow = !isArchiveView || Boolean(archiveBook);
    let rowsHTML = !showOpeningRow
      ? ""
      : `
      <tr class="bg-slate-50/50 dark:bg-[#0C1117]/40">
        <td class="sticky-col-first py-3 px-4 font-sans tabular-nums text-xs font-medium text-slate-500 dark:text-[#8E9BA8] whitespace-nowrap">Saldo Awal${isArchiveView ? ` ${selectedMutationsYear}` : ""}</td>
        <td class="py-3 px-3 text-slate-600 dark:text-[#EEF2F6]">Modal Awal Dasar Unit${isArchiveView ? ` (${selectedMutationsYear})` : ""}</td>
        <td class="py-3 px-3"><span class="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-slate-200/80 dark:bg-[#0C1117] text-slate-700 dark:text-[#8E9BA8] border border-slate-300/60 dark:border-white/[0.08]">Awal</span></td>
        <td class="py-3 px-3 text-right font-sans tabular-nums text-slate-700 dark:text-[#EEF2F6] whitespace-nowrap">${formatIDR(startCap)}</td>
        <td class="py-3 px-3 text-right font-sans tabular-nums text-slate-600 dark:text-[#8E9BA8] whitespace-nowrap">${formatNum(startNav, 4)}</td>
        <td class="py-3 px-3 text-right font-sans tabular-nums text-sky-600 dark:text-sky-400 whitespace-nowrap">+${formatNum(startUnits, 4)}</td>
        <td class="py-3 px-3 text-right font-sans tabular-nums font-semibold text-slate-900 dark:text-[#EEF2F6] whitespace-nowrap">${formatIDR(runningPaidIn)}</td>
        <td class="py-3 px-3 text-right font-sans tabular-nums font-semibold text-slate-900 dark:text-[#EEF2F6] whitespace-nowrap">${formatNum(runningUnits, 4)}</td>
        <td class="py-3 px-4 text-center text-slate-400 dark:text-[#8E9BA8]">—</td>
      </tr>
    `;

    const chartLabels = ["AWAL"];
    const chartTopupData = [0];
    const chartWithdrawData = [0];
    const chartUnitsData = [Number(runningUnits.toFixed(2))];

    for (const mut of sorted) {
      const amt = Number(mut.amount) || 0;
      const delta = Number(mut.unitsDelta) || 0;
      const isTopup = mut.type === "TOPUP";
      if (isTopup) viewTopup += amt; else viewWithdraw += amt;
      runningPaidIn += isTopup ? amt : -amt;
      runningUnits += isTopup ? delta : -delta;

      const moIdx = Math.max(0, Math.min(11, (parseInt(String(mut.date).split("-")[1], 10) || 1) - 1));
      chartLabels.push(`${MONTH_SHORT_ID[moIdx]} ${String(mut.date).slice(2, 4)}`);
      chartTopupData.push(isTopup ? amt : 0);
      chartWithdrawData.push(!isTopup ? -amt : 0);
      chartUnitsData.push(Number(runningUnits.toFixed(2)));

      const navCellHTML = isArchiveView
        ? `<span class="font-sans tabular-nums text-slate-700 dark:text-[#EEF2F6]">${formatNum(mut.navAtTime, 4)}</span>`
        : `<input
              type="text"
              inputmode="decimal"
              data-num-input="dec"
              data-num-decimals="4"
              data-num-min-decimals="4"
              value="${formatNum(mut.navAtTime, 4)}"
              data-onchange="updateMutationNavInline('${escapeHTML(mut.id)}', this.value)"
              title="Klik untuk koreksi Harga Unit (NAV) eksekusi"
              class="w-24 px-2 py-1 rounded-md text-right font-sans tabular-nums bg-transparent hover:bg-slate-100 dark:hover:bg-[#0C1117] border border-transparent focus:border-[#10B981] focus:outline-none text-slate-700 dark:text-[#EEF2F6]"
            />`;
      const actionCellHTML = isArchiveView
        ? `<span class="text-slate-400 dark:text-[#8E9BA8]">—</span>`
        : `<button type="button" data-onclick="deleteMutation('${escapeHTML(mut.id)}')" aria-label="Hapus mutasi ${escapeHTML(mut.date)}" class="p-1.5 rounded-md hover:bg-rose-500/15 text-slate-400 dark:text-[#8E9BA8] hover:text-rose-400" title="Hapus mutasi">
              <i data-lucide="trash-2" class="w-3.5 h-3.5"></i>
            </button>`;

      rowsHTML += `
        <tr class="hover:bg-slate-50/80 dark:hover:bg-white/[0.03] transition-colors">
          <td class="sticky-col-first py-3 px-4 font-sans tabular-nums whitespace-nowrap">
            <div class="font-bold text-slate-900 dark:text-[#EEF2F6] text-xs">${MONTH_NAMES_ID[moIdx]} ${String(mut.date).slice(0, 4)}</div>
            <div class="text-[11px] text-slate-400 dark:text-[#8E9BA8]">${escapeHTML(mut.date)}</div>
          </td>
          <td class="py-3 px-3 text-slate-700 dark:text-[#EEF2F6]">${escapeHTML(mut.note || "")}</td>
          <td class="py-3 px-3 whitespace-nowrap">
            <span class="px-2 py-0.5 rounded-md text-[11px] font-semibold border ${
              isTopup ? "bg-[#10B981]/10 text-emerald-600 dark:text-[#10B981] border-[#10B981]/25" : "bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/25"
            }">${isTopup ? "Top Up" : "Withdraw"}</span>
          </td>
          <td class="py-3 px-3 text-right font-sans tabular-nums font-bold whitespace-nowrap ${isTopup ? "text-emerald-600 dark:text-[#10B981]" : "text-rose-600 dark:text-rose-400"}">
            ${isTopup ? "+" : "-"}${formatIDR(amt)}
          </td>
          <td class="py-2 px-3 text-right font-sans tabular-nums text-slate-600 dark:text-[#EEF2F6] whitespace-nowrap">
            ${navCellHTML}
          </td>
          <td class="py-3 px-3 text-right font-sans tabular-nums whitespace-nowrap ${isTopup ? "text-emerald-600 dark:text-[#10B981]" : "text-rose-600 dark:text-rose-400"}">
            ${isTopup ? "+" : "-"}${formatNum(delta, 4)}
          </td>
          <td class="py-3 px-3 text-right font-sans tabular-nums font-semibold text-slate-900 dark:text-[#EEF2F6] whitespace-nowrap">${formatIDR(runningPaidIn)}</td>
          <td class="py-3 px-3 text-right font-sans tabular-nums font-semibold text-sky-600 dark:text-sky-400 whitespace-nowrap">${formatNum(runningUnits, 4)}</td>
          <td class="py-3 px-4 text-center">
            ${actionCellHTML}
          </td>
        </tr>
      `;
    }
    tbody.innerHTML = rowsHTML;

    // Sync top 4 KPI cards & summary badge to the selected year (active or archive)
    const displayPaidIn = isArchiveView ? runningPaidIn : m.totalPaidInCapital;
    const displayUnits = isArchiveView ? (archiveBook ? archiveBook.summary.endingUnits : runningUnits) : m.totalUnits;
    const displayNavLabel = isArchiveView
      ? (archiveBook ? `NAV Penutupan ${selectedMutationsYear}: ${formatNum(archiveBook.summary.endingNav, 4)}` : `Arsip Mutasi ${selectedMutationsYear}`)
      : `NAV Saat Ini: ${formatNum(m.currentNav, 4)}`;

    document.getElementById("mut-kpi-paidin").textContent = formatIDR(displayPaidIn);
    document.getElementById("mut-kpi-paidin-sub").textContent = `Modal Awal${isArchiveView ? ` ${selectedMutationsYear}` : ""}: ${formatIDR(startCap)}`;
    document.getElementById("mut-kpi-total-topup").textContent = `+${formatIDR(totalTopup)}`;
    document.getElementById("mut-kpi-topup-count").textContent = `${topupCount}x transaksi masuk${isArchiveView ? ` (${selectedMutationsYear})` : ""}`;
    document.getElementById("mut-kpi-total-withdraw").textContent = formatIDR(totalWithdraw);
    document.getElementById("mut-kpi-withdraw-count").textContent = `${withdrawCount}x penarikan dana${isArchiveView ? ` (${selectedMutationsYear})` : ""}`;
    document.getElementById("mut-kpi-total-units").textContent = formatNum(displayUnits, 4);
    document.getElementById("mut-kpi-nav-sub").textContent = displayNavLabel;

    const sampleUnits = m.currentNav > 0 ? 10000000 / m.currentNav : 0;
    const neutAmtEl = document.getElementById("mut-neutrality-amount");
    if (neutAmtEl) neutAmtEl.textContent = `+${formatCompactIDR(10000000)}`;
    document.getElementById("mut-neutrality-nav").textContent = formatNum(m.currentNav, 4);
    document.getElementById("mut-neutrality-units").textContent = `+${formatNum(sampleUnits, 4)} unit`;
    document.getElementById("mut-neutrality-twr").textContent = formatPct(m.ytdReturnPct);

    document.getElementById("mut-summary-badge").innerHTML = isArchiveView
      ? `Modal Akhir Arsip ${selectedMutationsYear}: <strong class="text-slate-900 dark:text-[#EEF2F6]">${formatIDR(displayPaidIn)}</strong>`
      : `Total Modal Disetor: <strong class="text-slate-900 dark:text-[#EEF2F6]">${formatIDR(m.totalPaidInCapital)}</strong>`;
    const mutNavInp = document.getElementById("mut-nav-price");
    if (mutNavInp && mutNavInp.dataset.userEdited !== "1") {
      setNumInput(mutNavInp, m.currentNav > 0 ? m.currentNav : m.initNav, 4);
    }
    updateMutationPreview();

    const totalUnitDiff = isArchiveView ? (runningUnits - startUnits) : (m.totalUnits - m.initUnits);
    const totalUnitDiffLabel = `${totalUnitDiff > 0 ? "+" : totalUnitDiff < 0 ? "-" : ""}${formatNum(Math.abs(totalUnitDiff), 4)} unit`;
    document.getElementById("mutations-table-foot").innerHTML = isArchiveView
      ? `
      <tr>
        <td colspan="3" class="py-3.5 px-4 text-slate-900 dark:text-[#EEF2F6]">Total Mutasi Arsip ${selectedMutationsYear}</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-emerald-600 dark:text-[#10B981] whitespace-nowrap">${formatSignedIDR(viewTopup - viewWithdraw)}</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-slate-400 dark:text-[#8E9BA8]">—</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-sky-600 dark:text-sky-400 whitespace-nowrap">${totalUnitDiffLabel}</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-slate-900 dark:text-[#EEF2F6] whitespace-nowrap">${formatIDR(runningPaidIn)}</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-sky-600 dark:text-sky-400 whitespace-nowrap">${formatNum(runningUnits, 4)}</td>
        <td></td>
      </tr>
    `
      : `
      <tr>
        <td colspan="3" class="py-3.5 px-4 text-slate-900 dark:text-[#EEF2F6]">Total Akumulasi Modal &amp; Unit Penyertaan</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-emerald-600 dark:text-[#10B981] whitespace-nowrap">${formatSignedIDR(totalTopup - totalWithdraw)}</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-slate-400 dark:text-[#8E9BA8]">—</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-sky-600 dark:text-sky-400 whitespace-nowrap">${totalUnitDiffLabel}</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-slate-900 dark:text-[#EEF2F6] whitespace-nowrap">${formatIDR(m.totalPaidInCapital)}</td>
        <td class="py-3.5 px-3 text-right font-sans tabular-nums text-sky-600 dark:text-sky-400 whitespace-nowrap">${formatNum(m.totalUnits, 4)}</td>
        <td></td>
      </tr>
    `;

    const canvas = document.getElementById("chart-mutations");
    if (canvas) {
      upsertChart(ctx.charts, "mutations", canvas, {
        data: {
          labels: chartLabels,
          datasets: [
            {
              type: "bar",
              label: "Top Up",
              data: chartTopupData,
              backgroundColor: "rgba(16, 185, 129, 0.75)",
              borderRadius: 4,
              yAxisID: "y"
            },
            {
              type: "bar",
              label: "Withdraw",
              data: chartWithdrawData,
              backgroundColor: "rgba(244, 63, 94, 0.75)",
              borderRadius: 4,
              yAxisID: "y"
            },
            {
              type: "line",
              label: "Akumulasi Unit",
              data: chartUnitsData,
              borderColor: "#38bdf8",
              backgroundColor: "#38bdf8",
              tension: 0.3,
              pointRadius: 3,
              yAxisID: "y1"
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 10 } }, grid: { display: false } },
            y: {
              position: "left",
              suggestedMin: 0,
              suggestedMax: Math.max(1000000, ...chartTopupData, ...chartWithdrawData.map(Math.abs)),
              ticks: { color: getChartTextColor(), font: { family: CHART_FONT_FAMILY, size: 11 }, callback: (v) => formatCompactIDR(v) },
              grid: { color: getChartGridColor() }
            },
            y1: {
              position: "right",
              ticks: { color: "#38bdf8", font: { family: CHART_FONT_FAMILY, size: 11 }, callback: (v) => formatNum(v, 0) },
              grid: { drawOnChartArea: false }
            }
          },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: (tCtx) =>
                  tCtx.dataset.yAxisID === "y1"
                    ? ` ${tCtx.dataset.label}: ${formatNum(tCtx.raw, 4)} unit`
                    : ` ${tCtx.dataset.label}: ${formatSignedIDR(tCtx.raw)}`
              }
            }
          }
        }
      });
    }
    window.lucide?.createIcons?.();
  }

  window.setMutationQuickAmount = setMutationQuickAmount;
  window.onMutationNavInput = onMutationNavInput;
  window.resetMutationNavToCurrent = resetMutationNavToCurrent;
  window.updateMutationPreview = updateMutationPreview;
  window.handleAddMutation = handleAddMutation;
  window.updateMutationNavInline = updateMutationNavInline;
  window.deleteMutation = deleteMutation;

  return { renderMutationsTab };
}
