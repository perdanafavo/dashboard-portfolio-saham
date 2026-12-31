// =========================================================================
// Portfolio NAV Tracker — Constants, Presets & State Schema Normalizer
// Pure ES Module (zero DOM & zero circular dependencies)
// =========================================================================

export const STORAGE_KEY = "portfolio_nav_tracker_favo_v1";
export const TEMPLATE_REV_KEY = "portfolio_nav_tracker_template_rev";
export const TEMPLATE_REV = "2026-11-22_1";

export const MONTH_NAMES_ID = [
  "Januari", "Februari", "Maret", "April", "Mei", "Juni",
  "Juli", "Agustus", "September", "Oktober", "November", "Desember"
];

export const MONTH_SHORT_ID = [
  "JAN", "FEB", "MAR", "APR", "MEI", "JUN",
  "JUL", "AGU", "SEP", "OKT", "NOV", "DES"
];

export const EMITEN_PALETTE = [
  "#10b981", "#38bdf8", "#f59e0b", "#6366f1", "#ec4899",
  "#14b8a6", "#f97316", "#8b5cf6", "#06b6d4", "#84cc16"
];

export const DIVIDEND_PRESETS = {
  BBRI: { payouts: [{ month: 3, dps: 209 }, { month: 11, dps: 137 }] },
  BMRI: { payouts: [{ month: 4, dps: 376.96 }, { month: 0, dps: 100 }] },
  BBCA: { payouts: [{ month: 2, dps: 281 }, { month: 11, dps: 55 }] },
  BBNI: { payouts: [{ month: 2, dps: 349.41 }] },
  ASII: { payouts: [{ month: 4, dps: 292 }, { month: 9, dps: 98 }] },
  ADRO: { payouts: [{ month: 3, dps: 118.26 }, { month: 11, dps: 145.14 }] },
  ITMG: { payouts: [{ month: 3, dps: 1747 }, { month: 10, dps: 1228 }] },
  PTBA: { payouts: [{ month: 5, dps: 397 }] },
  TLKM: { payouts: [{ month: 5, dps: 223.17 }] },
  UNTR: { payouts: [{ month: 4, dps: 1569 }, { month: 9, dps: 667 }] },
  INDF: { payouts: [{ month: 6, dps: 290 }] },
  ICBP: { payouts: [{ month: 6, dps: 200 }] },
  BJTM: { payouts: [{ month: 4, dps: 54.4 }] },
  BJBR: { payouts: [{ month: 4, dps: 95.05 }] },
  BNGA: { payouts: [{ month: 4, dps: 122.6 }] },
  NISP: { payouts: [{ month: 3, dps: 72 }] },
  PGAS: { payouts: [{ month: 5, dps: 148 }] },
  SIDO: { payouts: [{ month: 4, dps: 18 }, { month: 10, dps: 18 }] }
};

export const SECTOR_PRESETS = {
  BBRI: "Keuangan",
  BMRI: "Keuangan",
  BBCA: "Keuangan",
  BBNI: "Keuangan",
  BJTM: "Keuangan",
  BJBR: "Keuangan",
  BNGA: "Keuangan",
  NISP: "Keuangan",
  TLKM: "Infrastruktur",
  INDF: "Konsumer Non-Primer",
  ICBP: "Konsumer Non-Primer",
  SIDO: "Konsumer Non-Primer",
  ASII: "Perindustrian",
  UNTR: "Perindustrian",
  ADRO: "Energi",
  ITMG: "Energi",
  PTBA: "Energi",
  PGAS: "Energi"
};

export function resolveHoldingSector(holding) {
  if (!holding || typeof holding !== "object") return "Lainnya";
  const custom = typeof holding.sector === "string" ? holding.sector.trim() : "";
  if (custom) return custom;
  const ticker = String(holding.ticker || "").toUpperCase().trim();
  if (ticker && Object.prototype.hasOwnProperty.call(SECTOR_PRESETS, ticker)) {
    return SECTOR_PRESETS[ticker];
  }
  return "Lainnya";
}

export const TEMPLATE_DEFAULT_PRICES = {
  BBRI: 3050,
  BMRI: 3900,
  TLKM: 2120,
  BBNI: 3560,
  INDF: 7175,
  ASII: 5375,
  BBCA: 5625,
  ADRO: 2330
};

function getDefaultTodayWIB() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(new Date());
}

export function getInitialTemplateData() {
  return {
    meta: {
      portfolioName: "Portofolio Saham — Favo Perdana (Unit System)",
      initialCapital: 211094375,
      initialNav: 1199.7646972697,
      initialUnits: 175946.4797,
      activeYear: 2026,
      owner: "Favo Perdana",
      currentUnits: 222450,
      currentNav: 1130.9663,
      initialUnitPrice: 1199.7647,
      ihsgStart: 8646.94,
      ihsgEnd: 5344.41,
      lq45Start: 846.57,
      lq45End: 550.37,
      reconciledWithSheet: true
    },
    cash: 219473,
    holdings: [
      {
        id: "h-bbri",
        ticker: "BBRI",
        name: "Bank Rakyat Indonesia Tbk",
        shares: 30006,
        avgPrice: 3478.2312,
        currentPrice: 3050,
        prevClose: 3040,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      },
      {
        id: "h-bmri",
        ticker: "BMRI",
        name: "Bank Mandiri (Persero) Tbk",
        shares: 10400,
        avgPrice: 4222.2381,
        currentPrice: 3900,
        prevClose: 3920,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      },
      {
        id: "h-tlkm",
        ticker: "TLKM",
        name: "Telkom Indonesia (Persero) Tbk",
        shares: 8500,
        avgPrice: 3607.8884,
        currentPrice: 2120,
        prevClose: 2150,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      },
      {
        id: "h-bbni",
        ticker: "BBNI",
        name: "Bank Negara Indonesia Tbk",
        shares: 1000,
        avgPrice: 3843.9005,
        currentPrice: 3560,
        prevClose: 3570,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      },
      {
        id: "h-indf",
        ticker: "INDF",
        name: "Indofood Sukses Makmur Tbk",
        shares: 7500,
        avgPrice: 6531.0527,
        currentPrice: 7175,
        prevClose: 7150,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      },
      {
        id: "h-asii",
        ticker: "ASII",
        name: "Astra International Tbk",
        shares: 4500,
        avgPrice: 4965.9736,
        currentPrice: 5375,
        prevClose: 5500,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      },
      {
        id: "h-bbca",
        ticker: "BBCA",
        name: "Bank Central Asia Tbk",
        shares: 2500,
        avgPrice: 7102.189,
        currentPrice: 5625,
        prevClose: 5750,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      },
      {
        id: "h-1794653926420",
        ticker: "ADRO",
        name: "Alamtri Resources Indonesia Tbk.",
        shares: 2500,
        avgPrice: 2484.712,
        currentPrice: 2330,
        prevClose: 2360,
        priceUpdatedAt: "2026-11-19T09:06:19.090Z",
        priceUpdatedDateWIB: "2026-11-19",
        marketDateWIB: "2026-11-19",
        marketDateLabel: "19 Nov",
        priceSource: "SYNC",
        targetWeight: 0
      }
    ],
    mutations: [
      { id: "m-01", date: "2026-01-15", type: "TOPUP", amount: 2005000, navAtTime: 1199.764697, unitsDelta: 1671.161024, note: "Top Up Januari 2026" },
      { id: "m-02", date: "2026-02-15", type: "TOPUP", amount: 2000000, navAtTime: 1221, unitsDelta: 1638.001638, note: "Top Up Februari 2026" },
      { id: "m-03", date: "2026-03-15", type: "TOPUP", amount: 6000000, navAtTime: 1221, unitsDelta: 4914.004914, note: "Top Up Maret 2026" },
      { id: "m-04", date: "2026-04-15", type: "TOPUP", amount: 3000000, navAtTime: 1113.000008, unitsDelta: 2695.417771, note: "Top Up April 2026" },
      { id: "m-05", date: "2026-05-15", type: "TOPUP", amount: 12000000, navAtTime: 1091.000003, unitsDelta: 10999.083375, note: "Top Up Mei 2026" },
      { id: "m-06", date: "2026-06-15", type: "TOPUP", amount: 10500000, navAtTime: 1114.000001, unitsDelta: 9425.493709, note: "Top Up Juni 2026" },
      { id: "m-07", date: "2026-07-15", type: "TOPUP", amount: 10500000, navAtTime: 1199.000012, unitsDelta: 8757.297664, note: "Top Up Juli 2026" },
      { id: "m-08", date: "2026-08-15", type: "TOPUP", amount: 2500000, navAtTime: 1155.999982, unitsDelta: 2162.629792, note: "Top Up Agustus 2026" },
      { id: "m-09", date: "2026-09-15", type: "TOPUP", amount: 2500000, navAtTime: 1233.00002, unitsDelta: 2027.574988, note: "Top Up September 2026" },
      { id: "m-10", date: "2026-10-15", type: "TOPUP", amount: 2500000, navAtTime: 1129.762013, unitsDelta: 2212.855425, note: "Top Up Oktober 2026" }
    ],
    mutationsHistoryByYear: {},
    closingBooksByYear: {},
    lastRolloverUndo: null,
    navHistory: [],
    dividends: [],
    dividendSchedules: JSON.parse(JSON.stringify(DIVIDEND_PRESETS)),
    journal: [],
    benchmark: {
      ihsgStart: 8646.94,
      ihsgEnd: 5181.14,
      lq45Start: 846.57,
      lq45End: 538.43
    },
    monthlyHistoryByYear: {
      2026: [
        { monthIndex: 0, month: "JAN", portfolio: 0.410185, ihsg: -3.669853, lq45: -1.539152 },
        { monthIndex: 1, month: "FEB", portfolio: 1.778683, ihsg: -4.758331, lq45: -1.442291 },
        { monthIndex: 2, month: "MAR", portfolio: -7.407588, ihsg: -18.488853, lq45: -15.445858 },
        { monthIndex: 3, month: "APR", portfolio: -11.430371, ihsg: -19.546105, lq45: -20.935067 },
        { monthIndex: 4, month: "MEI", portfolio: -9.948956, ihsg: -29.138169, lq45: -27.806324 },
        { monthIndex: 5, month: "JUN", portfolio: -16.907871, ihsg: -34.737722, lq45: -34.664588 },
        { monthIndex: 6, month: "JUL", portfolio: -3.64708, ihsg: -27.880614, lq45: -26.616818 },
        { monthIndex: 7, month: "AGU", portfolio: -0.023077, ihsg: -24.534228, lq45: -23.948404 },
        { monthIndex: 8, month: "SEP", portfolio: -6.182446, ihsg: -29.788573, lq45: -28.98638 },
        { monthIndex: 9, month: "OKT", portfolio: -13.322818, ihsg: -41.516305, lq45: -39.146202 },
        { monthIndex: 10, month: "NOV", portfolio: -5.6663, ihsg: -40.0812, lq45: -36.3986 },
        { monthIndex: 11, month: "DES", portfolio: null, ihsg: null, lq45: null }
      ]
    },
    annualHistory: [
      { year: 2020, portfolio: null, ihsg: null, lq45: null, topUp: 9015000 },
      { year: 2021, portfolio: null, ihsg: null, lq45: null, topUp: 8100000 },
      { year: 2022, portfolio: null, ihsg: null, lq45: null, topUp: 36500000 },
      { year: 2023, portfolio: 18.951136, ihsg: 6.16, lq45: 3.56, topUp: 23100000 },
      { year: 2024, portfolio: -5.260968, ihsg: -2.65, lq45: -14.83, topUp: 41300000 },
      { year: 2025, portfolio: 6.462961, ihsg: 22.13, lq45: 2.41, topUp: 29500000 },
      { year: 2026, portfolio: -5.6663, ihsg: -40.0812, lq45: -36.3986, topUp: 53505000 }
    ],
    marketSync: {
      autoSyncAfterClose: true,
      lastSyncAt: "2026-11-19T09:06:19.090Z",
      lastSyncDateWIB: "2026-11-19",
      lastSyncSource: "TradingView IDX • 8/8 emiten",
      lastSyncError: null
    }
  };
}

function sanitizeId(rawId, fallback) {
  const cleaned = String(rawId || "").replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 64);
  return cleaned || fallback;
}

function sanitizeTicker(rawTicker) {
  return String(rawTicker || "").toUpperCase().replace(/[^A-Z0-9.-]/g, "").slice(0, 12);
}

const FORBIDDEN_KEYS = new Set(["__PROTO__", "CONSTRUCTOR", "PROTOTYPE"]);

export function mergeWithDefaults(raw, fallbackDate = getDefaultTodayWIB()) {
  const def = getInitialTemplateData();
  if (!raw || typeof raw !== "object") return def;

  let source = raw;
  if (typeof source.payload === "string") {
    try {
      source = JSON.parse(source.payload);
    } catch {
      return def;
    }
  } else if (source.data && typeof source.data === "object" && !Array.isArray(source.data)) {
    source = source.data;
  } else if (source.state && typeof source.state === "object" && !Array.isArray(source.state)) {
    source = source.state;
  } else if (Array.isArray(source)) {
    source = { holdings: source };
  }

  if (!source || typeof source !== "object") return def;

  const rawMeta = source.meta && typeof source.meta === "object" ? source.meta : {};
  const initCap = Number(rawMeta.initialCapital) > 0 ? Number(rawMeta.initialCapital) : def.meta.initialCapital;
  const initNav = Number(rawMeta.initialNav) > 0 ? Number(rawMeta.initialNav) : def.meta.initialNav;
  const initUnits = Number(rawMeta.initialUnits) > 0 ? Number(rawMeta.initialUnits) : (initCap / initNav);
  const activeYear = Number(rawMeta.activeYear) >= 2000 ? Number(rawMeta.activeYear) : def.meta.activeYear;

  const meta = {
    title: String(rawMeta.title || rawMeta.portfolioName || def.meta.portfolioName || "Portfolio NAV Tracker").slice(0, 120),
    currency: "IDR",
    initialCapital: initCap,
    initialNav: initNav,
    initialUnits: initUnits,
    activeYear
  };

  const parsedCash = Number(source.cash);
  const cash = Number.isFinite(parsedCash) && parsedCash >= 0 ? parsedCash : def.cash;

  const rawHoldings = Array.isArray(source.holdings) ? source.holdings : def.holdings;
  const sanitizedHoldings = rawHoldings
    .filter((h) => h && typeof h === "object")
    .map((h, idx) => {
      const ticker = sanitizeTicker(h.ticker || h.code || h.symbol || "");
      const shares = Math.max(
        0,
        h.shares != null
          ? Number(h.shares) || 0
          : (h.lots != null ? (Number(h.lots) || 0) * 100 : 0)
      );
      const avgPrice = Math.max(0, Number(h.avgPrice ?? h.averagePrice ?? h.avg ?? 0) || 0);
      const currentPrice = Math.max(0, Number(h.currentPrice ?? h.price ?? h.lastPrice ?? avgPrice) || 0);
      const prevClose = Math.max(0, Number(h.prevClose) || 0);
      const rawTargetWeight = Number(h.targetWeight);
      const targetWeight = Number.isFinite(rawTargetWeight)
        ? Math.min(100, Math.max(0, rawTargetWeight))
        : 0;

      const copy = {
        id: sanitizeId(h.id, `h-${ticker || "item"}-${idx}-${Date.now()}`),
        ticker,
        name: String(h.name || h.companyName || (ticker ? `${ticker} Tbk` : "Emiten")).slice(0, 120),
        sector: h.sector && String(h.sector).trim() ? String(h.sector).trim().slice(0, 80) : undefined,
        shares,
        avgPrice,
        currentPrice,
        prevClose,
        targetWeight,
        priceUpdatedAt: h.priceUpdatedAt ? String(h.priceUpdatedAt).slice(0, 40) : undefined,
        priceUpdatedDateWIB: h.priceUpdatedDateWIB ? String(h.priceUpdatedDateWIB).slice(0, 20) : undefined,
        marketDateWIB: h.marketDateWIB ? String(h.marketDateWIB).slice(0, 20) : undefined,
        marketDateLabel: h.marketDateLabel ? String(h.marketDateLabel).slice(0, 30) : undefined,
        priceSource: ["SYNC", "MANUAL", "TRX"].includes(h.priceSource) ? h.priceSource : undefined,
        lastSyncStatus: ["LIVE", "CACHE"].includes(h.lastSyncStatus) ? h.lastSyncStatus : undefined
      };

      if (copy.priceSource !== "SYNC" && TEMPLATE_DEFAULT_PRICES[ticker] === currentPrice) {
        delete copy.priceUpdatedAt;
        delete copy.priceUpdatedDateWIB;
        delete copy.priceSource;
        delete copy.marketDateLabel;
      }
      return copy;
    });

  const rawMutations = Array.isArray(source.mutations) ? source.mutations : def.mutations;
  const isOldFlatTemplate =
    rawMutations.length === 10 &&
    rawMutations.every((m, idx) => m && m.id === `m-0${idx + 1}`.slice(-4) && Math.abs(Number(m.navAtTime) - 1199.7646972697) < 0.0001);

  const normalizeMutation = (m, idx, prefix = "m") => {
    const amount = Math.abs(Number(m.amount) || 0);
    const navAtTime = Number(m.navAtTime) > 0 ? Number(m.navAtTime) : initNav;
    const type = String(m.type || "TOPUP").toUpperCase() === "WITHDRAW" ? "WITHDRAW" : "TOPUP";
    const unitsDelta = Number(m.unitsDelta) || (navAtTime > 0 ? amount / navAtTime : 0);
    return {
      id: sanitizeId(m.id, `${prefix}-${idx}-${Date.now()}`),
      date: String(m.date || fallbackDate),
      type,
      amount,
      navAtTime,
      unitsDelta,
      note: String(m.note || "")
    };
  };

  const mutations = (isOldFlatTemplate ? def.mutations : rawMutations)
    .filter((m) => m && typeof m === "object")
    .map((m, idx) => normalizeMutation(m, idx, "m"));

  const mutationsHistoryByYear = {};
  if (source.mutationsHistoryByYear && typeof source.mutationsHistoryByYear === "object" && !Array.isArray(source.mutationsHistoryByYear)) {
    for (const [yrKey, list] of Object.entries(source.mutationsHistoryByYear)) {
      const yrNum = Number(yrKey);
      if (!Number.isInteger(yrNum) || yrNum < 2000 || !Array.isArray(list)) continue;
      mutationsHistoryByYear[yrNum] = list
        .filter((m) => m && typeof m === "object")
        .map((m, idx) => normalizeMutation(m, idx, `m-${yrNum}`));
    }
  }

  const navHistoryMap = new Map();
  if (Array.isArray(source.navHistory)) {
    for (const snap of source.navHistory) {
      if (!snap || typeof snap !== "object") continue;
      const dateStr = String(snap.date || "").slice(0, 10);
      const nav = Number(snap.nav);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !Number.isFinite(nav) || nav <= 0) continue;
      navHistoryMap.set(dateStr, {
        date: dateStr,
        nav: Number(nav.toFixed(4)),
        units: Math.max(0, Number(snap.units) || 0),
        valuation: Math.max(0, Number(snap.valuation) || 0),
        ihsg: Number.isFinite(Number(snap.ihsg)) && Number(snap.ihsg) > 0 ? Number(snap.ihsg) : null,
        lq45: Number.isFinite(Number(snap.lq45)) && Number(snap.lq45) > 0 ? Number(snap.lq45) : null
      });
    }
  }
  const navHistory = Array.from(navHistoryMap.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-1825);

  const dividends = (Array.isArray(source.dividends) ? source.dividends : def.dividends)
    .filter((d) => d && typeof d === "object")
    .map((d, idx) => ({
      id: sanitizeId(d.id, `div-${idx}-${Date.now()}`),
      ticker: sanitizeTicker(d.ticker || ""),
      date: String(d.date || fallbackDate),
      amount: Number(d.amount) || 0,
      note: String(d.note || "Dividen Tunai")
    }));

  const rawSchedules = source.dividendSchedules && typeof source.dividendSchedules === "object"
    ? source.dividendSchedules
    : {};
  const dividendSchedules = { ...def.dividendSchedules };
  for (const [k, v] of Object.entries(rawSchedules)) {
    const key = sanitizeTicker(k);
    if (!key || FORBIDDEN_KEYS.has(key) || !v || typeof v !== "object") continue;
    if (Array.isArray(v.payouts)) {
      dividendSchedules[key] = {
        payouts: v.payouts.map((p) => ({
          month: Math.max(0, Math.min(11, Number(p.month) || 0)),
          dps: Math.max(0, Number(p.dps) || 0)
        }))
      };
    } else if (v.dps != null) {
      dividendSchedules[key] = {
        payouts: [{ month: Math.max(0, Math.min(11, Number(v.month) || 3)), dps: Math.max(0, Number(v.dps) || 0) }]
      };
    }
  }

  const journal = (Array.isArray(source.journal) ? source.journal : def.journal)
    .filter((j) => j && typeof j === "object")
    .map((j, idx) => ({
      id: sanitizeId(j.id, `j-${idx}-${Date.now()}`),
      date: String(j.date || fallbackDate),
      ticker: sanitizeTicker(j.ticker || ""),
      shares: Number(j.shares) || 0,
      avgCost: Number(j.avgCost) || 0,
      sellPrice: Number(j.sellPrice) || 0,
      netProceeds: Number(j.netProceeds) || 0,
      realizedPL: Number(j.realizedPL) || 0,
      realizedPLPct: Number(j.realizedPLPct) || 0,
      note: String(j.note || "")
    }));

  const rawBench = source.benchmark && typeof source.benchmark === "object" ? source.benchmark : {};
  const benchmark = {
    ihsgStart: Number.isFinite(Number(rawBench.ihsgStart)) ? Number(rawBench.ihsgStart) : def.benchmark.ihsgStart,
    ihsgEnd: Number.isFinite(Number(rawBench.ihsgEnd)) ? Number(rawBench.ihsgEnd) : def.benchmark.ihsgEnd,
    lq45Start: Number.isFinite(Number(rawBench.lq45Start)) ? Number(rawBench.lq45Start) : def.benchmark.lq45Start,
    lq45End: Number.isFinite(Number(rawBench.lq45End)) ? Number(rawBench.lq45End) : def.benchmark.lq45End
  };

  const monthlyHistoryByYear = {};
  const rawMonthlyMap = source.monthlyHistoryByYear && typeof source.monthlyHistoryByYear === "object" && !Array.isArray(source.monthlyHistoryByYear)
    ? source.monthlyHistoryByYear
    : (Array.isArray(source.monthlyHistory) ? { [activeYear]: source.monthlyHistory } : def.monthlyHistoryByYear);

  for (const [yrKey, rows] of Object.entries(rawMonthlyMap)) {
    const yrNum = Number(yrKey);
    if (!yrNum || !Array.isArray(rows)) continue;
    monthlyHistoryByYear[yrNum] = MONTH_SHORT_ID.map((mLabel, mIdx) => {
      const found = rows.find((r) => r && Number(r.monthIndex) === mIdx) || rows[mIdx] || {};
      return {
        monthIndex: mIdx,
        month: mLabel,
        portfolio: found.portfolio != null && found.portfolio !== "" && Number.isFinite(Number(found.portfolio)) ? Number(found.portfolio) : null,
        ihsg: found.ihsg != null && found.ihsg !== "" && Number.isFinite(Number(found.ihsg)) ? Number(found.ihsg) : null,
        lq45: found.lq45 != null && found.lq45 !== "" && Number.isFinite(Number(found.lq45)) ? Number(found.lq45) : null
      };
    });
  }
  if (Object.keys(monthlyHistoryByYear).length === 0) {
    Object.assign(monthlyHistoryByYear, def.monthlyHistoryByYear);
  }

  const rawAnnual = Array.isArray(source.annualHistory) ? source.annualHistory : [];
  const annualMap = new Map();
  for (const dItem of def.annualHistory) {
    annualMap.set(Number(dItem.year), { ...dItem });
  }
  for (const a of rawAnnual) {
    if (!a || typeof a !== "object") continue;
    const yr = Number(a.year);
    if (!yr || yr < 2000) continue;
    const base = annualMap.get(yr) || { year: yr, portfolio: null, ihsg: null, lq45: null, topUp: 0 };
    const rawTopUpVal = a.topUp ?? a.topup ?? a.modal;
    const hasRawTopUp = rawTopUpVal !== undefined && rawTopUpVal !== null && rawTopUpVal !== "";
    const parsedTopUp = hasRawTopUp ? Number(rawTopUpVal) : NaN;
    annualMap.set(yr, {
      year: yr,
      portfolio: a.portfolio != null && a.portfolio !== "" && Number.isFinite(Number(a.portfolio)) ? Number(a.portfolio) : base.portfolio,
      ihsg: a.ihsg != null && a.ihsg !== "" && Number.isFinite(Number(a.ihsg)) ? Number(a.ihsg) : base.ihsg,
      lq45: a.lq45 != null && a.lq45 !== "" && Number.isFinite(Number(a.lq45)) ? Number(a.lq45) : base.lq45,
      topUp: hasRawTopUp && Number.isFinite(parsedTopUp) ? parsedTopUp : base.topUp
    });
  }

  const normalizeClosingBook = (rawBook, fallbackYr) => {
    if (!rawBook || typeof rawBook !== "object" || Array.isArray(rawBook)) return null;
    const yr = Number(rawBook.year) || fallbackYr;
    if (!Number.isInteger(yr) || yr < 2000) return null;
    const s = rawBook.summary && typeof rawBook.summary === "object" ? rawBook.summary : {};
    const b = rawBook.benchmark && typeof rawBook.benchmark === "object" ? rawBook.benchmark : {};
    const numOr = (v, fb = 0) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : fb);
    const holdingsSnap = Array.isArray(rawBook.holdings)
      ? rawBook.holdings
          .filter((h) => h && typeof h === "object")
          .map((h) => {
            const ticker = sanitizeTicker(h.ticker || "");
            return {
              ticker,
              name: String(h.name || (ticker ? `${ticker} Tbk` : "Emiten")).slice(0, 120),
              sector: String(h.sector || resolveHoldingSector({ ticker })).slice(0, 80),
              shares: Math.max(0, numOr(h.shares, 0)),
              avgPrice: Math.max(0, numOr(h.avgPrice, 0)),
              closingPrice: Math.max(0, numOr(h.closingPrice, 0)),
              cost: Math.max(0, numOr(h.cost, 0)),
              valuation: Math.max(0, numOr(h.valuation, 0)),
              unrealizedPL: numOr(h.unrealizedPL, 0),
              unrealizedPLPct: numOr(h.unrealizedPLPct, 0),
              weightPct: Math.max(0, numOr(h.weightPct, 0))
            };
          })
          .filter((h) => h.ticker)
      : [];
    return {
      year: yr,
      closedAt: rawBook.closedAt ? String(rawBook.closedAt).slice(0, 40) : "",
      closedDateWIB: rawBook.closedDateWIB ? String(rawBook.closedDateWIB).slice(0, 20) : `${yr}-12-31`,
      summary: {
        initialCapital: Math.max(0, numOr(s.initialCapital, 0)),
        initialNav: Math.max(0, numOr(s.initialNav, 0)),
        initialUnits: Math.max(0, numOr(s.initialUnits, 0)),
        endingValuation: Math.max(0, numOr(s.endingValuation, 0)),
        endingStockVal: Math.max(0, numOr(s.endingStockVal, 0)),
        endingStockCost: Math.max(0, numOr(s.endingStockCost, 0)),
        endingCash: Math.max(0, numOr(s.endingCash, 0)),
        endingNav: Math.max(0, numOr(s.endingNav, 0)),
        endingUnits: Math.max(0, numOr(s.endingUnits, 0)),
        ytdReturnPct: numOr(s.ytdReturnPct, 0),
        ihsgReturnPct: numOr(s.ihsgReturnPct, 0),
        lq45ReturnPct: numOr(s.lq45ReturnPct, 0),
        netTopUp: numOr(s.netTopUp, 0),
        dividendsTotal: Math.max(0, numOr(s.dividendsTotal, 0)),
        realizedPLTotal: numOr(s.realizedPLTotal, 0)
      },
      benchmark: {
        ihsgStart: Math.max(0, numOr(b.ihsgStart, 0)),
        ihsgEnd: Math.max(0, numOr(b.ihsgEnd, 0)),
        lq45Start: Math.max(0, numOr(b.lq45Start, 0)),
        lq45End: Math.max(0, numOr(b.lq45End, 0))
      },
      holdings: holdingsSnap
    };
  };

  const closingBooksByYear = {};
  if (source.closingBooksByYear && typeof source.closingBooksByYear === "object" && !Array.isArray(source.closingBooksByYear)) {
    for (const [yrKey, rawBook] of Object.entries(source.closingBooksByYear)) {
      const yrNum = Number(yrKey);
      if (!Number.isInteger(yrNum) || yrNum < 2000) continue;
      const normalizedBook = normalizeClosingBook(rawBook, yrNum);
      if (normalizedBook) closingBooksByYear[yrNum] = normalizedBook;
    }
  }

  let lastRolloverUndo = null;
  if (source.lastRolloverUndo && typeof source.lastRolloverUndo === "object" && !Array.isArray(source.lastRolloverUndo)) {
    const u = source.lastRolloverUndo;
    const oldYear = Number(u.oldYear);
    const newYear = Number(u.newYear);
    if (Number.isInteger(oldYear) && oldYear >= 2000 && Number.isInteger(newYear) && newYear > oldYear && u.meta && typeof u.meta === "object") {
      const uMeta = u.meta;
      const uBench = u.benchmark && typeof u.benchmark === "object" ? u.benchmark : {};
      const parseNullableNum = (v) => (v !== null && v !== undefined && v !== "" && Number.isFinite(Number(v)) ? Number(v) : null);
      const normAnnRow = u.oldAnnualRow && typeof u.oldAnnualRow === "object"
        ? {
            year: oldYear,
            portfolio: parseNullableNum(u.oldAnnualRow.portfolio),
            ihsg: parseNullableNum(u.oldAnnualRow.ihsg),
            lq45: parseNullableNum(u.oldAnnualRow.lq45),
            topUp: Number.isFinite(Number(u.oldAnnualRow.topUp)) ? Number(u.oldAnnualRow.topUp) : 0
          }
        : null;
      const mIdx = Math.max(0, Math.min(11, Math.round(Number(u.oldMonthlyIndex) || 11)));
      const normMoRow = u.oldMonthlyRow && typeof u.oldMonthlyRow === "object"
        ? {
            monthIndex: mIdx,
            month: MONTH_SHORT_ID[mIdx],
            portfolio: parseNullableNum(u.oldMonthlyRow.portfolio),
            ihsg: parseNullableNum(u.oldMonthlyRow.ihsg),
            lq45: parseNullableNum(u.oldMonthlyRow.lq45)
          }
        : null;
      lastRolloverUndo = {
        oldYear,
        newYear,
        closedAt: String(u.closedAt || "").slice(0, 40),
        oldMonthlyIndex: mIdx,
        hadNewYearAnnual: Boolean(u.hadNewYearAnnual),
        hadNewYearMonthly: Boolean(u.hadNewYearMonthly),
        meta: {
          title: String(uMeta.title || meta.title).slice(0, 120),
          currency: "IDR",
          initialCapital: Number(uMeta.initialCapital) > 0 ? Number(uMeta.initialCapital) : meta.initialCapital,
          initialNav: Number(uMeta.initialNav) > 0 ? Number(uMeta.initialNav) : meta.initialNav,
          initialUnits: Number(uMeta.initialUnits) > 0 ? Number(uMeta.initialUnits) : meta.initialUnits,
          activeYear: oldYear
        },
        benchmark: {
          ihsgStart: Number.isFinite(Number(uBench.ihsgStart)) ? Number(uBench.ihsgStart) : benchmark.ihsgStart,
          ihsgEnd: Number.isFinite(Number(uBench.ihsgEnd)) ? Number(uBench.ihsgEnd) : benchmark.ihsgEnd,
          lq45Start: Number.isFinite(Number(uBench.lq45Start)) ? Number(uBench.lq45Start) : benchmark.lq45Start,
          lq45End: Number.isFinite(Number(uBench.lq45End)) ? Number(uBench.lq45End) : benchmark.lq45End
        },
        mutations: Array.isArray(u.mutations)
          ? u.mutations.filter((m) => m && typeof m === "object").map((m, idx) => normalizeMutation(m, idx, "u"))
          : [],
        oldAnnualRow: normAnnRow,
        oldMonthlyRow: normMoRow,
        prevArchiveMutations: Array.isArray(u.prevArchiveMutations)
          ? u.prevArchiveMutations.filter((m) => m && typeof m === "object").map((m, idx) => normalizeMutation(m, idx, `ua-${oldYear}`))
          : null,
        prevClosingBook: u.prevClosingBook ? normalizeClosingBook(u.prevClosingBook, oldYear) : null
      };
    }
  }

  const mutYearTotals = {};
  for (const mut of mutations) {
    const mYr = Number(String(mut.date || "").slice(0, 4));
    if (mYr >= 2000) {
      mutYearTotals[mYr] = (mutYearTotals[mYr] || 0) + (mut.type === "TOPUP" ? Number(mut.amount) || 0 : -(Number(mut.amount) || 0));
    }
  }
  for (const [yrStr, netMut] of Object.entries(mutYearTotals)) {
    const yrNum = Number(yrStr);
    const existingAnn = annualMap.get(yrNum) || { year: yrNum, portfolio: null, ihsg: null, lq45: null, topUp: 0 };
    existingAnn.topUp = netMut;
    annualMap.set(yrNum, existingAnn);
  }

  const annualHistory = Array.from(annualMap.values()).sort((a, b) => a.year - b.year);

  return {
    meta,
    cash,
    holdings: sanitizedHoldings,
    mutations,
    mutationsHistoryByYear,
    closingBooksByYear,
    lastRolloverUndo,
    navHistory,
    dividends,
    dividendSchedules,
    journal,
    benchmark,
    monthlyHistoryByYear,
    annualHistory,
    marketSync: { ...def.marketSync, ...(source.marketSync && typeof source.marketSync === "object" ? source.marketSync : {}) }
  };
}

export function resolveRolloverMonthIndex(oldYear, currentYear, currentMonthIndex) {
  const oYr = Number(oldYear) || 0;
  const cYr = Number(currentYear) || 0;
  if (cYr > oYr) return 11;
  return Math.max(0, Math.min(11, Math.round(Number(currentMonthIndex) || 0)));
}

/**
 * Resolve which month index to write during market sync or monthly snapshot.
 * Returns -1 (skip write) when current calendar year is behind activeYear
 * (e.g. closing 2026 -> 2027 on Dec 31, 2026 so DES 2027 is never polluted).
 */
export function resolveEffectiveMonthIndexForSync(activeYear, currentYear, currentMonthIndex) {
  const aYr = Number(activeYear) || 0;
  const cYr = Number(currentYear) || 0;
  if (cYr < aYr) return -1;
  if (cYr > aYr) return 11;
  return Math.max(0, Math.min(11, Math.round(Number(currentMonthIndex) || 0)));
}

export function buildClosingBookSnapshot(portfolioState, metrics, oldYear, dateInfo = {}) {
  const yr = Number(oldYear) || Number(portfolioState?.meta?.activeYear) || 2026;
  const yrPrefix = `${yr}-`;
  const m = metrics || {};
  const totalVal = Math.max(0, Number(m.totalValuation) || 0);

  const muts = Array.isArray(portfolioState?.mutations) ? portfolioState.mutations : [];
  let netTopUpFromMuts = 0;
  let hasYrMuts = false;
  for (const mut of muts) {
    if (!mut || typeof mut !== "object") continue;
    const mYr = Number(String(mut.date || "").slice(0, 4));
    if (mYr === yr) {
      hasYrMuts = true;
      netTopUpFromMuts += mut.type === "TOPUP" ? (Number(mut.amount) || 0) : -(Number(mut.amount) || 0);
    }
  }
  const annRow = Array.isArray(portfolioState?.annualHistory)
    ? portfolioState.annualHistory.find((a) => Number(a.year) === yr)
    : null;
  const netTopUp = hasYrMuts ? netTopUpFromMuts : (Number(annRow?.topUp) || 0);

  const dividendsTotal = (Array.isArray(portfolioState?.dividends) ? portfolioState.dividends : [])
    .filter((d) => String(d?.date || "").startsWith(yrPrefix))
    .reduce((sum, d) => sum + (Number(d.amount) || 0), 0);

  const realizedPLTotal = (Array.isArray(portfolioState?.journal) ? portfolioState.journal : [])
    .filter((j) => String(j?.date || "").startsWith(yrPrefix))
    .reduce((sum, j) => sum + (Number(j.realizedPL) || 0), 0);

  const holdingsSnap = (Array.isArray(portfolioState?.holdings) ? portfolioState.holdings : [])
    .filter((h) => h && typeof h === "object" && (Number(h.shares) || 0) > 0)
    .map((h) => {
      const shares = Math.max(0, Number(h.shares) || 0);
      const avgPrice = Math.max(0, Number(h.avgPrice) || 0);
      const closingPrice = Math.max(0, Number(h.currentPrice) || 0);
      const cost = shares * avgPrice;
      const valuation = shares * closingPrice;
      const unrealizedPL = valuation - cost;
      const unrealizedPLPct = cost > 0 ? (unrealizedPL / cost) * 100 : 0;
      const weightPct = totalVal > 0 ? (valuation / totalVal) * 100 : 0;
      return {
        ticker: sanitizeTicker(h.ticker || ""),
        name: String(h.name || "").slice(0, 120),
        sector: resolveHoldingSector(h),
        shares,
        avgPrice: Number(avgPrice.toFixed(4)),
        closingPrice,
        cost: Math.round(cost),
        valuation: Math.round(valuation),
        unrealizedPL: Math.round(unrealizedPL),
        unrealizedPLPct: Number(unrealizedPLPct.toFixed(2)),
        weightPct: Number(weightPct.toFixed(2))
      };
    })
    .filter((h) => h.ticker)
    .sort((a, b) => b.valuation - a.valuation);

  return {
    year: yr,
    closedAt: String(dateInfo.closedAt || new Date().toISOString()).slice(0, 40),
    closedDateWIB: String(dateInfo.dateStr || `${yr}-12-31`).slice(0, 20),
    summary: {
      initialCapital: Math.max(0, Number(m.initCap ?? portfolioState?.meta?.initialCapital) || 0),
      initialNav: Number((Number(m.initNav ?? portfolioState?.meta?.initialNav) || 0).toFixed(4)),
      initialUnits: Number((Number(m.initUnits ?? portfolioState?.meta?.initialUnits) || 0).toFixed(4)),
      endingValuation: Math.round(totalVal),
      endingStockVal: Math.round(Math.max(0, Number(m.stockValTotal) || 0)),
      endingStockCost: Math.round(Math.max(0, Number(m.stockCostTotal) || 0)),
      endingCash: Math.round(Math.max(0, Number(m.cashBalance ?? portfolioState?.cash) || 0)),
      endingNav: Number((Number(m.currentNav) || 0).toFixed(4)),
      endingUnits: Number((Number(m.totalUnits) || 0).toFixed(4)),
      ytdReturnPct: Number((Number(m.ytdReturnPct) || 0).toFixed(4)),
      ihsgReturnPct: Number((Number(m.ihsgReturnPct) || 0).toFixed(4)),
      lq45ReturnPct: Number((Number(m.lq45ReturnPct) || 0).toFixed(4)),
      netTopUp: Math.round(netTopUp),
      dividendsTotal: Math.round(dividendsTotal),
      realizedPLTotal: Math.round(realizedPLTotal)
    },
    benchmark: {
      ihsgStart: Number(portfolioState?.benchmark?.ihsgStart) || 0,
      ihsgEnd: Number(portfolioState?.benchmark?.ihsgEnd) || 0,
      lq45Start: Number(portfolioState?.benchmark?.lq45Start) || 0,
      lq45End: Number(portfolioState?.benchmark?.lq45End) || 0
    },
    holdings: holdingsSnap
  };
}

export function applyYearRolloverState(portfolioState, metrics, newYearInput, dateInfo = {}) {
  if (!portfolioState || !portfolioState.meta) {
    return { ok: false, error: "State portofolio tidak valid." };
  }
  const jktYear = Number(dateInfo.year) || Number(portfolioState.meta.activeYear) || 2026;
  const jktMonthIndex = Number.isFinite(Number(dateInfo.monthIndex)) ? Number(dateInfo.monthIndex) : 11;
  const oldYear = Number(portfolioState.meta.activeYear) || jktYear;
  const newYear = Number(newYearInput);

  if (!Number.isInteger(newYear) || newYear <= oldYear) {
    return { ok: false, error: `Tahun baru harus lebih besar dari tahun aktif saat ini (${oldYear}).` };
  }

  ensureYearStructureForState(portfolioState, oldYear);
  const hadNewYearAnnual = Array.isArray(portfolioState.annualHistory)
    && portfolioState.annualHistory.some((a) => Number(a.year) === newYear);
  const hadNewYearMonthly = Boolean(portfolioState.monthlyHistoryByYear?.[newYear]);

  const oldAnn = portfolioState.annualHistory.find((a) => Number(a.year) === oldYear);
  const targetMonthIdx = resolveRolloverMonthIndex(oldYear, jktYear, jktMonthIndex);
  const oldLastMo = portfolioState.monthlyHistoryByYear[oldYear]?.[targetMonthIdx];

  const prevArchive = Array.isArray(portfolioState.mutationsHistoryByYear?.[oldYear])
    ? portfolioState.mutationsHistoryByYear[oldYear].map((mut) => ({ ...mut }))
    : null;
  const prevClosing = portfolioState.closingBooksByYear?.[oldYear]
    ? JSON.parse(JSON.stringify(portfolioState.closingBooksByYear[oldYear]))
    : null;

  const closedAt = String(dateInfo.closedAt || new Date().toISOString());
  const undoSnapshot = {
    oldYear,
    newYear,
    closedAt,
    oldMonthlyIndex: targetMonthIdx,
    hadNewYearAnnual,
    hadNewYearMonthly,
    meta: { ...portfolioState.meta },
    benchmark: { ...portfolioState.benchmark },
    mutations: Array.isArray(portfolioState.mutations) ? portfolioState.mutations.map((mut) => ({ ...mut })) : [],
    oldAnnualRow: oldAnn ? { ...oldAnn } : null,
    oldMonthlyRow: oldLastMo ? { ...oldLastMo } : null,
    prevArchiveMutations: prevArchive,
    prevClosingBook: prevClosing
  };

  // Build closing book snapshot BEFORE mutating meta/mutations/benchmark
  const closingBook = buildClosingBookSnapshot(portfolioState, metrics, oldYear, {
    ...dateInfo,
    closedAt
  });

  // Lock annual row & reconcile topUp from active year's mutations
  if (oldAnn) {
    oldAnn.portfolio = Number((Number(metrics?.ytdReturnPct) || 0).toFixed(4));
    oldAnn.ihsg = Number((Number(metrics?.ihsgReturnPct) || 0).toFixed(4));
    oldAnn.lq45 = Number((Number(metrics?.lq45ReturnPct) || 0).toFixed(4));
    oldAnn.topUp = closingBook.summary.netTopUp;
  }

  // Always lock closing month so DES matches final locked YTD even if previously synced
  if (oldLastMo) {
    oldLastMo.portfolio = Number((Number(metrics?.ytdReturnPct) || 0).toFixed(4));
    oldLastMo.ihsg = Number((Number(metrics?.ihsgReturnPct) || 0).toFixed(4));
    oldLastMo.lq45 = Number((Number(metrics?.lq45ReturnPct) || 0).toFixed(4));
  }

  if (!portfolioState.closingBooksByYear || typeof portfolioState.closingBooksByYear !== "object" || Array.isArray(portfolioState.closingBooksByYear)) {
    portfolioState.closingBooksByYear = {};
  }
  portfolioState.closingBooksByYear[oldYear] = closingBook;

  // Carry forward ending NAV, units, valuation into new year
  const nextInitNav = Number(metrics?.currentNav) > 0 ? Number(metrics.currentNav) : Number(metrics?.initNav || portfolioState.meta.initialNav);
  portfolioState.meta.initialNav = nextInitNav;
  portfolioState.meta.initialUnits = Number(metrics?.totalUnits) || 0;
  portfolioState.meta.initialCapital = Number(metrics?.totalValuation) || 0;
  portfolioState.meta.activeYear = newYear;

  if (Array.isArray(portfolioState.mutations) && portfolioState.mutations.length > 0) {
    if (!portfolioState.mutationsHistoryByYear || typeof portfolioState.mutationsHistoryByYear !== "object" || Array.isArray(portfolioState.mutationsHistoryByYear)) {
      portfolioState.mutationsHistoryByYear = {};
    }
    portfolioState.mutationsHistoryByYear[oldYear] = portfolioState.mutations.map((mut) => ({ ...mut }));
  }
  portfolioState.mutations = [];

  portfolioState.benchmark.ihsgStart = portfolioState.benchmark.ihsgEnd;
  portfolioState.benchmark.lq45Start = portfolioState.benchmark.lq45End;
  ensureYearStructureForState(portfolioState, newYear);
  portfolioState.lastRolloverUndo = undoSnapshot;

  return { ok: true, oldYear, newYear, targetMonthIdx, closingBook };
}

export function rollbackYearRolloverState(portfolioState) {
  const undo = portfolioState?.lastRolloverUndo;
  if (!undo || typeof undo !== "object") {
    return { ok: false, error: "Tidak ada riwayat Tutup Buku yang bisa dibatalkan." };
  }

  const oldYear = Number(undo.oldYear);
  const newYear = Number(undo.newYear);

  portfolioState.meta = { ...undo.meta, activeYear: oldYear };
  portfolioState.benchmark = { ...undo.benchmark };
  portfolioState.mutations = Array.isArray(undo.mutations) ? undo.mutations.map((mut) => ({ ...mut })) : [];

  if (portfolioState.mutationsHistoryByYear && typeof portfolioState.mutationsHistoryByYear === "object") {
    if (Array.isArray(undo.prevArchiveMutations)) {
      portfolioState.mutationsHistoryByYear[oldYear] = undo.prevArchiveMutations.map((mut) => ({ ...mut }));
    } else {
      delete portfolioState.mutationsHistoryByYear[oldYear];
    }
  }

  if (portfolioState.closingBooksByYear && typeof portfolioState.closingBooksByYear === "object") {
    if (undo.prevClosingBook) {
      portfolioState.closingBooksByYear[oldYear] = JSON.parse(JSON.stringify(undo.prevClosingBook));
    } else {
      delete portfolioState.closingBooksByYear[oldYear];
    }
  }

  if (undo.oldAnnualRow && Array.isArray(portfolioState.annualHistory)) {
    const annIdx = portfolioState.annualHistory.findIndex((a) => Number(a.year) === oldYear);
    if (annIdx >= 0) portfolioState.annualHistory[annIdx] = { ...undo.oldAnnualRow };
  }

  if (undo.oldMonthlyRow && portfolioState.monthlyHistoryByYear?.[oldYear]) {
    const mIdx = Math.max(0, Math.min(11, Number(undo.oldMonthlyIndex) || 11));
    portfolioState.monthlyHistoryByYear[oldYear][mIdx] = { ...undo.oldMonthlyRow };
  }

  if (!undo.hadNewYearAnnual && Array.isArray(portfolioState.annualHistory)) {
    portfolioState.annualHistory = portfolioState.annualHistory.filter((a) => Number(a.year) !== newYear);
  }
  if (!undo.hadNewYearMonthly && portfolioState.monthlyHistoryByYear) {
    delete portfolioState.monthlyHistoryByYear[newYear];
  }

  portfolioState.lastRolloverUndo = null;
  return { ok: true, restoredYear: oldYear, rolledBackFromYear: newYear };
}

export function mergeDividendPayouts(rawPayouts, maxRows = 12) {
  const byMonth = new Map();
  let mergedCount = 0;
  for (const p of Array.isArray(rawPayouts) ? rawPayouts : []) {
    if (!p || typeof p !== "object") continue;
    const month = Math.max(0, Math.min(11, Math.round(Number(p.month) || 0)));
    const dps = Math.max(0, Number(p.dps) || 0);
    if (!(dps > 0)) continue;
    if (byMonth.has(month)) {
      byMonth.set(month, Number((byMonth.get(month) + dps).toFixed(4)));
      mergedCount++;
    } else {
      byMonth.set(month, Number(dps.toFixed(4)));
    }
  }
  const payouts = Array.from(byMonth.entries())
    .sort((a, b) => a[0] - b[0])
    .slice(0, maxRows)
    .map(([month, dps]) => ({ month, dps }));
  return { payouts, mergedCount };
}

export function upsertDailyNavSnapshot(portfolioState, snapshot, maxDays = 1825) {
  if (!portfolioState || !snapshot) return false;
  const dateStr = String(snapshot.date || "").slice(0, 10);
  const nav = Number(snapshot.nav);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || !Number.isFinite(nav) || nav <= 0) return false;
  if (!Array.isArray(portfolioState.navHistory)) portfolioState.navHistory = [];
  const entry = {
    date: dateStr,
    nav: Number(nav.toFixed(4)),
    units: Math.max(0, Number(snapshot.units) || 0),
    valuation: Math.max(0, Number(snapshot.valuation) || 0),
    ihsg: Number.isFinite(Number(snapshot.ihsg)) && Number(snapshot.ihsg) > 0 ? Number(snapshot.ihsg) : null,
    lq45: Number.isFinite(Number(snapshot.lq45)) && Number(snapshot.lq45) > 0 ? Number(snapshot.lq45) : null
  };
  const idx = portfolioState.navHistory.findIndex((item) => item && item.date === dateStr);
  if (idx >= 0) {
    portfolioState.navHistory[idx] = entry;
  } else {
    portfolioState.navHistory.push(entry);
    portfolioState.navHistory.sort((a, b) => String(a.date).localeCompare(String(b.date)));
    if (portfolioState.navHistory.length > maxDays) {
      portfolioState.navHistory.splice(0, portfolioState.navHistory.length - maxDays);
    }
  }
  return true;
}

export function filterNavHistoryByRange(navHistory, rangeKey = "ALL", refDateStr = "") {
  const list = Array.isArray(navHistory)
    ? navHistory
        .filter((item) => item && /^\d{4}-\d{2}-\d{2}$/.test(String(item.date || "")) && Number.isFinite(Number(item.nav)) && Number(item.nav) > 0)
        .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    : [];
  const key = String(rangeKey || "ALL").toUpperCase();
  if (key === "ALL" || list.length === 0) return list;

  const daysMap = { "30D": 30, "90D": 90, "1Y": 365 };
  const days = daysMap[key];
  if (!days) return list;

  const anchorStr = /^\d{4}-\d{2}-\d{2}$/.test(String(refDateStr || ""))
    ? String(refDateStr)
    : String(list[list.length - 1].date);
  const anchorMs = Date.parse(`${anchorStr}T00:00:00Z`);
  if (!Number.isFinite(anchorMs)) return list;
  const cutoffIso = new Date(anchorMs - days * 86400000).toISOString().slice(0, 10);
  const filtered = list.filter((item) => String(item.date) >= cutoffIso);
  return filtered.length > 0 ? filtered : list.slice(-1);
}

export function ensureYearStructureForState(portfolioState, year) {
  const yr = Number(year);
  if (!yr || yr < 2000 || !portfolioState) return;
  if (!portfolioState.monthlyHistoryByYear[yr]) {
    portfolioState.monthlyHistoryByYear[yr] = MONTH_SHORT_ID.map((mLabel, mIdx) => ({
      monthIndex: mIdx,
      month: mLabel,
      portfolio: null,
      ihsg: null,
      lq45: null
    }));
  }
  if (!portfolioState.annualHistory.some((a) => Number(a.year) === yr)) {
    portfolioState.annualHistory.push({ year: yr, portfolio: null, ihsg: null, lq45: null, topUp: 0 });
    portfolioState.annualHistory.sort((a, b) => a.year - b.year);
  }
}
