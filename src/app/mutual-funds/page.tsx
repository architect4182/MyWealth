"use client";

import React, { useState, useMemo } from "react";
import {
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Wallet,
  PiggyBank,
  Layers,
  Repeat,
} from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { DynamicIsland } from "@/components/DynamicIsland";
import { PortfolioModals } from "@/components/Modals";
import { HoldingsTableAndCards } from "@/components/HoldingsTableAndCards";
import { TrendingSection } from "@/components/TrendingSection";
import { Footer } from "@/components/Footer";

export default function MutualFundsPage() {
  const {
    mutualFunds: rawMutualFunds,
    mfCurrent,
    mfInvested,
    mfPnl,
    mfPnlPct,
    pctMF,
    money,
    isRefreshingPrices,
    handleRefreshPrices,
    priceRefreshMessage,
    totalMonthlySipINR,
    activeSipCount,
  } = usePortfolio();
  const [mfSubTab, setMfSubTab] = useState<"all" | "equity" | "focused" | "sip">("all");

  // Portfolio rows can come from older local caches or database rows with
  // nullable numeric fields. Keep one malformed MF row from crashing this page.
  const mutualFunds = useMemo(
    () =>
      rawMutualFunds.map((fund) => ({
        ...fund,
        name: typeof fund.name === "string" && fund.name.trim() ? fund.name : "Unnamed Mutual Fund",
        quantity: Number.isFinite(Number(fund.quantity)) ? Number(fund.quantity) : 0,
        buyPrice: Number.isFinite(Number(fund.buyPrice)) ? Number(fund.buyPrice) : 0,
        currentPrice: Number.isFinite(Number(fund.currentPrice)) ? Number(fund.currentPrice) : 0,
        investedAmount:
          fund.investedAmount !== undefined && Number.isFinite(Number(fund.investedAmount))
            ? Number(fund.investedAmount)
            : undefined,
      })),
    [rawMutualFunds]
  );

  const mfSipList = useMemo(() => mutualFunds.filter((f) => f.isSip), [mutualFunds]);
  const mfLumpsumList = useMemo(() => mutualFunds.filter((f) => !f.isSip), [mutualFunds]);

  const calcNetPnl = (list: typeof mutualFunds) =>
    list.reduce((sum, a) => {
      const invested =
        a.investedAmount !== undefined && a.investedAmount > 0
          ? a.investedAmount
          : a.quantity * a.buyPrice;
      return sum + (a.quantity * a.currentPrice - invested);
    }, 0);

  const mfSipPnl = useMemo(() => calcNetPnl(mfSipList), [mfSipList]);
  const mfLumpsumPnl = useMemo(() => calcNetPnl(mfLumpsumList), [mfLumpsumList]);

  const displayedFunds = useMemo(() => {
    if (mfSubTab === "sip") return mfSipList;
    if (mfSubTab === "equity") {
      return mutualFunds.filter((f) =>
        f.name.toLowerCase().includes("equity") ||
        f.name.toLowerCase().includes("flexi") ||
        f.name.toLowerCase().includes("index")
      );
    }
    if (mfSubTab === "focused") {
      return mutualFunds.filter((f) =>
        f.name.toLowerCase().includes("focus") ||
        f.name.toLowerCase().includes("growth") ||
        f.name.toLowerCase().includes("bluechip")
      );
    }
    return mutualFunds;
  }, [mfSubTab, mutualFunds, mfSipList]);

  const filterTabs = [
    {
      key: "all",
      label: "All Mutual Funds",
      count: mutualFunds.length,
      icon: <Wallet size={13} />,
    },
    ...(mfSipList.length > 0
      ? [
        {
          key: "sip",
          label: "Active SIPs",
          count: mfSipList.length,
          icon: <Repeat size={13} />,
        },
      ]
      : []),
    {
      key: "equity",
      label: "Equity & Index",
      count: mutualFunds.filter((f) =>
        f.name.toLowerCase().includes("equity") ||
        f.name.toLowerCase().includes("flexi") ||
        f.name.toLowerCase().includes("index")
      ).length,
      icon: <Layers size={13} />,
    },
    {
      key: "focused",
      label: "Focused & Growth",
      count: mutualFunds.filter((f) =>
        f.name.toLowerCase().includes("focus") ||
        f.name.toLowerCase().includes("growth") ||
        f.name.toLowerCase().includes("bluechip")
      ).length,
      icon: <PiggyBank size={13} />,
    },
  ];

  return (
    <main className="apple-portfolio-app">
      {/* 1. Floating Session Live Prices Notification */}
      <DynamicIsland />

      {/* 3. Main Stage Layout */}
      <div className="apple-stage-layout full-width">
        <section className="apple-content-stage">
          {/* MUTUAL FUNDS HERO */}
          <div className="apple-bento-hero">
            <div className="apple-wallet-hero">
              <div className="apple-wallet-header">
                <span className="apple-hero-eyebrow">MUTUAL FUNDS & SIPS</span>
                <button
                  type="button"
                  className="apple-hero-refresh-btn"
                  onClick={handleRefreshPrices}
                  disabled={isRefreshingPrices || mutualFunds.length === 0}
                  title="Fetch live NAV updates for all mutual funds"
                >
                  <RefreshCw
                    size={13}
                    className={isRefreshingPrices ? "refresh-spinning" : ""}
                  />
                  <span>
                    {isRefreshingPrices ? "Updating…" : "Refresh Prices"}
                  </span>
                </button>
              </div>

              <div className="apple-hero-main-val">
                <span className="apple-hero-val-text">{money(mfCurrent)}</span>
              </div>

              <div className="apple-hero-return-row">
                <div
                  className={`apple-hero-return-badge ${mfPnl >= 0 ? "positive" : "negative"
                    }`}
                >
                  {mfPnl >= 0 ? (
                    <TrendingUp size={15} />
                  ) : (
                    <TrendingDown size={15} />
                  )}
                  <span>
                    {mfPnl >= 0 ? `+${money(mfPnl)}` : money(mfPnl)}{" "}
                    (
                    {mfPnlPct >= 0
                      ? `+${mfPnlPct.toFixed(2)}%`
                      : `${mfPnlPct.toFixed(2)}%`}
                    ) NAV Gain
                  </span>
                </div>
                <span className="apple-hero-caption">
                  {priceRefreshMessage || `Invested: ${money(mfInvested)}`}
                </span>
              </div>

              <div className="apple-hero-stat-chips">
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">Schemes Tracked</span>
                  <span className="apple-stat-chip-val">
                    {mutualFunds.length} Funds
                  </span>
                </div>
                {totalMonthlySipINR > 0 && (
                  <div className="apple-stat-chip">
                    <span className="apple-stat-chip-label">Monthly SIP</span>
                    <span className="apple-stat-chip-val" style={{ color: "var(--apple-blue)" }}>
                      {money(totalMonthlySipINR)}/mo ({activeSipCount})
                    </span>
                  </div>
                )}
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">Portfolio Share</span>
                  <span className="apple-stat-chip-val">
                    {pctMF}% of Net Worth
                  </span>
                </div>
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">SIP P&L</span>
                  <span
                    className="apple-stat-chip-val"
                    style={{
                      color:
                        mfSipPnl > 0
                          ? "#16a34a"
                          : mfSipPnl < 0
                            ? "#dc2626"
                            : undefined,
                    }}
                  >
                    {mfSipPnl > 0 ? `+${money(mfSipPnl, "INR")}` : money(mfSipPnl, "INR")}
                  </span>
                </div>
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">Lumpsum P&L</span>
                  <span
                    className="apple-stat-chip-val"
                    style={{
                      color:
                        mfLumpsumPnl > 0
                          ? "#16a34a"
                          : mfLumpsumPnl < 0
                            ? "#dc2626"
                            : undefined,
                    }}
                  >
                    {mfLumpsumPnl > 0
                      ? `+${money(mfLumpsumPnl, "INR")}`
                      : money(mfLumpsumPnl, "INR")}
                  </span>
                </div>
              </div>
            </div>

            {/* Schemes Diversification Bento Card (Total Invested) */}
            <div className="apple-allocation-card">
              <div className="apple-alloc-header">
                <div>
                  <h3 className="apple-alloc-title">Fund Schemes</h3>
                  <p className="apple-alloc-sub">Invested mutual fund holdings</p>
                </div>
              </div>

              {/* Multi-segment Spectrum Bar for Funds */}
              <div className="apple-spectrum-bar-wrap" style={{ marginTop: "8px" }}>
                <div className="apple-spectrum-bar">
                  {mutualFunds.map((mf, idx) => {
                    const mfInv =
                      mf.investedAmount !== undefined && mf.investedAmount > 0
                        ? mf.investedAmount
                        : mf.quantity * mf.buyPrice;
                    const pct = mfInvested > 0 ? (mfInv / mfInvested) * 100 : 0;
                    if (pct <= 0) return null;
                    const bgColors = ["#004643", "#0B635E", "#147A74", "#2B8C85", "#003532"];
                    return (
                      <div
                        key={mf.id}
                        className="apple-spectrum-segment"
                        style={{
                          width: `${pct}%`,
                          backgroundColor: bgColors[idx % bgColors.length],
                        }}
                        title={`${mf.name}: ${pct.toFixed(1)}%`}
                      />
                    );
                  })}
                </div>
              </div>

              <div className="apple-alloc-rows" style={{ marginTop: "12px" }}>
                {mutualFunds.length === 0 ? (
                  <div style={{ fontSize: "12px", color: "var(--muted)", padding: "12px 0" }}>
                    No mutual fund schemes recorded yet. Click "Add Asset" to record your first fund.
                  </div>
                ) : (
                  mutualFunds.map((mf) => {
                    const mfInv =
                      mf.investedAmount !== undefined && mf.investedAmount > 0
                        ? mf.investedAmount
                        : mf.quantity * mf.buyPrice;
                    const pct = mfInvested > 0 ? ((mfInv / mfInvested) * 100).toFixed(1) : "0";
                    return (
                      <div key={mf.id} className="apple-alloc-item">
                        <div className="apple-alloc-item-left">
                          <span className="apple-alloc-dot dot-mf" />
                          <div>
                            <span className="apple-alloc-name">{mf.name}</span>
                            <span className="apple-alloc-pct">
                              {mf.quantity.toFixed(2)} units @ Avg ₹{mf.buyPrice.toFixed(2)} ({pct}% invested)
                            </span>
                          </div>
                        </div>
                        <span className="apple-alloc-val">{money(mfInv)}</span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* MUTUAL FUNDS TABLE & CARDS SECTION */}
          <HoldingsTableAndCards
            assets={displayedFunds}
            filterTabs={filterTabs}
            activeFilterTab={mfSubTab}
            onFilterTabChange={(key) =>
              setMfSubTab(key as "all" | "equity" | "focused")
            }
            emptyTitle="No mutual fund schemes found"
            emptyDescription="Add a mutual fund scheme or SIP to start tracking NAV gains."
            defaultAddCategory="Mutual Funds"
          />

          {/* TOP TRENDING MUTUAL FUNDS (TOP 10 LIVE SCHEMES) */}
          <TrendingSection type="mf" />
        </section>
      </div>

      {/* Common Footer */}
      <Footer />

      {/* Modals Container */}
      <PortfolioModals />
    </main>
  );
}
