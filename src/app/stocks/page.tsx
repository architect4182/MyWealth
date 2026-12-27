"use client";

import React, { useState, useMemo } from "react";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  ChartNoAxesCombined,
  Building2,
  Globe,
} from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { DynamicIsland } from "@/components/DynamicIsland";
import { PortfolioModals } from "@/components/Modals";
import { HoldingsTableAndCards } from "@/components/HoldingsTableAndCards";
import { WebGLWaveCanvas } from "@/components/WebGLWaveCanvas";
import { useResolvedStockTicker } from "@/components/Logos";

function ResolvedTicker({ name, category }: { name: string; category: string }) {
  const ticker = useResolvedStockTicker(name, category);
  return <>{ticker}</>;
}
import { Footer } from "@/components/Footer";

export default function StocksPage() {
  const {
    equities,
    stocksCurrent,
    stocksInvested,
    stocksPnl,
    stocksPnlPct,
    indianInvested,
    usInvested,
    usInvestedUSD,
    pctIndian,
    pctUS,
    money,
    isRefreshingPrices,
    handleRefreshPrices,
    priceRefreshMessage,
  } = usePortfolio();

  const [stockSubTab, setStockSubTab] = useState<"all" | "indian" | "us">("all");

  const indianAssets = useMemo(
    () => equities.filter((a) => a.category === "Indian Equities"),
    [equities]
  );
  const usAssets = useMemo(
    () => equities.filter((a) => a.category === "US Stocks"),
    [equities]
  );

  const calcNetPnl = (list: typeof equities) =>
    list.reduce((sum, a) => {
      const invested =
        a.investedAmount !== undefined && a.investedAmount > 0
          ? a.investedAmount
          : a.quantity * a.buyPrice;
      return sum + (a.quantity * a.currentPrice - invested);
    }, 0);

  const indianStocksPnl = useMemo(() => calcNetPnl(indianAssets), [indianAssets]);
  const usStocksPnl = useMemo(() => calcNetPnl(usAssets), [usAssets]);

  const bestAndWeakest = useMemo(() => {
    if (equities.length === 0) return { best: null, weakest: null };
    const scored = equities.map((a) => {
      const inv =
        a.investedAmount !== undefined && a.investedAmount > 0
          ? a.investedAmount
          : a.quantity * a.buyPrice;
      const val = a.quantity * a.currentPrice;
      const pct = inv > 0 ? ((val - inv) / inv) * 100 : 0;
      return { asset: a, pct };
    });
    scored.sort((a, b) => b.pct - a.pct);
    if (scored.length === 1) {
      return scored[0].pct >= 0
        ? { best: scored[0], weakest: null }
        : { best: null, weakest: scored[0] };
    }
    return { best: scored[0], weakest: scored[scored.length - 1] };
  }, [equities]);

  const displayedStocks = useMemo(() => {
    if (stockSubTab === "indian") return indianAssets;
    if (stockSubTab === "us") return usAssets;
    return equities;
  }, [stockSubTab, indianAssets, usAssets, equities]);

  const filterTabs = [
    {
      key: "all",
      label: "All Stocks",
      count: equities.length,
      icon: <ChartNoAxesCombined size={13} />,
    },
    {
      key: "indian",
      label: "NSE / BSE India",
      count: indianAssets.length,
      icon: <Building2 size={13} />,
    },
    {
      key: "us",
      label: "US Equities",
      count: usAssets.length,
      icon: <Globe size={13} />,
    },
  ];

  return (
    <main className="apple-portfolio-app">
      {/* 1. Floating Session Live Prices Notification */}
      <DynamicIsland />

      {/* 3. Main Stage Layout */}
      <div className="apple-stage-layout full-width">
        <section className="apple-content-stage">
          {/* OPEN EDITORIAL EQUITIES HERO */}
          <header className="ed-hero">
            <WebGLWaveCanvas waves={2} height={48} className="ed-hero-wave" />
            <div className="ed-hero-left">
              <div className="ed-hero-label">Equities value</div>
              <h1 className="ed-hero-total">{money(stocksCurrent)}</h1>
              <div className={`ed-hero-ret ${stocksPnl < 0 ? "down" : "up"}`}>
                {stocksPnl < 0 ? "−" : "+"}
                {money(Math.abs(stocksPnl))} ({Math.abs(stocksPnlPct).toFixed(2)}%) total return
              </div>
            </div>

            <div className="ed-hero-right">
              <div className="ed-hero-stats">
                <div>
                  <span>Invested</span>
                  <b>{money(stocksInvested)}</b>
                </div>
                {bestAndWeakest.best && (
                  <div>
                    <span>Best</span>
                    <b>
                      <ResolvedTicker
                        name={bestAndWeakest.best.asset.name}
                        category={bestAndWeakest.best.asset.category}
                      />{" "}
                      <em className={bestAndWeakest.best.pct < 0 ? "down" : "up"}>
                        {bestAndWeakest.best.pct < 0 ? "−" : "+"}
                        {Math.abs(bestAndWeakest.best.pct).toFixed(1)}%
                      </em>
                    </b>
                  </div>
                )}
                {bestAndWeakest.weakest && (
                  <div>
                    <span>Weakest</span>
                    <b>
                      <ResolvedTicker
                        name={bestAndWeakest.weakest.asset.name}
                        category={bestAndWeakest.weakest.asset.category}
                      />{" "}
                      <em className={bestAndWeakest.weakest.pct < 0 ? "down" : "up"}>
                        {bestAndWeakest.weakest.pct < 0 ? "−" : "+"}
                        {Math.abs(bestAndWeakest.weakest.pct).toFixed(1)}%
                      </em>
                    </b>
                  </div>
                )}
                <div>
                  <span>Holdings</span>
                  <b>{equities.length}</b>
                </div>
              </div>
              <button
                type="button"
                className="ed-hero-refresh"
                onClick={handleRefreshPrices}
                disabled={isRefreshingPrices || equities.length === 0}
                title="Refresh live prices"
              >
                <RefreshCw size={12} className={isRefreshingPrices ? "refresh-spinning" : ""} />
                <span>{isRefreshingPrices ? "Updating…" : "Refresh"}</span>
              </button>
            </div>
          </header>

          {/* STOCKS TABLE & CARDS SECTION (Invested Holdings) */}
          <HoldingsTableAndCards
            assets={displayedStocks}
            filterTabs={filterTabs}
            activeFilterTab={stockSubTab}
            onFilterTabChange={(key) =>
              setStockSubTab(key as "all" | "indian" | "us")
            }
            emptyTitle="No stock positions found"
            emptyDescription="Add an Indian or US equity position or search for another ticker."
            defaultAddCategory={
              stockSubTab === "us" ? "US Stocks" : "Indian Equities"
            }
          />

        </section>
      </div>

      {/* Common Footer */}
      <Footer />

      {/* Modals Container */}
      <PortfolioModals />
    </main>
  );
}
