// =========================================================================
// TAB 1 MODALS & CRUD HANDLERS (./js/ui/portfolio-modals.js)
// Buy, Sell, Edit Holding, Stock Split, Bulk/Inline Price, Cash, Baseline
// =========================================================================

import { calculateIPOTBuyFee, calculateIPOTSellFee, computeStockSplit } from "../nav-engine.js";
import {
  formatNum,
  formatIDR,
  formatSignedIDR,
  formatPct,
  colorClass,
  escapeHTML,
  parseIDNumber,
  getNumInput,
  setNumInput
} from "../format.js";
import { getTodayISO } from "../storage.js";

export function registerPortfolioModals(ctx, { renderPortfolioTab }) {
  const {
    getState,
    computeMetrics,
    commitStateChange,
    showToast,
    openModal,
    closeModal,
    askConfirm
  } = ctx;

  // --- BUY STOCK MODAL ---
  window.openBuyModal = function (holdingId = null) {
    const state = getState();
    const titleEl = document.getElementById("modal-buy-title");
    const tickerInput = document.getElementById("buy-ticker");
    const nameInput = document.getElementById("buy-name");
    const sectorInput = document.getElementById("buy-sector");
    const qtyInput = document.getElementById("buy-qty");
    const priceInput = document.getElementById("buy-price");

    if (holdingId) {
      const h = state.holdings.find((item) => item.id === holdingId);
      if (h) {
        titleEl.textContent = `Tambah Posisi (Average): ${h.ticker}`;
        tickerInput.value = h.ticker;
        nameInput.value = h.name || "";
        if (sectorInput) sectorInput.value = h.sector || "";
        qtyInput.value = "";
        setNumInput(priceInput, h.currentPrice || "");
      }
    } else {
      titleEl.textContent = "Beli / Tambah Posisi Saham";
      tickerInput.value = "";
      nameInput.value = "";
      if (sectorInput) sectorInput.value = "";
      qtyInput.value = "";
      priceInput.value = "";
    }

    document.getElementById("buy-unit-mode").value = "LOT";
    document.getElementById("buy-fee-preset").value = "IPOT";
    setNumInput("buy-fee", 0.19, 2);
    document.getElementById("buy-deduct-cash").checked = true;
    window.updateBuyPreview();
    openModal("modal-buy");
  };

  window.onBuyFeePresetChange = function () {
    const preset = document.getElementById("buy-fee-preset").value;
    if (preset === "IPOT") setNumInput("buy-fee", 0.19, 2);
    else if (preset === "ZERO") setNumInput("buy-fee", 0);
    window.updateBuyPreview();
  };

  window.onBuyFeeManualInput = function () {
    const val = getNumInput("buy-fee");
    const presetEl = document.getElementById("buy-fee-preset");
    if (val === 0.19) presetEl.value = "IPOT";
    else if (val === 0) presetEl.value = "ZERO";
    else presetEl.value = "CUSTOM";
    window.updateBuyPreview();
  };

  window.updateBuyPreview = function () {
    const state = getState();
    const ticker = (document.getElementById("buy-ticker").value || "").toUpperCase().replace(/[^A-Z0-9.-]/g, "").slice(0, 12);
    const mode = document.getElementById("buy-unit-mode").value;
    const qty = Math.max(0, getNumInput("buy-qty"));
    const price = Math.max(0, getNumInput("buy-price"));
    const feePct = Math.max(0, getNumInput("buy-fee"));
    const deductCash = document.getElementById("buy-deduct-cash").checked;

    const shares = mode === "LOT" ? qty * 100 : qty;
    const tradeAmount = shares * price;
    const feeCalc = calculateIPOTBuyFee(tradeAmount, feePct);

    const existing = state.holdings.find((h) => h.ticker === ticker);
    const oldShares = existing ? Number(existing.shares) || 0 : 0;
    const oldCost = existing ? oldShares * (Number(existing.avgPrice) || 0) : 0;
    const newTotalShares = oldShares + shares;
    const newAvg = newTotalShares > 0 ? (oldCost + feeCalc.netAmount) / newTotalShares : 0;
    const remainingCash = deductCash ? (Number(state.cash) || 0) - feeCalc.netAmount : Number(state.cash) || 0;

    document.getElementById("buy-prev-shares").textContent = `${shares.toLocaleString("id-ID")} lembar (${formatNum(shares / 100, 2)} lot)`;
    document.getElementById("buy-prev-trade-amount").textContent = formatIDR(feeCalc.tradeAmount);
    document.getElementById("buy-prev-broker").textContent = formatIDR(feeCalc.brokerFee);
    document.getElementById("buy-prev-levy").textContent = formatIDR(feeCalc.levyFee);
    document.getElementById("buy-prev-kpei").textContent = formatIDR(feeCalc.kpeiFee);
    document.getElementById("buy-prev-dpp").textContent = formatIDR(feeCalc.dpp);
    document.getElementById("buy-prev-vat").textContent = formatIDR(feeCalc.vat12);
    document.getElementById("buy-prev-total-fee").textContent = formatIDR(feeCalc.totalFee);
    document.getElementById("buy-prev-total").textContent = formatIDR(feeCalc.netAmount);
    document.getElementById("buy-prev-newavg").textContent = `Rp ${formatNum(newAvg, 2)}`;

    const cashEl = document.getElementById("buy-prev-cash");
    cashEl.textContent = formatIDR(remainingCash);
    cashEl.className = `font-sans tabular-nums font-semibold ${remainingCash < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-[#EEF2F6]"}`;
  };

  window.handleBuyStock = function (e) {
    e.preventDefault();
    const state = getState();
    const ticker = (document.getElementById("buy-ticker").value || "").toUpperCase().replace(/[^A-Z0-9.-]/g, "").slice(0, 12);
    const name = (document.getElementById("buy-name").value || "").trim();
    const sector = (document.getElementById("buy-sector")?.value || "").replace(/[<>]/g, "").trim().slice(0, 80);
    const mode = document.getElementById("buy-unit-mode").value;
    const qty = Math.max(0, getNumInput("buy-qty"));
    const price = Math.max(0, getNumInput("buy-price"));
    const feePct = Math.max(0, getNumInput("buy-fee"));
    const deductCash = document.getElementById("buy-deduct-cash").checked;

    const shares = mode === "LOT" ? qty * 100 : qty;
    if (!ticker || shares <= 0 || price <= 0) {
      showToast("Lengkapi kode emiten, jumlah, dan harga beli.", "error");
      return;
    }

    const feeCalc = calculateIPOTBuyFee(shares * price, feePct);
    if (deductCash && feeCalc.netAmount > (Number(state.cash) || 0)) {
      showToast("Saldo Kas RDN tidak mencukupi untuk pembelian ini.", "error");
      return;
    }

    const existing = state.holdings.find((h) => h.ticker === ticker);
    if (existing) {
      const oldShares = Number(existing.shares) || 0;
      const oldCost = oldShares * (Number(existing.avgPrice) || 0);
      const totalShares = oldShares + shares;
      existing.shares = totalShares;
      existing.avgPrice = (oldCost + feeCalc.netAmount) / totalShares;
      existing.currentPrice = price;
      existing.priceSource = "TRX";
      existing.priceUpdatedDateWIB = getTodayISO();
      if (name) existing.name = name;
      if (sector) existing.sector = sector;
    } else {
      state.holdings.push({
        id: `h-${ticker.toLowerCase()}-${Date.now()}`,
        ticker,
        name: name || `${ticker} Tbk`,
        sector: sector || undefined,
        shares,
        avgPrice: feeCalc.netAmount / shares,
        currentPrice: price,
        priceSource: "TRX",
        priceUpdatedDateWIB: getTodayISO()
      });
    }

    if (deductCash) {
      state.cash = Math.max(0, (Number(state.cash) || 0) - feeCalc.netAmount);
    }

    closeModal("modal-buy");
    commitStateChange(`Berhasil membeli ${shares.toLocaleString("id-ID")} lbr ${ticker}`);
  };

  // --- SELL STOCK MODAL ---
  window.openSellModal = function (holdingId) {
    const state = getState();
    const h = state.holdings.find((item) => item.id === holdingId);
    if (!h) return;

    document.getElementById("sell-holding-id").value = h.id;
    document.getElementById("sell-ticker-label").textContent = h.ticker;
    document.getElementById("sell-owned-shares").textContent = `${Number(h.shares).toLocaleString("id-ID")} lbr (${formatNum(h.shares / 100, 2)} lot)`;
    document.getElementById("sell-owned-avg").textContent = `Rp ${formatNum(h.avgPrice, 2)}`;
    setNumInput("sell-shares", h.shares);
    setNumInput("sell-price", h.currentPrice);
    document.getElementById("sell-fee-preset").value = "IPOT";
    setNumInput("sell-fee", 0.29, 2);
    document.getElementById("sell-date").value = getTodayISO();
    document.getElementById("sell-note").value = "";
    document.getElementById("sell-add-cash").checked = true;

    window.updateSellPreview();
    openModal("modal-sell");
  };

  window.setSellFraction = function (fraction) {
    const state = getState();
    const id = document.getElementById("sell-holding-id").value;
    const h = state.holdings.find((item) => item.id === id);
    if (!h) return;
    const total = Number(h.shares) || 0;
    const target = fraction >= 1 ? total : Math.max(100, Math.floor((total * fraction) / 100) * 100);
    setNumInput("sell-shares", Math.min(total, target));
    window.updateSellPreview();
  };

  window.onSellFeePresetChange = function () {
    const preset = document.getElementById("sell-fee-preset").value;
    if (preset === "IPOT") setNumInput("sell-fee", 0.29, 2);
    else if (preset === "ZERO") setNumInput("sell-fee", 0);
    window.updateSellPreview();
  };

  window.onSellFeeManualInput = function () {
    const val = getNumInput("sell-fee");
    const presetEl = document.getElementById("sell-fee-preset");
    if (val === 0.29) presetEl.value = "IPOT";
    else if (val === 0) presetEl.value = "ZERO";
    else presetEl.value = "CUSTOM";
    window.updateSellPreview();
  };

  window.updateSellPreview = function () {
    const state = getState();
    const id = document.getElementById("sell-holding-id").value;
    const h = state.holdings.find((item) => item.id === id);
    if (!h) return;

    const shares = Math.max(0, getNumInput("sell-shares"));
    const price = Math.max(0, getNumInput("sell-price"));
    const feePct = Math.max(0, getNumInput("sell-fee"));

    const feeCalc = calculateIPOTSellFee(shares * price, feePct);
    const costBasis = shares * (Number(h.avgPrice) || 0);
    const realizedPL = feeCalc.netProceeds - costBasis;
    const realizedPLPct = costBasis > 0 ? (realizedPL / costBasis) * 100 : 0;

    document.getElementById("sell-prev-trade-amount").textContent = formatIDR(feeCalc.tradeAmount);
    document.getElementById("sell-prev-broker").textContent = formatIDR(feeCalc.brokerFee);
    document.getElementById("sell-prev-levy-kpei").textContent = formatIDR(feeCalc.levyFee + feeCalc.kpeiFee);
    document.getElementById("sell-prev-vat").textContent = formatIDR(feeCalc.vat12);
    document.getElementById("sell-prev-salestax").textContent = formatIDR(feeCalc.salesTax);
    document.getElementById("sell-prev-total-fee").textContent = formatIDR(feeCalc.totalFee);
    document.getElementById("sell-prev-proceeds").textContent = formatIDR(feeCalc.netProceeds);

    const plEl = document.getElementById("sell-prev-pl");
    plEl.textContent = `${formatSignedIDR(realizedPL)} (${formatPct(realizedPLPct)})`;
    plEl.className = `font-sans tabular-nums font-bold ${colorClass(realizedPL)}`;
  };

  window.handleSellStock = function (e) {
    e.preventDefault();
    const state = getState();
    const id = document.getElementById("sell-holding-id").value;
    const hIdx = state.holdings.findIndex((item) => item.id === id);
    if (hIdx < 0) return;

    const h = state.holdings[hIdx];
    const owned = Number(h.shares) || 0;
    const shares = Math.max(0, getNumInput("sell-shares"));
    const price = Math.max(0, getNumInput("sell-price"));
    const feePct = Math.max(0, getNumInput("sell-fee"));
    const date = document.getElementById("sell-date").value || getTodayISO();
    const note = (document.getElementById("sell-note").value || "").trim();
    const addCash = document.getElementById("sell-add-cash").checked;

    if (shares <= 0 || shares > owned || price <= 0) {
      showToast("Jumlah lembar jual melebihi kepemilikan atau tidak valid.", "error");
      return;
    }

    const feeCalc = calculateIPOTSellFee(shares * price, feePct);
    const costBasis = shares * (Number(h.avgPrice) || 0);
    const realizedPL = feeCalc.netProceeds - costBasis;
    const realizedPLPct = costBasis > 0 ? (realizedPL / costBasis) * 100 : 0;

    state.journal.unshift({
      id: `j-${Date.now()}`,
      date,
      ticker: h.ticker,
      shares,
      avgCost: Number(h.avgPrice) || 0,
      sellPrice: price,
      netProceeds: feeCalc.netProceeds,
      realizedPL,
      realizedPLPct,
      note: note || (realizedPL >= 0 ? "Take Profit" : "Cut Loss")
    });

    if (addCash) {
      state.cash = (Number(state.cash) || 0) + feeCalc.netProceeds;
    }

    if (shares >= owned) {
      state.holdings.splice(hIdx, 1);
    } else {
      h.shares = owned - shares;
      h.currentPrice = price;
      h.priceSource = "TRX";
      h.priceUpdatedDateWIB = date;
    }

    closeModal("modal-sell");
    commitStateChange(`Penjualan ${h.ticker} dicatat (${formatSignedIDR(realizedPL)})`);
  };

  // --- EDIT HOLDING MODAL ---
  window.openEditHoldingModal = function (holdingId) {
    const state = getState();
    const h = state.holdings.find((item) => item.id === holdingId);
    if (!h) return;

    document.getElementById("edit-holding-id").value = h.id;
    document.getElementById("edit-holding-title-ticker").textContent = h.ticker;
    document.getElementById("edit-holding-ticker").value = h.ticker;
    document.getElementById("edit-holding-name").value = h.name || "";
    const editSectorInput = document.getElementById("edit-holding-sector");
    if (editSectorInput) editSectorInput.value = h.sector || "";
    setNumInput("edit-holding-shares", h.shares);
    setNumInput("edit-holding-avg", h.avgPrice, 2);
    setNumInput("edit-holding-current", h.currentPrice);
    setNumInput("edit-holding-target-weight", Number(h.targetWeight) || 0);
    document.getElementById("edit-holding-adjust-cash").checked = false;
    const splitOld = document.getElementById("split-ratio-old");
    const splitNew = document.getElementById("split-ratio-new");
    const splitDetails = document.getElementById("edit-holding-split-details");
    if (splitOld) splitOld.value = "1";
    if (splitNew) splitNew.value = "5";
    if (splitDetails) splitDetails.open = false;

    window.updateEditHoldingPreview();
    window.updateStockSplitPreview();
    openModal("modal-edit-holding");
  };

  window.updateEditHoldingPreview = function () {
    const state = getState();
    const id = document.getElementById("edit-holding-id").value;
    const h = state.holdings.find((item) => item.id === id);
    if (!h) return;

    const oldCost = (Number(h.shares) || 0) * (Number(h.avgPrice) || 0);
    const newShares = Math.max(0, getNumInput("edit-holding-shares"));
    const newAvg = Math.max(0, getNumInput("edit-holding-avg"));
    const newCur = Math.max(0, getNumInput("edit-holding-current"));
    const adjustCash = document.getElementById("edit-holding-adjust-cash").checked;

    const newCost = newShares * newAvg;
    const costDiff = newCost - oldCost;
    const newVal = newShares * newCur;
    const pl = newVal - newCost;
    const plPct = newCost > 0 ? (pl / newCost) * 100 : 0;
    const projCash = adjustCash ? (Number(state.cash) || 0) - costDiff : Number(state.cash) || 0;

    document.getElementById("edit-prev-lots").textContent = `${formatNum(newShares / 100, 2)} lot`;
    document.getElementById("edit-prev-old-cost").textContent = formatIDR(oldCost);
    document.getElementById("edit-prev-new-cost").textContent = formatIDR(newCost);

    const diffEl = document.getElementById("edit-prev-cost-diff");
    diffEl.textContent = formatSignedIDR(costDiff);
    diffEl.className = `font-sans tabular-nums font-semibold ${colorClass(-costDiff)}`;

    const plEl = document.getElementById("edit-prev-pl");
    plEl.textContent = `${formatSignedIDR(pl)} (${formatPct(plPct)})`;
    plEl.className = `font-sans tabular-nums font-bold ${colorClass(pl)}`;

    const cashEl = document.getElementById("edit-prev-cash");
    cashEl.textContent = formatIDR(projCash);
    cashEl.className = `font-sans tabular-nums font-semibold ${projCash < 0 ? "text-rose-600 dark:text-rose-400" : "text-slate-700 dark:text-[#EEF2F6]"}`;
  };

  window.handleEditHolding = function (e) {
    e.preventDefault();
    const state = getState();
    const id = document.getElementById("edit-holding-id").value;
    const h = state.holdings.find((item) => item.id === id);
    if (!h) return;

    const ticker = (document.getElementById("edit-holding-ticker").value || "").toUpperCase().replace(/[^A-Z0-9.-]/g, "").slice(0, 12);
    const name = (document.getElementById("edit-holding-name").value || "").trim();
    const sector = (document.getElementById("edit-holding-sector")?.value || "").replace(/[<>]/g, "").trim().slice(0, 80);
    const shares = Math.max(1, getNumInput("edit-holding-shares"));
    const avgPrice = Math.max(0, getNumInput("edit-holding-avg"));
    const currentPrice = Math.max(1, getNumInput("edit-holding-current"));
    const rawTarget = getNumInput("edit-holding-target-weight", NaN);
    const targetWeight = Number.isFinite(rawTarget) ? Math.min(100, Math.max(0, Number(rawTarget.toFixed(2)))) : (Number(h.targetWeight) || 0);
    const adjustCash = document.getElementById("edit-holding-adjust-cash").checked;

    if (!ticker) {
      showToast("Kode emiten wajib diisi.", "error");
      return;
    }

    const isDuplicateTicker = state.holdings.some((item) => item.id !== id && item.ticker === ticker);
    if (isDuplicateTicker) {
      showToast(`Emiten ${ticker} sudah ada di portofolio. Gunakan tombol Beli untuk menambah lot.`, "error");
      return;
    }

    const oldCost = (Number(h.shares) || 0) * (Number(h.avgPrice) || 0);
    const newCost = shares * avgPrice;
    const costDiff = newCost - oldCost;

    if (adjustCash) {
      const nextCash = (Number(state.cash) || 0) - costDiff;
      if (nextCash < 0) {
        showToast("Saldo Kas RDN tidak mencukupi untuk penyesuaian modal tersebut.", "error");
        return;
      }
      state.cash = nextCash;
    }

    const oldTicker = h.ticker;
    const priceChanged = Number(h.currentPrice) !== currentPrice;
    h.ticker = ticker;
    h.name = name || `${ticker} Tbk`;
    if (sector) h.sector = sector;
    else delete h.sector;
    h.shares = shares;
    h.avgPrice = avgPrice;
    h.currentPrice = currentPrice;
    h.targetWeight = targetWeight;
    if (oldTicker && oldTicker !== ticker && state.dividendSchedules && state.dividendSchedules[oldTicker]) {
      if (!state.dividendSchedules[ticker]) {
        state.dividendSchedules[ticker] = state.dividendSchedules[oldTicker];
      }
      delete state.dividendSchedules[oldTicker];
    }
    if (priceChanged) {
      h.priceSource = "MANUAL";
      h.priceUpdatedDateWIB = getTodayISO();
    }

    closeModal("modal-edit-holding");
    commitStateChange(`Data emiten ${ticker} berhasil diperbarui`);
  };

  window.updateStockSplitPreview = function () {
    const state = getState();
    const id = document.getElementById("edit-holding-id")?.value;
    const h = state.holdings.find((item) => item.id === id);
    const outEl = document.getElementById("split-preview-text");
    const btnEl = document.getElementById("btn-apply-stock-split");
    if (!h || !outEl) return;

    const oldR = Number(document.getElementById("split-ratio-old")?.value) || 0;
    const newR = Number(document.getElementById("split-ratio-new")?.value) || 0;
    const payouts = state.dividendSchedules?.[h.ticker]?.payouts || [];
    const res = computeStockSplit(h, oldR, newR, payouts);

    if (!res || oldR === newR) {
      outEl.textContent = "Masukkan rasio berbeda (misal 1 : 5 untuk Stock Split, atau 5 : 1 untuk Reverse Split).";
      if (btnEl) btnEl.disabled = true;
      return;
    }

    const kind = res.multiplier > 1 ? "Stock Split" : "Reverse Split";
    const notes = [];
    if (res.hasFractionalShares) notes.push("lembar dibulatkan, modal tetap presisi");
    if (Math.abs(res.valuationDiff) >= 1) notes.push(`selisih pembulatan valuasi ${formatSignedIDR(res.valuationDiff)}`);
    const noteText = notes.length > 0 ? ` (${notes.join("; ")})` : "";
    outEl.textContent = `${kind} ${oldR}:${newR} -> ${res.newShares.toLocaleString("id-ID")} lbr, Avg Rp ${formatNum(res.newAvgPrice, 2)}, Harga Rp ${res.newCurrentPrice.toLocaleString("id-ID")}${noteText}`;
    if (btnEl) btnEl.disabled = false;
  };

  window.applyStockSplit = function () {
    const state = getState();
    const id = document.getElementById("edit-holding-id")?.value;
    const h = state.holdings.find((item) => item.id === id);
    if (!h) return;

    const oldR = Number(document.getElementById("split-ratio-old")?.value) || 0;
    const newR = Number(document.getElementById("split-ratio-new")?.value) || 0;
    const sched = state.dividendSchedules?.[h.ticker];
    const res = computeStockSplit(h, oldR, newR, sched?.payouts || []);
    if (!res || oldR === newR) {
      showToast("Rasio stock split / reverse split tidak valid.", "error");
      return;
    }

    const kind = res.multiplier > 1 ? "Stock Split" : "Reverse Split";
    const ticker = h.ticker;
    const roundNote = Math.abs(res.valuationDiff) >= 1
      ? ` Catatan: selisih pembulatan harga/valuasi ${formatSignedIDR(res.valuationDiff)}.`
      : " Total modal, valuasi, dan NAV tetap sama.";
    const summaryMsg = `${kind} ${ticker} rasio ${oldR}:${newR}: ${res.oldShares.toLocaleString("id-ID")} -> ${res.newShares.toLocaleString("id-ID")} lbr, Avg Rp ${formatNum(res.newAvgPrice, 2)}, Harga Rp ${res.newCurrentPrice.toLocaleString("id-ID")}.${roundNote} Perubahan lain di form atas yang belum disimpan tidak ikut tersimpan.`;

    askConfirm(`Terapkan ${kind} ${ticker}?`, summaryMsg, () => {
      const curState = getState();
      const target = curState.holdings.find((item) => item.id === id);
      if (!target) return;
      const curSched = curState.dividendSchedules?.[target.ticker];
      const latestRes = computeStockSplit(target, oldR, newR, curSched?.payouts || []);
      if (!latestRes) return;

      target.shares = latestRes.newShares;
      target.avgPrice = latestRes.newAvgPrice;
      target.currentPrice = latestRes.newCurrentPrice;
      target.priceSource = "MANUAL";
      target.priceUpdatedDateWIB = getTodayISO();
      if (curSched && Array.isArray(curSched.payouts) && curSched.payouts.length > 0) {
        curState.dividendSchedules[target.ticker] = { payouts: latestRes.newPayouts };
      }

      closeModal("modal-edit-holding");
      const toastMsg = Math.abs(latestRes.valuationDiff) >= 1
        ? `${kind} ${target.ticker} (${oldR}:${newR}) diterapkan (pembulatan valuasi ${formatSignedIDR(latestRes.valuationDiff)}).`
        : `${kind} ${target.ticker} (${oldR}:${newR}) diterapkan. Modal & NAV tetap sama.`;
      commitStateChange(toastMsg);
    });
  };

  window.deleteHolding = function (holdingId) {
    const state = getState();
    const h = state.holdings.find((item) => item.id === holdingId);
    if (!h) return;
    askConfirm(
      `Hapus Emiten ${h.ticker}?`,
      `Emiten ${h.ticker} akan dihapus dari daftar portofolio tanpa menambah Saldo Kas RDN. Gunakan tombol "Jual" jika saham dijual ke RDN.`,
      () => {
        const curState = getState();
        curState.holdings = curState.holdings.filter((item) => item.id !== holdingId);
        commitStateChange(`Emiten ${h.ticker} dihapus dari portofolio`);
      }
    );
  };

  // --- INLINE & BULK PRICE UPDATES ---
  window.updateSinglePrice = function (holdingId, rawVal) {
    const state = getState();
    const h = state.holdings.find((item) => item.id === holdingId);
    if (!h) return;
    const price = parseIDNumber(rawVal, "int");
    if (!Number.isFinite(price) || price <= 0) {
      showToast("Harga saham harus berupa angka lebih dari Rp 0.", "warning");
      renderPortfolioTab();
      return;
    }
    h.currentPrice = price;
    h.priceSource = "MANUAL";
    h.priceUpdatedDateWIB = getTodayISO();
    commitStateChange(`Harga ${h.ticker} diperbarui ke ${formatIDR(price)}`);
  };

  window.openBulkPriceModal = function () {
    const state = getState();
    const list = document.getElementById("bulk-price-list");
    list.innerHTML = state.holdings
      .map(
        (h) => `
        <div class="modal-preview-box py-2.5 flex items-center justify-between gap-3">
          <div>
            <span class="font-sans font-bold text-xs text-slate-900 dark:text-[#EEF2F6]">${escapeHTML(h.ticker)}</span>
            <span class="block text-[11px] font-sans tabular-nums text-slate-500 dark:text-[#8E9BA8]">Avg: ${formatNum(h.avgPrice, 2)}</span>
          </div>
          <input type="text" inputmode="numeric" data-num-input="int" data-holding-id="${escapeHTML(h.id)}" value="${Math.round(Number(h.currentPrice) || 0).toLocaleString("id-ID")}" required class="bulk-price-input modal-input w-32 py-1.5 text-right font-bold" />
        </div>
      `
      )
      .join("");
    openModal("modal-bulk-price");
  };

  window.handleBulkPriceSave = function (e) {
    e.preventDefault();
    const state = getState();
    const today = getTodayISO();
    document.querySelectorAll(".bulk-price-input").forEach((inp) => {
      const h = state.holdings.find((item) => item.id === inp.dataset.holdingId);
      const val = getNumInput(inp);
      if (h && Number.isFinite(val) && val > 0 && Number(h.currentPrice) !== val) {
        h.currentPrice = val;
        h.priceSource = "MANUAL";
        h.priceUpdatedDateWIB = today;
      }
    });
    closeModal("modal-bulk-price");
    commitStateChange("Semua harga pasar berhasil diperbarui");
  };

  // --- CASH & BASELINE NAV CALIBRATION ---
  window.openCashModal = function () {
    const state = getState();
    setNumInput("edit-cash-amount", Math.round(Number(state.cash) || 0));
    openModal("modal-cash");
  };

  window.handleSaveCash = function (e) {
    e.preventDefault();
    const state = getState();
    const val = Math.max(0, getNumInput("edit-cash-amount"));
    state.cash = val;
    closeModal("modal-cash");
    commitStateChange(`Saldo Kas RDN diperbarui menjadi ${formatIDR(val)}`);
  };

  window.openBaselineModal = function () {
    const state = getState();
    setNumInput("base-init-capital", Number(state.meta.initialCapital) || 0);
    setNumInput("base-init-nav", Number(state.meta.initialNav) || 1000, 4);
    setNumInput("base-init-units", Number(state.meta.initialUnits) || 0, 4);
    window.updateBaselinePreview();
    openModal("modal-baseline");
  };

  window.onBaselineCapitalOrNavInput = function () {
    const cap = Math.max(0, getNumInput("base-init-capital"));
    const nav = Math.max(0.0001, getNumInput("base-init-nav", 1000));
    setNumInput("base-init-units", cap / nav, 4);
    window.updateBaselinePreview();
  };

  window.updateBaselinePreview = function () {
    const state = getState();
    const m = computeMetrics();
    const initUnits = Math.max(0.0001, getNumInput("base-init-units", 1));
    const initNav = Math.max(0.0001, getNumInput("base-init-nav", 1000));
    const clearMuts = document.getElementById("base-clear-template-mutations")?.checked;

    let totalUnits = initUnits;
    if (!clearMuts) {
      for (const mut of state.mutations) {
        const delta = Number(mut.unitsDelta) || 0;
        totalUnits += mut.type === "TOPUP" ? delta : -Math.abs(delta);
      }
    }
    if (totalUnits <= 0) totalUnits = 1;

    const projNav = m.totalValuation / totalUnits;
    const projRet = ((projNav - initNav) / initNav) * 100;

    document.getElementById("base-prev-val").textContent = formatIDR(m.totalValuation);
    document.getElementById("base-prev-units").textContent = formatNum(totalUnits, 4);
    document.getElementById("base-prev-nav").textContent = formatNum(projNav, 4);

    const retEl = document.getElementById("base-prev-return");
    retEl.textContent = formatPct(projRet);
    retEl.className = `font-sans tabular-nums font-bold ${colorClass(projRet)}`;
  };

  window.applyCurrentPortfolioAsBaseline = function () {
    const m = computeMetrics();
    const totalCostNow = Math.max(1, Math.round(m.totalCost));
    setNumInput("base-init-capital", totalCostNow);
    setNumInput("base-init-nav", 1000, 4);
    setNumInput("base-init-units", totalCostNow / 1000, 4);
    window.updateBaselinePreview();
  };

  window.handleSaveBaseline = function (e) {
    e.preventDefault();
    const state = getState();
    const initCap = Math.max(1, getNumInput("base-init-capital"));
    const initNav = Math.max(0.0001, getNumInput("base-init-nav", 1000));
    const initUnits = Math.max(0.0001, getNumInput("base-init-units", initCap / initNav));
    const clearMuts = document.getElementById("base-clear-template-mutations").checked;

    state.meta.initialCapital = initCap;
    state.meta.initialNav = initNav;
    state.meta.initialUnits = initUnits;
    if (clearMuts) {
      state.mutations = [];
      const activeYr = Number(state.meta.activeYear);
      const ann = state.annualHistory?.find((a) => Number(a.year) === activeYr);
      if (ann) ann.topUp = 0;
    }

    closeModal("modal-baseline");
    commitStateChange("Parameter awal Unit Penyertaan (NAV) berhasil dikalibrasi");
  };
}
