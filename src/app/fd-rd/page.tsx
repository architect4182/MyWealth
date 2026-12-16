"use client";

import React, { useState, useMemo, useEffect } from "react";
import {
  Landmark,
  Building2,
  Plus,
  Calculator,
  Calendar,
  Percent,
  TrendingUp,
  Pencil,
  Trash2,
  Award,
  Clock,
} from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { DynamicIsland } from "@/components/DynamicIsland";
import { Footer } from "@/components/Footer";
import {
  TOP_BANKS,
  TENURE_PRESETS,
  DepositType,
  CompoundingFrequency,
  getBankInterestRate,
  calculateFdRdReturns,
  parseFdRdMeta,
  encodeFdRdMeta,
  findBankByName,
} from "@/lib/fd-rd-banks";

function getTodayStr() {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export default function FdRdPage() {
  const {
    fdRdAssets,
    money,
    pctFdRd,
    setDefaultCategory,
    setModal,
    startEditing,
    setDeletingAsset,
    addAsset,
  } = usePortfolio();

  const [filterTab, setFilterTab] = useState<"all" | "fd" | "rd">("all");
  const [calcType, setCalcType] = useState<DepositType>("FD");
  const [selectedBankName, setSelectedBankName] = useState<string>(TOP_BANKS[1].name); // HDFC Bank
  const [calcAmount, setCalcAmount] = useState<string>("100000");
  const [calcTenureMonths, setCalcTenureMonths] = useState<number>(12);
  const [isSenior, setIsSenior] = useState<boolean>(false);
  const [compounding, setCompounding] = useState<CompoundingFrequency>("quarterly");
  const [calcStartDate, setCalcStartDate] = useState<string>("");
  const [customRate, setCustomRate] = useState<string>("");
  const [isSavingCalc, setIsSavingCalc] = useState(false);

  useEffect(() => {
    setCalcStartDate(getTodayStr());
  }, []);

  const bankAutoRate = useMemo(
    () => getBankInterestRate(selectedBankName, calcType, calcTenureMonths, isSenior),
    [selectedBankName, calcType, calcTenureMonths, isSenior]
  );

  const effectiveRate = useMemo(() => {
    const parsed = Number(customRate);
    return customRate.trim() !== "" && Number.isFinite(parsed) && parsed > 0
      ? parsed
      : bankAutoRate;
  }, [customRate, bankAutoRate]);

  const calcResult = useMemo(
    () =>
      calculateFdRdReturns({
        depositType: calcType,
        amount: Number(calcAmount) || 0,
        annualRatePct: effectiveRate,
        tenureMonths: calcTenureMonths,
        startDate: calcStartDate,
        compounding,
      }),
    [calcType, calcAmount, effectiveRate, calcTenureMonths, calcStartDate, compounding]
  );

  const enrichedDeposits = useMemo(() => {
    return fdRdAssets.map((asset) => {
      const meta = parseFdRdMeta(asset.sipStatus, asset.isSip);
      const amount =
        meta.depositType === "RD"
          ? Number(asset.sipAmount || asset.buyPrice || asset.investedAmount || 0)
          : Number(asset.investedAmount || asset.buyPrice || 0);
      const startDate = asset.sipStartDate || asset.tradeDate || asset.date;
      const calc = calculateFdRdReturns({
        depositType: meta.depositType,
        amount,
        annualRatePct: meta.rate,
        tenureMonths: meta.tenureMonths,
        startDate,
        compounding: meta.compounding,
      });
      const bankInfo = findBankByName(asset.brokerApp);
      return {
        asset,
        meta,
        calc,
        bankName: asset.brokerApp || "Bank Deposit",
        bankInfo,
        startDate,
      };
    });
  }, [fdRdAssets]);

  const totals = useMemo(() => {
    let deposited = 0;
    let accrued = 0;
    let maturity = 0;
    let weightedRateSum = 0;
    let fdCount = 0;
    let rdCount = 0;

    for (const item of enrichedDeposits) {
      const dep = item.calc.depositedSoFar || item.asset.investedAmount || item.asset.buyPrice || 0;
      const acc = item.calc.accruedValue || item.asset.currentPrice || dep;
      deposited += dep;
      accrued += acc;
      maturity += item.calc.maturityValue || acc;
      weightedRateSum += item.meta.rate * dep;
      if (item.meta.depositType === "RD") rdCount += 1;
      else fdCount += 1;
    }

    const interest = accrued - deposited;
    const interestPct = deposited > 0 ? (interest / deposited) * 100 : 0;
    const avgRate = deposited > 0 ? weightedRateSum / deposited : 0;

    return {
      deposited,
      accrued,
      maturity,
      interest,
      interestPct,
      avgRate,
      fdCount,
      rdCount,
    };
  }, [enrichedDeposits]);

  const displayedDeposits = useMemo(() => {
    if (filterTab === "fd") return enrichedDeposits.filter((d) => d.meta.depositType === "FD");
    if (filterTab === "rd") return enrichedDeposits.filter((d) => d.meta.depositType === "RD");
    return enrichedDeposits;
  }, [enrichedDeposits, filterTab]);

  const handleBankSelect = (bankName: string) => {
    setSelectedBankName(bankName);
    setCustomRate("");
    const bank = findBankByName(bankName);
    if (bank) {
      setCompounding(bank.defaultCompounding);
    }
  };

  const handleSaveFromCalculator = async () => {
    const amt = Number(calcAmount) || 0;
    if (amt <= 0 || isSavingCalc) return;
    setIsSavingCalc(true);
    try {
      const bank = findBankByName(selectedBankName);
      const shortBank = bank?.shortName || selectedBankName;
      const tenureLabel =
        calcTenureMonths >= 12 && calcTenureMonths % 12 === 0
          ? `${calcTenureMonths / 12}Y`
          : `${calcTenureMonths}M`;

      await addAsset({
        name: `${shortBank} ${calcType} (${tenureLabel} @ ${effectiveRate}%)`,
        category: "FD / RD",
        quantity: 1,
        investedAmount: calcResult.depositedSoFar,
        buyPrice: calcResult.depositedSoFar,
        currentPrice: calcResult.accruedValue,
        currency: "INR",
        tradeDate: calcStartDate,
        brokerApp: selectedBankName,
        isSip: calcType === "RD",
        sipAmount: calcType === "RD" ? amt : undefined,
        sipDay: calcTenureMonths,
        sipStartDate: calcStartDate,
        sipInstallments: calcResult.elapsedMonths,
        sipStatus: encodeFdRdMeta({
          depositType: calcType,
          rate: effectiveRate,
          tenureMonths: calcTenureMonths,
          isSenior,
          compounding,
        }),
      });
    } finally {
      setIsSavingCalc(false);
    }
  };

  const sortedTopBanks = useMemo(() => {
    return [...TOP_BANKS].sort((a, b) => {
      const rateA = getBankInterestRate(a.name, calcType, calcTenureMonths, isSenior);
      const rateB = getBankInterestRate(b.name, calcType, calcTenureMonths, isSenior);
      return rateB - rateA;
    });
  }, [calcType, calcTenureMonths, isSenior]);

  return (
    <main className="apple-portfolio-app">
      <DynamicIsland />

      <div className="apple-stage-layout full-width">
        <section className="apple-content-stage">
          {/* 1. BENTO HERO: FD / RD SUMMARY + INTERACTIVE CALCULATOR */}
          <div className="apple-bento-hero">
            <div className="apple-wallet-hero">
              <div className="apple-wallet-header">
                <span className="apple-hero-eyebrow">
                  FIXED & RECURRING DEPOSITS (FD / RD)
                </span>
                <button
                  type="button"
                  className="apple-hero-refresh-btn"
                  onClick={() => {
                    setDefaultCategory("FD / RD");
                    setModal(true);
                  }}
                >
                  <Plus size={13} />
                  <span>Add FD / RD</span>
                </button>
              </div>

              <div className="apple-hero-main-val">
                <span className="apple-hero-val-text">
                  {money(totals.accrued)}
                </span>
              </div>

              <div className="apple-hero-return-row">
                <span className="apple-hero-return-badge positive">
                  <TrendingUp size={13} />+{money(totals.interest)} (
                  +{totals.interestPct.toFixed(2)}%)
                </span>
                <span className="apple-hero-caption">
                  accrued interest • {pctFdRd}% of portfolio
                </span>
              </div>

              <div className="apple-hero-stat-chips">
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">Deposited Principal</span>
                  <span className="apple-stat-chip-val">{money(totals.deposited)}</span>
                </div>
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">Maturity Value</span>
                  <span className="apple-stat-chip-val" style={{ color: "var(--apple-green)" }}>
                    {money(totals.maturity)}
                  </span>
                </div>
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">Avg Interest Rate</span>
                  <span className="apple-stat-chip-val" style={{ color: "var(--apple-blue)" }}>
                    {totals.avgRate > 0 ? `${totals.avgRate.toFixed(2)}% p.a.` : "—"}
                  </span>
                </div>
                <div className="apple-stat-chip">
                  <span className="apple-stat-chip-label">Active Deposits</span>
                  <span className="apple-stat-chip-val">
                    {totals.fdCount} FD • {totals.rdCount} RD
                  </span>
                </div>
              </div>
            </div>

            {/* BENTO CARD 2: BANK INTEREST CALCULATOR */}
            <div className="apple-allocation-card">
              <div className="apple-alloc-header" style={{ marginBottom: "10px" }}>
                <div>
                  <h3 className="apple-alloc-title" style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                    <Calculator size={16} style={{ color: "var(--apple-blue)" }} />
                    Bank Interest Calculator
                  </h3>
                  <p className="apple-alloc-sub">
                    Auto-calculates compound interest from top bank slabs
                  </p>
                </div>

                {/* FD / RD Segmented Toggle */}
                <div className="add-stock-market-segmented" style={{ margin: 0, width: "auto", minWidth: "150px" }}>
                  <button
                    type="button"
                    className={`add-market-sub-pill ${calcType === "FD" ? "active" : ""}`}
                    onClick={() => {
                      setCalcType("FD");
                      if (calcAmount === "5000") setCalcAmount("100000");
                    }}
                  >
                    FD (Lump Sum)
                  </button>
                  <button
                    type="button"
                    className={`add-market-sub-pill ${calcType === "RD" ? "active" : ""}`}
                    onClick={() => {
                      setCalcType("RD");
                      if (calcAmount === "100000") setCalcAmount("5000");
                    }}
                  >
                    RD (Monthly)
                  </button>
                </div>
              </div>

              {/* Calculator Inputs */}
              <div className="fdrd-calc-grid">
                <label className="fdrd-field">
                  <span>Bank / Institution</span>
                  <select
                    value={selectedBankName}
                    onChange={(e) => handleBankSelect(e.target.value)}
                  >
                    {TOP_BANKS.map((b) => (
                      <option key={b.id} value={b.name}>
                        {b.name} (up to {b.highlightRate}%)
                      </option>
                    ))}
                  </select>
                </label>

                <label className="fdrd-field">
                  <span>{calcType === "FD" ? "Deposit Principal (₹)" : "Monthly RD Installment (₹)"}</span>
                  <input
                    type="number"
                    min="100"
                    step="any"
                    value={calcAmount}
                    onChange={(e) => setCalcAmount(e.target.value)}
                    placeholder={calcType === "FD" ? "100000" : "5000"}
                  />
                </label>

                <label className="fdrd-field">
                  <span>Interest Rate (% p.a.)</span>
                  <input
                    type="number"
                    min="0.1"
                    max="20"
                    step="0.05"
                    value={customRate !== "" ? customRate : String(bankAutoRate)}
                    onChange={(e) => setCustomRate(e.target.value)}
                  />
                </label>

                <label className="fdrd-field">
                  <span>Start Date</span>
                  <input
                    type="date"
                    value={calcStartDate}
                    onChange={(e) => setCalcStartDate(e.target.value)}
                  />
                </label>
              </div>

              {/* Tenure Presets + Senior Citizen + Compounding */}
              <div className="fdrd-controls-row">
                <div className="fdrd-tenure-pills">
                  {TENURE_PRESETS.map((p) => (
                    <button
                      key={p.months}
                      type="button"
                      className={`apple-filter-pill ${calcTenureMonths === p.months ? "active" : ""}`}
                      onClick={() => setCalcTenureMonths(p.months)}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                <div className="fdrd-options-right">
                  <button
                    type="button"
                    className={`apple-filter-pill ${isSenior ? "active" : ""}`}
                    onClick={() => setIsSenior((v) => !v)}
                    title="Adds senior citizen bonus (+0.50% at most banks)"
                  >
                    <Award size={12} /> Senior (+0.5%)
                  </button>

                  <select
                    className="fdrd-comp-select"
                    value={compounding}
                    onChange={(e) => setCompounding(e.target.value as CompoundingFrequency)}
                    aria-label="Compounding frequency"
                  >
                    <option value="quarterly">Quarterly</option>
                    <option value="monthly">Monthly</option>
                    <option value="yearly">Yearly</option>
                  </select>
                </div>
              </div>

              {/* Calculated Output Strip */}
              <div className="fdrd-output-strip">
                <div>
                  <span className="fdrd-out-label">Maturity Value</span>
                  <strong className="fdrd-out-val">{money(calcResult.maturityValue)}</strong>
                </div>
                <div>
                  <span className="fdrd-out-label">Total Interest</span>
                  <strong className="fdrd-out-val positive">
                    +{money(calcResult.maturityInterest)} ({calcResult.effectiveYieldPct}%)
                  </strong>
                </div>
                <div>
                  <span className="fdrd-out-label">Matures On</span>
                  <strong className="fdrd-out-val">{calcResult.maturityDate || "—"}</strong>
                </div>
                <button
                  type="button"
                  className="primary-button fdrd-save-btn"
                  onClick={handleSaveFromCalculator}
                  disabled={isSavingCalc || (Number(calcAmount) || 0) <= 0}
                >
                  <Plus size={14} />
                  <span>{isSavingCalc ? "Saving…" : "Save Deposit"}</span>
                </button>
              </div>
            </div>
          </div>

          {/* 2. TOP BANKS INTEREST RATE COMPARISON */}
          <section className="apple-trending-section" style={{ marginTop: "4px" }}>
            <div className="apple-trending-header">
              <div className="apple-trending-title-group">
                <div className="apple-trending-icon-badge">
                  <Landmark size={18} />
                </div>
                <div>
                  <div className="apple-trending-title-row">
                    <h3 className="apple-trending-title">
                      Top Indian Banks • {calcType} Rates ({calcTenureMonths >= 12 && calcTenureMonths % 12 === 0 ? `${calcTenureMonths / 12}Y` : `${calcTenureMonths}M`})
                    </h3>
                    <span className="apple-trending-top-badge">
                      {isSenior ? "Senior Citizen" : "Regular"}
                    </span>
                  </div>
                  <p className="apple-trending-subtitle">
                    Click any bank to apply its slab rate to the calculator above
                  </p>
                </div>
              </div>
            </div>

            <div className="fdrd-banks-grid">
              {sortedTopBanks.map((bank) => {
                const rate = getBankInterestRate(bank.name, calcType, calcTenureMonths, isSenior);
                const preview = calculateFdRdReturns({
                  depositType: calcType,
                  amount: Number(calcAmount) || (calcType === "FD" ? 100000 : 5000),
                  annualRatePct: rate,
                  tenureMonths: calcTenureMonths,
                  startDate: calcStartDate,
                  compounding: bank.defaultCompounding,
                });
                const isSelected = selectedBankName === bank.name;

                return (
                  <button
                    key={bank.id}
                    type="button"
                    className={`fdrd-bank-card ${isSelected ? "active" : ""}`}
                    onClick={() => handleBankSelect(bank.name)}
                  >
                    <div className="fdrd-bank-card-top">
                      <span
                        className="fdrd-bank-avatar"
                        style={{ backgroundColor: bank.badgeColor }}
                      >
                        {bank.shortName.slice(0, 3).toUpperCase()}
                      </span>
                      <div className="fdrd-bank-title-wrap">
                        <strong>{bank.shortName}</strong>
                        <span>{bank.type}</span>
                      </div>
                      <span className="fdrd-bank-rate-pill">
                        {rate.toFixed(2)}%
                      </span>
                    </div>
                    <div className="fdrd-bank-card-bottom">
                      <span>Est. Maturity</span>
                      <strong>{money(preview.maturityValue)}</strong>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. YOUR FD & RD HOLDINGS */}
          <div className="apple-controls-bar" style={{ marginTop: "8px" }}>
            <div className="apple-filter-group">
              <button
                type="button"
                className={`apple-filter-pill ${filterTab === "all" ? "active" : ""}`}
                onClick={() => setFilterTab("all")}
              >
                <Landmark size={13} /> All Deposits ({enrichedDeposits.length})
              </button>
              <button
                type="button"
                className={`apple-filter-pill ${filterTab === "fd" ? "active" : ""}`}
                onClick={() => setFilterTab("fd")}
              >
                <Building2 size={13} /> Fixed Deposits ({totals.fdCount})
              </button>
              <button
                type="button"
                className={`apple-filter-pill ${filterTab === "rd" ? "active" : ""}`}
                onClick={() => setFilterTab("rd")}
              >
                <Clock size={13} /> Recurring Deposits ({totals.rdCount})
              </button>
            </div>
          </div>

          {displayedDeposits.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">
                <Landmark size={24} />
              </div>
              <strong>No FD / RD Deposits Yet</strong>
              <p>
                Use the bank calculator above or click Add FD / RD to track your fixed and recurring deposits with automatic interest accrual.
              </p>
              <button
                type="button"
                className="primary-button"
                onClick={() => {
                  setDefaultCategory("FD / RD");
                  setModal(true);
                }}
              >
                <Plus size={15} /> Add FD / RD Deposit
              </button>
            </div>
          ) : (
            <div className="apple-holdings-grid">
              {displayedDeposits.map(({ asset, meta, calc, bankName, bankInfo, startDate }) => (
                <div key={asset.id} className="apple-asset-card fdrd-holding-card">
                  <div className="apple-card-top">
                    <div className="apple-card-identity">
                      <div
                        className="fdrd-bank-avatar"
                        style={{
                          backgroundColor: bankInfo?.badgeColor || "#004643",
                          width: "38px",
                          height: "38px",
                          fontSize: "11px",
                        }}
                      >
                        {(bankInfo?.shortName || bankName).slice(0, 3).toUpperCase()}
                      </div>
                      <div className="apple-card-title-group">
                        <strong className="apple-asset-name">{asset.name}</strong>
                        <span className="apple-asset-sub">
                          {bankName} • {meta.depositType} • {meta.rate.toFixed(2)}% p.a.
                          {meta.isSenior ? " (Senior)" : ""}
                        </span>
                      </div>
                    </div>
                    <span className="fdrd-bank-rate-pill">
                      <Percent size={10} /> {meta.rate.toFixed(2)}%
                    </span>
                  </div>

                  <div className="apple-card-valuation">
                    <div>
                      <span className="apple-val-label">Accrued Value Today</span>
                      <div className="apple-val-primary">{money(calc.accruedValue)}</div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <span className="apple-val-label">Maturity ({calc.maturityDate})</span>
                      <div className="apple-cmp-price">{money(calc.maturityValue)}</div>
                    </div>
                  </div>

                  <div className="apple-card-ledger">
                    <div className="apple-ledger-row">
                      <span>{meta.depositType === "RD" ? "Deposited So Far" : "Principal"}</span>
                      <strong>{money(calc.depositedSoFar)}</strong>
                    </div>
                    <div className="apple-ledger-row">
                      <span>Interest Earned</span>
                      <strong className="positive">+{money(calc.accruedInterest)}</strong>
                    </div>
                    <div className="apple-ledger-row">
                      <span>Tenure ({meta.compounding})</span>
                      <strong>
                        {meta.tenureMonths} months • {calc.progressPct}% elapsed
                      </strong>
                    </div>
                  </div>

                  {/* Tenure Progress Bar */}
                  <div className="fdrd-progress-track" title={`${calc.progressPct}% of tenure completed`}>
                    <div
                      className="fdrd-progress-fill"
                      style={{ width: `${calc.progressPct}%` }}
                    />
                  </div>

                  <div className="apple-card-footer">
                    <span className="apple-broker-pill">
                      <Calendar size={11} /> Started {startDate}
                    </span>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        type="button"
                        className="fdrd-action-btn"
                        onClick={() => startEditing(asset)}
                        title="Edit deposit"
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="fdrd-action-btn danger"
                        onClick={() => setDeletingAsset(asset)}
                        title="Delete deposit"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <Footer />
    </main>
  );
}
