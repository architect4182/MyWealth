"use client";

import React, { useState, useEffect } from "react";
import { RefreshCw } from "lucide-react";
import { StockLogoAvatar, getStockTicker } from "@/components/Logos";
import { WebGLWaveCanvas } from "@/components/WebGLWaveCanvas";
import { AssetCategory } from "@/types/portfolio";
import { usePortfolio } from "@/context/PortfolioContext";

export interface TrendingItem {
  rank: number;
  symbol?: string;
  code?: number;
  name: string;
  ticker: string;
  category: AssetCategory;
  subCategory?: string;
  price: number;
  change: number;
  changePercent: number;
  currency: "INR" | "USD";
  market?: string;
}

export const TrendingSection = React.memo(function TrendingSection({
  type,
}: {
  type: "stocks" | "mf";
}) {
  const { showUsdInRupees, usdInrRate, money, assets, openAssetDetail } = usePortfolio();

  const handleTrendingClick = (item: TrendingItem) => {
    const existing = assets.find(
      (a) =>
        a.name.toLowerCase() === item.name.toLowerCase() ||
        (item.symbol && a.name.toLowerCase().includes(item.symbol.toLowerCase())) ||
        (item.code && a.name.includes(String(item.code)))
    );

    if (existing) {
      openAssetDetail(existing);
    } else {
      openAssetDetail({
        id: item.code ? `MF-${item.code}` : item.symbol || `trending-${item.name}`,
        name: item.name,
        category: item.category,
        quantity: 0,
        buyPrice: item.price,
        currentPrice: item.price,
        currency: item.currency,
        date: new Date().toISOString().split("T")[0],
        isSip: false,
      });
    }
  };

  const [indiaItems, setIndiaItems] = useState<TrendingItem[]>([]);
  const [usItems, setUsItems] = useState<TrendingItem[]>([]);
  const [items, setItems] = useState<TrendingItem[]>([]);

  const [marketTab, setMarketTab] = useState<"both" | "india" | "us">("both");
  const [orderMode, setOrderMode] = useState<"rank" | "move">("rank");
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setIsLoading(true);
    const freshSeed = Date.now();
    fetch(`/api/trending?type=${type}&seed=${freshSeed}`)
      .then((res) => res.json())
      .then((data) => {
        if (isMounted) {
          if (data.items) setItems(data.items);
          if (data.indiaItems) setIndiaItems(data.indiaItems);
          if (data.usItems) setUsItems(data.usItems);
        }
      })
      .catch((err) => {
        console.error("Failed to load trending items:", err);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [type]);

  const handleRefresh = async () => {
    if (isRefreshing) return;
    setIsRefreshing(true);
    const newSeed = Date.now() + Math.floor(Math.random() * 100000);
    try {
      const res = await fetch(`/api/trending?type=${type}&seed=${newSeed}`);
      const data = await res.json();
      if (data.items) setItems(data.items);
      if (data.indiaItems) setIndiaItems(data.indiaItems);
      if (data.usItems) setUsItems(data.usItems);
    } catch (err) {
      console.error("Refresh trending failed:", err);
    } finally {
      setIsRefreshing(false);
    }
  };

  const renderMarketColumn = (
    heading: string,
    subBadge: string,
    rawList: TrendingItem[]
  ) => {
    const sortedList = [...rawList];
    if (orderMode === "move") {
      sortedList.sort((a, b) => b.changePercent - a.changePercent);
    }
    const biggestMoves = [...rawList]
      .sort((a, b) => Math.abs(b.changePercent) - Math.abs(a.changePercent))
      .slice(0, 3);

    return (
      <div className="ed-trending-col">
        <div className="ed-trending-col-head">
          <h2>{heading}</h2>
          <span className="ed-trending-sub-pill">{subBadge}</span>
        </div>
        <div className="ed-muted-caption">Biggest moves</div>

        {/* 3-Card Biggest Moves Spotlight */}
        {biggestMoves.length > 0 && (
          <div className="ed-spot-grid">
            {biggestMoves.map((item) => {
              const isPos = item.changePercent >= 0;
              const ticker = item.ticker || getStockTicker(item.name, item.category);
              return (
                <button
                  key={`spot-${item.symbol || item.name}`}
                  type="button"
                  className={`ed-spot-card ${isPos ? "up" : "down"}`}
                  onClick={() => handleTrendingClick(item)}
                  title={`Inspect ${item.name}`}
                >
                  <b>{ticker}</b>
                  <strong>
                    {isPos ? "+" : "−"}
                    {Math.abs(item.changePercent).toFixed(2)}%
                  </strong>
                  <span>{money(item.price, item.currency)}</span>
                </button>
              );
            })}
          </div>
        )}

        {/* Ranked Editorial List */}
        <ol className="ed-trending-ol">
          {sortedList.map((item) => {
            const isPos = item.changePercent >= 0;
            const ticker = item.ticker || getStockTicker(item.name, item.category);
            const absChange = Math.abs(item.change || 0);
            const isUsd = item.currency === "USD";
            const isConverted = isUsd && showUsdInRupees;

            return (
              <li
                key={`${item.rank}-${item.symbol || item.name}`}
                className="ed-trending-li"
                onClick={() => handleTrendingClick(item)}
                role="button"
                tabIndex={0}
                title={`Click to view live chart & details for ${item.name}`}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    handleTrendingClick(item);
                  }
                }}
              >
                <span className="ed-trending-rank">{item.rank}</span>

                <div className="ed-trending-who">
                  <div
                    className="apple-avatar-squircle"
                    style={{
                      width: "34px",
                      height: "34px",
                      minWidth: "34px",
                      borderRadius: "9px",
                    }}
                  >
                    <StockLogoAvatar
                      name={item.name}
                      ticker={ticker}
                      category={item.category}
                    />
                  </div>
                  <div className="ed-trending-name-wrap">
                    <b>{item.name}</b>
                    <span>{ticker}</span>
                  </div>
                </div>

                <div className="ed-trending-price-col">
                  <b>{money(item.price, item.currency)}</b>
                  <span>
                    {isConverted
                      ? `$${item.price.toFixed(2)}`
                      : `${isPos ? "+" : "−"}${money(absChange, item.currency)}`}
                  </span>
                </div>

                <span className={`ed-trending-pill ${isPos ? "up" : "down"}`}>
                  {isPos ? "▲" : "▼"} {Math.abs(item.changePercent).toFixed(2)}%
                </span>
              </li>
            );
          })}
        </ol>
      </div>
    );
  };

  const title =
    type === "stocks" ? "Trending stocks today" : "Top trending mutual funds";
  const subtitle =
    type === "stocks"
      ? "Top 10 movers in India and the USA"
      : "Top 10 popular AMFI mutual fund schemes";

  return (
    <section className="ed-trending-section">
      <div className="ed-trending-header">
        <div>
          <h2 className="ed-trending-h1">{title}</h2>
          <p className="ed-muted-caption">{subtitle}</p>
        </div>

        <nav className="ed-underline-tabs" aria-label="Market">
          {type === "stocks" && (
            <>
              <button
                type="button"
                aria-pressed={marketTab === "both"}
                onClick={() => setMarketTab("both")}
              >
                Both
              </button>
              <button
                type="button"
                aria-pressed={marketTab === "india"}
                onClick={() => setMarketTab("india")}
              >
                India
              </button>
              <button
                type="button"
                aria-pressed={marketTab === "us"}
                onClick={() => setMarketTab("us")}
              >
                USA
              </button>
            </>
          )}
          <button
            type="button"
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Fetch fresh trending items"
          >
            <RefreshCw
              size={12}
              className={isRefreshing ? "refresh-spinning" : ""}
              style={{ display: "inline", marginRight: "5px", verticalAlign: "-1px" }}
            />
            {isRefreshing ? "Refreshing…" : "Refresh"}
          </button>
        </nav>
      </div>

      <WebGLWaveCanvas waves={1} height={40} />

      <div className="ed-order-bar">
        <button
          type="button"
          aria-pressed={orderMode === "rank"}
          onClick={() => setOrderMode("rank")}
        >
          Trending order
        </button>
        <button
          type="button"
          aria-pressed={orderMode === "move"}
          onClick={() => setOrderMode("move")}
        >
          Gainers to losers
        </button>
      </div>

      {items.length === 0 && isLoading ? (
        <div className="apple-trending-skeleton-grid">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="apple-trending-skeleton-card" />
          ))}
        </div>
      ) : type === "mf" ? (
        <div className="ed-trending-columns single">
          {renderMarketColumn("Mutual Funds, AMFI", "Direct & Popular", items)}
        </div>
      ) : (
        <div
          className={`ed-trending-columns ${
            marketTab === "both" ? "two-col" : "single"
          }`}
        >
          {(marketTab === "both" || marketTab === "india") &&
            renderMarketColumn(
              "India, NSE",
              "NSE / BSE",
              indiaItems.length > 0
                ? indiaItems
                : items.filter((i) => i.currency === "INR").slice(0, 10)
            )}
          {(marketTab === "both" || marketTab === "us") &&
            renderMarketColumn(
              "USA, Wall Street",
              showUsdInRupees ? `in ₹ (@₹${usdInrRate.toFixed(2)})` : "NASDAQ / NYSE",
              usItems.length > 0
                ? usItems
                : items.filter((i) => i.currency === "USD").slice(0, 10)
            )}
        </div>
      )}
    </section>
  );
});
