import { useState, useEffect } from "react";

/**
 * Dynamic Stock and Mutual Fund Ticker Engine
 * Resolves authentic market symbols via /api/search-assets without hardcoded ticker lists.
 */

const resolvedTickersCache = new Map<string, string>();
const inFlightTickerRequests = new Map<string, Promise<string | null>>();

function tickerCacheKey(name: string, category?: string): string {
  return `${name.trim().toLowerCase()}|${(category || "").toLowerCase()}`;
}

/**
 * Returns the cached API-resolved ticker if available, or a clean heuristic fallback.
 */
export function getStockTicker(name: string, category?: string): string {
  if (!name) return "";
  const trimmed = name.trim();

  const cached = resolvedTickersCache.get(tickerCacheKey(trimmed, category));
  if (cached) return cached;

  // 1. If user entered a pure ticker already (e.g. "MSFT", "AAPL", "TCS", "BTC")
  if (/^[A-Z0-9.-]{1,10}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  // 2. Check if name has parenthesis ticker e.g. "Unknown Co. (ACME)" or "Custom (TICK)"
  const paren = trimmed.match(/\((?:NSE:|BSE:|NASDAQ:|NYSE:)?([A-Z0-9.-]{1,15})\)/i);
  if (paren && paren[1] && !/^(ltd|inc|corp|co|fund)$/i.test(paren[1])) {
    return paren[1].toUpperCase();
  }

  const isMF =
    category === "Mutual Funds" ||
    (category !== "US Stocks" &&
      category !== "Indian Equities" &&
      /mutual fund|fund|direct|growth|regular|idcw|amfi|flexi cap|small cap|mid cap|large cap/i.test(trimmed));

  // 3. Mutual Fund AMC abbreviation extraction
  if (isMF) {
    const mfMatch = trimmed.match(/\b(?:MF-)?(\d{5,7})\b/i);
    if (mfMatch) return `MF-${mfMatch[1]}`;

    const cleanMF = trimmed
      .replace(
        /\b(direct|growth|regular|idcw|dividend|plan|option|fund|scheme|open-ended|equity|cap|index|opportunities|bluechip|balanced|advantage|hybrid|debt|tax saver|elss|nifty|sensex)\b/gi,
        ""
      )
      .replace(/[^a-zA-Z0-9\s]/g, " ")
      .trim();
    const mfWords = cleanMF.split(/\s+/).filter(Boolean);
    if (mfWords.length > 0) {
      const candidate = mfWords.slice(0, 2).join(" ").toUpperCase();
      return candidate.length <= 12 ? candidate : mfWords[0].toUpperCase();
    }
  }

  // 4. Clean Fallback Logic (uses first significant company word instead of artificial 2-letter acronyms)
  const clean = trimmed
    .replace(
      /\b(limited|ltd|corporation|corp|incorporated|inc|holdings|company|co|group|plc|pvt|private|technologies|technology|software|solutions|solution|services|systems|industries|enterprises|class a|class b|class c|l)\b/gi,
      ""
    )
    .replace(/[^a-zA-Z0-9\s]/g, " ")
    .trim();

  const words = clean.split(/\s+/).filter(Boolean);
  if (words.length > 0) {
    return words[0].slice(0, 10).toUpperCase();
  }

  return trimmed.slice(0, 8).toUpperCase();
}

/**
 * Dynamically resolves the real exchange ticker via /api/search-assets (Yahoo Finance).
 */
export async function resolveStockTickerAsync(
  name: string,
  category?: string
): Promise<string | null> {
  const trimmed = (name || "").trim();
  if (!trimmed || category === "Mutual Funds" || category === "FD / RD") {
    return null;
  }
  if (/^[A-Z0-9.-]{1,8}$/.test(trimmed)) {
    return trimmed.toUpperCase();
  }

  const key = tickerCacheKey(trimmed, category);
  const existing = resolvedTickersCache.get(key);
  if (existing) return existing;

  const inflight = inFlightTickerRequests.get(key);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const cleanQuery = trimmed
        .replace(
          /\b(limited|ltd|corporation|corp|incorporated|inc|holdings|company|co|group|plc|pvt|private|l)\b/gi,
          ""
        )
        .replace(/\s+/g, " ")
        .trim();

      const catParam =
        category === "Indian Equities" || category === "US Stocks"
          ? `&category=${encodeURIComponent(category)}`
          : "";
      const res = await fetch(
        `/api/search-assets?q=${encodeURIComponent(cleanQuery || trimmed)}&type=stock${catParam}`
      );
      if (!res.ok) return null;
      const data = await res.json();
      const first = Array.isArray(data?.results) ? data.results[0] : null;
      const rawTicker = String(first?.ticker || first?.symbol || "")
        .replace(/\.(NS|BO)$/i, "")
        .trim()
        .toUpperCase();
      if (rawTicker) {
        resolvedTickersCache.set(key, rawTicker);
        return rawTicker;
      }
      return null;
    } catch {
      return null;
    } finally {
      inFlightTickerRequests.delete(key);
    }
  })();

  inFlightTickerRequests.set(key, promise);
  return promise;
}

/**
 * React hook that returns the immediate ticker and updates automatically once
 * /api/search-assets resolves the authentic exchange symbol.
 */
export function useResolvedStockTicker(name: string, category?: string): string {
  const [ticker, setTicker] = useState<string>(() => getStockTicker(name, category));

  useEffect(() => {
    let active = true;
    const immediate = getStockTicker(name, category);
    setTicker(immediate);

    if (!name || category === "Mutual Funds" || category === "FD / RD") {
      return () => {
        active = false;
      };
    }

    const key = tickerCacheKey(name, category);
    if (resolvedTickersCache.has(key)) {
      setTicker(resolvedTickersCache.get(key)!);
      return () => {
        active = false;
      };
    }

    resolveStockTickerAsync(name, category).then((resolved) => {
      if (active && resolved) {
        setTicker(resolved);
      }
    });

    return () => {
      active = false;
    };
  }, [name, category]);

  return ticker;
}
