// =========================================================================
// Portfolio NAV Tracker — Market Auto-Sync Engine (Direct IDX + Multi-Fallback)
// Pure Network ES Module (zero DOM & zero global state coupling)
// =========================================================================

export function formatUnixMarketDateWIB(unixSec) {
  if (!unixSec) return null;
  const d = new Date(unixSec * 1000);
  if (isNaN(d.getTime())) return null;
  const dateWIB = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  }).format(d);
  const labelWIB = new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(d);
  return { dateWIB, labelWIB };
}

export function formatIsoDateLabelWIB(dateStr) {
  if (!dateStr) return null;
  const d = new Date(`${dateStr}T12:00:00+07:00`);
  if (isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "2-digit",
    month: "short"
  }).format(d);
}

function sanitizeIdxSymbol(raw) {
  const sym = String(raw || "").toUpperCase().trim().replace(/[^A-Z0-9]/g, "");
  return /^[A-Z0-9]{2,12}$/.test(sym) ? sym : "";
}

export async function fetchTradingViewIDX(tickers) {
  const validTickers = tickers.map(sanitizeIdxSymbol).filter(Boolean);
  const uniqueSymbols = Array.from(new Set(validTickers.map((t) => `IDX:${t}`)));
  if (uniqueSymbols.length === 0) return {};

  const payload = {
    symbols: { tickers: uniqueSymbols, query: { types: [] } },
    columns: ["name", "close", "change", "change_abs", "open", "high", "low", "volume"]
  };

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  let res;
  try {
    res = await fetch("https://scanner.tradingview.com/indonesia/scan", {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(payload),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timer);
  }
  if (!res.ok) throw new Error(`TradingView HTTP ${res.status}`);

  const json = await res.json();
  const map = {};
  for (const row of json?.data || []) {
    const sym = String(row.s || "").replace(/^IDX:/i, "").toUpperCase();
    const vals = row.d || [];
    const close = Number(vals[1]);
    const changeAbs = Number(vals[3]);
    if (sym && Number.isFinite(close) && close > 0) {
      const prevClose = Number.isFinite(changeAbs) ? close - changeAbs : 0;
      map[sym] = { price: close, prevClose, lastTs: null };
    }
  }
  return map;
}

export function isPlausiblePrice(candidate, referencePrice, maxJumpPct = 40) {
  const price = Number(candidate);
  if (!Number.isFinite(price) || price <= 0) return false;
  const ref = Number(referencePrice);
  if (!Number.isFinite(ref) || ref <= 0) return true;
  const maxPct = Number(maxJumpPct);
  if (!Number.isFinite(maxPct) || maxPct <= 0) return true;
  const changePct = Math.abs((price - ref) / ref) * 100;
  return changePct <= maxPct;
}

export async function fetchGoogleFinanceQuote(symbolWithExchange) {
  const url = `https://www.google.com/finance/quote/${encodeURIComponent(symbolWithExchange)}`;
  const proxyUrls = [
    `https://api.allorigins.win/raw?url=${encodeURIComponent(url)}`,
    `https://corsproxy.io/?${encodeURIComponent(url)}`
  ];

  for (const pUrl of proxyUrls) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch(pUrl, { signal: controller.signal });
      if (!res.ok) continue;
      const html = await res.text();
      const priceMatch = html.match(/data-last-price="([0-9.]+)"/);
      const prevMatch = html.match(/data-previous-close="([0-9.]+)"/);
      const tsMatch = html.match(/data-last-normal-market-timestamp="([0-9]+)"/);
      if (priceMatch) {
        const price = Number(priceMatch[1]);
        const prevClose = prevMatch ? Number(prevMatch[1]) : 0;
        const lastTs = tsMatch ? Number(tsMatch[1]) : null;
        if (price > 0) return { price, prevClose, lastTs };
      }
    } catch {
      // Continue to next fallback
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function fetchYahooChart(symbol, range = "5d", interval = "1d") {
  const targetUrl = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?range=${range}&interval=${interval}`;
  const candidates = [
    targetUrl,
    `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`,
    `https://corsproxy.io/?${encodeURIComponent(targetUrl)}`
  ];

  for (const u of candidates) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    try {
      const res = await fetch(u, { signal: controller.signal });
      if (!res.ok) continue;
      const json = await res.json();
      const result = json?.chart?.result?.[0];
      if (result?.meta) return result;
    } catch {
      // Try next endpoint
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

export async function fetchStooqQuote(stooqSymbol) {
  const targetUrl = `https://stooq.com/q/l/?s=${encodeURIComponent(stooqSymbol)}&f=sd2t2ohlcv&h&e=csv`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 4500);
  try {
    const res = await fetch(`https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`, { signal: controller.signal });
    if (!res.ok) return null;
    const text = await res.text();
    const lines = text.trim().split(/\r?\n/);
    if (lines.length < 2) return null;
    const cols = lines[1].split(",");
    const open = Number(cols[3]);
    const close = Number(cols[6]);
    if (Number.isFinite(close) && close > 0) {
      return { price: close, prevClose: Number.isFinite(open) ? open : 0, lastTs: null };
    }
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
  return null;
}

/**
 * Mengambil snapshot harga saham IDX & indeks benchmark (IHSG, LQ45)
 * secara berurutan dengan fallback: TradingView -> Google Finance -> Yahoo -> Stooq.
 * @param {string[]} tickers
 * @param {Record<string, number>} [referencePrices]
 * @returns {Promise<{ sourceProviderLabel: string, stockQuotes: Record<string, { price: number, prevClose: number, lastTs: number|null }>, ihsgQuote: { price: number }|null, lq45Quote: { price: number }|null }>}
 */
export async function fetchMarketQuotes(tickers = [], referencePrices = {}) {
  const normalizedTickers = Array.from(
    new Set(tickers.map(sanitizeIdxSymbol).filter(Boolean))
  );

  let sourceProviderLabel = "IDX Real";
  let tvMap = {};
  try {
    tvMap = await fetchTradingViewIDX([...normalizedTickers, "COMPOSITE", "LQ45"]);
  } catch (tvErr) {
    console.warn("TradingView IDX fallback triggered:", tvErr);
  }

  if (Object.keys(tvMap).length > 0) {
    sourceProviderLabel = "TradingView IDX";
  }

  const stockQuotes = {};
  await Promise.allSettled(
    normalizedTickers.map(async (ticker) => {
      let quote = tvMap[ticker] || null;
      const refPrice = Number(referencePrices?.[ticker]) || 0;

      if (!quote) {
        const gf = await fetchGoogleFinanceQuote(`${ticker}:IDX`);
        if (gf && isPlausiblePrice(gf.price, refPrice)) quote = gf;
      }
      if (!quote) {
        const chartRes = await fetchYahooChart(`${ticker}.JK`, "5d", "1d");
        if (chartRes?.meta?.regularMarketPrice) {
          const yPrice = Number(chartRes.meta.regularMarketPrice);
          if (isPlausiblePrice(yPrice, refPrice)) {
            quote = {
              price: yPrice,
              prevClose: Number(chartRes.meta.chartPreviousClose || chartRes.meta.previousClose || 0),
              lastTs: chartRes.meta.regularMarketTime || null
            };
          }
        }
      }
      if (!quote) {
        const stq = await fetchStooqQuote(`${ticker.toLowerCase()}.jk`);
        if (stq && isPlausiblePrice(stq.price, refPrice)) quote = stq;
      }

      if (quote && quote.price > 0) {
        stockQuotes[ticker] = quote;
      }
    })
  );

  const refIhsg = Number(referencePrices?.__IHSG) || 0;
  let ihsgQuote = tvMap.COMPOSITE || null;
  if (!ihsgQuote) {
    const gfIhsg = await fetchGoogleFinanceQuote("COMPOSITE:IDX");
    if (gfIhsg && isPlausiblePrice(gfIhsg.price, refIhsg, 25)) ihsgQuote = gfIhsg;
  }
  if (!ihsgQuote) {
    const yIhsg = await fetchYahooChart("^JKSE", "5d", "1d");
    const yPrice = Number(yIhsg?.meta?.regularMarketPrice);
    if (isPlausiblePrice(yPrice, refIhsg, 25)) {
      ihsgQuote = { price: yPrice };
    }
  }
  if (ihsgQuote && !isPlausiblePrice(ihsgQuote.price, refIhsg, 25)) {
    ihsgQuote = null;
  }

  const refLq45 = Number(referencePrices?.__LQ45) || 0;
  let lq45Quote = tvMap.LQ45 || null;
  if (!lq45Quote) {
    const gfLq45 = await fetchGoogleFinanceQuote("LQ45:IDX");
    if (gfLq45 && isPlausiblePrice(gfLq45.price, refLq45, 25)) lq45Quote = gfLq45;
  }
  if (!lq45Quote) {
    const yLq45 = await fetchYahooChart("^JKLQ45", "5d", "1d");
    const yPrice = Number(yLq45?.meta?.regularMarketPrice);
    if (isPlausiblePrice(yPrice, refLq45, 25)) {
      lq45Quote = { price: yPrice };
    }
  }
  if (lq45Quote && !isPlausiblePrice(lq45Quote.price, refLq45, 25)) {
    lq45Quote = null;
  }

  return {
    sourceProviderLabel,
    stockQuotes,
    ihsgQuote: ihsgQuote && ihsgQuote.price > 0 ? ihsgQuote : null,
    lq45Quote: lq45Quote && lq45Quote.price > 0 ? lq45Quote : null
  };
}
