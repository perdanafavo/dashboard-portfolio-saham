// =========================================================================
// CSP-Safe Allowlisted Event Delegation Dispatcher
// =========================================================================

export const ALLOWED_DELEGATED_ACTIONS = new Set([
  "addDividendScheduleRow",
  "applyCurrentPortfolioAsBaseline",
  "applyStockSplit",
  "closeModal",
  "confirmResetTemplate",
  "copyCurrentJSONToClipboard",
  "deleteDividend",
  "deleteHolding",
  "deleteJournalEntry",
  "deleteMutation",
  "exportClosingBookCSV",
  "exportEncryptedJSON",
  "exportJSON",
  "exportTableCSV",
  "handleAddDividend",
  "handleAddManualJournal",
  "handleAddMutation",
  "handleBulkPriceSave",
  "handleBuyStock",
  "handleEditHolding",
  "handleImportFileSelected",
  "handleImportPasteSubmit",
  "handleSaveBaseline",
  "handleSaveCash",
  "handleSaveDividendSchedule",
  "handleSellStock",
  "handleYearRollover",
  "loadTickerIntoCalculator",
  "onAnalyticsYearChange",
  "onBaselineCapitalOrNavInput",
  "onBuyFeeManualInput",
  "onBuyFeePresetChange",
  "onDivTickerInput",
  "onJournalYearChange",
  "onMutationNavInput",
  "onMutationsYearChange",
  "onNavHistoryYearChange",
  "onPortfolioSearchInput",
  "onRebalanceDCAInput",
  "onSellFeeManualInput",
  "onSellFeePresetChange",
  "openBaselineModal",
  "openBulkPriceModal",
  "openBuyModal",
  "openCashModal",
  "openCloudModal",
  "openDividendModal",
  "openDividendScheduleModal",
  "openEditHoldingModal",
  "openImportModal",
  "openManualJournalModal",
  "openSellModal",
  "openYearRolloverModal",
  "recalculateAverageSim",
  "removeDividendScheduleRow",
  "renderAll",
  "renderDividendProjectionSim",
  "renderDividendsTab",
  "resetAllTargetWeights",
  "resetMutationNavToCurrent",
  "rollbackLastYearRollover",
  "selectPortfolioDividendYear",
  "setAllocationViewMode",
  "setDividendQuickDate",
  "setMutationQuickAmount",
  "setNavHistoryMode",
  "setNavHistoryRange",
  "setPortfolioFilter",
  "setSellFraction",
  "snapshotCurrentMonth",
  "switchTab",
  "syncCalcFromBudget",
  "syncCalcFromShares",
  "syncMarketData",
  "syncTargetsToCurrentWeights",
  "toggleAutoMarketSync",
  "togglePortfolioSort",
  "togglePrivacyMode",
  "toggleTheme",
  "toggleYearRolloverSubmit",
  "triggerImportFilePicker",
  "updateAnnualHistoryCell",
  "updateBaselinePreview",
  "updateBenchmarkInputs",
  "updateBuyPreview",
  "updateEditHoldingPreview",
  "updateHoldingTargetWeight",
  "updateMonthlyHistoryCell",
  "updateMutationNavInline",
  "updateMutationPreview",
  "updateSchedulePreview",
  "updateSellPreview",
  "updateSinglePrice",
  "updateStockSplitPreview"
]);

export function parseDelegatedArgs(rawArgsStr, targetEl, eventObj) {
  const s = String(rawArgsStr || "").trim();
  if (!s) return [];
  if (s === "event") return [eventObj];
  if (s === "this.value") return [targetEl?.value];
  if (s === "this.checked") return [Boolean(targetEl?.checked)];
  if (s === "{ force: true }") return [{ force: true }];

  const parts = [];
  let cur = "";
  let inQuote = null;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if ((ch === "'" || ch === '"') && (i === 0 || s[i - 1] !== "\\")) {
      if (inQuote === ch) inQuote = null;
      else if (!inQuote) inQuote = ch;
      cur += ch;
    } else if (ch === "," && !inQuote) {
      parts.push(cur.trim());
      cur = "";
    } else {
      cur += ch;
    }
  }
  if (cur.trim()) parts.push(cur.trim());

  return parts.map((tok) => {
    if (tok === "this.value") return targetEl?.value;
    if (tok === "this.checked") return Boolean(targetEl?.checked);
    if (tok === "event") return eventObj;
    if (tok === "true") return true;
    if (tok === "false") return false;
    if ((tok.startsWith("'") && tok.endsWith("'")) || (tok.startsWith('"') && tok.endsWith('"'))) {
      return tok.slice(1, -1);
    }
    const num = Number(tok);
    return Number.isFinite(num) ? num : tok;
  });
}

export function extractDelegatedActionNames(sourceText) {
  const names = new Set();
  const attrRegex = /data-on(?:click|change|input|submit)="([^"]+)"/g;
  let match;
  while ((match = attrRegex.exec(String(sourceText || ""))) !== null) {
    const statements = match[1].split(";");
    for (const rawStmt of statements) {
      const stmt = rawStmt.trim();
      const callMatch = stmt.match(/^([a-zA-Z0-9_]+)\(/);
      if (callMatch) names.add(callMatch[1]);
    }
  }
  return Array.from(names);
}

export function executeDelegatedExpression(expr, targetEl, eventObj, options = {}) {
  if (!expr) return;
  const allowlist = options.allowlist || ALLOWED_DELEGATED_ACTIONS;
  const scope = options.scope !== undefined ? options.scope : (typeof window !== "undefined" ? window : null);
  const onBlocked = typeof options.onBlocked === "function" ? options.onBlocked : null;

  const statements = String(expr)
    .split(";")
    .map((st) => st.trim())
    .filter(Boolean);

  for (const stmt of statements) {
    if (stmt === "try{this.showPicker()}catch(e){}") {
      try {
        if (typeof targetEl?.showPicker === "function") targetEl.showPicker();
      } catch {
        // Ignore if showPicker is restricted
      }
      continue;
    }
    if (stmt === "this.value = this.value.toUpperCase()") {
      if (typeof targetEl?.value === "string") {
        targetEl.value = targetEl.value.toUpperCase();
      }
      continue;
    }
    if (stmt === "this.dataset.userPicked='1'" || stmt === 'this.dataset.userPicked="1"') {
      if (targetEl?.dataset) targetEl.dataset.userPicked = "1";
      continue;
    }

    const callMatch = stmt.match(/^([a-zA-Z0-9_]+)\((.*)\)$/);
    if (callMatch) {
      const fnName = callMatch[1];
      const argsStr = callMatch[2];
      if (!allowlist.has(fnName)) {
        if (onBlocked) onBlocked(fnName, "not_allowlisted");
        else console.warn(`[Delegation] Blocked non-allowlisted action: ${fnName}`);
        continue;
      }
      const fn = scope ? scope[fnName] : null;
      if (typeof fn !== "function") {
        if (onBlocked) onBlocked(fnName, "missing_handler");
        else console.warn(`[Delegation] Missing handler for allowlisted action: ${fnName}`);
        continue;
      }
      const args = parseDelegatedArgs(argsStr, targetEl, eventObj);
      fn.apply(scope, args);
    }
  }
}

export function findMissingDelegatedHandlers(scope, allowlist = ALLOWED_DELEGATED_ACTIONS) {
  const missing = [];
  for (const name of allowlist) {
    if (!scope || typeof scope[name] !== "function") {
      missing.push(name);
    }
  }
  return missing;
}
