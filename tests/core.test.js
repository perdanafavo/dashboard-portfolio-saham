import {
  computeMetrics,
  calculateIPOTBuyFee,
  calculateIPOTSellFee,
  computeAllTimeMetrics,
  computeRebalancePlan,
  computeBuyOnlyDCAPlan,
  computeStockSplit,
  computeDrawdownMetrics,
  buildIndexedComparisonSeries
} from "../js/nav-engine.js";
import {
  getInitialTemplateData,
  mergeWithDefaults,
  upsertDailyNavSnapshot,
  mergeDividendPayouts,
  resolveRolloverMonthIndex,
  resolveEffectiveMonthIndexForSync,
  buildClosingBookSnapshot,
  applyYearRolloverState,
  rollbackYearRolloverState,
  filterNavHistoryByRange,
  SECTOR_PRESETS,
  resolveHoldingSector
} from "../js/state.js";
import {
  parseIDNumber,
  formatIDInputValue,
  formatLiveIDString,
  buildCSV,
  formatIDR,
  setPrivacyMode,
  isPrivacyMode
} from "../js/format.js";
import { isPlausiblePrice } from "../js/market.js";
import {
  ALLOWED_DELEGATED_ACTIONS,
  executeDelegatedExpression,
  extractDelegatedActionNames,
  findMissingDelegatedHandlers
} from "../js/delegation.js";

// =========================================================================
// Minimal Zero-Dependency Browser Test Runner
// =========================================================================
const suites = [];
let currentSuite = null;

function describe(name, fn) {
  currentSuite = { name, tests: [] };
  suites.push(currentSuite);
  fn();
  currentSuite = null;
}

function test(name, fn) {
  if (!currentSuite) throw new Error("test() must be called inside describe()");
  currentSuite.tests.push({ name, fn });
}

function assertEqual(actual, expected, msg = "") {
  if (actual !== expected) {
    throw new Error(`${msg ? msg + " — " : ""}Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertApprox(actual, expected, tolerance = 1e-4, msg = "") {
  if (!Number.isFinite(actual) || Math.abs(actual - expected) > tolerance) {
    throw new Error(`${msg ? msg + " — " : ""}Expected ~${expected} (±${tolerance}), got ${actual}`);
  }
}

function assertTrue(cond, msg = "Expected condition to be truthy") {
  if (!cond) throw new Error(msg);
}

// =========================================================================
// SEAM 1: computeMetrics(state)
// =========================================================================
describe("Seam 1: computeMetrics(state)", () => {
  test("computes accurate NAV, units, valuation, and YTD return on normal portfolio", () => {
    const sample = {
      meta: { initialCapital: 100_000_000, initialNav: 1000, initialUnits: 100_000 },
      cash: 10_000_000,
      holdings: [
        { ticker: "BBCA", shares: 10000, avgPrice: 9000, currentPrice: 10000 }
      ],
      mutations: [
        { type: "TOPUP", amount: 10_000_000, unitsDelta: 10_000 },
        { type: "WITHDRAW", amount: 5_000_000, unitsDelta: 5_000 }
      ],
      dividends: [{ amount: 2_500_000 }],
      benchmark: { ihsgStart: 7000, ihsgEnd: 7350, lq45Start: 900, lq45End: 945 }
    };
    const m = computeMetrics(sample);
    assertEqual(m.totalUnits, 105_000, "totalUnits");
    assertEqual(m.totalPaidInCapital, 105_000_000, "totalPaidInCapital");
    assertEqual(m.stockValTotal, 100_000_000, "stockValTotal");
    assertEqual(m.totalValuation, 110_000_000, "totalValuation");
    assertApprox(m.currentNav, 110_000_000 / 105_000, 1e-6, "currentNav");
    assertApprox(m.ihsgReturnPct, 5.0, 1e-6, "ihsgReturnPct");
    assertEqual(m.totalDividendsReceived, 2_500_000, "totalDividendsReceived");
  });

  test("handles zero units, full withdrawal, empty/null inputs without NaN or Infinity", () => {
    const empty = computeMetrics(null);
    assertTrue(Number.isFinite(empty.currentNav), "empty currentNav finite");
    assertEqual(empty.totalValuation, 0, "empty valuation");
    assertEqual(empty.ytdReturnPct, 0, "empty ytdReturnPct");

    const fullWithdraw = computeMetrics({
      meta: { initialCapital: 10_000_000, initialNav: 1000, initialUnits: 10_000 },
      cash: 0,
      holdings: [{ shares: NaN, avgPrice: Infinity, currentPrice: "bad" }],
      mutations: [{ type: "WITHDRAW", amount: 15_000_000, unitsDelta: 15_000 }],
      benchmark: { ihsgStart: 0, ihsgEnd: 0, lq45Start: -10, lq45End: 0 }
    });
    assertEqual(fullWithdraw.totalUnits, 0, "clamped units to 0");
    assertEqual(fullWithdraw.currentNav, 0, "nav is 0 on zero valuation & zero units");
    assertEqual(fullWithdraw.ytdReturnPct, 0, "ytdReturnPct safe on zero units");
    assertTrue(Number.isFinite(fullWithdraw.alphaIhsg), "alphaIhsg finite");
  });
});

// =========================================================================
// SEAM 2: calculateIPOTBuyFee & calculateIPOTSellFee
// =========================================================================
describe("Seam 2: IPOT Buy & Sell Fee Calculations", () => {
  test("computes default IPOT buy fee (0.19%) with broker, levy, KPEI, DPP & VAT12", () => {
    const res = calculateIPOTBuyFee(10_000_000, 0.19);
    assertApprox(res.totalFee, 19_000, 1e-4, "totalFee");
    assertApprox(res.netAmount, 10_019_000, 1e-4, "netAmount");
    assertApprox(res.levyFee, 3_000, 1e-4, "levyFee");
    assertApprox(res.kpeiFee, 1_000, 1e-4, "kpeiFee");
    assertApprox(res.brokerFee + res.vat12 + res.levyFee + res.kpeiFee, res.totalFee, 1e-4, "component sum matches totalFee");
  });

  test("computes default IPOT sell fee (0.29%) including 0.1% final sales tax", () => {
    const res = calculateIPOTSellFee(10_000_000, 0.29);
    assertApprox(res.totalFee, 29_000, 1e-4, "totalFee");
    assertApprox(res.salesTax, 10_000, 1e-4, "salesTax");
    assertApprox(res.netProceeds, 9_971_000, 1e-4, "netProceeds");
    assertApprox(res.brokerFee + res.vat12 + res.levyFee + res.kpeiFee + res.salesTax, res.totalFee, 1e-4, "sell component sum");
  });

  test("handles zero and negative trade amounts safely", () => {
    const buyZero = calculateIPOTBuyFee(-5000, 0.19);
    assertEqual(buyZero.totalFee, 0, "buy negative fee 0");
    assertEqual(buyZero.netAmount, 0, "buy negative netAmount 0");

    const sellZero = calculateIPOTSellFee(0, 0.29);
    assertEqual(sellZero.totalFee, 0, "sell zero fee 0");
    assertEqual(sellZero.netProceeds, 0, "sell zero netProceeds 0");
  });
});

// =========================================================================
// SEAM 3: mergeWithDefaults(raw)
// =========================================================================
describe("Seam 3: mergeWithDefaults(raw) Backward Compatibility", () => {
  test("normalizes legacy holdings without targetWeight to default 0 and clamps invalid values", () => {
    const legacy = {
      cash: 500_000,
      holdings: [
        { ticker: "bbca", lots: 5, avg: 8000, price: 9000 },
        { ticker: "BBRI", shares: 1000, avgPrice: 4000, currentPrice: 4500, targetWeight: 150 },
        { ticker: "TLKM", shares: 1000, avgPrice: 3000, currentPrice: 3100, targetWeight: -20 }
      ]
    };
    const merged = mergeWithDefaults(legacy, "2026-11-22");
    assertEqual(merged.holdings.length, 3, "holding count");
    assertEqual(merged.holdings[0].ticker, "BBCA", "uppercased ticker");
    assertEqual(merged.holdings[0].shares, 500, "lots converted to shares");
    assertEqual(merged.holdings[0].targetWeight, 0, "legacy missing targetWeight defaults to 0");
    assertEqual(merged.holdings[1].targetWeight, 100, "targetWeight clamped to max 100");
    assertEqual(merged.holdings[2].targetWeight, 0, "targetWeight clamped to min 0");
  });

  test("returns valid default template on corrupted or null input", () => {
    const res = mergeWithDefaults({ payload: "{invalid-json" });
    assertTrue(Array.isArray(res.holdings) && res.holdings.length > 0, "fallback holdings present");
    assertTrue(res.holdings.every((h) => typeof h.targetWeight === "number"), "all holdings have numeric targetWeight");
  });

  test("sanitizes malicious id/ticker payloads to prevent inline-handler DOM XSS", () => {
    const malicious = {
      holdings: [{ id: "x');alert(1);//", ticker: "BBCA');alert(1)//", shares: 100, avgPrice: 5000, currentPrice: 5000 }],
      dividends: [{ id: "d'\"<>()", ticker: "BBRI<script>", amount: 1000 }],
      dividendSchedules: { __proto__: { dps: 999 }, constructor: { dps: 999 } }
    };
    const merged = mergeWithDefaults(malicious, "2026-11-22");
    assertTrue(!/['"()<>\\/]/.test(merged.holdings[0].id), "holding id stripped of XSS chars");
    assertTrue(!/['"()<>\\/]/.test(merged.holdings[0].ticker), "holding ticker stripped of XSS chars");
    assertTrue(!/['"()<>\\/]/.test(merged.dividends[0].id), "dividend id stripped of XSS chars");
    assertTrue(!Object.prototype.hasOwnProperty.call(merged.dividendSchedules, "CONSTRUCTOR"), "prototype keys blocked");
  });
});

// =========================================================================
// SEAM 4: computeAllTimeMetrics(state, metrics)
// =========================================================================
describe("Seam 4: computeAllTimeMetrics(state, metrics)", () => {
  test("computes All-Time Capital Gain, Total Return with Dividends, and Multi-Year CAGR", () => {
    const sample = {
      meta: { initialCapital: 100_000_000, initialNav: 1000, initialUnits: 100_000, activeYear: 2025 },
      cash: 20_000_000,
      holdings: [{ ticker: "BBCA", shares: 10000, avgPrice: 8000, currentPrice: 12000 }],
      mutations: [],
      dividends: [{ amount: 10_000_000 }],
      benchmark: { ihsgStart: 7000, ihsgEnd: 7700, lq45Start: 900, lq45End: 945 },
      annualHistory: [
        { year: 2023, portfolio: 20, ihsg: 10, lq45: 5, topUp: 50_000_000 },
        { year: 2024, portfolio: 10, ihsg: 5, lq45: 2, topUp: 30_000_000 },
        { year: 2025, portfolio: 10, ihsg: 10, lq45: 5, topUp: 20_000_000 }
      ]
    };
    const m = computeMetrics(sample);
    const allTime = computeAllTimeMetrics(sample, m);

    assertEqual(allTime.allTimePaidIn, 100_000_000, "allTimePaidIn");
    assertEqual(allTime.allTimeTotalReturn, 40_000_000, "allTimeTotalReturn (140M - 100M, incl. 10M div in cash)");
    assertApprox(allTime.allTimeTotalReturnPct, 40.0, 1e-4, "allTimeTotalReturnPct");
    assertEqual(allTime.allTimeCapitalGain, 30_000_000, "allTimeCapitalGain (40M - 10M div, excl. dividends)");
    assertApprox(allTime.allTimeCapitalGainPct, 30.0, 1e-4, "allTimeCapitalGainPct");

    // Adding Rp 10M dividend into cash must keep capital gain unchanged and raise total return by exactly Rp 10M
    const beforeDiv = { ...sample, cash: 10_000_000, dividends: [] };
    const beforeAllTime = computeAllTimeMetrics(beforeDiv, computeMetrics(beforeDiv));
    assertEqual(beforeAllTime.allTimeCapitalGain, allTime.allTimeCapitalGain, "dividend to cash does not distort capital gain");
    assertEqual(allTime.allTimeTotalReturn - beforeAllTime.allTimeTotalReturn, 10_000_000, "dividend to cash raises total return 1x, not 2x");

    // Active year 2025 uses live YTD return (+40% from 100M -> 140M); compound = 1.2 * 1.1 * 1.4 = 1.848
    const expectedCagr = (Math.pow(1.2 * 1.1 * 1.4, 1 / 3) - 1) * 100;
    assertEqual(allTime.yearsCount, 3, "yearsCount");
    assertApprox(allTime.cagrPct, expectedCagr, 1e-4, "cagrPct");
    assertTrue(allTime.cagrAlphaIhsg > 0, "positive CAGR alpha vs IHSG");
  });

  test("handles empty history, zero paid-in, and dividends > totalValuation safely without NaN", () => {
    const emptyState = { meta: { activeYear: 2026 }, cash: 0, holdings: [], mutations: [], dividends: [], annualHistory: [] };
    const allTime = computeAllTimeMetrics(emptyState);
    assertEqual(allTime.allTimeCapitalGain, 0, "zero gain");
    assertEqual(allTime.cagrPct, 0, "zero cagr");
    assertTrue(Number.isFinite(allTime.allTimeTotalReturnPct), "finite totalReturnPct");

    const heavyDivLoss = {
      meta: { initialCapital: 100_000_000, initialNav: 1000, initialUnits: 100_000, activeYear: 2026 },
      cash: 5_000_000,
      holdings: [{ ticker: "BBRI", shares: 1000, avgPrice: 5000, currentPrice: 5000 }], // totalValuation = 10M
      mutations: [],
      dividends: [{ amount: 25_000_000 }], // dividends > totalValuation
      annualHistory: [{ year: 2026, portfolio: null, ihsg: null, lq45: null, topUp: 100_000_000 }]
    };
    const lossRes = computeAllTimeMetrics(heavyDivLoss);
    assertEqual(lossRes.allTimeTotalReturn, -90_000_000, "heavy loss totalReturn");
    assertEqual(lossRes.allTimeCapitalGain, -115_000_000, "heavy loss capitalGain excl. dividends");
    assertTrue(Number.isFinite(lossRes.allTimeCapitalGainPct), "finite capitalGainPct");
  });
});

// =========================================================================
// SEAM 5: computeRebalancePlan(holdings, metrics)
// =========================================================================
describe("Seam 5: computeRebalancePlan(holdings, metrics)", () => {
  test("computes BUY / SELL / HOLD lot recommendations accurately", () => {
    const holdings = [
      { id: "h1", ticker: "BBRI", name: "BRI", shares: 1000, currentPrice: 5000, targetWeight: 60 }, // Val 5M (50%) -> Target 6M -> +1M = +2 Lot
      { id: "h2", ticker: "TLKM", name: "Telkom", shares: 2000, currentPrice: 2500, targetWeight: 30 } // Val 5M (50%) -> Target 3M -> -2M = -8 Lot
    ];
    const metrics = { totalValuation: 10_000_000, cashBalance: 0 };
    const plan = computeRebalancePlan(holdings, metrics);

    assertEqual(plan.totalTargetWeight, 90, "totalTargetWeight");
    assertEqual(plan.impliedCashTargetPct, 10, "impliedCashTargetPct");
    assertEqual(plan.isOverAllocated, false, "not over-allocated");

    const bbri = plan.items[0];
    assertEqual(bbri.action, "BUY", "BBRI action BUY");
    assertEqual(bbri.suggestedLots, 2, "BBRI +2 lot");
    assertApprox(bbri.driftPct, -10, 1e-4, "BBRI drift -10%");

    const tlkm = plan.items[1];
    assertEqual(tlkm.action, "SELL", "TLKM action SELL");
    assertEqual(tlkm.suggestedLots, -8, "TLKM -8 lot");
    assertApprox(tlkm.driftPct, 20, 1e-4, "TLKM drift +20%");
  });

  test("handles zero currentPrice, zero valuation, and over-100% target gracefully", () => {
    const holdings = [
      { id: "h1", ticker: "ZERO", shares: 100, currentPrice: 0, targetWeight: 70 },
      { id: "h2", ticker: "OVER", shares: 100, currentPrice: 1000, targetWeight: 50 }
    ];
    const plan = computeRebalancePlan(holdings, { totalValuation: 0 });
    assertEqual(plan.isOverAllocated, true, "over-allocated detected");
    assertEqual(plan.items[0].suggestedLots, 0, "zero price -> 0 lots");
    assertEqual(plan.items[0].action, "HOLD", "zero price -> HOLD");
    assertTrue(Number.isFinite(plan.items[0].driftPct), "finite drift");
  });
});

// =========================================================================
// SEAM 6: Indonesian (id-ID) Number Parser & Live Input Formatter
// =========================================================================
describe("Seam 6: Indonesian (id-ID) Number Parser & Live Input Formatter", () => {
  test("parseIDNumber parses id-ID thousands (.) and decimals (,) accurately", () => {
    assertEqual(parseIDNumber("15.552.000", "int"), 15552000, "millions int");
    assertEqual(parseIDNumber("14.600", "int"), 14600, "thousands int");
    assertApprox(parseIDNumber("3.961,36", "dec"), 3961.36, 1e-6, "thousands + comma decimal");
    assertApprox(parseIDNumber("1.130,9663", "dec"), 1130.9663, 1e-6, "4-decimal NAV");
    assertApprox(parseIDNumber("0,19", "dec"), 0.19, 1e-6, "small decimal comma");
    assertApprox(parseIDNumber("-4,25", "signed-dec"), -4.25, 1e-6, "negative decimal comma");
    assertEqual(parseIDNumber("-5.000.000", "signed-int"), -5000000, "negative int thousands");
    assertEqual(parseIDNumber("", "dec"), 0, "empty string -> 0");
    assertEqual(parseIDNumber("-", "signed-dec"), 0, "bare minus -> 0");
  });

  test("formatLiveIDString & formatIDInputValue format numbers with (.) thousands and (,) decimals", () => {
    assertEqual(formatLiveIDString("15552000", "int"), "15.552.000", "live int millions");
    assertEqual(formatLiveIDString("3.961,36", "dec", 2), "3.961,36", "live dec 2");
    assertEqual(formatLiveIDString("1130,96639", "dec", 4), "1.130,9663", "live dec clamped to 4");
    assertEqual(formatLiveIDString("-12,5", "signed-dec", 2), "-12,5", "live signed-dec");
    assertEqual(formatIDInputValue(15552000, "int"), "15.552.000", "formatIDInputValue int");
    assertEqual(formatIDInputValue(3961.36, "dec", 2), "3.961,36", "formatIDInputValue dec 2");
    assertEqual(formatIDInputValue(1130.9663, "dec", 4, 4), "1.130,9663", "formatIDInputValue dec 4");
  });
});

// =========================================================================
// SEAM 7: Data Loss Guard (mutationsHistoryByYear) & Market Outlier Guard
// =========================================================================
describe("Seam 7: Hardening (mutationsHistoryByYear & isPlausiblePrice)", () => {
  test("mergeWithDefaults keeps mutationsHistoryByYear backward-compatible and sanitized", () => {
    const legacy = mergeWithDefaults({ cash: 100_000, holdings: [] }, "2026-12-26");
    assertTrue(
      legacy.mutationsHistoryByYear && typeof legacy.mutationsHistoryByYear === "object",
      "legacy missing mutationsHistoryByYear defaults to object"
    );
    assertEqual(Object.keys(legacy.mutationsHistoryByYear).length, 0, "default mutationsHistoryByYear is empty");

    const withArchive = mergeWithDefaults({
      cash: 100_000,
      holdings: [],
      mutationsHistoryByYear: {
        2026: [{ id: "m'bad)", date: "2026-01-15", type: "TOPUP", amount: 2_000_000, navAtTime: 1200 }],
        invalidYear: [{ id: "x", amount: 1000 }],
        1999: [{ id: "old", amount: 1000 }]
      }
    }, "2026-12-26");
    assertEqual(withArchive.mutationsHistoryByYear[2026].length, 1, "2026 archive preserved");
    assertTrue(!/['"()<>\\/]/.test(withArchive.mutationsHistoryByYear[2026][0].id), "archive id sanitized");
    assertEqual(withArchive.mutationsHistoryByYear.invalidYear, undefined, "invalid year key ignored");
    assertEqual(withArchive.mutationsHistoryByYear[1999], undefined, "pre-2000 year key ignored");
  });

  test("isPlausiblePrice rejects proxy outliers >±40% and handles invalid inputs safely", () => {
    assertEqual(isPlausiblePrice(3050, 3000), true, "+1.67% plausible");
    assertEqual(isPlausiblePrice(4200, 3000), true, "+40% boundary plausible");
    assertEqual(isPlausiblePrice(4201, 3000), false, ">+40% rejected");
    assertEqual(isPlausiblePrice(1799, 3000), false, "<-40% rejected");
    assertEqual(isPlausiblePrice(5000, 0), true, "no reference -> allow positive");
    assertEqual(isPlausiblePrice(5000, null), true, "null reference -> allow positive");
    assertEqual(isPlausiblePrice(0, 3000), false, "zero candidate rejected");
    assertEqual(isPlausiblePrice(NaN, 3000), false, "NaN candidate rejected");
    assertEqual(isPlausiblePrice(-100, 3000), false, "negative candidate rejected");
  });
});

// =========================================================================
// SEAM 8: Daily navHistory Snapshot & Safe CSV Export (UTF-8 BOM)
// =========================================================================
describe("Seam 8: Daily navHistory & buildCSV", () => {
  test("mergeWithDefaults keeps navHistory backward-compatible, sorted, and sanitized", () => {
    const legacy = mergeWithDefaults({ meta: { activeYear: 2026 }, holdings: [], mutations: [] });
    assertEqual(Array.isArray(legacy.navHistory), true, "legacy defaults to array");
    assertEqual(legacy.navHistory.length, 0, "legacy empty");

    const merged = mergeWithDefaults({
      meta: { activeYear: 2026 },
      holdings: [],
      mutations: [],
      navHistory: [
        { date: "2026-12-26", nav: 1131.78374, units: 222450, valuation: 251765273, ihsg: 5181.14, lq45: 538.43 },
        { date: "2026-12-25", nav: 1120.5, units: 222450, valuation: 249000000 },
        { date: "2026-12-26", nav: 1132.12349, units: 222450, valuation: 251840000 },
        { date: "bad-date", nav: 1000 },
        { date: "2026-12-24", nav: 0 }
      ]
    });
    assertEqual(merged.navHistory.length, 2, "invalid & duplicate entries cleaned");
    assertEqual(merged.navHistory[0].date, "2026-12-25", "sorted ascending");
    assertEqual(merged.navHistory[1].nav, 1132.1235, "last entry for same date wins & rounded to 4 dec");
  });

  test("upsertDailyNavSnapshot inserts, updates same day, and rejects invalid input", () => {
    const st = { navHistory: [] };
    assertEqual(upsertDailyNavSnapshot(st, { date: "2026-12-26", nav: 1100.12345, units: 100, valuation: 110012 }), true);
    assertEqual(upsertDailyNavSnapshot(st, { date: "2026-12-26", nav: 1110.5, units: 100, valuation: 111050 }), true);
    assertEqual(st.navHistory.length, 1, "same day updates in place");
    assertEqual(st.navHistory[0].nav, 1110.5, "updated nav value");
    assertEqual(upsertDailyNavSnapshot(st, { date: "2026-12-27", nav: 0 }), false, "zero nav rejected");
    assertEqual(upsertDailyNavSnapshot(st, { date: "nope", nav: 1200 }), false, "invalid date rejected");
    assertEqual(st.navHistory.length, 1, "rejected snapshots not added");
  });

  test("buildCSV prepends UTF-8 BOM, escapes RFC 4180, and guards formula injection", () => {
    const csv = buildCSV(
      ["Emiten", "Nilai", "Catatan"],
      [
        ["BBRI", -50000, 'Dividen, "Final"'],
        ["=CMD|' /C calc'!A0", "+1+1", "-risk text"]
      ]
    );
    assertEqual(csv.startsWith("\uFEFF"), true, "starts with UTF-8 BOM");
    assertEqual(csv.includes('"-50000"') || csv.includes(",-50000,"), true, "numeric negative preserved");
    assertEqual(csv.includes('"Dividen, ""Final"""'), true, "quotes & comma escaped");
    assertEqual(csv.includes("'=CMD"), true, "= formula neutralized");
    assertEqual(csv.includes("'+1+1"), true, "+ formula neutralized");
    assertEqual(csv.includes("'-risk text"), true, "- non-numeric text neutralized");
  });
});

// =========================================================================
// SEAM 9: Dynamic Multi-Interim Dividend Schedule Merging
// =========================================================================
describe("Seam 9: mergeDividendPayouts", () => {
  test("supports 1x Final + 2x Interim, sorts by month, merges duplicates, and drops zero", () => {
    const res = mergeDividendPayouts([
      { month: 11, dps: 55 },
      { month: 2, dps: 281 },
      { month: 7, dps: 30 },
      { month: 7, dps: 15.25 },
      { month: 5, dps: 0 },
      { month: 4, dps: -10 }
    ]);
    assertEqual(res.mergedCount, 1, "one duplicate month merged");
    assertEqual(res.payouts.length, 3, "three valid unique months remain");
    assertEqual(res.payouts[0].month, 2, "sorted ascending (Mar)");
    assertEqual(res.payouts[0].dps, 281, "Mar DPS exact");
    assertEqual(res.payouts[1].month, 7, "Aug merged month");
    assertEqual(res.payouts[1].dps, 45.25, "Aug DPS summed");
    assertEqual(res.payouts[2].month, 11, "Dec DPS");
    assertEqual(res.payouts[2].dps, 55, "Dec DPS exact");
  });

  test("caps at 12 rows safely", () => {
    const res = mergeDividendPayouts(
      Array.from({ length: 15 }, (_, i) => ({ month: i, dps: 10 }))
    );
    assertEqual(res.payouts.length, 12, "capped at 12 unique months");
  });
});

// =========================================================================
// SEAM 10: Year Rollover Month Resolution
// =========================================================================
describe("Seam 10: resolveRolloverMonthIndex", () => {
  test("locks December (11) when executed in a later year", () => {
    assertEqual(resolveRolloverMonthIndex(2026, 2027, 0), 11, "Jan 2027 closing 2026 -> Dec (11)");
    assertEqual(resolveRolloverMonthIndex(2026, 2027, 1), 11, "Feb 2027 closing 2026 -> Dec (11)");
  });

  test("keeps current month when executed within same year", () => {
    assertEqual(resolveRolloverMonthIndex(2026, 2026, 11), 11, "Dec 2026 -> Dec (11)");
    assertEqual(resolveRolloverMonthIndex(2026, 2026, 5), 5, "Jun 2026 -> Jun (5)");
  });
});

// =========================================================================
// SEAM 11: Corporate Action Helper (Stock Split / Reverse Split)
// =========================================================================
describe("Seam 11: computeStockSplit", () => {
  test("1:5 stock split preserves modal, valuation, and annual dividend Rupiah", () => {
    const res = computeStockSplit(
      { shares: 2000, avgPrice: 5000, currentPrice: 6000 },
      1,
      5,
      [{ month: 3, dps: 250 }, { month: 11, dps: 50 }]
    );
    assertEqual(res.newShares, 10000, "shares x5");
    assertEqual(res.newAvgPrice, 1000, "avgPrice /5");
    assertEqual(res.newCurrentPrice, 1200, "currentPrice /5");
    assertEqual(res.newCost, res.oldCost, "total modal unchanged");
    assertEqual(res.newValuation, res.oldValuation, "total valuation unchanged");
    assertEqual(res.hasFractionalShares, false, "no fractional rounding");
    assertEqual(res.newPayouts[0].dps, 50, "final DPS /5");
    assertEqual(res.newPayouts[1].dps, 10, "interim DPS /5");
  });

  test("5:1 reverse split flags fractional shares and preserves modal", () => {
    const res = computeStockSplit(
      { shares: 103, avgPrice: 100, currentPrice: 120 },
      5,
      1,
      []
    );
    assertEqual(res.hasFractionalShares, true, "103/5 = 20.6 flagged");
    assertEqual(res.newShares, 21, "rounded to 21 shares");
    assertEqual(Math.round(res.newCost), Math.round(res.oldCost), "total modal preserved after rounding");
    assertEqual(res.newCurrentPrice, 600, "currentPrice x5");
    assertEqual(res.valuationDiff, 21 * 600 - 103 * 120, "valuationDiff accurately reported");
  });

  test("rejects invalid ratios or zero shares", () => {
    assertEqual(computeStockSplit({ shares: 100, avgPrice: 1000, currentPrice: 1000 }, 0, 5), null, "oldRatio 0");
    assertEqual(computeStockSplit({ shares: 100, avgPrice: 1000, currentPrice: 1000 }, 1, -2), null, "negative newRatio");
    assertEqual(computeStockSplit({ shares: 0, avgPrice: 1000, currentPrice: 1000 }, 1, 5), null, "zero shares");
  });
});

// =========================================================================
// SEAM 12: Buy-Only DCA Rebalance & Privacy Mode
// =========================================================================
describe("Seam 12: computeBuyOnlyDCAPlan & Privacy Mode", () => {
  test("allocates fresh budget only to underweight holdings without selling", () => {
    const res = computeBuyOnlyDCAPlan(
      [
        { id: "a", ticker: "BBRI", shares: 1000, currentPrice: 5000, targetWeight: 60 },
        { id: "b", ticker: "BMRI", shares: 1000, currentPrice: 5000, targetWeight: 40 }
      ],
      { totalValuation: 10000000 },
      5000000
    );
    assertEqual(res.items[0].action, "BUY", "underweight BBRI buys");
    assertEqual(res.items[0].suggestedLots >= 1, true, "at least 1 lot BBRI");
    assertEqual(res.items[1].action !== "SELL", true, "never sells in DCA mode");
    assertEqual(res.totalAllocated <= 5000000, true, "never exceeds budget");
    assertEqual(res.totalAllocated + res.remainingCash, 5000000, "allocation + remaining equals budget");
  });

  test("privacy mode masks formatIDR and restores cleanly", () => {
    const prev = isPrivacyMode();
    try {
      setPrivacyMode(true);
      assertEqual(formatIDR(250000000), "Rp ••••••", "masked when enabled");
      setPrivacyMode(false);
      assertEqual(formatIDR(250000000).includes("250.000.000"), true, "visible when disabled");
    } finally {
      setPrivacyMode(prev);
    }
  });
});

// =========================================================================
// Execute & Render Results
// =========================================================================
// =========================================================================
// SEAM 13: Delegated Event Security & HTML Contract
// =========================================================================
describe("Seam 13: Delegated Event Security & HTML Contract", () => {
  test("blocks non-allowlisted global calls and reports missing allowlisted handlers", () => {
    const blocked = [];
    let evilCalled = false;
    const fakeScope = {
      alert: () => {
        evilCalled = true;
      },
      eval: () => {
        evilCalled = true;
      }
    };

    executeDelegatedExpression("alert('xss'); eval('1+1'); openBuyModal()", {}, null, {
      scope: fakeScope,
      onBlocked: (fn, reason) => blocked.push(`${fn}:${reason}`)
    });

    assertEqual(evilCalled, false, "non-allowlisted globals must never run");
    assertEqual(blocked.join(","), "alert:not_allowlisted,eval:not_allowlisted,openBuyModal:missing_handler", "blocked reasons");
    assertTrue(findMissingDelegatedHandlers(fakeScope).includes("openBuyModal"), "detects missing handler");
  });

  test("executes allowlisted handlers with parsed arguments and safe DOM mini-statements", () => {
    const calls = [];
    const fakeScope = {
      switchTab: (tab) => calls.push(["switchTab", tab]),
      setPortfolioFilter: (filter) => calls.push(["setPortfolioFilter", filter]),
      toggleAutoMarketSync: (checked) => calls.push(["toggleAutoMarketSync", checked]),
      syncMarketData: (opts) => calls.push(["syncMarketData", opts])
    };
    const fakeEl = { value: "bbca", checked: true, dataset: {} };

    executeDelegatedExpression(
      "this.value = this.value.toUpperCase(); this.dataset.userPicked='1'; switchTab('dividends'); toggleAutoMarketSync(this.checked); syncMarketData({ force: true })",
      fakeEl,
      null,
      { scope: fakeScope }
    );

    assertEqual(fakeEl.value, "BBCA", "uppercases value");
    assertEqual(fakeEl.dataset.userPicked, "1", "sets userPicked flag");
    assertEqual(calls.length, 3, "invokes 3 allowlisted handlers");
    assertEqual(calls[0][1], "dividends", "string arg");
    assertEqual(calls[1][1], true, "checked arg");
    assertEqual(calls[2][1].force, true, "force object arg");
  });

  test("every data-on* handler in index.html and js modules is allowlisted", async () => {
    const targets = [
      "../index.html",
      "../js/app.js",
      "../js/format.js",
      "../js/storage.js",
      "../js/ui/portfolio.js",
      "../js/ui/portfolio-modals.js",
      "../js/ui/dividends.js",
      "../js/ui/mutations.js",
      "../js/ui/analytics.js",
      "../js/ui/journal.js",
      "../js/ui/calculator.js"
    ];
    const unallowlisted = [];
    for (const url of targets) {
      const res = await fetch(url);
      assertTrue(res.ok, `failed to fetch ${url}`);
      const text = await res.text();
      for (const name of extractDelegatedActionNames(text)) {
        if (!ALLOWED_DELEGATED_ACTIONS.has(name)) {
          unallowlisted.push(`${url}:${name}`);
        }
      }
    }
    assertEqual(unallowlisted.length, 0, `unallowlisted data-on* handlers: ${unallowlisted.join(", ")}`);
  });
});

// =========================================================================
// SEAM 14: filterNavHistoryByRange()
// =========================================================================
describe("Seam 14: filterNavHistoryByRange()", () => {
  const sampleHistory = [
    { date: "2025-10-01", nav: 1000 },
    { date: "2026-09-01", nav: 1080 },
    { date: "2026-11-10", nav: 1120 },
    { date: "2026-12-20", nav: 1150 },
    { date: "2026-12-26", nav: 1165 }
  ];

  test("filters 30D, 90D, 1Y, and ALL accurately and sorts ascending", () => {
    const r30 = filterNavHistoryByRange(sampleHistory, "30D", "2026-12-26");
    assertEqual(r30.length, 2, "30D count");
    assertEqual(r30[0].date, "2026-12-20", "30D start");

    const r90 = filterNavHistoryByRange(sampleHistory, "90D", "2026-12-26");
    assertEqual(r90.length, 3, "90D count");

    const r1y = filterNavHistoryByRange(sampleHistory, "1Y", "2026-12-26");
    assertEqual(r1y.length, 4, "1Y count");

    const rAll = filterNavHistoryByRange(sampleHistory, "ALL", "2026-12-26");
    assertEqual(rAll.length, 5, "ALL count");
    assertEqual(rAll[0].date, "2025-10-01", "ALL start");
  });

  test("handles empty arrays, invalid entries, and falls back to latest snapshot when window is empty", () => {
    assertEqual(filterNavHistoryByRange([], "30D", "2026-12-26").length, 0, "empty history");
    assertEqual(
      filterNavHistoryByRange([{ date: "2025-01-01", nav: 999 }, { date: "bad", nav: -1 }], "30D", "2026-12-26").length,
      1,
      "falls back to latest valid point"
    );
  });
});

// =========================================================================
// SEAM 15: resolveHoldingSector(), computeDrawdownMetrics(), buildIndexedComparisonSeries()
// =========================================================================
describe("Seam 15: Sector Resolver, Drawdown & Indexed IHSG Series", () => {
  test("resolveHoldingSector prioritizes custom sector, falls back to SECTOR_PRESETS, then Lainnya", () => {
    assertEqual(resolveHoldingSector({ ticker: "BBRI", sector: "Perbankan Syariah" }), "Perbankan Syariah", "custom sector");
    assertEqual(resolveHoldingSector({ ticker: "bbri", sector: "   " }), "Keuangan", "blank custom falls back to preset");
    assertEqual(resolveHoldingSector({ ticker: "TLKM" }), "Infrastruktur", "TLKM preset");
    assertEqual(resolveHoldingSector({ ticker: "INDF" }), "Konsumer Non-Primer", "INDF preset");
    assertEqual(resolveHoldingSector({ ticker: "ASII" }), "Perindustrian", "ASII preset");
    assertEqual(resolveHoldingSector({ ticker: "ADRO" }), "Energi", "ADRO preset");
    assertEqual(resolveHoldingSector({ ticker: "ZZZZ" }), "Lainnya", "unknown ticker");
    assertEqual(SECTOR_PRESETS.BBCA, "Keuangan", "SECTOR_PRESETS export");
  });

  test("computeDrawdownMetrics uses daily series when >= 5 valid points", () => {
    const daily = [
      { date: "2026-01-01", nav: 1000 },
      { date: "2026-01-02", nav: 1200 },
      { date: "2026-01-03", nav: 900 },
      { date: "2026-01-04", nav: 1080 },
      { date: "2026-01-05", nav: 1140 }
    ];
    const res = computeDrawdownMetrics(daily, {});
    assertEqual(res.source, "daily", "source daily");
    assertEqual(res.sampleCount, 5, "sampleCount");
    assertApprox(res.maxDrawdownPct, -25, 1e-4, "maxDrawdownPct -25%");
    assertApprox(res.currentDrawdownPct, -5, 1e-4, "currentDrawdownPct -5%");
    assertEqual(res.peakDate, "2026-01-02", "peakDate");
    assertEqual(res.troughDate, "2026-01-03", "troughDate");
  });

  test("computeDrawdownMetrics chains YTD monthlyHistoryByYear across years when daily < 5", () => {
    const monthly = {
      2025: [
        { monthIndex: 0, portfolio: 10 },
        { monthIndex: 11, portfolio: 20 }
      ],
      2026: [
        { monthIndex: 0, portfolio: -10 },
        { monthIndex: 1, portfolio: -25 },
        { monthIndex: 2, portfolio: -5 }
      ]
    };
    const res = computeDrawdownMetrics([{ date: "2026-01-01", nav: 1000 }], monthly);
    assertEqual(res.source, "monthly", "source monthly");
    assertEqual(res.sampleCount, 5, "5 monthly points");
    assertApprox(res.maxDrawdownPct, -25, 1e-4, "max drawdown -25% from 120 to 90");
    assertApprox(res.currentDrawdownPct, -5, 1e-4, "current drawdown -5% from 120 to 114");
    assertEqual(res.peakDate, "2025-12", "peakDate 2025-12");
    assertEqual(res.troughDate, "2026-02", "troughDate 2026-02");
  });

  test("computeDrawdownMetrics handles monotonic rising series and empty/invalid inputs safely", () => {
    const rising = [
      { date: "2026-01-01", nav: 1000 },
      { date: "2026-01-02", nav: 1050 },
      { date: "2026-01-03", nav: 1100 },
      { date: "2026-01-04", nav: 1150 },
      { date: "2026-01-05", nav: 1200 }
    ];
    const rUp = computeDrawdownMetrics(rising, {});
    assertEqual(rUp.maxDrawdownPct, 0, "no drawdown");
    assertEqual(rUp.currentDrawdownPct, 0, "current 0");
    assertEqual(rUp.peakDate, null, "no peakDate when 0 drawdown");

    const rEmpty = computeDrawdownMetrics([{ date: "bad", nav: NaN }, { date: "2026-01-01", nav: 0 }], {});
    assertEqual(rEmpty.source, "none", "source none");
    assertEqual(rEmpty.maxDrawdownPct, null, "null maxDrawdownPct");

    const rNegStart = computeDrawdownMetrics([], {
      2026: [
        { monthIndex: 0, portfolio: -10 },
        { monthIndex: 1, portfolio: -8 },
        { monthIndex: 2, portfolio: -5 }
      ]
    });
    assertEqual(rNegStart.source, "monthly", "neg-start monthly");
    assertApprox(rNegStart.maxDrawdownPct, -10, 1e-4, "captures -10% drawdown from initial 100 baseline");
    assertApprox(rNegStart.currentDrawdownPct, -5, 1e-4, "captures -5% current drawdown from 100");
  });

  test("buildIndexedComparisonSeries normalizes NAV and partial IHSG to 0%, computes matched-overlap Alpha, and guards <2 IHSG points", () => {
    const rows = [
      { date: "2026-01-01", nav: 1000, ihsg: null },
      { date: "2026-01-02", nav: 1100, ihsg: 7000 },
      { date: "2026-01-03", nav: 1200, ihsg: null },
      { date: "2026-01-04", nav: 1250, ihsg: 7700 }
    ];
    const s = buildIndexedComparisonSeries(rows);
    assertEqual(s.hasEnoughIhsg, true, "hasEnoughIhsg true");
    assertEqual(s.navPctSeries[0], 0, "nav starts 0%");
    assertApprox(s.latestNavPct, 25, 1e-4, "latest nav +25%");
    assertEqual(s.ihsgPctSeries[0], null, "null ihsg preserved");
    assertEqual(s.ihsgPctSeries[1], 0, "first valid ihsg = 0%");
    assertEqual(s.ihsgPctSeries[2], null, "mid null ihsg preserved");
    assertApprox(s.latestIhsgPct, 10, 1e-4, "latest ihsg +10%");
    assertApprox(s.alphaPct, 3.6364, 1e-3, "matched-overlap alpha ((1250-1100)/1100*100 - 10)");

    const flatOverlap = buildIndexedComparisonSeries([
      { date: "2026-01-01", nav: 1000, ihsg: null },
      { date: "2026-02-01", nav: 1200, ihsg: 7000 },
      { date: "2026-03-01", nav: 1200, ihsg: 7350 }
    ]);
    assertApprox(flatOverlap.alphaPct, -5, 1e-4, "flat nav vs +5% ihsg during overlap => -5% alpha");

    const oneIhsg = buildIndexedComparisonSeries([
      { date: "2026-01-01", nav: 1000, ihsg: 7000 },
      { date: "2026-01-02", nav: 1050, ihsg: null }
    ]);
    assertEqual(oneIhsg.hasEnoughIhsg, false, "<2 ihsg points => false");
    assertEqual(oneIhsg.alphaPct, null, "alpha null when <2 ihsg");
  });
});

// =========================================================================
// SEAM 16: New Delegated Handlers Contract (setAllocationViewMode & setNavHistoryMode)
// =========================================================================
describe("Seam 16: New Delegated Handlers Sync (Sector & NAV Indexed)", () => {
  test("setAllocationViewMode and setNavHistoryMode are allowlisted and wired in index.html", async () => {
    assertTrue(ALLOWED_DELEGATED_ACTIONS.has("setAllocationViewMode"), "setAllocationViewMode allowlisted");
    assertTrue(ALLOWED_DELEGATED_ACTIONS.has("setNavHistoryMode"), "setNavHistoryMode allowlisted");

    const res = await fetch("../index.html");
    assertTrue(res.ok, "fetch index.html ok");
    const html = await res.text();
    const names = extractDelegatedActionNames(html);
    assertTrue(names.includes("setAllocationViewMode"), "setAllocationViewMode wired in index.html");
    assertTrue(names.includes("setNavHistoryMode"), "setNavHistoryMode wired in index.html");
  });
});

// =========================================================================
// SEAM 17: Sync Hardening (Index Plausibility, Cross-Year Month Lock, Meta Title)
// =========================================================================
describe("Seam 17: Sync Hardening & Meta Title Guard", () => {
  test("mergeWithDefaults never produces literal 'undefined' for meta.title", () => {
    const merged = mergeWithDefaults({ holdings: [] });
    assertTrue(merged.meta.title !== "undefined" && merged.meta.title.length > 0, "valid meta.title");
  });

  test("isPlausiblePrice enforces ±25% guard for index benchmarks while allowing zero-reference bootstrap", () => {
    assertEqual(isPlausiblePrice(7200, 7000, 25), true, "normal +2.8% index move allowed");
    assertEqual(isPlausiblePrice(12000, 7000, 25), false, "anomalous +71% index spike rejected");
    assertEqual(isPlausiblePrice(7200, 0, 25), true, "zero reference bootstraps cleanly");
    assertEqual(resolveRolloverMonthIndex(2026, 2027, 0), 11, "cross-year sync locks to Dec (11), never Jan (0)");
  });
});

// =========================================================================
// SEAM 18: Visual Signal Token Consistency Guard
// =========================================================================
describe("Seam 18: Profit/Loss Signal Color Consistency Guard", () => {
  test("UI modules avoid standalone text-rose-500 / text-emerald-500 (use colorClass or 600/dark:400)", async () => {
    const uiFiles = [
      "../js/ui/portfolio.js",
      "../js/ui/portfolio-modals.js",
      "../js/ui/dividends.js",
      "../js/ui/mutations.js",
      "../js/ui/analytics.js",
      "../js/ui/journal.js",
      "../js/ui/calculator.js",
      "../js/charts.js"
    ];
    const violations = [];
    const badClassRe = /(?<![a-z-]:)text-(rose|emerald)-500\b/g;
    for (const url of uiFiles) {
      const res = await fetch(url);
      assertTrue(res.ok, `fetch ${url} ok`);
      const text = await res.text();
      const matches = text.match(badClassRe);
      if (matches && matches.length > 0) {
        violations.push(`${url}: ${matches.join(", ")}`);
      }
    }
    assertEqual(violations.length, 0, `inconsistent signal color tokens: ${violations.join(" | ")}`);
  });
});

// =========================================================================
// SEAM 19: Dec 31 Year Rollover, Anti-Pollution Guard, Closing Book & Rollback
// =========================================================================
describe("Seam 19: Dec 31 Tutup Buku, Anti-DES-2027 Pollution & Rollback", () => {
  test("resolveEffectiveMonthIndexForSync returns -1 when calendar year < activeYear", () => {
    assertEqual(resolveEffectiveMonthIndexForSync(2027, 2026, 11), -1, "Dec 31 2026 sync after rollover to 2027 skips write");
    assertEqual(resolveEffectiveMonthIndexForSync(2026, 2026, 11), 11, "same year writes current month");
    assertEqual(resolveEffectiveMonthIndexForSync(2026, 2027, 0), 11, "Jan 2027 before rollover locks to Dec 2026");
  });

  test("applyYearRolloverState overwrites stale DES 2026, saves closingBooksByYear, and rollback restores exact pre-rollover state", () => {
    const st = getInitialTemplateData();
    st.monthlyHistoryByYear[2026][11].portfolio = -9.99; // stale mid-Dec value
    st.dividends.push({ id: "d1", ticker: "BBRI", date: "2026-04-15", amount: 5_000_000, note: "Div 2026" });
    st.journal.push({ id: "j1", ticker: "BBCA", date: "2026-08-10", shares: 100, avgCost: 8000, sellPrice: 9000, netProceeds: 897000, realizedPL: 97000, realizedPLPct: 12.1, note: "TP" });

    const preMutCount = st.mutations.length;
    const preInitCap = st.meta.initialCapital;
    const preIhsgStart = st.benchmark.ihsgStart;
    const m = computeMetrics(st);

    const res = applyYearRolloverState(st, m, 2027, { year: 2026, monthIndex: 11, dateStr: "2026-12-31", closedAt: "2026-12-31T10:00:00.000Z" });
    assertEqual(res.ok, true, "rollover ok");
    assertEqual(st.meta.activeYear, 2027, "activeYear advanced to 2027");
    assertEqual(st.mutations.length, 0, "active mutations cleared");
    assertEqual(st.mutationsHistoryByYear[2026].length, preMutCount, "2026 mutations archived");

    // Stale DES 2026 overwritten to exact locked YTD
    const dec2026 = st.monthlyHistoryByYear[2026][11];
    assertApprox(dec2026.portfolio, Number(m.ytdReturnPct.toFixed(4)), 1e-4, "DES 2026 locked to final YTD");
    assertEqual(st.monthlyHistoryByYear[2027][11].portfolio, null, "DES 2027 stays null");

    // Closing book snapshot verified
    const book = st.closingBooksByYear[2026];
    assertTrue(book && book.year === 2026, "closingBook 2026 saved");
    assertEqual(book.holdings.length, st.holdings.filter((h) => h.shares > 0).length, "closingBook captures all holdings");
    assertEqual(book.summary.dividendsTotal, 5_000_000, "closingBook 2026 dividendsTotal");
    assertEqual(book.summary.realizedPLTotal, 97_000, "closingBook 2026 realizedPLTotal");
    assertEqual(book.benchmark.ihsgStart, preIhsgStart, "closingBook preserves 2026 benchmark start");

    // mergeWithDefaults roundtrip preserves closingBooksByYear & lastRolloverUndo
    const rehydrated = mergeWithDefaults(JSON.parse(JSON.stringify(st)));
    assertEqual(rehydrated.closingBooksByYear[2026].holdings.length, book.holdings.length, "rehydrated closingBook holdings");
    assertTrue(rehydrated.lastRolloverUndo && rehydrated.lastRolloverUndo.oldYear === 2026, "rehydrated lastRolloverUndo");

    // Rollback restores exact pre-rollover state
    const rb = rollbackYearRolloverState(rehydrated);
    assertEqual(rb.ok, true, "rollback ok");
    assertEqual(rehydrated.meta.activeYear, 2026, "activeYear restored to 2026");
    assertEqual(rehydrated.meta.initialCapital, preInitCap, "initialCapital restored");
    assertEqual(rehydrated.benchmark.ihsgStart, preIhsgStart, "benchmark start restored");
    assertEqual(rehydrated.mutations.length, preMutCount, "mutations restored");
    assertApprox(rehydrated.monthlyHistoryByYear[2026][11].portfolio, -9.99, 1e-4, "DES 2026 restored to pre-rollover");
    assertEqual(rehydrated.closingBooksByYear[2026], undefined, "closingBook 2026 cleaned up on rollback");
    assertEqual(rehydrated.monthlyHistoryByYear[2027], undefined, "newly created 2027 monthly cleaned up");
    assertEqual(rehydrated.lastRolloverUndo, null, "undo slot cleared");
  });
});

// =========================================================================
// SEAM 20: topUp: 0 Preservation & Live Active-Year Sync
// =========================================================================
describe("Seam 20: topUp: 0 Reload Preservation & Live Active-Year Sync", () => {
  test("mergeWithDefaults preserves explicit topUp: 0 instead of overwriting with template default", () => {
    const raw = {
      meta: { activeYear: 2026 },
      holdings: [],
      mutations: [],
      annualHistory: [
        { year: 2026, portfolio: 0, ihsg: 0, lq45: 0, topUp: 0 }
      ]
    };
    const merged = mergeWithDefaults(raw);
    const ann2026 = merged.annualHistory.find((a) => a.year === 2026);
    assertEqual(ann2026.topUp, 0, "explicit topUp: 0 must not revert to 53.505.000 template value");
  });

  test("computeAllTimeMetrics reflects live price edits in activeYear immediately even when annualHistory holds stale return", () => {
    const st = {
      meta: { initialCapital: 100_000_000, initialNav: 1000, initialUnits: 100_000, activeYear: 2026 },
      cash: 0,
      holdings: [{ ticker: "BBRI", shares: 20000, avgPrice: 5000, currentPrice: 6000 }], // +20% live
      mutations: [],
      dividends: [],
      benchmark: { ihsgStart: 7000, ihsgEnd: 7350, lq45Start: 900, lq45End: 900 }, // +5% live
      annualHistory: [
        { year: 2025, portfolio: 10, ihsg: 5, lq45: 2, topUp: 50_000_000 },
        { year: 2026, portfolio: -5.67, ihsg: -40.08, lq45: -36.4, topUp: 50_000_000 } // stale!
      ]
    };
    const res = computeAllTimeMetrics(st);
    const expectedCum = (1.1 * 1.2 - 1) * 100; // +32%
    const expectedIhsgCum = (1.05 * 1.05 - 1) * 100; // +10.25%
    assertApprox(res.cumulativeTwrPct, expectedCum, 1e-4, "cumulativeTwrPct uses live +20% for 2026");
    assertApprox(res.ihsgCumulativePct, expectedIhsgCum, 1e-4, "ihsgCumulativePct uses live +5% for 2026");
  });
});

// =========================================================================
// SEAM 21: Compiled Tailwind CSS Class Guard & Modal ARIA Contract
// =========================================================================
describe("Seam 21: Compiled CSS Class Guard & Modal A11y Contract", () => {
  test("no uncompiled Tailwind utility classes remain in index.html or UI modules", async () => {
    const bannedClasses = [
      "bg-slate-950/75",
      "bg-slate-100/80",
      "border-[#10B981]/20",
      "opacity-65",
      "hover:bg-amber-500/30",
      "dark:text-white/20"
    ];
    const bannedWordRe = /(?:^|\s)(mb-0|my-1|text-slate-300)(?=\s|$)/;
    const targets = [
      "../index.html",
      "../js/app.js",
      "../js/charts.js",
      "../js/ui/portfolio.js",
      "../js/ui/portfolio-modals.js",
      "../js/ui/dividends.js",
      "../js/ui/mutations.js",
      "../js/ui/analytics.js",
      "../js/ui/journal.js",
      "../js/ui/calculator.js"
    ];
    const violations = [];
    for (const url of targets) {
      const res = await fetch(url);
      assertTrue(res.ok, `fetch ${url} ok`);
      const text = await res.text();
      for (const cls of bannedClasses) {
        if (text.includes(cls)) violations.push(`${url}:${cls}`);
      }
      const classAttrRe = /class="([^"]+)"/g;
      let m;
      while ((m = classAttrRe.exec(text)) !== null) {
        const wm = m[1].match(bannedWordRe);
        if (wm) violations.push(`${url}:${wm[1]}`);
      }
    }
    assertEqual(violations.length, 0, `missing Tailwind classes found: ${violations.join(", ")}`);
  });

  test("all 13 modals expose role=dialog, aria-modal=true, aria-labelledby and #toast-container has aria-live", async () => {
    const res = await fetch("../index.html");
    assertTrue(res.ok, "fetch index.html ok");
    const html = await res.text();
    const modalTags = html.match(/<div\s+id="modal-[a-z-]+"[^>]*>/g) || [];
    assertEqual(modalTags.length, 13, "expected 13 modal containers");
    for (const tag of modalTags) {
      assertTrue(tag.includes('role="dialog"'), `missing role=dialog in ${tag}`);
      assertTrue(tag.includes('aria-modal="true"'), `missing aria-modal=true in ${tag}`);
      assertTrue(tag.includes('aria-labelledby="'), `missing aria-labelledby in ${tag}`);
    }
    assertTrue(html.includes('id="toast-container" role="status" aria-live="polite"'), "toast container has ARIA live region");
  });
});

// =========================================================================
// RUNNER & DOM REPORTER
// =========================================================================
const resultsEl = document.getElementById("test-results");
const summaryEl = document.getElementById("test-summary");

(async () => {
  let passed = 0;
  let failed = 0;

  for (const suite of suites) {
    const suiteEl = document.createElement("section");
    suiteEl.className = "suite";
    const titleEl = document.createElement("div");
    titleEl.className = "suite-title";
    titleEl.textContent = suite.name;
    suiteEl.appendChild(titleEl);

    for (const t of suite.tests) {
      const row = document.createElement("div");
      row.className = "test-row";
      const left = document.createElement("div");
      left.textContent = t.name;

      const badge = document.createElement("span");
      try {
        await t.fn();
        passed++;
        badge.className = "badge pass";
        badge.textContent = "PASS";
      } catch (err) {
        failed++;
        badge.className = "badge fail";
        badge.textContent = "FAIL";
        const errDiv = document.createElement("div");
        errDiv.className = "err";
        errDiv.textContent = err?.message || String(err);
        left.appendChild(errDiv);
      }

      row.appendChild(left);
      row.appendChild(badge);
      suiteEl.appendChild(row);
    }

    resultsEl.appendChild(suiteEl);
  }

  const total = passed + failed;
  summaryEl.textContent = failed === 0 ? `ALL PASS (${passed}/${total})` : `FAILED (${passed}/${total} passed, ${failed} failed)`;
  summaryEl.className = `summary ${failed === 0 ? "pass" : "fail"}`;
  window.__TEST_RESULTS__ = { passed, failed, total };
})();
