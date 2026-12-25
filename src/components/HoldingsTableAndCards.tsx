"use client";

import React, { useState, useMemo } from "react";
import {
  Search,
  Layers,
  TableProperties,
  ArrowUpDown,
  TrendingUp,
  TrendingDown,
  Sparkles,
  ChevronRight,
  Plus,
  ChartNoAxesCombined,
  Repeat,
  Clock,
  Pencil,
  Eye,
  Trash2,
} from "lucide-react";
import { AssetPosition, AssetCategory } from "@/types/portfolio";
import { usePortfolio } from "@/context/PortfolioContext";
import { StockLogoAvatar, getStockTicker, useResolvedStockTicker } from "@/components/Logos";
import { MarketTimingBadge, getAssetMarketStatus } from "@/components/MarketBadge";
import { getNextSipDate } from "@/utils/sip";
import { getBrokerDestinationUrl } from "@/utils/brokers";

function formatQty(q: number): string {
  if (!Number.isFinite(q)) return "0";
  if (Math.abs(q - Math.round(q)) < 1e-8) return String(Math.round(q));
  return Number(q.toFixed(8)).toString();
}

function IosPriceSyncInline({ label = "Updating real-time price…" }: { label?: string }) {
  return (
    <span className="ios-price-inline-loader" title={label}>
      <span className="ios-spinner ios-spinner-sm" aria-hidden="true">
        <div /><div /><div /><div /><div /><div />
        <div /><div /><div /><div /><div /><div />
      </span>
      <span>{label}</span>
    </span>
  );
}

export interface FilterSubTab {
  key: string;
  label: string;
  count: number;
  icon?: React.ReactNode;
}

export interface HoldingsTableAndCardsProps {
  assets: AssetPosition[];
  filterTabs?: FilterSubTab[];
  activeFilterTab?: string;
  onFilterTabChange?: (key: string) => void;
  emptyTitle?: string;
  emptyDescription?: string;
  defaultAddCategory?: AssetCategory;
}

/** Computes active session priority for Mon-Fri market timing sorting */
function getMarketSessionRank(category: AssetCategory, now: Date | null): number {
  if (!now) return 0;

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    weekday: "short",
    hour: "numeric",
    minute: "numeric",
    hour12: false,
  }).formatToParts(now);

  const partMap: Record<string, string> = {};
  parts.forEach((p) => {
    partMap[p.type] = p.value;
  });
  const weekday = partMap.weekday;
  const hour = parseInt(partMap.hour, 10);
  const minute = parseInt(partMap.minute, 10);
  const istMinutes = hour * 60 + minute;

  const isWeekend = weekday === "Sat" || weekday === "Sun";
  if (isWeekend) {
    return 0; // Weekend: all markets closed
  }

  if (category === "Indian Equities") {
    // 9:15 AM - 3:30 PM IST (555 to 930) -> LIVE trading
    if (istMinutes >= 555 && istMinutes < 930) return 1000;
    // 9:00 AM - 9:15 AM IST (540 to 555) -> PRE-MARKET
    if (istMinutes >= 540 && istMinutes < 555) return 800;
    // Before 9:00 AM on weekday -> Opening today next
    if (istMinutes < 540) return 500;
    // After 3:30 PM on weekday -> Closed for today
    return 200;
  }

  if (category === "US Stocks") {
    const usSt = getAssetMarketStatus("US Stocks", now);
    if (usSt.status === "LIVE") return 1000;
    if (usSt.status === "PRE-MARKET") return 800;
    if (usSt.status === "AFTER-HOURS") return 600;
    // If between 3:30 PM (930) and US regular open (approx 8:00 PM IST) -> US market opens next today!
    if (istMinutes >= 930 && istMinutes < 1200) return 700;
    // Earlier in the Indian day -> Closed, opens tonight
    return 200;
  }

  if (category === "Mutual Funds") {
    // During Indian equity market hours (555 to 930) -> Active trading day
    if (istMinutes >= 555 && istMinutes < 930) return 900;
    // During NAV publication window (8:00 PM - 11:30 PM IST -> 1200 to 1410) -> NAV updating live
    if (istMinutes >= 1200 && istMinutes < 1410) return 950;
    return 300;
  }

  if (category === "Crypto") {
    return 750; // 24/7 active
  }

  if (category === "Gold & Fixed Income") {
    if (istMinutes >= 555 && istMinutes < 930) return 850;
    return 200;
  }

  return 200;
}

export type SortField = "auto" | "pnl" | "value" | "invested" | "price" | "name";

function ResolvedTickerText({ name, category }: { name: string; category?: string }) {
  const ticker = useResolvedStockTicker(name, category);
  return <>{ticker}</>;
}

export function HoldingsTableAndCards({
  assets,
  filterTabs,
  activeFilterTab,
  onFilterTabChange,
  emptyTitle = "No holdings found",
  emptyDescription = "Add a position or try clearing your search query.",
  defaultAddCategory = "Indian Equities",
}: HoldingsTableAndCardsProps) {
  const {
    isLoading,
    unsavedAssetIds,
    updatingPriceAssetIds,
    flashAssetId,
    money,
    usdInrRate,
    showUsdInRupees,
    currentTime,
    setModal,
    setDefaultCategory,
    openAssetDetail,
    startEditing,
    setDeletingAsset,
  } = usePortfolio();

  const [searchQuery, setSearchQuery] = useState("");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [sortField, setSortField] = useState<SortField>("auto");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("desc");
    }
  }

  function cycleSort() {
    const sequence: SortField[] = ["auto", "pnl", "value", "invested", "name"];
    const idx = sequence.indexOf(sortField);
    const next = sequence[(idx + 1) % sequence.length];
    setSortField(next);
    setSortOrder("desc");
  }

  // Pre-cached market statuses for entire collection to eliminate redundant Date calculations
  const usStatus = useMemo(() => getAssetMarketStatus("US Stocks", currentTime), [currentTime]);
  const inStatus = useMemo(() => getAssetMarketStatus("Indian Equities", currentTime), [currentTime]);

  const isWeekend = useMemo(() => {
    if (!currentTime) return false;
    const istDay = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
    }).format(currentTime);
    return istDay === "Sat" || istDay === "Sun";
  }, [currentTime]);

  const displayedAssets = useMemo(() => {
    let list = [...assets];
    const q = searchQuery.trim().toLowerCase();
    if (q) {
      list = list.filter(
        (a) =>
          a.name.toLowerCase().includes(q) ||
          getStockTicker(a.name, a.category).toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q)
      );
    }

    list.sort((a, b) => {
      const invA = a.investedAmount !== undefined && a.investedAmount > 0 ? a.investedAmount : a.quantity * a.buyPrice;
      const curA = a.quantity * a.currentPrice;
      const rawPnlA = curA - invA;
      const pnlInrA = a.currency === "USD" ? rawPnlA * usdInrRate : rawPnlA;

      const invB = b.investedAmount !== undefined && b.investedAmount > 0 ? b.investedAmount : b.quantity * b.buyPrice;
      const curB = b.quantity * b.currentPrice;
      const rawPnlB = curB - invB;
      const pnlInrB = b.currency === "USD" ? rawPnlB * usdInrRate : rawPnlB;

      // 1. SMART AUTO SORTING (Market Timing on Mon-Fri, By Profit on Sat-Sun)
      if (sortField === "auto") {
        if (!isWeekend) {
          // Mon - Fri: Sort primarily by Market Timing Rank
          const rankA = getMarketSessionRank(a.category, currentTime);
          const rankB = getMarketSessionRank(b.category, currentTime);
          if (rankA !== rankB) {
            return rankB - rankA; // Active market sessions come first
          }
        }
        // Sat - Sun OR within same market session: Sort by Profit descending
        return pnlInrB - pnlInrA;
      }

      // 2. EXPLICIT COLUMN SORTS
      if (sortField === "name") {
        const cmp = a.name.localeCompare(b.name);
        return sortOrder === "asc" ? cmp : -cmp;
      } else if (sortField === "price") {
        return sortOrder === "asc" ? a.currentPrice - b.currentPrice : b.currentPrice - a.currentPrice;
      } else if (sortField === "invested") {
        const costA = a.currency === "USD" ? invA * usdInrRate : invA;
        const costB = b.currency === "USD" ? invB * usdInrRate : invB;
        return sortOrder === "asc" ? costA - costB : costB - costA;
      } else if (sortField === "value") {
        const valA = a.currency === "USD" ? curA * usdInrRate : curA;
        const valB = b.currency === "USD" ? curB * usdInrRate : curB;
        return sortOrder === "asc" ? valA - valB : valB - valA;
      } else if (sortField === "pnl") {
        return sortOrder === "asc" ? pnlInrA - pnlInrB : pnlInrB - pnlInrA;
      }

      return 0;
    });

    return list;
  }, [assets, searchQuery, sortField, sortOrder, currentTime, isWeekend, usdInrRate]);

  const totalBandInr = useMemo(
    () =>
      displayedAssets.reduce((sum, a) => {
        const val = a.quantity * a.currentPrice;
        return sum + (a.currency === "USD" ? val * usdInrRate : val);
      }, 0),
    [displayedAssets, usdInrRate]
  );

  return (
    <section className="apple-holdings-section">
      {/* Interactive Allocation Band by Holding */}
      {displayedAssets.length > 0 && totalBandInr > 0 && (
        <div className="ed-alloc-band" aria-label="Allocation by holding">
          {displayedAssets.map((item, idx) => {
            const val = item.quantity * item.currentPrice;
            const inrVal = item.currency === "USD" ? val * usdInrRate : val;
            if (inrVal <= 0) return null;
            const color = `hsl(${(215 + idx * 37) % 360} 52% 52%)`;
            const isLit = highlightedId === item.id;
            return (
              <i
                key={item.id}
                className={isLit ? "lit" : ""}
                title={`${item.name}: ${((inrVal / totalBandInr) * 100).toFixed(1)}%`}
                style={{ flex: inrVal, background: color }}
                onMouseEnter={() => setHighlightedId(item.id)}
                onMouseLeave={() => setHighlightedId(null)}
                onClick={() => openAssetDetail(item)}
              />
            );
          })}
        </div>
      )}

      {/* Section Toolbar */}
      <div className="apple-holdings-toolbar">
        {filterTabs && filterTabs.length > 0 && onFilterTabChange && (
          <div className="apple-filter-group">
            {filterTabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                className={`apple-filter-pill ${activeFilterTab === tab.key ? "active" : ""}`}
                onClick={() => onFilterTabChange(tab.key)}
              >
                {tab.icon}
                <span>{tab.label} ({tab.count})</span>
              </button>
            ))}
          </div>
        )}

        <div className="apple-toolbar-right">
          {/* Instant Search Bar */}
          <div className="apple-search-wrap">
            <Search size={14} className="apple-search-icon" />
            <input
              type="text"
              placeholder="Search assets or tickers…"
              className="apple-search-input"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          {/* Sort Dropdown */}
          <select
            className="ed-sort-select"
            aria-label="Sort holdings"
            value={sortField}
            onChange={(e) => {
              const next = e.target.value as SortField;
              setSortField(next);
              setSortOrder(next === "name" ? "asc" : "desc");
            }}
          >
            <option value="auto">Default order</option>
            <option value="value">Sort by value</option>
            <option value="pnl">Sort by return</option>
            <option value="invested">Sort by invested</option>
            <option value="name">Sort by name</option>
          </select>

          {/* View Switcher: Grid vs List */}
          <div className="apple-view-toggle">
            <button
              type="button"
              className={`apple-view-btn ${viewMode === "cards" ? "active" : ""}`}
              onClick={() => setViewMode("cards")}
              title="Grid View"
            >
              <Layers size={13} />
              <span>Grid</span>
            </button>
            <button
              type="button"
              className={`apple-view-btn ${viewMode === "table" ? "active" : ""}`}
              onClick={() => setViewMode("table")}
              title="List View"
            >
              <TableProperties size={13} />
              <span>List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Loading State */}
      {isLoading ? (
        <div className="ios-loading-container">
          <div className="ios-loading-card">
            <div className="ios-spinner" role="status" aria-label="Loading">
              <div /><div /><div /><div /><div /><div />
              <div /><div /><div /><div /><div /><div />
            </div>
            <span className="ios-loading-title">Loading Positions</span>
            <span className="ios-loading-subtitle">Please Wait...</span>
          </div>
          <div className="ios-skeleton-wrap">
            <div className="ios-skeleton-row" style={{ width: "100%" }} />
            <div className="ios-skeleton-row" style={{ width: "95%" }} />
            <div className="ios-skeleton-row" style={{ width: "98%" }} />
          </div>
        </div>
      ) : displayedAssets.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">
            <ChartNoAxesCombined size={24} />
          </div>
          <strong>{emptyTitle}</strong>
          <p>{emptyDescription}</p>
          <button
            type="button"
            className="primary-button"
            onClick={() => {
              setDefaultCategory(defaultAddCategory);
              setModal(true);
            }}
          >
            <Plus size={15} /> Add investment
          </button>
        </div>
      ) : viewMode === "cards" ? (
        /* WAVE-FILLED TIDE HOLDING CARDS */
        <div className="tide-grid">
          {displayedAssets.map((item) => {
            const ticker = getStockTicker(item.name, item.category);
            const isUnsaved = unsavedAssetIds.has(item.id);
            const isUpdatingPrice = updatingPriceAssetIds.has(item.id);
            const isFlashed = flashAssetId === item.id;
            const investedVal =
              item.investedAmount !== undefined && item.investedAmount > 0
                ? item.investedAmount
                : item.quantity * item.buyPrice;
            const currentVal = item.quantity * item.currentPrice;
            const rawPnl = currentVal - investedVal;
            const pnl = Math.abs(rawPnl) < 0.005 ? 0 : rawPnl;
            const rawPnlPct = investedVal > 0 ? (pnl / investedVal) * 100 : 0;
            const pnlPct = Math.abs(rawPnlPct) < 0.005 ? 0 : rawPnlPct;

            const cmpStr =
              item.currency === "USD"
                ? `$${item.currentPrice.toFixed(2)}`
                : `₹${item.category === "Mutual Funds" ? item.currentPrice.toFixed(4) : item.currentPrice.toFixed(2)}`;

            const isLit = highlightedId === item.id;
            const signStr = pnl < 0 ? "−" : "+";
            const waterHeight = Math.max(18, Math.min(80, 40 + pnlPct * 1.8));

            return (
              <article
                key={item.id}
                className={`tide-card ${pnl < 0 ? "loss" : ""} ${isFlashed ? "flash-pulse" : ""} ${isUnsaved ? "unsaved-glow" : ""} ${isLit ? "lit" : ""}`}
                onClick={() => openAssetDetail(item)}
                onMouseEnter={() => setHighlightedId(item.id)}
                onMouseLeave={() => setHighlightedId(null)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    openAssetDetail(item);
                  }
                }}
              >
                <div className="tide-water" style={{ height: `${waterHeight}%` }} aria-hidden="true">
                  <svg viewBox="0 0 400 100" preserveAspectRatio="none">
                    <path d="M0 12Q50 0 100 12T200 12T300 12T400 12V100H0Z" />
                  </svg>
                  <svg viewBox="0 0 400 100" preserveAspectRatio="none">
                    <path d="M0 12Q50 0 100 12T200 12T300 12T400 12V100H0Z" />
                  </svg>
                </div>

                <div className="tide-top">
                  <span className="tide-logo">
                    <StockLogoAvatar name={item.name} ticker={ticker} category={item.category} />
                  </span>
                  <div className="tide-ident">
                    <b title={item.name}>{item.name}</b>
                    <span className="tide-mute">
                      <ResolvedTickerText name={item.name} category={item.category} />
                      {item.isSip ? " · SIP" : ""}
                      {item.brokerApp ? ` · ${item.brokerApp}` : ""}
                    </span>
                  </div>
                  <span className="tide-pill">
                    {signStr}
                    {Math.abs(pnlPct).toFixed(2)}%
                  </span>
                </div>

                <div className="tide-value">{money(currentVal, item.currency)}</div>
                <div className="tide-gain">
                  {signStr}
                  {money(Math.abs(pnl), item.currency)}
                </div>

                <div className="tide-trio">
                  <div>
                    <span className="tide-mute">Invested</span>
                    <b>{money(investedVal, item.currency)}</b>
                  </div>
                  <div>
                    <span className="tide-mute">{item.category === "Mutual Funds" ? "NAV" : "CMP"}</span>
                    <b>{isUpdatingPrice ? <IosPriceSyncInline /> : cmpStr}</b>
                  </div>
                  <div>
                    <span className="tide-mute">Units</span>
                    <b>{formatQty(item.quantity)}</b>
                  </div>
                </div>

                <div className="tide-acts">
                  <button
                    type="button"
                    title="Edit"
                    aria-label={`Edit ${item.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditing(item);
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    title="Inspect"
                    aria-label={`Inspect ${item.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      openAssetDetail(item);
                    }}
                  >
                    <Eye size={15} />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    aria-label={`Delete ${item.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingAsset(item);
                    }}
                  >
                    <Trash2 size={15} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* UNIFIED EDITORIAL LIST VIEW */
        <div className="ed-table-wrap">
          <div className="ed-head">
            <span>Holding</span>
            <span>CMP</span>
            <span>Average price</span>
            <span>Units</span>
            <span>Invested</span>
            <span>Value</span>
            <span>Return</span>
            <span>Share</span>
            <span>Actions</span>
          </div>

          <div className="ed-rows">
            {displayedAssets.map((item, idx) => {
              const ticker = getStockTicker(item.name, item.category);
              const isUnsaved = unsavedAssetIds.has(item.id);
              const isUpdatingPrice = updatingPriceAssetIds.has(item.id);
              const isFlashed = flashAssetId === item.id;
              const investedVal =
                item.investedAmount !== undefined && item.investedAmount > 0
                  ? item.investedAmount
                  : item.quantity * item.buyPrice;
              const currentVal = item.quantity * item.currentPrice;
              const inrVal = item.currency === "USD" ? currentVal * usdInrRate : currentVal;
              const sharePct = totalBandInr > 0 ? (inrVal / totalBandInr) * 100 : 0;
              const rawPnl = currentVal - investedVal;
              const pnl = Math.abs(rawPnl) < 0.005 ? 0 : rawPnl;
              const rawPnlPct = investedVal > 0 ? (pnl / investedVal) * 100 : 0;
              const pnlPct = Math.abs(rawPnlPct) < 0.005 ? 0 : rawPnlPct;

              const cmpStr =
                item.currency === "USD"
                  ? `$${item.currentPrice.toFixed(2)}`
                  : `₹${item.category === "Mutual Funds" ? item.currentPrice.toFixed(4) : item.currentPrice.toFixed(2)}`;
              const avgStr =
                item.currency === "USD"
                  ? `$${item.buyPrice.toFixed(2)}`
                  : `₹${item.category === "Mutual Funds" ? item.buyPrice.toFixed(4) : item.buyPrice.toFixed(2)}`;

              const accentColor = `hsl(${(215 + idx * 37) % 360} 52% 52%)`;
              const isLit = highlightedId === item.id;
              const signStr = pnl < 0 ? "−" : "+";
              const retClass = pnl < 0 ? "down" : "up";

              return (
                <div
                  key={item.id}
                  className={`ed-item ${isFlashed ? "flash-pulse" : ""} ${isUnsaved ? "unsaved-glow" : ""} ${isLit ? "lit" : ""}`}
                  style={{ "--c": accentColor } as React.CSSProperties}
                  onClick={() => openAssetDetail(item)}
                  onMouseEnter={() => setHighlightedId(item.id)}
                  onMouseLeave={() => setHighlightedId(null)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      openAssetDetail(item);
                    }
                  }}
                >
                  <div className="ed-who">
                    <div className="ed-who-row">
                      <div
                        className="apple-avatar-squircle"
                        style={{ width: "32px", height: "32px", minWidth: "32px", borderRadius: "8px" }}
                      >
                        <StockLogoAvatar name={item.name} ticker={ticker} category={item.category} />
                      </div>
                      <div className="ed-who-text">
                        <b title={item.name}>{item.name}</b>
                        <span className="ed-mute">
                          <ResolvedTickerText name={item.name} category={item.category} />
                          {item.isSip ? ` · SIP` : ""}
                          {item.brokerApp ? ` · ${item.brokerApp}` : ""}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div>
                    <label>{item.category === "Mutual Funds" ? "NAV" : "CMP"}</label>
                    {isUpdatingPrice ? <IosPriceSyncInline /> : cmpStr}
                  </div>

                  <div>
                    <label>Average price</label>
                    {avgStr}
                  </div>

                  <div>
                    <label>Units</label>
                    {formatQty(item.quantity)}
                  </div>

                  <div>
                    <label>Invested</label>
                    {money(investedVal, item.currency)}
                  </div>

                  <div className="ed-val">
                    <label>Value</label>
                    <b>{money(currentVal, item.currency)}</b>
                  </div>

                  <div>
                    <label>Return</label>
                    <span className={retClass}>
                      {signStr}
                      {money(Math.abs(pnl), item.currency)}
                    </span>
                    <br />
                    <span className={retClass}>
                      {signStr}
                      {Math.abs(pnlPct).toFixed(2)}%
                    </span>
                  </div>

                  <div>
                    <label>Share</label>
                    {sharePct.toFixed(1)}%
                  </div>

                  <div className="ed-acts">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        startEditing(item);
                      }}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingAsset(item);
                      }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
