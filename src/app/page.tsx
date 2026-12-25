"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  ShieldCheck,
  Globe,
  Target,
  Plus,
  BarChart3,
} from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { DynamicIsland } from "@/components/DynamicIsland";
import { PortfolioModals } from "@/components/Modals";
import { MarketTimingBadge } from "@/components/MarketBadge";
import { WebGLWaveCanvas } from "@/components/WebGLWaveCanvas";
import { AllocationRing3D, AllocationSlice } from "@/components/AllocationRing3D";
import { getNextSipDate } from "@/utils/sip";
import { Footer } from "@/components/Footer";

export default function Home() {
  const {
    assets,
    equities,
    mutualFunds,
    totalCurrentINR,
    totalInvestedINR,
    totalPnlINR,
    totalReturnPct,
    indianInvested,
    usInvested,
    usInvestedUSD,
    mfInvested,
    indianProfitsOnly,
    usProfitsOnly,
    fdRdInvested,
    investedPctIndian,
    investedPctUS,
    investedPctMF,
    investedPctGold,
    investedPctFdRd,
    usdInrRate,
    indianMarket,
    usMarket,
    money,
    isLoading,
    isRefreshingPrices,
    handleRefreshPrices,
    priceRefreshMessage,
    totalMonthlySipINR,
    activeSipCount,
    openAssetDetail,
    setModal,
    theme,
  } = usePortfolio();

  const [hoveredSlice, setHoveredSlice] = useState<string | null>(null);

  const allocationSlices: AllocationSlice[] = useMemo(
    () => [
      {
        key: "fdrd",
        label: "FD / RD",
        pct: investedPctFdRd,
        color: "#F59E0B",
        highlightColor: "#FCD34D",
        shadowColor: "#D97706",
      },
      {
        key: "us",
        label: "US EQUITIES",
        pct: investedPctUS,
        color: "#0EA5E9",
        highlightColor: "#38BDF8",
        shadowColor: "#0284C7",
      },
      {
        key: "mf",
        label: "MUTUAL FUNDS",
        pct: investedPctMF,
        color: "#10B981",
        highlightColor: "#34D399",
        shadowColor: "#059669",
      },
      {
        key: "indian",
        label: "INDIAN EQUITIES",
        pct: investedPctIndian,
        color: "#004643",
        highlightColor: "#14B8A6",
        shadowColor: "#064E3B",
      },
    ],
    [investedPctFdRd, investedPctUS, investedPctMF, investedPctIndian]
  );

  // Dynamic Macro Portfolio Intelligence (High-level asset health, currency balance, and wealth trajectory)
  const macroInsights = useMemo(() => {
    if (assets.length === 0) {
      return {
        healthScore: 0,
        healthLabel: "No Assets",
        maxWeightPct: 0,
        isConcentrated: false,
        nextMilestone: 25000,
        milestoneProgressPct: 0,
        milestoneRemaining: 0,
        inrTotal: 0,
        inrPct: 0,
        usdTotalNative: 0,
        usdTotalInr: 0,
        usdPct: 0,
        brokerCount: 0,
        activeSips: 0,
        nextSipDateStr: null as string | null,
        categoriesCount: 0,
      };
    }

    let inrTotal = 0;
    let usdTotalInr = 0;
    let usdTotalNative = 0;
    let maxPositionInr = 0;

    for (const asset of assets) {
      const currentLocal = asset.quantity * asset.currentPrice;
      const isUsd = asset.currency === "USD" || asset.category === "US Stocks";
      const currentInr = isUsd ? currentLocal * usdInrRate : currentLocal;

      if (isUsd) {
        usdTotalNative += currentLocal;
        usdTotalInr += currentInr;
      } else {
        inrTotal += currentInr;
      }

      if (currentInr > maxPositionInr) {
        maxPositionInr = currentInr;
      }
    }

    const netWorth = totalCurrentINR > 0 ? totalCurrentINR : (inrTotal + usdTotalInr || 1);
    const inrPct = Number(((inrTotal / netWorth) * 100).toFixed(1));
    const usdPct = Number(((usdTotalInr / netWorth) * 100).toFixed(1));
    const maxWeightPct = Number(((maxPositionInr / netWorth) * 100).toFixed(1));

    // Dynamic Health Score (0-100)
    let score = 92;
    if (maxWeightPct > 50) score -= 20;
    else if (maxWeightPct > 35) score -= 10;
    else if (maxWeightPct > 25) score -= 4;

    if (assets.length < 3) score -= 14;
    else if (assets.length < 5) score -= 5;

    const categories = new Set(assets.map((a) => a.category));
    if (categories.size === 1) score -= 10;
    if (usdPct >= 10 && usdPct <= 60) score += 6; // Cross-border FX hedge

    score = Math.max(45, Math.min(98, Math.round(score)));

    let healthLabel = "Balanced & Resilient";
    if (score >= 88) healthLabel = "Optimal & Resilient";
    else if (score >= 75) healthLabel = "Well Spread";
    else if (score >= 60) healthLabel = "Moderate Spread";
    else healthLabel = "Concentrated";

    // Dynamic Next Milestone
    const milestoneTiers = [
      10000, 25000, 50000, 75000, 100000, 200000, 300000, 500000, 750000, 1000000,
      1500000, 2500000, 5000000, 10000000,
    ];
    const nextMilestone =
      milestoneTiers.find((m) => m > totalCurrentINR) ||
      Math.ceil((totalCurrentINR * 1.3) / 10000) * 10000;
    const milestoneProgressPct = Math.min(
      100,
      Math.max(5, Math.round((totalCurrentINR / nextMilestone) * 100))
    );
    const milestoneRemaining = Math.max(0, nextMilestone - totalCurrentINR);

    const brokerSet = new Set(assets.map((a) => a.brokerApp?.trim()).filter(Boolean));
    const brokerCount = brokerSet.size || 1;

    const sipAssets = assets.filter((a) => a.isSip);
    const nextSipDateStr =
      sipAssets.length > 0 ? getNextSipDate(sipAssets[0].sipDay || 5) : null;

    return {
      healthScore: score,
      healthLabel,
      maxWeightPct,
      isConcentrated: maxWeightPct >= 35,
      nextMilestone,
      milestoneProgressPct,
      milestoneRemaining,
      inrTotal,
      inrPct,
      usdTotalNative,
      usdTotalInr,
      usdPct,
      brokerCount,
      activeSips: sipAssets.length,
      nextSipDateStr,
      categoriesCount: categories.size,
    };
  }, [assets, totalCurrentINR, usdInrRate]);

  return (
    <main className="apple-portfolio-app">
      {/* 1. Floating Session Live Prices Notification */}
      <DynamicIsland />

      {/* 3. Main Stage Layout */}
      <div className="apple-stage-layout full-width">
        <section className="apple-content-stage">
          {isLoading ? (
            <div className="ios-loading-container" style={{ minHeight: "55vh", justifyContent: "center" }}>
              <div className="ios-loading-card">
                <div className="ios-spinner" role="status" aria-label="Loading Overview">
                  <div /><div /><div /><div /><div /><div />
                  <div /><div /><div /><div /><div /><div />
                </div>
                <span className="ios-loading-title">Loading Portfolio Overview</span>
                <span className="ios-loading-subtitle">Syncing valuations & insights…</span>
              </div>
              <div className="ios-skeleton-wrap">
                <div className="ios-skeleton-row" style={{ width: "100%" }} />
                <div className="ios-skeleton-row" style={{ width: "92%" }} />
                <div className="ios-skeleton-row" style={{ width: "96%" }} />
              </div>
            </div>
          ) : (
            <>
              {/* OPEN EDITORIAL PORTFOLIO HERO */}
              <header className="ed-hero">
                <WebGLWaveCanvas waves={2} height={48} className="ed-hero-wave" />
                <div className="ed-hero-left">
                  <div className="ed-hero-label">Portfolio value</div>
                  <h1 className="ed-hero-total">{money(totalCurrentINR)}</h1>
                  {totalInvestedINR > 0 && (
                    <div className={`ed-hero-ret ${totalPnlINR < 0 ? "down" : "up"}`}>
                      {totalPnlINR < 0 ? "−" : "+"}
                      {money(Math.abs(totalPnlINR))} ({Math.abs(totalReturnPct).toFixed(2)}%) total return
                      {priceRefreshMessage ? ` · ${priceRefreshMessage}` : ""}
                    </div>
                  )}
                </div>

                <div className="ed-hero-right">
                  <div className="ed-hero-stats">
                    <div>
                      <span>Invested</span>
                      <b>{money(totalInvestedINR)}</b>
                    </div>
                    {totalMonthlySipINR > 0 && (
                      <div>
                        <span>Monthly SIP</span>
                        <b>{money(totalMonthlySipINR)}/mo ({activeSipCount})</b>
                      </div>
                    )}
                    <div>
                      <span>Indian P&amp;L</span>
                      <b className={indianProfitsOnly < 0 ? "down" : indianProfitsOnly > 0 ? "up" : ""}>
                        {indianProfitsOnly < 0
                          ? `−${money(Math.abs(indianProfitsOnly), "INR")}`
                          : indianProfitsOnly > 0
                            ? `+${money(indianProfitsOnly, "INR")}`
                            : money(0, "INR")}
                      </b>
                    </div>
                    <div>
                      <span>US P&amp;L</span>
                      <b className={usProfitsOnly < 0 ? "down" : usProfitsOnly > 0 ? "up" : ""}>
                        {usProfitsOnly < 0
                          ? `−${money(Math.abs(usProfitsOnly), "USD")}`
                          : usProfitsOnly > 0
                            ? `+${money(usProfitsOnly, "USD")}`
                            : money(0, "USD")}
                      </b>
                    </div>
                    <div>
                      <span>Holdings</span>
                      <b>{assets.length}</b>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="ed-hero-refresh"
                    onClick={handleRefreshPrices}
                    disabled={isRefreshingPrices || assets.length === 0}
                    title="Fetch live market quotes for all holdings"
                  >
                    <RefreshCw
                      size={12}
                      className={isRefreshingPrices ? "refresh-spinning" : ""}
                    />
                    <span>{isRefreshingPrices ? "Updating…" : "Refresh"}</span>
                  </button>
                </div>
              </header>

              {/* 2-COLUMN ALLOCATION SHOWCASE: 3D Ring (Left) + Asset Allocation List (Right) */}
              <section className="alloc-showcase-grid">
                <div className="alloc-showcase-ring-col">
                  <AllocationRing3D
                    slices={allocationSlices}
                    activeKey={hoveredSlice}
                    onHoverSlice={setHoveredSlice}
                  />
                  <div className="alloc-ring-meta">
                    <span>1 USD = ₹{usdInrRate.toFixed(2)}</span>
                    <span>
                      Target {money(macroInsights.nextMilestone)} ({macroInsights.milestoneProgressPct}%)
                    </span>
                  </div>
                </div>

                <div className="alloc-showcase-list-col">
                  <div className="apple-alloc-header">
                    <div>
                      <h3 className="apple-alloc-title">Asset Allocation</h3>
                      <p className="apple-alloc-sub">Multi-class invested capital distribution</p>
                    </div>
                    {assets.length > 0 && (
                      <span className="alloc-goal-remaining">
                        {money(macroInsights.milestoneRemaining)} to goal
                      </span>
                    )}
                  </div>

                  <div className="apple-alloc-rows">
                    <Link
                      href="/stocks"
                      style={{ textDecoration: "none", color: "inherit" }}
                      onMouseEnter={() => setHoveredSlice("indian")}
                      onMouseLeave={() => setHoveredSlice(null)}
                    >
                      <div className="apple-alloc-item">
                        <div className="apple-alloc-item-left">
                          <span className="apple-alloc-dot dot-indian" />
                          <div>
                            <span className="apple-alloc-name">
                              Indian Equities ↗
                            </span>
                            <span className="apple-alloc-pct">
                              {investedPctIndian}% of invested
                            </span>
                          </div>
                        </div>
                        <span className="apple-alloc-val">{money(indianInvested)}</span>
                      </div>
                    </Link>

                    <Link
                      href="/mutual-funds"
                      style={{ textDecoration: "none", color: "inherit" }}
                      onMouseEnter={() => setHoveredSlice("mf")}
                      onMouseLeave={() => setHoveredSlice(null)}
                    >
                      <div className="apple-alloc-item">
                        <div className="apple-alloc-item-left">
                          <span className="apple-alloc-dot dot-mf" />
                          <div>
                            <span className="apple-alloc-name">
                              Mutual Funds ↗
                            </span>
                            <span className="apple-alloc-pct">
                              {investedPctMF}% of invested
                            </span>
                          </div>
                        </div>
                        <span className="apple-alloc-val">{money(mfInvested)}</span>
                      </div>
                    </Link>

                    <Link
                      href="/stocks"
                      style={{ textDecoration: "none", color: "inherit" }}
                      onMouseEnter={() => setHoveredSlice("us")}
                      onMouseLeave={() => setHoveredSlice(null)}
                    >
                      <div className="apple-alloc-item">
                        <div className="apple-alloc-item-left">
                          <span className="apple-alloc-dot dot-us" />
                          <div>
                            <span className="apple-alloc-name">
                              US Equities ↗
                            </span>
                            <span className="apple-alloc-pct">{investedPctUS}% of invested</span>
                          </div>
                        </div>
                        <span className="apple-alloc-val">{money(usInvestedUSD, "USD")}</span>
                      </div>
                    </Link>

                    <Link
                      href="/fd-rd"
                      style={{ textDecoration: "none", color: "inherit" }}
                      onMouseEnter={() => setHoveredSlice("fdrd")}
                      onMouseLeave={() => setHoveredSlice(null)}
                    >
                      <div className="apple-alloc-item">
                        <div className="apple-alloc-item-left">
                          <span className="apple-alloc-dot dot-fdrd" />
                          <div>
                            <span className="apple-alloc-name">
                              FD / RD Deposits ↗
                            </span>
                            <span className="apple-alloc-pct">{investedPctFdRd}% of invested</span>
                          </div>
                        </div>
                        <span className="apple-alloc-val">{money(fdRdInvested)}</span>
                      </div>
                    </Link>
                  </div>
                </div>
              </section>

              {/* 4. PORTFOLIO INTELLIGENCE & INSIGHTS (Derived from user's real investments) */}
              {isLoading ? (
                <div className="ios-loading-container" style={{ marginTop: "8px" }}>
                  <div className="ios-loading-card">
                    <div className="ios-spinner" role="status" aria-label="Loading">
                      <div /><div /><div /><div /><div /><div />
                      <div /><div /><div /><div /><div /><div />
                    </div>
                    <span className="ios-loading-title">Loading Portfolio</span>
                    <span className="ios-loading-subtitle">Syncing from database…</span>
                  </div>
                  <div className="ios-skeleton-wrap">
                    <div className="ios-skeleton-row" style={{ width: "100%" }} />
                    <div className="ios-skeleton-row" style={{ width: "95%" }} />
                    <div className="ios-skeleton-row" style={{ width: "98%" }} />
                  </div>
                </div>
              ) : assets.length === 0 ? (
                <div className="empty-state" style={{ marginTop: "8px" }}>
                  <div className="empty-icon">
                    <BarChart3 size={24} />
                  </div>
                  <strong>No Portfolio Insights Yet</strong>
                  <p>Add stocks or mutual funds to unlock performance analytics, broker breakdown, and diversification health.</p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={() => setModal(true)}
                  >
                    <Plus size={15} /> Add your first investment
                  </button>
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>

      {/* Common Footer */}
      <Footer />

      {/* Modals Container */}
      <PortfolioModals />
    </main>
  );
}
