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
  Layers,
  TableProperties,
} from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { DynamicIsland } from "@/components/DynamicIsland";
import { PortfolioModals } from "@/components/Modals";
import { Footer } from "@/components/Footer";
import { StockLogoAvatar } from "@/components/Logos";
import { WebGLWaveCanvas } from "@/components/WebGLWaveCanvas";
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

function formatNiceDate(dateStr?: string): string {
  if (!dateStr) return "—";
  const parsed = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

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
    isLoading,
    setDefaultCategory,
    setModal,
    startEditing,
    setDeletingAsset,
    addAsset,
  } = usePortfolio();

  const [filterTab, setFilterTab] = useState<"all" | "fd" | "rd">("all");
  const [viewMode, setViewMode] = useState<"cards" | "table">("cards");
  const [highlightedId, setHighlightedId] = useState<string | null>(null);
  const [isCalcOpen, setIsCalcOpen] = useState<boolean>(false);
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
        tenureDays: meta.tenureDays,
        startDate,
        compounding: meta.compounding,
        customMaturity: meta.customMaturity,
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
    let fdDeposited = 0;
    let rdDeposited = 0;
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
      if (item.meta.depositType === "RD") {
        rdCount += 1;
        rdDeposited += dep;
      } else {
        fdCount += 1;
        fdDeposited += dep;
      }
    }

    const interest = accrued - deposited;
    const interestPct = deposited > 0 ? (interest / deposited) * 100 : 0;
    const avgRate = deposited > 0 ? weightedRateSum / deposited : 0;

    return {
      deposited,
      fdDeposited,
      rdDeposited,
      accrued,
      maturity,
      interest,
      interestPct,
      avgRate,
      fdCount,
      rdCount,
    };
  }, [enrichedDeposits]);

  const fdList = useMemo(
    () => enrichedDeposits.filter((d) => d.meta.depositType === "FD"),
    [enrichedDeposits]
  );
  const rdList = useMemo(
    () => enrichedDeposits.filter((d) => d.meta.depositType === "RD"),
    [enrichedDeposits]
  );

  const displayedDeposits = useMemo(() => {
    if (filterTab === "fd") return fdList;
    if (filterTab === "rd") return rdList;
    return [...fdList, ...rdList];
  }, [fdList, rdList, filterTab]);

  const colorById = useMemo(() => {
    const map = new Map<string, string>();
    displayedDeposits.forEach((d, idx) => {
      map.set(d.asset.id, `hsl(${(215 + idx * 37) % 360} 52% 52%)`);
    });
    return map;
  }, [displayedDeposits]);

  const totalFdRdAccrued = useMemo(
    () => displayedDeposits.reduce((sum, d) => sum + d.calc.accruedValue, 0),
    [displayedDeposits]
  );

  const renderDepositSection = (
    title: string,
    icon: React.ReactNode,
    list: typeof enrichedDeposits,
    principalLabel: string
  ) => (
    <div className="fdrd-section-block">
      <div className="fdrd-section-head">
        <div className="fdrd-section-title">
          {icon}
          <h3>{title}</h3>
          <span className="fdrd-section-count">{list.length}</span>
        </div>
        <span className="fdrd-section-sub">
          {principalLabel}: {money(list.reduce((s, d) => s + d.calc.depositedSoFar, 0))} • Maturity:{" "}
          {money(list.reduce((s, d) => s + d.calc.maturityValue, 0))}
        </span>
      </div>

      {viewMode === "cards" ? (
        <div className="tide-grid">
          {list.map(({ asset, meta, calc, bankName, bankInfo, startDate }) => {
            const isLit = highlightedId === asset.id;
            const interestPct =
              calc.depositedSoFar > 0 ? (calc.accruedInterest / calc.depositedSoFar) * 100 : 0;
            const waterHeight = Math.max(6, Math.min(100, Math.abs(interestPct)));
            const tenureLabel = meta.tenureDays
              ? `${meta.tenureDays}d`
              : meta.tenureMonths >= 12 && meta.tenureMonths % 12 === 0
                ? `${meta.tenureMonths / 12}Y`
                : `${meta.tenureMonths}M`;

            return (
              <article
                key={asset.id}
                className={`tide-card ${isLit ? "lit" : ""}`}
                onMouseEnter={() => setHighlightedId(asset.id)}
                onMouseLeave={() => setHighlightedId(null)}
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
                    <StockLogoAvatar
                      name={bankName}
                      ticker={bankInfo?.shortName || ""}
                      category="FD / RD"
                    />
                  </span>
                  <div className="tide-ident">
                    <b title={asset.name}>{asset.name}</b>
                    <span className="tide-mute">
                      Started {formatNiceDate(startDate)} ·{" "}
                      {meta.depositType === "RD"
                        ? `${calc.elapsedMonths}/${meta.tenureMonths} installments`
                        : meta.tenureDays
                          ? `${meta.tenureDays} days`
                          : meta.compounding}
                    </span>
                  </div>
                  <span className="tide-pill">+{interestPct.toFixed(2)}%</span>
                </div>

                <div className="tide-value">{money(calc.accruedValue)}</div>
                <div className="tide-gain">+{money(calc.accruedInterest)}</div>

                <div className="tide-trio">
                  <div>
                    <span className="tide-mute">
                      {meta.depositType === "RD"
                        ? `Deposited (${calc.elapsedMonths}/${meta.tenureMonths})`
                        : principalLabel}
                    </span>
                    <b>{money(calc.depositedSoFar)}</b>
                  </div>
                  <div>
                    <span className="tide-mute">
                      Maturity · {tenureLabel} ({formatNiceDate(calc.maturityDate)})
                    </span>
                    <b>{money(calc.maturityValue)}</b>
                  </div>
                  <div>
                    <span className="tide-mute">Rate</span>
                    <b>{meta.rate.toFixed(2)}%</b>
                  </div>
                </div>

                <div className="tide-acts">
                  <button
                    type="button"
                    title="Edit"
                    aria-label={`Edit ${asset.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      startEditing(asset);
                    }}
                  >
                    <Pencil size={15} />
                  </button>
                  <button
                    type="button"
                    title="Delete"
                    aria-label={`Delete ${asset.name}`}
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingAsset(asset);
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
      <div className="ed-table-wrap">
        <div className="ed-head">
          <span>Deposit</span>
          <span>Rate</span>
          <span>Tenure</span>
          <span>{principalLabel}</span>
          <span>Maturity</span>
          <span>Accrued Value</span>
          <span>Interest</span>
          <span>Share</span>
          <span>Actions</span>
        </div>

        <div className="ed-rows">
          {list.map(({ asset, meta, calc, bankName, bankInfo, startDate }, idx) => {
            const accentColor = colorById.get(asset.id) || `hsl(${(215 + idx * 37) % 360} 52% 52%)`;
            const isLit = highlightedId === asset.id;
            const sharePct =
              totalFdRdAccrued > 0 ? (calc.accruedValue / totalFdRdAccrued) * 100 : 0;

            return (
              <div
                key={asset.id}
                className={`ed-item ${isLit ? "lit" : ""}`}
                style={{ "--c": accentColor } as React.CSSProperties}
                onMouseEnter={() => setHighlightedId(asset.id)}
                onMouseLeave={() => setHighlightedId(null)}
              >
                <div className="ed-who">
                  <div className="ed-who-row">
                    <div
                      className="apple-avatar-squircle"
                      style={{ width: "32px", height: "32px", minWidth: "32px", borderRadius: "8px" }}
                    >
                      <StockLogoAvatar
                        name={bankName}
                        ticker={bankInfo?.shortName || ""}
                        category="FD / RD"
                      />
                    </div>
                    <div className="ed-who-text">
                      <b title={asset.name}>{asset.name}</b>
                      <span className="ed-mute">
                        Started {formatNiceDate(startDate)} · {meta.compounding}
                      </span>
                    </div>
                  </div>
                </div>

                <div>
                  <label>Rate</label>
                  {meta.rate.toFixed(2)}% p.a.
                </div>

                <div>
                  <label>Tenure</label>
                  {meta.depositType === "RD"
                    ? `${calc.elapsedMonths}/${meta.tenureMonths} installments (${calc.progressPct}%)`
                    : meta.tenureDays
                      ? `${meta.tenureDays} days (${calc.progressPct}%)`
                      : `${meta.tenureMonths} mo (${calc.progressPct}%)`}
                </div>

                <div>
                  <label>{meta.depositType === "RD" ? "Deposited" : "Principal"}</label>
                  {money(calc.depositedSoFar)}
                </div>

                <div>
                  <label>Maturity ({formatNiceDate(calc.maturityDate)})</label>
                  {money(calc.maturityValue)}
                </div>

                <div className="ed-val">
                  <label>Accrued Value</label>
                  <b>{money(calc.accruedValue)}</b>
                </div>

                <div>
                  <label>Interest Earned</label>
                  <span className="up">+{money(calc.accruedInterest)}</span>
                </div>

                <div>
                  <label>Share</label>
                  {sharePct.toFixed(1)}%
                </div>

                <div className="ed-acts">
                  <button
                    type="button"
                    onClick={() => startEditing(asset)}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeletingAsset(asset)}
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
    </div>
  );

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

      await addAsset({
        name: `${shortBank} ${calcType === "FD" ? "Fixed Deposit" : "Recurring Deposit"}`,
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

  return (
    <main className="apple-portfolio-app">
      <DynamicIsland />

      <div className="apple-stage-layout full-width">
        <section className="apple-content-stage">
          {/* 1. OPEN EDITORIAL FD / RD HERO */}
          <header className="ed-hero">
            <WebGLWaveCanvas waves={2} height={48} className="ed-hero-wave" />
            <div className="ed-hero-left">
              <div className="ed-hero-label">Deposits value</div>
              <h1 className="ed-hero-total">{money(totals.accrued)}</h1>
              <div className="ed-hero-ret up">
                +{money(totals.interest)} (+{totals.interestPct.toFixed(2)}%) accrued interest
              </div>
            </div>

            <div className="ed-hero-right">
              <div className="ed-hero-stats">
                <div>
                  <span>FD Deposited</span>
                  <b>{money(totals.fdDeposited)}</b>
                </div>
                <div>
                  <span>RD Deposited</span>
                  <b>{money(totals.rdDeposited)}</b>
                </div>
                <div>
                  <span>Maturity</span>
                  <b className="up">{money(totals.maturity)}</b>
                </div>
                <div>
                  <span>Avg Rate</span>
                  <b>{totals.avgRate > 0 ? `${totals.avgRate.toFixed(2)}%` : "—"}</b>
                </div>
                <div>
                  <span>Deposits</span>
                  <b>{totals.fdCount} FD · {totals.rdCount} RD</b>
                </div>
              </div>
              <button
                type="button"
                className="ed-hero-refresh"
                onClick={() => {
                  setDefaultCategory("FD / RD");
                  setModal(true);
                }}
              >
                <Plus size={12} />
                <span>Add FD / RD</span>
              </button>
            </div>
          </header>

          <div style={{ marginBottom: "18px" }}>
            {/* COLLAPSIBLE BANK INTEREST CALCULATOR */}
            <div
              className="apple-allocation-card"
              style={{
                padding: isCalcOpen ? "18px 20px" : "12px 18px",
                minHeight: "auto",
              }}
            >
              <div
                className="apple-alloc-header"
                style={{ marginBottom: isCalcOpen ? "12px" : 0, cursor: "pointer" }}
                onClick={() => setIsCalcOpen((v) => !v)}
              >
                <div>
                  <h3 className="apple-alloc-title" style={{ display: "flex", alignItems: "center", gap: "7px" }}>
                    <Calculator size={16} style={{ color: "var(--apple-blue)" }} />
                    Bank Interest Calculator
                  </h3>
                  <p className="apple-alloc-sub">
                    Auto-calculates compound interest from top bank slabs
                  </p>
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: "10px" }} onClick={(e) => e.stopPropagation()}>
                  {isCalcOpen && (
                    <div className="add-stock-market-segmented" style={{ margin: 0, width: "auto", minWidth: "210px" }}>
                      <div
                        className={`segmented-sliding-glider ${calcType === "RD" ? "glider-us" : "glider-in"}`}
                        aria-hidden="true"
                      />
                      <button
                        type="button"
                        className={`add-market-segmented-btn ${calcType === "FD" ? "active" : ""}`}
                        style={{ padding: "0 12px" }}
                        onClick={() => {
                          setCalcType("FD");
                          if (calcAmount === "5000") setCalcAmount("100000");
                    }}
                  >
                    FD (Lump Sum)
                  </button>
                  <button
                    type="button"
                    className={`add-market-segmented-btn ${calcType === "RD" ? "active" : ""}`}
                    style={{ padding: "0 12px" }}
                    onClick={() => {
                      setCalcType("RD");
                      if (calcAmount === "100000") setCalcAmount("5000");
                    }}
                  >
                    RD (Monthly)
                  </button>
                    </div>
                  )}
                  <button
                    type="button"
                    className="ed-hero-refresh"
                    onClick={() => setIsCalcOpen((v) => !v)}
                  >
                    {isCalcOpen ? "Hide" : "Open Calculator"}
                  </button>
                </div>
              </div>

              {isCalcOpen && (
                <>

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
                        {b.name}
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
                    <option value="quarterly">Compounding: Quarterly</option>
                    <option value="monthly">Compounding: Monthly</option>
                    <option value="yearly">Compounding: Yearly</option>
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
                  <strong className="fdrd-out-val">{formatNiceDate(calcResult.maturityDate)}</strong>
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
              </>
              )}
            </div>
          </div>

          {/* 2. YOUR FD & RD HOLDINGS */}
          {displayedDeposits.length > 0 && totalFdRdAccrued > 0 && (
            <div className="ed-alloc-band" aria-label="Allocation by deposit">
              {displayedDeposits.map((d, idx) => {
                if (d.calc.accruedValue <= 0) return null;
                const color = colorById.get(d.asset.id) || `hsl(${(215 + idx * 37) % 360} 52% 52%)`;
                return (
                  <i
                    key={d.asset.id}
                    className={highlightedId === d.asset.id ? "lit" : ""}
                    title={`${d.asset.name}: ${((d.calc.accruedValue / totalFdRdAccrued) * 100).toFixed(1)}%`}
                    style={{ flex: d.calc.accruedValue, background: color }}
                    onMouseEnter={() => setHighlightedId(d.asset.id)}
                    onMouseLeave={() => setHighlightedId(null)}
                  />
                );
              })}
            </div>
          )}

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

          {isLoading ? (
            <div className="ios-loading-container">
              <div className="ios-loading-card">
                <div className="ios-spinner" role="status" aria-label="Loading">
                  <div /><div /><div /><div /><div /><div />
                  <div /><div /><div /><div /><div /><div />
                </div>
                <span className="ios-loading-title">Loading Deposits</span>
                <span className="ios-loading-subtitle">Checking database…</span>
              </div>
              <div className="ios-skeleton-wrap">
                <div className="ios-skeleton-row" style={{ width: "100%" }} />
                <div className="ios-skeleton-row" style={{ width: "95%" }} />
                <div className="ios-skeleton-row" style={{ width: "98%" }} />
              </div>
            </div>
          ) : displayedDeposits.length === 0 ? (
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
            <div className="fdrd-sections-stack">
              {filterTab !== "rd" &&
                fdList.length > 0 &&
                renderDepositSection(
                  "Fixed Deposits (FD)",
                  <Building2 size={16} />,
                  fdList,
                  "Principal"
                )}

              {filterTab !== "fd" &&
                rdList.length > 0 &&
                renderDepositSection(
                  "Recurring Deposits (RD)",
                  <Clock size={16} />,
                  rdList,
                  "Deposited"
                )}
            </div>
          )}
        </section>
      </div>

      <PortfolioModals />
      <Footer />
    </main>
  );
}
