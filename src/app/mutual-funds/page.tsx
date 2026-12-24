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
import { WebGLWaveCanvas } from "@/components/WebGLWaveCanvas";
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
          {/* OPEN EDITORIAL MUTUAL FUNDS HERO */}
          <header className="ed-hero">
            <WebGLWaveCanvas waves={2} height={48} className="ed-hero-wave" />
            <div className="ed-hero-left">
              <div className="ed-hero-label">Mutual funds value</div>
              <h1 className="ed-hero-total">{money(mfCurrent)}</h1>
              <div className={`ed-hero-ret ${mfPnl < 0 ? "down" : "up"}`}>
                {mfPnl < 0 ? "−" : "+"}
                {money(Math.abs(mfPnl))} ({Math.abs(mfPnlPct).toFixed(2)}%) total return
              </div>
            </div>

            <div className="ed-hero-right">
              <div className="ed-hero-stats">
                <div>
                  <span>Invested</span>
                  <b>{money(mfInvested)}</b>
                </div>
                <div>
                  <span>Monthly SIP</span>
                  <b>{totalMonthlySipINR > 0 ? `${money(totalMonthlySipINR)}/mo` : "—"}</b>
                </div>
                <div>
                  <span>Portfolio share</span>
                  <b>{pctMF}%</b>
                </div>
                <div>
                  <span>Funds</span>
                  <b>{mutualFunds.length}</b>
                </div>
              </div>
              <button
                type="button"
                className="ed-hero-refresh"
                onClick={handleRefreshPrices}
                disabled={isRefreshingPrices || mutualFunds.length === 0}
                title="Refresh live NAVs"
              >
                <RefreshCw size={12} className={isRefreshingPrices ? "refresh-spinning" : ""} />
                <span>{isRefreshingPrices ? "Updating…" : "Refresh"}</span>
              </button>
            </div>
          </header>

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
