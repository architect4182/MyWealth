"use client";

import React, { useState, useEffect } from "react";
import { AssetCategory } from "@/types/portfolio";

/**
 * Free Company Logo API: https://api.companyenrich.com/logo/{domain}
 */
export const COMPANY_LOGO_API = "https://api.companyenrich.com/logo";

/**
 * Dynamically resolves a clean website domain from a company name or ticker.
 * E.g.:
 *   "youtube.com"         -> "youtube.com"
 *   "Apple Inc."          -> "apple.com"
 *   "Tata Motors Ltd"     -> "tatamotors.com"
 *   "State Bank of India" -> "sbi.co.in"
 */
export function getCompanyDomain(name: string, ticker: string = "", category?: AssetCategory): string {
  const trimmed = (name || ticker || "").trim();
  if (!trimmed) return "";

  // 1. Direct domain match (e.g. youtube.com, amazon.com)
  if (/^[a-zA-Z0-9-]+\.[a-zA-Z]{2,}(?:\.[a-zA-Z]{2,})?$/.test(trimmed)) {
    return trimmed.toLowerCase();
  }

  // 2. Clean legal entities, punctuation, and fund terms
  const clean = trimmed
    .replace(/[.,/#!$%^&*;:{}=\-_`~()]/g, " ")
    .replace(
      /\b(limited|ltd|corporation|corp|incorporated|inc|holdings|company|co|group|plc|pvt|private|class a|class b|class c|shares|share|fund|etf|direct|regular|plan|growth|idcw|mutual|index|l)\b/gi,
      ""
    )
    .replace(/\s+/g, "")
    .toLowerCase();

  const tKey = ticker.toLowerCase().replace(/[^a-z0-9]/g, "");
  void category;

  if (clean.length >= 2) return `${clean}.com`;
  if (tKey.length >= 2) return `${tKey}.com`;
  return "";
}

/**
 * Dynamically extract ticker / abbreviation from company or fund name
 */
import {
  getStockTicker,
  resolveStockTickerAsync,
  resolvedTickersCache,
  tickerCacheKey,
} from "@/utils/tickers";

export { getStockTicker };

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

/**
 * In-memory cache for successfully loaded logo domains
 * Enables instantaneous display for previously seen logos without network flicker
 */
const loadedLogosCache = new Set<string>();
const resolvedDomainsCache = new Map<string, string>();

const AVATAR_PALETTES = [
  { bg: "#E0E8E5", color: "#004643", border: "transparent" },
  { bg: "#E6E0D3", color: "#003532", border: "transparent" },
  { bg: "#DAE5E1", color: "#0B635E", border: "transparent" },
  { bg: "#ECE6D9", color: "#0E2422", border: "transparent" },
  { bg: "#DCE6E2", color: "#147A74", border: "transparent" },
];

export function getCompanyMonogram(name: string, ticker: string = ""): string {
  const t = (ticker || "").trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
  const cleanName = (name || "")
    .replace(/\b(limited|ltd|corp|corporation|inc|holdings|pvt|fund|etf)\b/gi, "")
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\s]/g, "");

  const words = cleanName.split(/\s+/).filter(Boolean);
  if (words.length >= 2) {
    return (words[0][0] + words[1][0]).toUpperCase();
  }
  if (t.length >= 2) {
    return t.slice(0, 2);
  }
  if (words.length === 1 && words[0].length >= 2) {
    return words[0].slice(0, 2);
  }
  return (t || cleanName || "A").slice(0, 1) || "A";
}

function getPaletteForEntity(identifier: string) {
  let hash = 0;
  for (let i = 0; i < identifier.length; i++) {
    hash = (hash << 5) - hash + identifier.charCodeAt(i);
    hash |= 0;
  }
  return AVATAR_PALETTES[Math.abs(hash) % AVATAR_PALETTES.length];
}

/**
 * Universal dynamic Stock/Company Logo Avatar powered by https://api.companyenrich.com/logo/{domain}
 * Immediately renders high-visibility company initials/monogram so names & info
 * are fully legible before remote logos load asynchronously over the network.
 */
export const StockLogoAvatar = React.memo(function StockLogoAvatar({
  name,
  ticker = "",
  category,
}: {
  name: string;
  ticker?: string;
  category?: AssetCategory;
}) {
  const initialDomain = getCompanyDomain(name, ticker, category);
  const resolveCacheKey = `${name.toLowerCase()}|${ticker.toLowerCase()}|${category || ""}`;
  const [domain, setDomain] = useState<string>(
    () => resolvedDomainsCache.get(resolveCacheKey) || initialDomain
  );
  const [imgError, setImgError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(() => (domain ? loadedLogosCache.has(domain) : false));
  const triedDynamicResolveRef = React.useRef(false);

  useEffect(() => {
    let active = true;
    triedDynamicResolveRef.current = false;
    const cached = resolvedDomainsCache.get(resolveCacheKey);
    if (cached) {
      setDomain(cached);
      return () => {
        active = false;
      };
    }

    setDomain(initialDomain);
    if (!name || category === "Gold & Fixed Income" || category === "Crypto") {
      return () => {
        active = false;
      };
    }

    // Proactively resolve authentic domain via API so placeholder images never mask real logos
    triedDynamicResolveRef.current = true;
    fetch(
      `/api/company-logo?name=${encodeURIComponent(name)}&ticker=${encodeURIComponent(
        ticker
      )}&category=${encodeURIComponent(category || "")}`
    )
      .then((r) => r.json())
      .then((d) => {
        if (!active) return;
        if (d?.domain && d.domain !== initialDomain) {
          resolvedDomainsCache.set(resolveCacheKey, d.domain);
          setDomain(d.domain);
          setImgError(false);
        } else if (d?.domain) {
          resolvedDomainsCache.set(resolveCacheKey, d.domain);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [resolveCacheKey, initialDomain, name, ticker, category]);

  const normalizedUsTicker = ticker
    .trim()
    .toUpperCase()
    .replace(/\.(NS|BO)$/i, "")
    .replace(/\./g, "-");
  const fmpLogoUrl =
    normalizedUsTicker && category === "US Stocks"
      ? `https://financialmodelingprep.com/image-stock/${normalizedUsTicker}.png`
      : "";
  const companyEnrichUrl = domain ? `${COMPANY_LOGO_API}/${domain}` : "";
  const googleFaviconUrl = domain
    ? `https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`
    : "";
  const primaryLogoUrl = companyEnrichUrl || fmpLogoUrl;
  const fallbackLogoUrl = companyEnrichUrl
    ? (fmpLogoUrl || googleFaviconUrl)
    : googleFaviconUrl;
  const [useFallbackLogo, setUseFallbackLogo] = useState(false);
  const logoUrl = useFallbackLogo ? fallbackLogoUrl : primaryLogoUrl;

  useEffect(() => {
    setImgError(false);
    setUseFallbackLogo(false);
    setIsLoaded(domain ? loadedLogosCache.has(domain) : false);
  }, [domain, primaryLogoUrl]);

  // Dedicated crisp HDFC Mutual Fund AMC emblem (distinct from HDFC Bank stock)
  if (domain === "hdfcfund.com") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "inherit",
          background: "#ED1C24",
          display: "grid",
          placeItems: "center",
          overflow: "hidden",
        }}
      >
        <svg viewBox="0 0 64 64" width="66%" height="66%" aria-label={name}>
          <rect x="4" y="4" width="56" height="56" rx="3" fill="#18181B" />
          <rect x="10" y="10" width="12" height="30" fill="#ED1C24" />
          <rect x="26" y="10" width="28" height="12" fill="#FFFFFF" />
          <rect x="42" y="26" width="12" height="28" fill="#FFFFFF" />
          <rect x="10" y="44" width="28" height="10" fill="#FFFFFF" />
          <rect x="26" y="26" width="12" height="14" fill="#18181B" />
        </svg>
      </div>
    );
  }

  // Special Category Badges
  if (category === "Gold & Fixed Income") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "8px",
          background: "linear-gradient(135deg, #FFD700, #FFA500)",
          display: "grid",
          placeItems: "center",
          color: "#FFFFFF",
          fontWeight: 800,
          fontSize: "11px",
          boxShadow: "inset 0 1px 0.5px rgba(255, 255, 255, 0.6)",
        }}
      >
        AU
      </div>
    );
  }

  if (category === "Crypto") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          borderRadius: "8px",
          background: "linear-gradient(135deg, #F7931A, #E07B00)",
          display: "grid",
          placeItems: "center",
          color: "#FFFFFF",
          fontWeight: 800,
          fontSize: "12px",
          boxShadow: "inset 0 1px 0.5px rgba(255, 255, 255, 0.6)",
        }}
      >
        ₿
      </div>
    );
  }

  const monogram = getCompanyMonogram(name, ticker);
  const palette = getPaletteForEntity(ticker || name || "company");

  return (
    <div
      className="apple-avatar-shell"
      style={{
        position: "relative",
        width: "100%",
        height: "100%",
        borderRadius: "inherit",
        overflow: "hidden",
      }}
    >
      {/* 1. Instant Monogram Base Layer (Company name & info are immediate!) */}
      <div
        className="apple-avatar-initials-badge"
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "inherit",
          background: palette.bg,
          color: palette.color,
          border: "none",
          display: "grid",
          placeItems: "center",
          fontWeight: 700,
          fontSize: monogram.length > 2 ? "10px" : "11.5px",
          letterSpacing: "-0.01em",
          userSelect: "none",
        }}
      >
        {monogram}
      </div>

      {/* 2. Asynchronously Loaded Remote Logo (Fades in over monogram once ready) */}
      {!imgError && logoUrl ? (
        <img
          src={logoUrl}
          alt={name}
          width="100%"
          height="100%"
          loading="lazy"
          decoding="async"
          onLoad={(e) => {
            const img = e.currentTarget;
            // Reject 16x16 or smaller default placeholder icons and try dynamic resolution
            if (img.naturalWidth <= 16 && img.naturalHeight <= 16) {
              if (!useFallbackLogo && fallbackLogoUrl && fallbackLogoUrl !== logoUrl) {
                setUseFallbackLogo(true);
              } else if (!triedDynamicResolveRef.current && name) {
                triedDynamicResolveRef.current = true;
                fetch(
                  `/api/company-logo?name=${encodeURIComponent(name)}&ticker=${encodeURIComponent(ticker)}`
                )
                  .then((r) => r.json())
                  .then((d) => {
                    if (d?.domain && d.domain !== domain) {
                      resolvedDomainsCache.set(resolveCacheKey, d.domain);
                      setDomain(d.domain);
                      setUseFallbackLogo(false);
                      setImgError(false);
                    } else {
                      setImgError(true);
                    }
                  })
                  .catch(() => setImgError(true));
              } else {
                setImgError(true);
              }
              return;
            }
            loadedLogosCache.add(domain);
            setIsLoaded(true);
          }}
          onError={() => {
            if (!useFallbackLogo && fallbackLogoUrl && fallbackLogoUrl !== logoUrl) {
              setUseFallbackLogo(true);
            } else if (!triedDynamicResolveRef.current && name) {
              triedDynamicResolveRef.current = true;
              fetch(
                `/api/company-logo?name=${encodeURIComponent(name)}&ticker=${encodeURIComponent(ticker)}`
              )
                .then((r) => r.json())
                .then((d) => {
                  if (d?.domain && d.domain !== domain) {
                    resolvedDomainsCache.set(resolveCacheKey, d.domain);
                    setDomain(d.domain);
                    setUseFallbackLogo(false);
                    setImgError(false);
                  } else {
                    setImgError(true);
                  }
                })
                .catch(() => setImgError(true));
            } else {
              setImgError(true);
            }
          }}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: logoUrl.includes("companyenrich.com") ? "cover" : "contain",
            borderRadius: "inherit",
            background: "#FFFFFF",
            padding: logoUrl.includes("companyenrich.com") ? "0" : "1px",
            opacity: isLoaded ? 1 : 0,
            transition: "opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
            display: "block",
            pointerEvents: "none",
          }}
        />
      ) : null}
    </div>
  );
});

/**
 * Clean, lightweight Broker/Investment App Logo Avatar
 */
export const BrokerLogoAvatar = React.memo(function BrokerLogoAvatar({
  brokerName,
  size = 28,
}: {
  brokerName: string;
  size?: number;
}) {
  const [imgError, setImgError] = useState(false);
  const [isLoaded, setIsLoaded] = useState(false);

  const clean = (brokerName || "").toLowerCase().trim();
  let domain = "groww.in";
  if (clean.includes("groww")) domain = "groww.in";
  else if (clean.includes("phonepe")) domain = "phonepe.com";
  else if (clean.includes("zerodha") || clean.includes("kite") || clean.includes("coin")) domain = "zerodha.com";
  else if (clean.includes("angel")) domain = "angelone.in";
  else if (clean.includes("upstox")) domain = "upstox.com";
  else if (clean.includes("dhan")) domain = "dhan.co";
  else if (clean.includes("indmoney")) domain = "indmoney.com";
  else if (clean.includes("kuvera")) domain = "kuvera.in";
  else if (clean.includes("vested")) domain = "vestedfinance.com";
  else if (clean.includes("interactive")) domain = "interactivebrokers.com";
  else if (clean.includes("schwab")) domain = "schwab.com";
  else if (clean.includes("robinhood")) domain = "robinhood.com";
  else if (clean.includes("hdfc")) domain = "hdfcsky.com";
  else if (clean.includes("icici")) domain = "icicidirect.com";
  else if (clean.includes("kotak")) domain = "kotaksecurities.com";
  else if (clean.includes("coindcx")) domain = "coindcx.com";
  else if (clean.includes("wazirx")) domain = "wazirx.com";

  const initials = brokerName
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase() || "BR";

  const logoUrl = `${COMPANY_LOGO_API}/${domain}`;

  return (
    <div
      style={{
        position: "relative",
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: "8px",
        overflow: "hidden",
        flexShrink: 0,
        boxShadow: "0 1px 3px rgba(0,0,0,0.08)",
        background: "#E4EBE8",
        border: "1px solid rgba(0, 70, 67, 0.2)",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          display: "grid",
          placeItems: "center",
          fontWeight: 800,
          fontSize: `${Math.max(9, Math.round(size * 0.36))}px`,
          color: "#004643",
          userSelect: "none",
        }}
      >
        {initials}
      </div>

      {!imgError && (
        <img
          src={logoUrl}
          alt={brokerName}
          width={size}
          height={size}
          loading="lazy"
          onLoad={() => setIsLoaded(true)}
          onError={() => setImgError(true)}
          style={{
            position: "absolute",
            inset: 0,
            width: "100%",
            height: "100%",
            objectFit: "contain",
            borderRadius: "inherit",
            background: "#FFFFFF",
            padding: "2px",
            opacity: isLoaded ? 1 : 0,
            transition: "opacity 0.2s ease-in-out",
          }}
        />
      )}
    </div>
  );
});
