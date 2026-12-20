"use client";

import React, { useState, useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import {
  X,
  Sparkles,
  Database,
  Clock,
  Repeat,
  CalendarClock,
  CheckCircle2,
  AlertTriangle,
  Search,
  Building2,
  TrendingUp,
  TrendingDown,
  Check,
  Plus,
} from "lucide-react";
import { AssetCategory, AssetPosition, EditAssetForm } from "@/types/portfolio";
import { usePortfolio } from "@/context/PortfolioContext";
import { useAnimatedModal } from "@/hooks/useAnimatedModal";
import { MarketTimingBadge } from "@/components/MarketBadge";
import { getNextSipDate, formatLocalDate } from "@/utils/sip";
import {
  TOP_BANKS,
  TENURE_PRESETS,
  DepositType,
  CompoundingFrequency,
  getBankInterestRate,
  calculateFdRdReturns,
  encodeFdRdMeta,
  parseFdRdMeta,
  findBankByName,
} from "@/lib/fd-rd-banks";
import { AssetDetailModal } from "@/components/AssetDetailModal";
import { getQuickBrokerOptions } from "@/utils/brokers";
import { BrokerLogoAvatar, getStockTicker } from "@/components/Logos";
import { SearchResultItem } from "@/app/api/search-assets/route";

function IosMiniSpinner() {
  return (
    <span className="ios-spinner ios-spinner-sm" aria-hidden="true">
      <div /><div /><div /><div /><div /><div />
      <div /><div /><div /><div /><div /><div />
    </span>
  );
}

function calculateHoldings(investedAmount: string, buyPrice: string): number {
  const invested = Number(investedAmount);
  const price = Number(buyPrice);
  return Number.isFinite(invested) && invested > 0 && Number.isFinite(price) && price > 0
    ? invested / price
    : 0;
}

export function AddAssetModal() {
  const pathname = usePathname();
  const isStocksPage = pathname === "/stocks";
  const isMfPage = pathname === "/mutual-funds";

  const {
    modal,
    setModal,
    defaultCategory,
    addAsset,
    prefillAsset,
    setPrefillAsset,
  } = usePortfolio();
  const { shouldRender: shouldRenderAdd, isClosing: isClosingAdd } = useAnimatedModal(modal, modal);

  // 1. Ask User First: "stock" | "mf" | "fdrd" (initialized from defaultCategory)
  const [assetType, setAssetType] = useState<"stock" | "mf" | "fdrd">(() => {
    if (defaultCategory === "FD / RD") return "fdrd";
    return defaultCategory === "Mutual Funds" ? "mf" : "stock";
  });

  // FD / RD modal state
  const [fdDepositType, setFdDepositType] = useState<DepositType>("FD");
  const [fdBank, setFdBank] = useState<string>(TOP_BANKS[1].name);
  const [fdTenureMonths, setFdTenureMonths] = useState<number>(12);
  const [fdRate, setFdRate] = useState<string>("");
  const [fdSenior, setFdSenior] = useState<boolean>(false);
  const [fdCompounding, setFdCompounding] = useState<CompoundingFrequency>("quarterly");
  const [fdStartDate, setFdStartDate] = useState<string>("");
  const [fdAmount, setFdAmount] = useState<string>("");
  const [fdCustomMaturity, setFdCustomMaturity] = useState<string>("");

  const [name, setName] = useState("");
  const [category, setCategory] = useState<AssetCategory>(() => {
    return defaultCategory === "Mutual Funds"
      ? "Mutual Funds"
      : (defaultCategory === "US Stocks" ? "US Stocks" : "Indian Equities");
  });
  const [quantity, setQuantity] = useState("");
  const [investedAmount, setInvestedAmount] = useState("");
  const [buyPrice, setBuyPrice] = useState("");
  const [currentPrice, setCurrentPrice] = useState("");
  const [currentValue, setCurrentValue] = useState("");
  const [currency, setCurrency] = useState<"INR" | "USD">(
    defaultCategory === "US Stocks" ? "USD" : "INR"
  );
  const [isFetchingPrice, setIsFetchingPrice] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditCustomBroker, setIsEditCustomBroker] = useState(false);
  const [isSip, setIsSip] = useState(defaultCategory === "Mutual Funds" || isMfPage);
  const [sipAmount, setSipAmount] = useState("");
  const [sipDay, setSipDay] = useState("");
  const [sipStartDate, setSipStartDate] = useState("");
  const [initialInstallmentDone, setInitialInstallmentDone] = useState(true);
  const [brokerApp, setBrokerApp] = useState("");
  const [isCustomBroker, setIsCustomBroker] = useState(false);
  const [isStockSelected, setIsStockSelected] = useState(false);
  const [selectedSymbol, setSelectedSymbol] = useState("");
  const [tradeDate, setTradeDate] = useState("");

  // Search / Relatable words state
  const [suggestions, setSuggestions] = useState<SearchResultItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(-1);
  const searchContainerRef = useRef<HTMLDivElement>(null);
  const searchDebounceRef = useRef<number | null>(null);

  const autoPriceRequestRef = useRef(0);
  const skipNextAutoPriceLookupRef = useRef(false);
  const investedEditedRef = useRef(false);
  const buyPriceEditedRef = useRef(false);

  useEffect(() => {
    if (modal) {
      const todayStr = formatLocalDate();
      setSipStartDate(todayStr);
      setSipDay(String(new Date().getDate()));
      setIsSubmitting(false);
      setShowSuggestions(false);
      setSuggestions([]);
      setHighlightIndex(-1);

      if (prefillAsset) {
        setIsStockSelected(true);
        setName(prefillAsset.name);
        setCategory(prefillAsset.category);
        const at: "stock" | "mf" = prefillAsset.category === "Mutual Funds" ? "mf" : "stock";
        setAssetType(at);
        setBuyPrice(prefillAsset.price ? String(prefillAsset.price) : "");
        setCurrentPrice(prefillAsset.price ? String(prefillAsset.price) : "");
        setCurrency(prefillAsset.currency);
        setQuantity("");
        setInvestedAmount("");
        setCurrentValue("");
        setIsSip(prefillAsset.category === "Mutual Funds");
        if (prefillAsset.brokerApp) {
          setBrokerApp(prefillAsset.brokerApp);
          setIsCustomBroker(!getQuickBrokerOptions(prefillAsset.category).includes(prefillAsset.brokerApp));
        } else {
          setBrokerApp("");
          setIsCustomBroker(false);
        }
        setSelectedSymbol(prefillAsset.name);
      } else {
        const at: "stock" | "mf" | "fdrd" =
          defaultCategory === "FD / RD"
            ? "fdrd"
            : defaultCategory === "Mutual Funds"
            ? "mf"
            : "stock";
        const cat: AssetCategory =
          defaultCategory === "FD / RD"
            ? "FD / RD"
            : defaultCategory === "Mutual Funds"
            ? "Mutual Funds"
            : defaultCategory === "US Stocks"
            ? "US Stocks"
            : "Indian Equities";

        setAssetType(at);
        setCategory(cat);
        setCurrency(cat === "US Stocks" ? "USD" : "INR");
        setIsSip(cat === "Mutual Funds");
        setBrokerApp("");
        setIsCustomBroker(false);
        setSelectedSymbol("");
      }
      setTradeDate("");
      setFdStartDate((prev) => prev || formatLocalDate());
      investedEditedRef.current = false;
      buyPriceEditedRef.current = Boolean(prefillAsset?.price);
    } else {
      setIsStockSelected(false);
      setSelectedSymbol("");
      setTradeDate("");
      setFdStartDate((prev) => prev || formatLocalDate());
      investedEditedRef.current = false;
      buyPriceEditedRef.current = false;
      setName("");
      setQuantity("");
      setInvestedAmount("");
      setBuyPrice("");
      setCurrentPrice("");
      setCurrentValue("");
      setIsSip(false);
      setSipAmount("");
      setSipDay(String(new Date().getDate()));
      setSipStartDate("");
      setInitialInstallmentDone(true);
      setPrefillAsset(null);
      setIsSubmitting(false);
      setShowSuggestions(false);
      setSuggestions([]);
      setHighlightIndex(-1);
    }
  }, [modal, defaultCategory, prefillAsset, setPrefillAsset]);

  const handleSelectAssetType = (type: "stock" | "mf" | "fdrd") => {
    setIsStockSelected(false);
    setSelectedSymbol("");
    setTradeDate("");
    investedEditedRef.current = false;
    buyPriceEditedRef.current = false;
    setAssetType(type);
    setName("");
    setQuantity("");
    setInvestedAmount("");
    setBuyPrice("");
    setCurrentPrice("");
    setCurrentValue("");
    setShowSuggestions(false);
    setSuggestions([]);
    setHighlightIndex(-1);

    if (type === "stock") {
      setCategory("Indian Equities");
      setCurrency("INR");
      setIsSip(false);
      setBrokerApp("");
      setIsCustomBroker(false);
    } else if (type === "fdrd") {
      setCategory("FD / RD");
      setCurrency("INR");
      setIsSip(false);
      setBrokerApp(fdBank);
      setIsCustomBroker(false);
    } else {
      setCategory("Mutual Funds");
      setCurrency("INR");
      setIsSip(true);
      setBrokerApp("");
      setIsCustomBroker(false);
    }
  };

  // Live relatable words lookup whenever name or selected market changes
  useEffect(() => {
    if (searchDebounceRef.current) {
      window.clearTimeout(searchDebounceRef.current);
    }

    if (isStockSelected) return;

    const query = name.trim();
    if (query.length < 1) {
      setSuggestions([]);
      setShowSuggestions(false);
      setHighlightIndex(-1);
      return;
    }

    searchDebounceRef.current = window.setTimeout(async () => {
      setIsSearching(true);
      try {
        const categoryParam =
          assetType === "stock" && (category === "Indian Equities" || category === "US Stocks")
            ? `&category=${encodeURIComponent(category)}`
            : "";
        const res = await fetch(
          `/api/search-assets?q=${encodeURIComponent(query)}&type=${assetType}${categoryParam}`
        );
        const data = await res.json().catch(() => ({}));
        if (data.success && Array.isArray(data.results) && data.results.length > 0) {
          setSuggestions(data.results);
          setShowSuggestions(true);
          setHighlightIndex(-1);
        } else {
          setSuggestions([]);
          setShowSuggestions(false);
        }
      } catch {
        setSuggestions([]);
      } finally {
        setIsSearching(false);
      }
    }, 150);

    return () => {
      if (searchDebounceRef.current) {
        window.clearTimeout(searchDebounceRef.current);
      }
    };
  }, [name, assetType, category, isStockSelected]);

  // Click outside search container to close dropdown
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSelectSuggestion = (item: SearchResultItem) => {
    skipNextAutoPriceLookupRef.current = true;
    setIsStockSelected(true);
    setName(item.name);
    setShowSuggestions(false);
    setSuggestions([]);
    setHighlightIndex(-1);

    if (item.category) {
      setCategory(item.category);
      if (item.category === "Mutual Funds") {
        setAssetType("mf");
        setIsSip(true);
      } else {
        setAssetType("stock");
        setIsSip(false);
      }
    }
    if (item.currency) {
      setCurrency(item.currency);
    }
    // Clear old values and fetch exact live CMP from exchange/AMFI (never overwrite user-entered invested price)
    const lookupKey = item.symbol || item.ticker || item.name;
    const nextCat = item.category || category;
    setSelectedSymbol(lookupKey);
    setBuyPrice("");
    setInvestedAmount("");
    setCurrentPrice("");
    investedEditedRef.current = false;
    buyPriceEditedRef.current = false;
    if (!quantity) setQuantity("1");
    setIsFetchingPrice(true);

    void handleFetchLivePriceRef.current(lookupKey, nextCat);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showSuggestions || suggestions.length === 0) return;

    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlightIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlightIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter") {
      if (highlightIndex >= 0 && highlightIndex < suggestions.length) {
        e.preventDefault();
        handleSelectSuggestion(suggestions[highlightIndex]);
      }
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  const computedAddHoldings = calculateHoldings(investedAmount, buyPrice);

  async function handleFetchLivePrice(
    stockQuery: string,
    cat: AssetCategory,
    autoRequestId?: number
  ) {
    if (!stockQuery.trim()) return;
    setIsFetchingPrice(true);
    try {
      const res = await fetch(
        `/api/stock-price?query=${encodeURIComponent(
          stockQuery.trim()
        )}&category=${encodeURIComponent(cat)}`
      );
      const data = await res.json();
      if (
        autoRequestId !== undefined &&
        autoRequestId !== autoPriceRequestRef.current
      )
        return;
      if (data.success && data.price) {
        setCurrentPrice(String(data.price));
        if (!buyPrice && !buyPriceEditedRef.current) {
          setBuyPrice(String(data.price));
        }

        if (Number(investedAmount) > 0) {
          const bp = Number(buyPrice) > 0 ? Number(buyPrice) : data.price;
          const rawQ = Number(investedAmount) / bp;
          const cleanQ = Math.abs(rawQ - Math.round(rawQ)) < 1e-8 ? Math.round(rawQ) : parseFloat(rawQ.toFixed(8));
          setQuantity(String(cleanQ));
          setCurrentValue((cleanQ * data.price).toFixed(2));
        } else {
          const qNum = Number(quantity) > 0 ? Number(quantity) : 1;
          setQuantity(String(qNum));
          setCurrentValue((qNum * data.price).toFixed(2));
          if (!investedAmount) {
            setInvestedAmount((qNum * data.price).toFixed(2));
          }
        }

        if (data.currency) setCurrency(data.currency as "INR" | "USD");
        // Only overwrite name when explicitly triggered by a selection, not auto-typing
        if (data.name && isStockSelected && name.trim().length <= 4) {
          skipNextAutoPriceLookupRef.current = true;
          setName(data.name);
        }
      }
    } catch (err) {
      console.error("Live price lookup error:", err);
    } finally {
      if (
        autoRequestId !== undefined ||
        autoRequestId === autoPriceRequestRef.current
      ) {
        setIsFetchingPrice(false);
      }
    }
  }

  const handleFetchLivePriceRef = useRef(handleFetchLivePrice);
  handleFetchLivePriceRef.current = handleFetchLivePrice;

  useEffect(() => {
    const requestId = ++autoPriceRequestRef.current;
    const query = name.trim();

    if (skipNextAutoPriceLookupRef.current) {
      skipNextAutoPriceLookupRef.current = false;
      return;
    }

    // Only auto-fetch price when user has explicitly selected a stock from the dropdown
    // While still typing, only show suggestions — never auto-fill price or name
    if (!isStockSelected) {
      const resetTimeoutId = window.setTimeout(() => {
        if (autoPriceRequestRef.current === requestId) setIsFetchingPrice(false);
      }, 0);
      return () => window.clearTimeout(resetTimeoutId);
    }

    if (!modal || query.length < 3) {
      const resetTimeoutId = window.setTimeout(() => {
        if (autoPriceRequestRef.current === requestId) setIsFetchingPrice(false);
      }, 0);
      return () => window.clearTimeout(resetTimeoutId);
    }

    const timeoutId = window.setTimeout(() => {
      void handleFetchLivePriceRef.current(query, category, requestId);
    }, 700);

    return () => window.clearTimeout(timeoutId);
  }, [modal, name, category, isStockSelected]);

  if (!shouldRenderAdd) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (isSubmitting) return;

    const trimmedName = name.trim();
    if (assetType === "fdrd") {
      const amt = Number(fdAmount);
      if (!amt || amt <= 0) {
        setIsSubmitting(false);
        return;
      }
      const autoRate = getBankInterestRate(fdBank, fdDepositType, fdTenureMonths, fdSenior);
      const rate = fdRate.trim() !== "" && Number(fdRate) > 0 ? Number(fdRate) : autoRate;
      const parsedCustomMat = fdCustomMaturity.trim() !== "" && Number(fdCustomMaturity) > 0 ? Number(fdCustomMaturity) : undefined;
      const calc = calculateFdRdReturns({
        depositType: fdDepositType,
        amount: amt,
        annualRatePct: rate,
        tenureMonths: fdTenureMonths,
        startDate: fdStartDate,
        compounding: fdCompounding,
        customMaturity: parsedCustomMat,
      });
      const bankObj = findBankByName(fdBank);
      const shortBank = bankObj?.shortName || fdBank;
      const depositName =
        trimmedName || `${shortBank} ${fdDepositType === "FD" ? "Fixed Deposit" : "Recurring Deposit"}`;

      setIsSubmitting(true);
      setModal(false);
      try {
        await addAsset({
          name: depositName,
          category: "FD / RD",
          quantity: 1,
          investedAmount: calc.depositedSoFar,
          buyPrice: calc.depositedSoFar,
          currentPrice: calc.accruedValue,
          currency: "INR",
          tradeDate: fdStartDate,
          brokerApp: fdBank,
          isSip: fdDepositType === "RD",
          sipAmount: fdDepositType === "RD" ? amt : undefined,
          sipDay: fdTenureMonths,
          sipStartDate: fdStartDate,
          sipInstallments: calc.elapsedMonths,
          sipStatus: encodeFdRdMeta({
            depositType: fdDepositType,
            rate,
            tenureMonths: fdTenureMonths,
            isSenior: fdSenior,
            compounding: fdCompounding,
            customMaturity: parsedCustomMat,
          }),
        });
      } catch (err) {
        console.error("Add FD/RD error:", err);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!trimmedName) return;

    // Immediately close modal so user cannot keep clicking and trigger duplicate DB rows
    setIsSubmitting(true);
    setModal(false);

    if (isSip) {
      const amount = Number(sipAmount) || Number(investedAmount);
      if (!amount || amount <= 0) {
        setIsSubmitting(false);
        return;
      }
      const cp = Number(currentPrice) || Number(buyPrice);
      if (!cp || cp <= 0) {
        setIsSubmitting(false);
        return;
      }
      const bp = cp;
      const q = initialInstallmentDone ? amount / cp : 0;
      const installments = initialInstallmentDone ? 1 : 0;
      const lastDate = initialInstallmentDone
        ? sipStartDate || formatLocalDate()
        : undefined;

      const finalSipInvested = initialInstallmentDone ? amount : 0;
      try {
        await addAsset({
          name: trimmedName,
          category,
          quantity: q,
          investedAmount: finalSipInvested,
          buyPrice: bp,
          currentPrice: cp,
          currency,
          isSip: true,
          sipAmount: amount,
          sipDay: Number(sipDay) || new Date().getDate(),
          sipStartDate: sipStartDate || formatLocalDate(),
          sipInstallments: installments,
          lastSipDate: lastDate,
          sipStatus: "active",
          brokerApp: brokerApp.trim() || undefined,
        });
      } catch (err) {
        console.error("Add SIP asset error:", err);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    const userQ = Number(quantity);
    const inv = Number(investedAmount);
    let bp = Number(buyPrice) > 0
      ? Number(buyPrice)
      : (inv > 0 && userQ > 0 ? inv / userQ : Number(currentPrice));
    if (!bp || bp <= 0) {
      if (inv > 0 && userQ > 0) {
        bp = inv / userQ;
      } else {
        setIsSubmitting(false);
        return;
      }
    }

    let q = 1;
    if (userQ > 0) {
      q = userQ;
    } else if (inv > 0 && bp > 0) {
      q = inv / bp;
    }

    // Clean floating-point division noise (e.g. 3.0000000000000004 -> 3)
    if (Math.abs(q - Math.round(q)) < 0.00001) {
      q = Math.round(q);
    }

    const userCp = Number(currentPrice);
    const cp = userCp > 0 ? userCp : bp;
    const finalInvested = inv > 0 ? inv : (q * bp);
    if (inv > 0 && q > 0 && investedEditedRef.current) {
      bp = inv / q;
    }

    try {
      await addAsset({
        name: trimmedName,
        category,
        quantity: q,
        investedAmount: finalInvested,
        buyPrice: bp,
        currentPrice: cp,
        currency,
        isSip: false,
        brokerApp: brokerApp.trim() || undefined,
        tradeDate: tradeDate.trim() || undefined,
      });
    } catch (err) {
      console.error("Add asset error:", err);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div
      className={`modal-overlay${isClosingAdd ? " closing" : ""}`}
      onClick={() => setModal(false)}
    >
      <form
        className="investment-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-heading">
          <div>
            <h2>
              {assetType === "fdrd"
                ? "Add Fixed / Recurring Deposit"
                : assetType === "mf"
                ? "Add Mutual Fund"
                : "Add Stock / Equity"}
            </h2>
            <p>
              {assetType === "fdrd"
                ? "Select a top Indian bank, tenure, and deposit amount to auto-calculate compound interest."
                : assetType === "mf"
                ? "Search AMFI schemes by fund house or keyword, and record your SIP or lumpsum investment."
                : "Search Indian (NSE/BSE) or US tickers, auto-fill live price, and record your position."}
            </p>
          </div>
          <button
            type="button"
            className="icon-button modal-close-btn"
            onClick={() => setModal(false)}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {assetType === "fdrd" ? (
          <>
            <div className="add-stock-market-segmented">
              <div
                className={`segmented-sliding-glider ${fdDepositType === "RD" ? "glider-us" : "glider-in"}`}
                aria-hidden="true"
              />
              <button
                type="button"
                className={`add-market-segmented-btn ${fdDepositType === "FD" ? "active" : ""}`}
                onClick={() => setFdDepositType("FD")}
              >
                <span className="market-name">Fixed Deposit (FD)</span>
                <span className="market-curr-tag">Lump Sum</span>
              </button>
              <button
                type="button"
                className={`add-market-segmented-btn ${fdDepositType === "RD" ? "active" : ""}`}
                onClick={() => setFdDepositType("RD")}
              >
                <span className="market-name">Recurring Deposit (RD)</span>
                <span className="market-curr-tag">Monthly</span>
              </button>
            </div>

            <div className="form-row">
              <label>
                Bank / Institution
                <select
                  value={fdBank}
                  onChange={(e) => {
                    setFdBank(e.target.value);
                    setFdRate("");
                    const bank = findBankByName(e.target.value);
                    if (bank) setFdCompounding(bank.defaultCompounding);
                  }}
                >
                  {TOP_BANKS.map((b) => (
                    <option key={b.id} value={b.name}>
                      {b.name}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                Deposit Label (Optional)
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={`e.g. ${findBankByName(fdBank)?.shortName || "Bank"} ${fdDepositType}`}
                />
              </label>
            </div>

            <div className="form-row-3">
              <label>
                <span>{fdDepositType === "FD" ? "Principal Amount" : "Monthly Installment"}</span>
                <div className="input-affix-wrap">
                  <span className="input-prefix-badge">₹</span>
                  <input
                    required
                    type="number"
                    min="100"
                    step="any"
                    value={fdAmount}
                    onChange={(e) => setFdAmount(e.target.value)}
                    placeholder={fdDepositType === "FD" ? "100000" : "5000"}
                    className="input-with-prefix"
                    style={{ paddingLeft: "30px" }}
                  />
                </div>
              </label>

              <label>
                <span>Interest Rate</span>
                <div className="input-affix-wrap">
                  <input
                    type="number"
                    min="0.1"
                    max="20"
                    step="0.05"
                    value={
                      fdRate !== ""
                        ? fdRate
                        : String(getBankInterestRate(fdBank, fdDepositType, fdTenureMonths, fdSenior))
                    }
                    onChange={(e) => setFdRate(e.target.value)}
                    className="input-with-suffix"
                    style={{ paddingRight: "48px" }}
                  />
                  <span className="input-suffix-badge">% p.a.</span>
                </div>
              </label>

              <label>
                <span>Start Date</span>
                <input
                  type="date"
                  value={fdStartDate}
                  onChange={(e) => setFdStartDate(e.target.value)}
                />
              </label>
            </div>

            <div className="fdrd-controls-row" style={{ marginTop: "-4px" }}>
              <div className="fdrd-tenure-pills">
                {TENURE_PRESETS.map((p) => (
                  <button
                    key={p.months}
                    type="button"
                    className={`apple-filter-pill ${fdTenureMonths === p.months ? "active" : ""}`}
                    onClick={() => setFdTenureMonths(p.months)}
                  >
                    {p.label}
                  </button>
                ))}
              </div>
              <div className="fdrd-options-right">
                <button
                  type="button"
                  className={`apple-filter-pill ${fdSenior ? "active" : ""}`}
                  onClick={() => setFdSenior((v) => !v)}
                >
                  Senior (+0.5%)
                </button>
                <select
                  className="fdrd-comp-select"
                  value={fdCompounding}
                  onChange={(e) => setFdCompounding(e.target.value as CompoundingFrequency)}
                  aria-label="Compounding frequency"
                >
                  <option value="quarterly">Compounding: Quarterly</option>
                  <option value="monthly">Compounding: Monthly</option>
                  <option value="yearly">Compounding: Yearly</option>
                </select>
              </div>
            </div>

            {(() => {
              const rate =
                fdRate.trim() !== "" && Number(fdRate) > 0
                  ? Number(fdRate)
                  : getBankInterestRate(fdBank, fdDepositType, fdTenureMonths, fdSenior);
              const parsedCustomMat =
                fdCustomMaturity.trim() !== "" && Number(fdCustomMaturity) > 0
                  ? Number(fdCustomMaturity)
                  : undefined;
              const preview = calculateFdRdReturns({
                depositType: fdDepositType,
                amount: Number(fdAmount) || 0,
                annualRatePct: rate,
                tenureMonths: fdTenureMonths,
                startDate: fdStartDate,
                compounding: fdCompounding,
                customMaturity: parsedCustomMat,
              });
              return (
                <>
                  <label style={{ marginTop: "-4px" }}>
                    <span>Bank Maturity Value (Optional — leave blank for auto)</span>
                    <div className="input-affix-wrap">
                      <span className="input-prefix-badge">₹</span>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        value={fdCustomMaturity}
                        onChange={(e) => setFdCustomMaturity(e.target.value)}
                        placeholder={`Auto: ${preview.maturityValue.toLocaleString("en-IN")}`}
                        className="input-with-prefix"
                        style={{ paddingLeft: "30px" }}
                      />
                    </div>
                  </label>
                <div className="modal-live-summary-card">
                  <div className="summary-metric-col">
                    <span className="summary-metric-label">Deposited</span>
                    <span className="summary-metric-val">₹{preview.depositedSoFar.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="summary-card-divider" />
                  <div className="summary-metric-col">
                    <span className="summary-metric-label">Maturity ({preview.maturityDate})</span>
                    <span className="summary-metric-val">₹{preview.maturityValue.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="summary-card-divider" />
                  <div className="summary-metric-col">
                    <span className="summary-metric-label">Est. Interest</span>
                    <span className="summary-metric-val positive">
                      +₹{preview.maturityInterest.toLocaleString("en-IN")} ({preview.effectiveYieldPct}%)
                    </span>
                  </div>
                </div>
                </>
              );
            })()}
          </>
        ) : (
        <>
        {/* Sub-toggle for Stocks: India vs US */}
        {assetType === "stock" && (
          <div className="add-stock-market-segmented">
            <div
              className={`segmented-sliding-glider ${category === "US Stocks" ? "glider-us" : "glider-in"}`}
              aria-hidden="true"
            />
            <button
              type="button"
              className={`add-market-segmented-btn ${category === "Indian Equities" ? "active" : ""}`}
              onClick={() => {
                setCategory("Indian Equities");
                setCurrency("INR");
              }}
            >
              <span className="market-flag">🇮🇳</span>
              <span className="market-name">India (NSE / BSE)</span>
              <span className="market-curr-tag">₹ INR</span>
            </button>
            <button
              type="button"
              className={`add-market-segmented-btn ${category === "US Stocks" ? "active" : ""}`}
              onClick={() => {
                setCategory("US Stocks");
                setCurrency("USD");
              }}
            >
              <span className="market-flag">🇺🇸</span>
              <span className="market-name">US (NASDAQ / NYSE)</span>
              <span className="market-curr-tag">$ USD</span>
            </button>
          </div>
        )}

        {/* 2. Asset / Fund Name with Relatable Words Search Dropdown OR Selected Asset Card */}
        <div ref={searchContainerRef} className="asset-search-container">
          {!isStockSelected ? (
            <div className="modal-search-field-wrap">
              <div className="modal-search-label-row">
                <span className="field-label-text">
                  {assetType === "stock"
                    ? "Stock / Company Name"
                    : "Mutual Fund Scheme"}
                </span>
                <span className="fetch-price-status">
                  <Sparkles size={11} />
                  {isFetchingPrice
                    ? "Fetching live price…"
                    : isSearching
                      ? "Finding relatable matches…"
                      : "Auto-fills price @ CMP"}
                </span>
              </div>

              <div className="modal-search-input-box">
                <Search size={16} className="modal-search-input-icon" />
                <input
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  onFocus={() => {
                    if (suggestions.length > 0) setShowSuggestions(true);
                  }}
                  onKeyDown={handleSearchKeyDown}
                  placeholder={
                    assetType === "stock"
                      ? (category === "US Stocks" ? "e.g. Apple, Microsoft, NVDA, Tesla..." : "e.g. Tata Motors, ICICI Bank, Apple, Reliance...")
                      : "e.g. Parag Parikh, Quant Small Cap, Mirae Asset..."
                  }
                  autoComplete="off"
                  className="modal-search-inner-input"
                  style={{ paddingLeft: "44px" }}
                />
                {isSearching && (
                  <span className="search-spinner-pos">
                    <IosMiniSpinner />
                  </span>
                )}
              </div>
            </div>
          ) : (
            /* Selected Asset Card */
            <div className="selected-asset-card">
              <div className="selected-asset-left">
                <div className="selected-asset-avatar">
                  {assetType === "mf" ? "🏦" : category === "US Stocks" ? "🇺🇸" : "🇮🇳"}
                </div>
                <div className="selected-asset-info">
                  <div className="selected-asset-name-row">
                    <strong className="selected-asset-name">{name}</strong>
                    <span className="selected-asset-ticker-tag">
                      {selectedSymbol ? selectedSymbol.toUpperCase() : category}
                    </span>
                  </div>
                  <div className="selected-asset-meta">
                    <span className="live-cmp-pill">
                      <span className="live-pulse-dot" />
                      Live CMP: {currency === "USD" ? "$" : "₹"}{currentPrice || buyPrice || "Updating…"}
                    </span>
                    <span className="meta-sep">•</span>
                    <span className="selected-market-name">{category}</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                className="change-asset-btn"
                onClick={() => {
                  setIsStockSelected(false);
                  setName("");
                  setBuyPrice("");
                  setCurrentPrice("");
                  setCurrentValue("");
                  setSelectedSymbol("");
                }}
              >
                Change
              </button>
            </div>
          )}

          {/* Relatable Words / Search Suggestions Dropdown */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="asset-search-dropdown">
              {suggestions.map((item, idx) => (
                <div
                  key={`${item.symbol}-${idx}`}
                  className={`asset-search-item ${highlightIndex === idx ? "highlighted" : ""}`}
                  onMouseDown={() => handleSelectSuggestion(item)}
                >
                  <div className="asset-search-item-left">
                    <span className="asset-search-item-badge">{item.ticker || item.symbol}</span>
                    <div className="asset-search-item-info">
                      <span className="asset-search-item-name">{item.name}</span>
                      <span className="asset-search-item-sub">{item.subtext}</span>
                    </div>
                  </div>
                  <span className="select-arrow-hint">Select ↵</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Generic Category/Currency Row ONLY shown when NOT on /stocks and NOT on /mutual-funds */}
        {!isStocksPage && !isMfPage && (
          <div className="form-row">
            <label>
              <span>Category</span>
              <select
                value={category}
                disabled={isStockSelected}
                onChange={(e) => {
                  const c = e.target.value as AssetCategory;
                  setCategory(c);
                  if (c === "US Stocks") setCurrency("USD");
                  else setCurrency("INR");
                  if (c === "Mutual Funds") {
                    setAssetType("mf");
                    setIsSip(true);
                  } else {
                    setAssetType("stock");
                    setIsSip(false);
                  }
                }
                }
              >
                <option value="Indian Equities">Indian Equities (NSE/BSE)</option>
                <option value="US Stocks">US Stocks (NASDAQ/NYSE)</option>
                <option value="Mutual Funds">Mutual Funds (AMFI)</option>
                <option value="Gold & Fixed Income">Gold & Fixed Income</option>
                <option value="Crypto">Crypto</option>
              </select>
            </label>

            <label>
              <span>Currency</span>
              <select
                value={currency}
                disabled={isStockSelected}
                onChange={(e) => setCurrency(e.target.value as "INR" | "USD")}
              >
                <option value="INR">INR — Indian Rupee (₹)</option>
                <option value="USD">USD — US Dollar ($)</option>
              </select>
            </label>
          </div>
        )}

        {/* Persistent Recurring SIP Toggle Strip - Always visible in both states! */}
        <div className="modal-stock-sip-strip">
          <button
            type="button"
            className={`modal-stock-sip-toggle ${isSip ? "active" : ""}`}
            onClick={() => setIsSip(!isSip)}
            role="switch"
            aria-checked={isSip}
            aria-label="Toggle Recurring SIP"
          >
            <div className="modal-stock-sip-left">
              <Repeat size={14} className="sip-repeat-icon" />
              <div className="modal-stock-sip-text">
                <span className="modal-stock-sip-label">
                  {assetType === "mf" ? "Recurring Monthly SIP" : "Recurring Stock SIP (Monthly)"}
                </span>
                <span className="modal-stock-sip-desc">
                  {isSip
                    ? (assetType === "mf"
                      ? "Auto-executes monthly on chosen date • Click to switch to Lump Sum"
                      : "Auto-accumulates shares monthly on chosen date • Click to switch to One-Time Buy")
                    : (assetType === "mf"
                      ? "Switch to automated recurring monthly SIP"
                      : "Invest a fixed amount every month instead of a lump sum")}
                </span>
              </div>
            </div>
            <span className={`ios-switch-mini ${isSip ? "active" : ""}`}>
              <span className="knob" />
            </span>
          </button>
        </div>

        {/* CONDITIONAL INTERFACE: SIP vs STANDARD POSITION */}
        {isSip ? (
          <>
            <div className="form-row">
              <label>
                <span>Monthly SIP Amount ({currency === "USD" ? "$" : "₹"})</span>
                <input
                  required
                  type="number"
                  min="1"
                  step="any"
                  value={sipAmount}
                  onChange={(e) => setSipAmount(e.target.value)}
                  placeholder="e.g. 5000"
                />
              </label>

              <label>
                <span>SIP Start Date</span>
                <input
                  required
                  type="date"
                  value={sipStartDate}
                  onChange={(e) => setSipStartDate(e.target.value)}
                />
              </label>
            </div>

            <div className="form-row">
              <label>
                <span>Debit Date of Month</span>
                <select
                  value={sipDay}
                  onChange={(e) => setSipDay(e.target.value)}
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28].map((d) => (
                    <option key={d} value={d}>
                      {d}{d === 1 ? "st" : d === 2 ? "nd" : d === 3 ? "rd" : "th"} of month {d === 5 ? "• Recommended" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span>
                  {assetType === "mf"
                    ? `Current NAV (${currency === "USD" ? "$" : "₹"})`
                    : `Current Price CMP (${currency === "USD" ? "$" : "₹"})`}
                </span>
                <input
                  type="number"
                  min="0.0001"
                  step="any"
                  value={currentPrice || buyPrice}
                  readOnly
                  disabled
                  placeholder={isFetchingPrice ? "Updating live price…" : (assetType === "mf" ? "e.g. 85.50" : "Live CMP")}
                />
              </label>
            </div>

            {/* Broker selection in SIP mode */}
            <div>
              <label>
                <span>Investing via App / Broker (Optional)</span>
                <select
                  value={isCustomBroker ? "__custom__" : (brokerApp || "")}
                  onChange={(e) => {
                    if (e.target.value === "__custom__") {
                      setIsCustomBroker(true);
                      setBrokerApp("");
                    } else {
                      setIsCustomBroker(false);
                      setBrokerApp(e.target.value);
                    }
                  }}
                >
                  <option value="">-- Select Broker (Optional) --</option>
                  {getQuickBrokerOptions(category).map((app) => (
                    <option key={app} value={app}>
                      {app}
                    </option>
                  ))}
                  <option value="__custom__">Other / Custom Broker…</option>
                </select>
              </label>
              {isCustomBroker && (
                <input
                  style={{ marginTop: "8px" }}
                  required
                  value={brokerApp}
                  onChange={(e) => setBrokerApp(e.target.value)}
                  placeholder="e.g. Zerodha, Groww, Upstox, SBI Securities"
                  autoFocus
                />
              )}
            </div>

            <div className="apple-sip-schedule-card">
              <div className="sip-schedule-header">
                <div className="sip-schedule-icon-squircle">
                  <CalendarClock size={18} strokeWidth={2.2} />
                </div>
                <div className="sip-schedule-info">
                  <div className="sip-schedule-title-row">
                    <span className="sip-schedule-title">Next Scheduled Installment</span>
                    <span className="sip-schedule-date-badge">
                      {getNextSipDate(Number(sipDay) || 5)}
                    </span>
                  </div>
                  <p className="sip-schedule-desc">
                    Auto-adds monthly installments on this date to track compound returns.
                  </p>
                </div>
              </div>

              <div
                className={`sip-first-installment-card ${initialInstallmentDone ? "active" : ""}`}
                onClick={() => setInitialInstallmentDone(!initialInstallmentDone)}
                role="checkbox"
                aria-checked={initialInstallmentDone}
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === " " || e.key === "Enter") {
                    e.preventDefault();
                    setInitialInstallmentDone(!initialInstallmentDone);
                  }
                }}
              >
                <div className="sip-installment-left">
                  <div className={`sip-custom-checkbox ${initialInstallmentDone ? "checked" : ""}`}>
                    {initialInstallmentDone && <Check size={12} strokeWidth={3} />}
                  </div>
                  <div className="sip-installment-text">
                    <div className="sip-installment-label-row">
                      <span className="sip-installment-label">Log 1st installment today</span>
                      <span className="sip-installment-amount-chip">
                        {currency === "USD" ? "$" : "₹"}{sipAmount || "0"}
                      </span>
                    </div>
                    <span className="sip-installment-hint">
                      {initialInstallmentDone
                        ? "Records initial investment immediately into your portfolio"
                        : "Waits until next scheduled debit date to record 1st payment"}
                    </span>
                  </div>
                </div>
                <span className={`ios-switch-mini ${initialInstallmentDone ? "active" : ""}`}>
                  <span className="knob" />
                </span>
              </div>
            </div>
          </>
        ) : (
          /* STANDARD / STOCKS INTERFACE */
          <>
            < div className="modal-responsive-inputs-grid">
              {/* Quantity */}
              <div className="modal-input-group">
                <label>
                  <span>Quantity (Shares)</span>
                  <div className="input-affix-wrap">
                    <input
                      required
                      type="number"
                      min="0.0001"
                      step="any"
                      value={quantity}
                      onChange={(e) => {
                        const q = e.target.value;
                        setQuantity(q);
                        const numQ = Number(q);
                        const priceToUse = Number(buyPrice) > 0 ? Number(buyPrice) : Number(currentPrice);
                        if (numQ > 0) {
                          if (priceToUse > 0) {
                            setInvestedAmount((numQ * priceToUse).toFixed(2));
                          }
                          if (Number(currentPrice) > 0) {
                            setCurrentValue((numQ * Number(currentPrice)).toFixed(2));
                          }
                        } else if (!q) {
                          setInvestedAmount("");
                          setCurrentValue("");
                        }
                      }}
                      placeholder="e.g. 10"
                      className="input-with-suffix"
                      style={{ paddingRight: "64px" }}
                    />
                    <span className="input-suffix-badge">Shares</span>
                  </div>
                </label>
              </div>

              {/* Buy Price */}
              <div className="modal-input-group">
                <label>
                  <div className="label-row-with-pill">
                    <span>Buy Price per Share</span>
                    {currentPrice ? (
                      <button
                        type="button"
                        className="quick-cmp-chip"
                        onClick={() => {
                          setBuyPrice(currentPrice);
                          buyPriceEditedRef.current = true;
                          const numCp = Number(currentPrice);
                          if (numCp > 0) {
                            if (Number(investedAmount) > 0) {
                              const rawQ = Number(investedAmount) / numCp;
                              const cleanQ = Math.abs(rawQ - Math.round(rawQ)) < 1e-8 ? Math.round(rawQ) : parseFloat(rawQ.toFixed(8));
                              setQuantity(String(cleanQ));
                              setCurrentValue((cleanQ * numCp).toFixed(2));
                            } else if (Number(quantity) > 0) {
                              setInvestedAmount((Number(quantity) * numCp).toFixed(2));
                              setCurrentValue((Number(quantity) * numCp).toFixed(2));
                            }
                          }
                        }}
                        title="Click to fill with live CMP"
                      >
                        ⚡ CMP {currency === "USD" ? "$" : "₹"}{currentPrice}
                      </button>
                    ) : null}
                  </div>
                  <div className="input-affix-wrap">
                    <span className="input-prefix-badge">{currency === "USD" ? "$" : "₹"}</span>
                    <input
                      required
                      type="number"
                      min="0.0001"
                      step="any"
                      value={buyPrice}
                      onChange={(e) => {
                        const price = e.target.value;
                        buyPriceEditedRef.current = price.trim().length > 0;
                        setBuyPrice(price);
                        const numBp = Number(price);
                        if (numBp > 0) {
                          if (Number(investedAmount) > 0) {
                            const rawQ = Number(investedAmount) / numBp;
                            const cleanQ = Math.abs(rawQ - Math.round(rawQ)) < 1e-8 ? Math.round(rawQ) : parseFloat(rawQ.toFixed(8));
                            setQuantity(String(cleanQ));
                            if (Number(currentPrice) > 0) {
                              setCurrentValue((cleanQ * Number(currentPrice)).toFixed(2));
                            }
                          } else if (Number(quantity) > 0) {
                            setInvestedAmount((Number(quantity) * numBp).toFixed(2));
                          }
                        }
                      }}
                      placeholder="e.g. 1165"
                      className="input-with-prefix"
                      style={{ paddingLeft: "32px" }}
                    />
                  </div>
                </label>
              </div>

              {/* Total Invested */}
              <div className="modal-input-group full-width-sm">
                <label>
                  <span>Total Amount Invested</span>
                  <div className="input-affix-wrap">
                    <span className="input-prefix-badge">{currency === "USD" ? "$" : "₹"}</span>
                    <input
                      type="number"
                      min="0.01"
                      step="any"
                      value={investedAmount}
                      onChange={(e) => {
                        const amount = e.target.value;
                        investedEditedRef.current = amount.trim().length > 0;
                        setInvestedAmount(amount);
                        const numInv = Number(amount);
                        const priceToUse = Number(buyPrice) > 0 ? Number(buyPrice) : Number(currentPrice);
                        if (numInv > 0 && priceToUse > 0) {
                          if (!buyPrice && Number(currentPrice) > 0) {
                            setBuyPrice(currentPrice);
                          }
                          const rawQ = numInv / priceToUse;
                          const cleanQ = Math.abs(rawQ - Math.round(rawQ)) < 1e-8 ? Math.round(rawQ) : parseFloat(rawQ.toFixed(8));
                          setQuantity(String(cleanQ));
                          if (Number(currentPrice) > 0) {
                            setCurrentValue((cleanQ * Number(currentPrice)).toFixed(2));
                          }
                        } else if (!amount) {
                          setQuantity("");
                          setCurrentValue("");
                        }
                      }}
                      placeholder={
                        Number(quantity) > 0 && Number(buyPrice) > 0
                          ? (Number(quantity) * Number(buyPrice)).toFixed(2)
                          : "0.00"
                      }
                      className="input-with-prefix"
                      style={{ paddingLeft: "32px" }}
                    />
                  </div>
                </label>
              </div>
            </div>

            {/* LIVE POSITION SUMMARY CARD (Replaces the 3 gray inputs!) */}
            <div className="modal-live-summary-card">
              <div className="summary-card-metric">
                <span className="summary-metric-label">Invested Capital</span>
                <strong className="summary-metric-val">
                  {currency === "USD" ? "$" : "₹"}
                  {investedAmount || (Number(quantity) * Number(buyPrice) > 0 ? (Number(quantity) * Number(buyPrice)).toFixed(2) : "0.00")}
                </strong>
              </div>
              <div className="summary-card-divider" />
              <div className="summary-card-metric">
                <span className="summary-metric-label">
                  Live Market Value
                  {isFetchingPrice && <IosMiniSpinner />}
                </span>
                <strong className="summary-metric-val">
                  {currency === "USD" ? "$" : "₹"}
                  {Number(quantity) > 0 && (Number(currentPrice) || Number(buyPrice)) > 0
                    ? (Number(quantity) * (Number(currentPrice) || Number(buyPrice))).toFixed(2)
                    : "0.00"}
                </strong>
              </div>
              <div className="summary-card-divider" />
              <div className="summary-card-metric">
                <span className="summary-metric-label">Est. Unrealized Return</span>
                {(() => {
                  const inv = Number(investedAmount) || (Number(quantity) * Number(buyPrice)) || 0;
                  const val = Number(quantity) * (Number(currentPrice) || Number(buyPrice)) || 0;
                  const diff = val - inv;
                  const pct = inv > 0 ? (diff / inv) * 100 : 0;
                  const isPos = diff >= 0;
                  return (
                    <strong className={`summary-metric-val ${isPos ? "positive" : "negative"}`}>
                      {isPos ? "+" : ""}{currency === "USD" ? "$" : "₹"}{diff.toFixed(2)}
                      <span className="summary-metric-pct"> ({isPos ? "+" : ""}{pct.toFixed(2)}%)</span>
                    </strong>
                  );
                })()}
              </div>
            </div>

            {/* SECONDARY ROW: App / Broker & Trade Date */}
            <div className="form-row modal-broker-date-row">
              <div>
                <label>
                  <span>Investing via App / Broker (Optional)</span>
                  <select
                    value={isCustomBroker ? "__custom__" : (brokerApp || "")}
                    onChange={(e) => {
                      if (e.target.value === "__custom__") {
                        setIsCustomBroker(true);
                        setBrokerApp("");
                      } else {
                        setIsCustomBroker(false);
                        setBrokerApp(e.target.value);
                      }
                    }}
                  >
                    <option value="">-- Select Broker (Optional) --</option>
                    {getQuickBrokerOptions(category).map((app) => (
                      <option key={app} value={app}>
                        {app}
                      </option>
                    ))}
                    <option value="__custom__">Other / Custom Broker…</option>
                  </select>
                </label>
                {isCustomBroker && (
                  <input
                    style={{ marginTop: "8px" }}
                    required
                    value={brokerApp}
                    onChange={(e) => setBrokerApp(e.target.value)}
                    placeholder="e.g. Zerodha, Groww, Upstox, SBI Securities"
                    autoFocus
                  />
                )}
              </div>

              <div>
                <label>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                    <span>Trade Date (Optional)</span>
                    {tradeDate && (
                      <button
                        type="button"
                        onClick={() => setTradeDate("")}
                        className="modal-clear-date-btn"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                  <input
                    type="date"
                    max={formatLocalDate()}
                    value={tradeDate}
                    onChange={(e) => setTradeDate(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </>
        )}

        </>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="modal-btn-cancel"
            onClick={() => setModal(false)}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button
            type="submit"
            className="modal-btn-save"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <IosMiniSpinner />
                <span>Saving…</span>
              </>
            ) : (
              <>
                <Plus size={15} strokeWidth={2.5} />
                <span>Save Asset</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div >
  );
}

export function EditAssetModal() {
  const { editingAsset, setEditingAsset, updateAsset } = usePortfolio();
  const { shouldRender, isClosing, displayValue } = useAnimatedModal(editingAsset);

  if (!shouldRender || !displayValue) return null;

  return (
    <EditAssetModalInner
      editingAsset={displayValue}
      setEditingAsset={setEditingAsset}
      updateAsset={updateAsset}
      isClosing={isClosing}
    />
  );
}

function EditAssetModalInner({
  editingAsset,
  setEditingAsset,
  updateAsset,
  isClosing,
}: {
  editingAsset: EditAssetForm;
  setEditingAsset: (v: EditAssetForm | null) => void;
  updateAsset: (asset: AssetPosition) => Promise<void>;
  isClosing: boolean;
}) {
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditCustomBroker, setIsEditCustomBroker] = useState(false);
  const [isFetchingEditLivePrice, setIsFetchingEditLivePrice] = useState(false);
  const editLiveRequestRef = useRef(0);
  const latestEditingRef = useRef(editingAsset);
  latestEditingRef.current = editingAsset;

  // Synchronize state when opening or changing holding to edit, and fetch latest real-time CMP
  useEffect(() => {
    if (editingAsset) {
      setIsSubmitting(false);
      const quicks = getQuickBrokerOptions(editingAsset.category);
      if (editingAsset.brokerApp && editingAsset.brokerApp.trim()) {
        const isQuick = quicks.includes(editingAsset.brokerApp.trim());
        setIsEditCustomBroker(!isQuick);
      } else {
        setIsEditCustomBroker(false);
      }

      const targetId = editingAsset.id;
      const symQuery =
        editingAsset.category === "Mutual Funds"
          ? editingAsset.name
          : getStockTicker(editingAsset.name, editingAsset.category) || editingAsset.name;
      if (symQuery && editingAsset.category !== "FD / RD") {
        const liveReqId = ++editLiveRequestRef.current;
        setIsFetchingEditLivePrice(true);
        fetch(
          `/api/stock-price?query=${encodeURIComponent(symQuery)}&category=${encodeURIComponent(
            editingAsset.category
          )}`
        )
          .then((r) => r.json())
          .then((data) => {
            if (liveReqId !== editLiveRequestRef.current) return;
            const latest = latestEditingRef.current;
            if (!latest || latest.id !== targetId) return;
            if (data?.success && data?.price > 0) {
              const decimals = latest.category === "Mutual Funds" ? 4 : 2;
              const freshCmp = Number(Number(data.price).toFixed(decimals));
              const qNum = Number(latest.quantity) || 0;
              setEditingAsset({
                ...latest,
                currentPrice: String(freshCmp),
                currentValue: qNum > 0 ? (qNum * freshCmp).toFixed(2) : latest.currentValue,
              });
            }
          })
          .catch(() => { })
          .finally(() => {
            if (liveReqId === editLiveRequestRef.current) {
              setIsFetchingEditLivePrice(false);
            }
          });
      } else {
        setIsFetchingEditLivePrice(false);
      }
    } else {
      ++editLiveRequestRef.current;
      setIsFetchingEditLivePrice(false);
    }
  }, [editingAsset?.id]);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editingAsset || isSubmitting) return;

    const trimmedName = editingAsset.name.trim();
    if (!trimmedName) return;

    // Immediately dismiss popup (0ms) to prevent double clicks / multiple db calls!
    setIsSubmitting(true);
    const draft = { ...editingAsset };
    setEditingAsset(null);

    try {
      if (draft.category === "FD / RD") {
        const meta = parseFdRdMeta(draft.sipStatus, draft.isSip);
        const amt =
          meta.depositType === "RD"
            ? Number(draft.sipAmount || draft.investedAmount || draft.buyPrice) || 0
            : Number(draft.investedAmount || draft.buyPrice) || 0;
        const startDate = draft.sipStartDate || draft.tradeDate || formatLocalDate();
        const calc = calculateFdRdReturns({
          depositType: meta.depositType,
          amount: amt,
          annualRatePct: meta.rate,
          tenureMonths: meta.tenureMonths,
          startDate,
          compounding: meta.compounding,
          customMaturity: meta.customMaturity,
        });

        const assetToUpdate: AssetPosition = {
          id: draft.id,
          name: trimmedName,
          category: "FD / RD",
          quantity: 1,
          investedAmount: calc.depositedSoFar,
          buyPrice: calc.depositedSoFar,
          currentPrice: calc.accruedValue,
          currency: "INR",
          date: formatLocalDate(),
          tradeDate: startDate,
          isSip: meta.depositType === "RD",
          sipAmount: meta.depositType === "RD" ? amt : undefined,
          sipDay: meta.tenureMonths,
          sipStartDate: startDate,
          sipInstallments: calc.elapsedMonths,
          sipStatus: encodeFdRdMeta(meta),
          brokerApp: draft.brokerApp?.trim() || undefined,
        };

        await updateAsset(assetToUpdate);
      } else if (draft.isSip) {
        const amount = Number(draft.sipAmount) || 0;
        const userInv = Number(draft.investedAmount);
        const finalSipInvested = Number.isFinite(userInv) && userInv > 0 ? userInv : amount;
        const cp = Number(draft.currentPrice) || Number(draft.buyPrice) || 1;
        const q = Number(draft.quantity) > 0 ? Number(draft.quantity) : (finalSipInvested > 0 && cp > 0 ? finalSipInvested / cp : 0);
        const bp = q > 0 && finalSipInvested > 0 ? (finalSipInvested / q) : cp;

        const assetToUpdate: AssetPosition = {
          id: draft.id,
          name: trimmedName,
          category: draft.category,
          quantity: q,
          investedAmount: finalSipInvested,
          buyPrice: bp,
          currentPrice: cp > 0 ? cp : bp,
          currency: draft.currency,
          date: formatLocalDate(),
          isSip: true,
          sipAmount: amount > 0 ? amount : undefined,
          sipDay: Number(draft.sipDay) || 5,
          sipStartDate: draft.sipStartDate,
          sipInstallments: draft.sipInstallments ? Number(draft.sipInstallments) : undefined,
          lastSipDate: draft.lastSipDate,
          sipStatus: draft.sipStatus || "active",
          brokerApp: draft.brokerApp?.trim() || undefined,
        };

        await updateAsset(assetToUpdate);
      } else {
        const userQuantity = Number(draft.quantity) || 0;
        const userInv = Number(draft.investedAmount) || 0;
        const userCp = Number(draft.currentPrice) || 0;

        let q = userQuantity;
        if (q <= 0 && userInv > 0 && userCp > 0) {
          q = userInv / userCp;
        }

        const finalInvested = userInv > 0 ? userInv : (q * userCp);
        const finalBp = q > 0 && finalInvested > 0 ? (finalInvested / q) : (userCp || 0);

        const assetToUpdate: AssetPosition = {
          id: draft.id,
          name: trimmedName,
          category: draft.category,
          quantity: q,
          investedAmount: finalInvested,
          buyPrice: finalBp,
          currentPrice: userCp > 0 ? userCp : finalBp,
          currency: draft.currency,
          date: formatLocalDate(),
          tradeDate: draft.tradeDate?.trim() || undefined,
          isSip: false,
          brokerApp: draft.brokerApp?.trim() || undefined,
        };

        await updateAsset(assetToUpdate);
      }
    } catch (err) {
      console.error("Update asset error:", err);
    } finally {
      setIsSubmitting(false);
    }
  }

  const computedEditHoldings = calculateHoldings(
    editingAsset.investedAmount,
    editingAsset.buyPrice
  );

  return (
    <div
      className={`modal-overlay${isClosing ? " closing" : ""}`}
      onClick={() => setEditingAsset(null)}
    >
      <form
        className="investment-modal"
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
      >
        <div className="modal-heading">
          <div>
            <h2>Edit investment</h2>
            <p>Update your holding units, cost basis, and broker app.</p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setEditingAsset(null)}
          >
            <X size={18} />
          </button>
        </div>

        {editingAsset.category === "FD / RD" ? (
          (() => {
            const meta = parseFdRdMeta(editingAsset.sipStatus, editingAsset.isSip);
            const bankName = editingAsset.brokerApp || TOP_BANKS[1].name;
            const startDate = editingAsset.sipStartDate || editingAsset.tradeDate || "";
            const amtStr =
              meta.depositType === "RD"
                ? editingAsset.sipAmount || editingAsset.investedAmount || ""
                : editingAsset.investedAmount || "";
            const updateMeta = (patch: Partial<typeof meta>, extra?: Partial<EditAssetForm>) => {
              const nextMeta = { ...meta, ...patch };
              setEditingAsset({
                ...editingAsset,
                isSip: nextMeta.depositType === "RD",
                sipDay: String(nextMeta.tenureMonths),
                sipStatus: encodeFdRdMeta(nextMeta),
                ...extra,
              });
            };
            const preview = calculateFdRdReturns({
              depositType: meta.depositType,
              amount: Number(amtStr) || 0,
              annualRatePct: meta.rate,
              tenureMonths: meta.tenureMonths,
              startDate,
              compounding: meta.compounding,
              customMaturity: meta.customMaturity,
            });

            return (
              <>
                <div className="add-stock-market-segmented">
                  <div
                    className={`segmented-sliding-glider ${meta.depositType === "RD" ? "glider-us" : "glider-in"}`}
                    aria-hidden="true"
                  />
                  <button
                    type="button"
                    className={`add-market-segmented-btn ${meta.depositType === "FD" ? "active" : ""}`}
                    onClick={() => updateMeta({ depositType: "FD" })}
                  >
                    <span className="market-name">Fixed Deposit (FD)</span>
                    <span className="market-curr-tag">Lump Sum</span>
                  </button>
                  <button
                    type="button"
                    className={`add-market-segmented-btn ${meta.depositType === "RD" ? "active" : ""}`}
                    onClick={() => updateMeta({ depositType: "RD" })}
                  >
                    <span className="market-name">Recurring Deposit (RD)</span>
                    <span className="market-curr-tag">Monthly</span>
                  </button>
                </div>

                <div className="form-row">
                  <label>
                    Bank / Institution
                    <select
                      value={bankName}
                      onChange={(e) => {
                        const nextBank = e.target.value;
                        const bankObj = findBankByName(nextBank);
                        const nextRate = getBankInterestRate(
                          nextBank,
                          meta.depositType,
                          meta.tenureMonths,
                          meta.isSenior
                        );
                        updateMeta(
                          {
                            rate: nextRate,
                            compounding: bankObj?.defaultCompounding || meta.compounding,
                          },
                          { brokerApp: nextBank }
                        );
                      }}
                    >
                      {TOP_BANKS.map((b) => (
                        <option key={b.id} value={b.name}>
                          {b.name}
                        </option>
                      ))}
                    </select>
                  </label>

                  <label>
                    Deposit Name
                    <input
                      required
                      value={editingAsset.name}
                      onChange={(e) =>
                        setEditingAsset({ ...editingAsset, name: e.target.value })
                      }
                    />
                  </label>
                </div>

                <div className="form-row-3">
                  <label>
                    <span>{meta.depositType === "FD" ? "Principal Amount" : "Monthly Installment"}</span>
                    <div className="input-affix-wrap">
                      <span className="input-prefix-badge">₹</span>
                      <input
                        required
                        type="number"
                        min="100"
                        step="any"
                        value={amtStr}
                        onChange={(e) => {
                          const v = e.target.value;
                          setEditingAsset({
                            ...editingAsset,
                            investedAmount: v,
                            sipAmount: meta.depositType === "RD" ? v : editingAsset.sipAmount,
                          });
                        }}
                        className="input-with-prefix"
                        style={{ paddingLeft: "30px" }}
                      />
                    </div>
                  </label>

                  <label>
                    <span>Interest Rate</span>
                    <div className="input-affix-wrap">
                      <input
                        type="number"
                        min="0.1"
                        max="20"
                        step="0.05"
                        value={String(meta.rate)}
                        onChange={(e) =>
                          updateMeta({ rate: Number(e.target.value) || 0 })
                        }
                        className="input-with-suffix"
                        style={{ paddingRight: "48px" }}
                      />
                      <span className="input-suffix-badge">% p.a.</span>
                    </div>
                  </label>

                  <label>
                    <span>Start Date</span>
                    <input
                      type="date"
                      value={startDate}
                      onChange={(e) =>
                        setEditingAsset({
                          ...editingAsset,
                          tradeDate: e.target.value,
                          sipStartDate: e.target.value,
                        })
                      }
                    />
                  </label>
                </div>

                <div className="fdrd-controls-row" style={{ marginTop: "-2px" }}>
                  <div className="fdrd-tenure-pills">
                    {TENURE_PRESETS.map((p) => (
                      <button
                        key={p.months}
                        type="button"
                        className={`apple-filter-pill ${meta.tenureMonths === p.months ? "active" : ""}`}
                        onClick={() => {
                          const nextRate = getBankInterestRate(
                            bankName,
                            meta.depositType,
                            p.months,
                            meta.isSenior
                          );
                          updateMeta({ tenureMonths: p.months, rate: nextRate });
                        }}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                  <div className="fdrd-options-right">
                    <button
                      type="button"
                      className={`apple-filter-pill ${meta.isSenior ? "active" : ""}`}
                      onClick={() => {
                        const nextSenior = !meta.isSenior;
                        const nextRate = getBankInterestRate(
                          bankName,
                          meta.depositType,
                          meta.tenureMonths,
                          nextSenior
                        );
                        updateMeta({ isSenior: nextSenior, rate: nextRate });
                      }}
                    >
                      Senior (+0.5%)
                    </button>
                    <select
                      className="fdrd-comp-select"
                      value={meta.compounding}
                      onChange={(e) =>
                        updateMeta({ compounding: e.target.value as CompoundingFrequency })
                      }
                      aria-label="Compounding frequency"
                    >
                      <option value="quarterly">Compounding: Quarterly</option>
                      <option value="monthly">Compounding: Monthly</option>
                      <option value="yearly">Compounding: Yearly</option>
                    </select>
                  </div>
                </div>

                <label style={{ marginTop: "-4px" }}>
                  <span>Bank Maturity Value (Optional — leave blank for auto)</span>
                  <div className="input-affix-wrap">
                    <span className="input-prefix-badge">₹</span>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      value={meta.customMaturity ? String(meta.customMaturity) : ""}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        updateMeta({
                          customMaturity: e.target.value.trim() !== "" && val > 0 ? val : undefined,
                        });
                      }}
                      placeholder={`Auto: ${preview.maturityValue.toLocaleString("en-IN")}`}
                      className="input-with-prefix"
                      style={{ paddingLeft: "30px" }}
                    />
                  </div>
                </label>

                <div className="modal-live-summary-card">
                  <div className="summary-metric-col">
                    <span className="summary-metric-label">Deposited</span>
                    <span className="summary-metric-val">₹{preview.depositedSoFar.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="summary-card-divider" />
                  <div className="summary-metric-col">
                    <span className="summary-metric-label">Maturity ({preview.maturityDate || "—"})</span>
                    <span className="summary-metric-val">₹{preview.maturityValue.toLocaleString("en-IN")}</span>
                  </div>
                  <div className="summary-card-divider" />
                  <div className="summary-metric-col">
                    <span className="summary-metric-label">Est. Interest</span>
                    <span className="summary-metric-val positive">
                      +₹{preview.maturityInterest.toLocaleString("en-IN")} ({preview.effectiveYieldPct}%)
                    </span>
                  </div>
                </div>
              </>
            );
          })()
        ) : (
        <>
        {/* Holding Identity Card (Type, Market, Category Locked) */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: "var(--glass-bg-subtle)",
            border: "1px solid var(--border)",
            borderRadius: "14px",
            padding: "10px 14px",
            fontSize: "12px",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <span style={{ fontSize: "18px" }}>
              {editingAsset.category === "Mutual Funds" ? "🏦" : "📈"}
            </span>
            <div>
              <strong style={{ display: "block", color: "var(--foreground)", fontSize: "13px" }}>
                {editingAsset.category}
              </strong>
              <span style={{ color: "var(--foreground-muted)", fontSize: "11px" }}>
                {editingAsset.currency === "USD" ? "US Market (USD $)" : "Indian Market (INR ₹)"}
                {editingAsset.isSip ? " • Recurring SIP" : " • Standard Position"}
              </span>
            </div>
          </div>
          <span
            style={{
              fontSize: "10.5px",
              fontWeight: 600,
              padding: "3px 8px",
              borderRadius: "6px",
              background: "var(--glass-bg-subtle)",
              border: "1px solid var(--border)",
              color: "var(--foreground-muted)",
              display: "flex",
              alignItems: "center",
              gap: "3px",
            }}
          >
            🔒 Holding Locked
          </span>
        </div>

        {/* Asset / Fund Name (Locked for Market Integrity) */}
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: "6px",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
              <span
                style={{
                  fontSize: "11px",
                  fontWeight: 700,
                  color: "var(--foreground-muted)",
                }}
              >
                {editingAsset.category === "Mutual Funds"
                  ? "Mutual Fund Scheme"
                  : "Stock / Company Name"}
              </span>
              <span
                style={{
                  fontSize: "10px",
                  color: "var(--foreground-muted)",
                  display: "flex",
                  alignItems: "center",
                  gap: "2px",
                }}
              >
                🔒 Prefilled Stock
              </span>
            </div>
            <span
              style={{
                fontSize: "11px",
                color: "var(--foreground-muted)",
                display: "flex",
                alignItems: "center",
                gap: "3px",
              }}
            >
              🔒 Market Value Protected
            </span>
          </div>

          <input
            required
            value={editingAsset.name}
            readOnly
            disabled
            style={{
              background: "rgba(0, 0, 0, 0.04)",
              color: "var(--foreground)",
              cursor: "not-allowed",
              fontWeight: 600,
            }}
          />
        </div>

        <div className="form-row">
          <label>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Category</span>
              <span style={{ fontSize: "10px", color: "var(--foreground-muted)", display: "flex", alignItems: "center", gap: "2px" }}>
                🔒 Prefilled
              </span>
            </div>
            <select
              value={editingAsset.category}
              disabled
              style={{ background: "rgba(0, 0, 0, 0.04)", cursor: "not-allowed" }}
            >
              <option value="Indian Equities">Indian Equities (NSE/BSE)</option>
              <option value="US Stocks">US Stocks (NASDAQ/NYSE)</option>
              <option value="Mutual Funds">Mutual Funds (AMFI)</option>
              <option value="Gold & Fixed Income">Gold & Fixed Income</option>
              <option value="Crypto">Crypto</option>
            </select>
          </label>

          <label>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Currency</span>
              <span style={{ fontSize: "10px", color: "var(--foreground-muted)", display: "flex", alignItems: "center", gap: "2px" }}>
                🔒 Prefilled
              </span>
            </div>
            <select
              value={editingAsset.currency}
              disabled
              style={{ background: "rgba(0, 0, 0, 0.04)", cursor: "not-allowed" }}
            >
              <option value="INR">INR — Indian Rupee (₹)</option>
              <option value="USD">USD — US Dollar ($)</option>
            </select>
          </label>
        </div>

        <div>
          <label>
            Investing via App / Broker
            <select
              value={
                isEditCustomBroker ||
                  (editingAsset.brokerApp &&
                    !getQuickBrokerOptions(editingAsset.category).includes(
                      editingAsset.brokerApp
                    ))
                  ? "__custom__"
                  : (editingAsset.brokerApp || "")
              }
              onChange={(e) => {
                if (e.target.value === "__custom__") {
                  setIsEditCustomBroker(true);
                  setEditingAsset({ ...editingAsset, brokerApp: "" });
                } else {
                  setIsEditCustomBroker(false);
                  setEditingAsset({
                    ...editingAsset,
                    brokerApp: e.target.value,
                  });
                }
              }}
            >
              <option value="">-- Select Investing App / Broker (Optional) --</option>
              {getQuickBrokerOptions(editingAsset.category).map((app) => (
                <option key={app} value={app}>
                  {app}
                </option>
              ))}
              <option value="__custom__">Other / Custom Broker…</option>
            </select>
          </label>
          {(isEditCustomBroker ||
            (editingAsset.brokerApp &&
              !getQuickBrokerOptions(editingAsset.category).includes(
                editingAsset.brokerApp
              ))) && (
              <input
                style={{ marginTop: "8px" }}
                required
                value={editingAsset.brokerApp || ""}
                onChange={(e) =>
                  setEditingAsset({
                    ...editingAsset,
                    brokerApp: e.target.value,
                  })
                }
                placeholder="e.g. Zerodha, Groww, Upstox, SBI Securities, ICICI Direct"
                autoFocus
              />
            )}
        </div>

        {/* Authentic Apple iOS Switch for SIP Check */}
        <div className={`apple-ios-sip-toggle-card ${editingAsset.isSip ? "active" : ""}`}>
          <div className="apple-ios-sip-info">
            <div className="apple-ios-sip-label-row">
              <Repeat size={14} style={{ color: editingAsset.isSip ? "#34c759" : "var(--foreground-muted)" }} />
              <strong className="apple-ios-sip-title">Is this a SIP (Recurring Investment)?</strong>
            </div>
            <span className="apple-ios-sip-desc">
              {editingAsset.isSip
                ? "Auto-executes monthly on payment date & recalculates P/L"
                : "Standard one-time lump sum investment"}
            </span>
          </div>
          <button
            type="button"
            className={`ios-switch ${editingAsset.isSip ? "active" : ""}`}
            onClick={() => {
              const next = !editingAsset.isSip;
              setEditingAsset({
                ...editingAsset,
                isSip: next,
                sipAmount: next && !editingAsset.sipAmount ? (editingAsset.investedAmount || "") : editingAsset.sipAmount,
              });
            }}
            role="switch"
            aria-checked={editingAsset.isSip}
            aria-label="Toggle SIP"
          >
            <span className="ios-switch-knob" />
          </button>
        </div>

        {editingAsset.isSip ? (
          <>
            <div className="form-row">
              <label>
                Monthly SIP Amount ({editingAsset.currency === "USD" ? "$" : "₹"})
                <input
                  required
                  type="number"
                  min="1"
                  step="any"
                  value={editingAsset.sipAmount || ""}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      sipAmount: e.target.value,
                    })
                  }
                  placeholder="0.00"
                />
              </label>

              <label>
                SIP Start Date
                <input
                  required
                  type="date"
                  value={editingAsset.sipStartDate || ""}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      sipStartDate: e.target.value,
                    })
                  }
                />
              </label>
            </div>

            <div className="form-row">
              <label>
                Payment / Debit Date of Month
                <select
                  value={editingAsset.sipDay || "5"}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      sipDay: e.target.value,
                    })
                  }
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 27, 28].map((d) => (
                    <option key={d} value={d}>
                      {d}{d === 1 ? "st" : d === 2 ? "nd" : d === 3 ? "rd" : "th"} of each month {d === 5 ? "• Recommended" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                SIP Status
                <select
                  value={editingAsset.sipStatus || "active"}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      sipStatus: e.target.value as "active" | "paused",
                    })
                  }
                >
                  <option value="active">Active (Auto-invests each month)</option>
                  <option value="paused">Paused</option>
                </select>
              </label>
            </div>

            <div className="form-row">
              <label>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Current Price / NAV ({editingAsset.currency === "USD" ? "$" : "₹"})</span>
                  <span style={{ fontSize: "10px", color: "var(--foreground-muted)", display: "flex", alignItems: "center", gap: "2px" }}>
                    🔒 Live AMFI / Market NAV
                  </span>
                </div>
                <div className="modal-price-field-wrap">
                  <input
                    required
                    type="number"
                    min="0.0001"
                    step="any"
                    value={editingAsset.currentPrice || editingAsset.buyPrice}
                    readOnly
                    disabled
                    style={{
                      background: "rgba(0, 0, 0, 0.04)",
                      color: "var(--foreground)",
                      cursor: "not-allowed",
                      paddingRight: isFetchingEditLivePrice ? "170px" : undefined,
                    }}
                    placeholder="e.g. 85.50"
                  />
                  {isFetchingEditLivePrice && (
                    <span className="modal-price-loader-badge">
                      <IosMiniSpinner />
                      <span>Updating real-time price…</span>
                    </span>
                  )}
                </div>
              </label>

              <label>
                Total Amount Invested ({editingAsset.currency === "USD" ? "$" : "₹"})
                <input
                  type="number"
                  min="0.01"
                  step="any"
                  value={editingAsset.investedAmount}
                  onChange={(e) => {
                    const invStr = e.target.value;
                    const numInv = Number(invStr);
                    const cp = Number(editingAsset.currentPrice) || Number(editingAsset.buyPrice);
                    if (numInv > 0 && cp > 0) {
                      const rawQ = numInv / cp;
                      const cleanQ = Math.abs(rawQ - Math.round(rawQ)) < 1e-8 ? Math.round(rawQ) : parseFloat(rawQ.toFixed(8));
                      setEditingAsset({
                        ...editingAsset,
                        investedAmount: invStr,
                        quantity: String(cleanQ),
                        currentValue: (cleanQ * cp).toFixed(2),
                      });
                    } else {
                      setEditingAsset({
                        ...editingAsset,
                        investedAmount: invStr,
                      });
                    }
                  }}
                />
              </label>
            </div>

            <div className="apple-sip-schedule-card">
              <div className="sip-schedule-header">
                <div className="sip-schedule-icon-squircle">
                  <CalendarClock size={18} strokeWidth={2.2} />
                </div>
                <div className="sip-schedule-info">
                  <div className="sip-schedule-title-row">
                    <span className="sip-schedule-title">Next Scheduled Payment</span>
                    <span className="sip-schedule-date-badge">
                      {getNextSipDate(Number(editingAsset.sipDay) || 5)}
                    </span>
                  </div>
                  <p className="sip-schedule-desc">
                    On this day each month, MyWealth will automatically record this installment and update your returns.
                  </p>
                </div>
              </div>
            </div>
          </>
        ) : (
          <>
            <div className="form-row-3">
              <label>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: "6px" }}>
                  <span>Trade Date (Optional)</span>
                  {editingAsset.tradeDate && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditingAsset({
                          ...editingAsset,
                          tradeDate: "",
                        })
                      }
                      style={{
                        border: "none",
                        background: "none",
                        color: "var(--apple-blue)",
                        fontSize: "10.5px",
                        fontWeight: 700,
                        cursor: "pointer",
                        padding: 0,
                      }}
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  type="date"
                  max={formatLocalDate()}
                  value={editingAsset.tradeDate || ""}
                  onChange={(e) =>
                    setEditingAsset({
                      ...editingAsset,
                      tradeDate: e.target.value,
                    })
                  }
                />
              </label>

              <label>
                Quantity (Shares / Units)
                <input
                  required
                  type="number"
                  min="0.0001"
                  step="any"
                  value={editingAsset.quantity || ""}
                  onChange={(e) => {
                    const q = e.target.value;
                    const numQ = Number(q);
                    const bp = Number(editingAsset.buyPrice) > 0 ? Number(editingAsset.buyPrice) : Number(editingAsset.currentPrice);
                    const cp = Number(editingAsset.currentPrice);
                    setEditingAsset({
                      ...editingAsset,
                      quantity: q,
                      investedAmount: numQ > 0 && bp > 0 ? (numQ * bp).toFixed(2) : editingAsset.investedAmount,
                      currentValue: numQ > 0 && cp > 0 ? (numQ * cp).toFixed(2) : editingAsset.currentValue,
                    });
                  }}
                  placeholder="e.g. 10"
                />
              </label>

              <label>
                Total Amount Invested ({editingAsset.currency === "USD" ? "$" : "₹"})
                <input
                  required
                  type="number"
                  min="0.01"
                  step="any"
                  value={editingAsset.investedAmount}
                  onChange={(e) => {
                    const invStr = e.target.value;
                    const numInv = Number(invStr);
                    const bp = Number(editingAsset.buyPrice) > 0 ? Number(editingAsset.buyPrice) : Number(editingAsset.currentPrice);
                    const cp = Number(editingAsset.currentPrice);
                    if (numInv > 0 && bp > 0) {
                      const rawQ = numInv / bp;
                      const cleanQ = Math.abs(rawQ - Math.round(rawQ)) < 1e-8 ? Math.round(rawQ) : parseFloat(rawQ.toFixed(8));
                      setEditingAsset({
                        ...editingAsset,
                        investedAmount: invStr,
                        quantity: String(cleanQ),
                        currentValue: cp > 0 ? (cleanQ * cp).toFixed(2) : editingAsset.currentValue,
                      });
                    } else {
                      setEditingAsset({
                        ...editingAsset,
                        investedAmount: invStr,
                      });
                    }
                  }}
                  placeholder="e.g. 5000"
                />
              </label>
            </div>

            <div className="form-row-3">
              <label>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Avg Buy Price ({editingAsset.currency === "USD" ? "$" : "₹"})</span>
                  <span style={{ fontSize: "9.5px", color: "var(--foreground-muted)" }}>
                    Updates Qty automatically
                  </span>
                </div>
                <input
                  type="number"
                  min="0.0001"
                  step="any"
                  value={editingAsset.buyPrice || ""}
                  onChange={(e) => {
                    const bpStr = e.target.value;
                    const numBp = Number(bpStr);
                    const existingQ = Number(editingAsset.quantity);
                    const existingInv = Number(editingAsset.investedAmount);
                    const cp = Number(editingAsset.currentPrice);
                    if (numBp > 0 && existingInv > 0) {
                      const rawQ = existingInv / numBp;
                      const cleanQ = Math.abs(rawQ - Math.round(rawQ)) < 1e-8 ? Math.round(rawQ) : parseFloat(rawQ.toFixed(8));
                      setEditingAsset({
                        ...editingAsset,
                        buyPrice: bpStr,
                        quantity: String(cleanQ),
                        currentValue: cp > 0 ? (cleanQ * cp).toFixed(2) : editingAsset.currentValue,
                      });
                    } else if (numBp > 0 && existingQ > 0) {
                      setEditingAsset({
                        ...editingAsset,
                        buyPrice: bpStr,
                        investedAmount: (existingQ * numBp).toFixed(2),
                        currentValue: cp > 0 ? (existingQ * cp).toFixed(2) : editingAsset.currentValue,
                      });
                    } else {
                      setEditingAsset({
                        ...editingAsset,
                        buyPrice: bpStr,
                      });
                    }
                  }}
                  placeholder="e.g. 314.01"
                />
              </label>

              <label>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Market Price ({editingAsset.currency === "USD" ? "$" : "₹"})</span>
                  <span style={{ fontSize: "9.5px", color: "var(--foreground-muted)" }}>
                    🔒 Live CMP
                  </span>
                </div>
                <div className="modal-price-field-wrap">
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={editingAsset.currentPrice}
                    readOnly
                    disabled
                    style={{
                      background: "rgba(0, 0, 0, 0.04)",
                      color: "var(--foreground)",
                      cursor: "not-allowed",
                      paddingRight: isFetchingEditLivePrice ? "170px" : undefined,
                    }}
                    placeholder="Live quote auto-fills"
                  />
                  {isFetchingEditLivePrice && (
                    <span className="modal-price-loader-badge">
                      <IosMiniSpinner />
                      <span>Updating real-time price…</span>
                    </span>
                  )}
                </div>
              </label>

              <label>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <span>Valuation ({editingAsset.currency === "USD" ? "$" : "₹"})</span>
                  <span style={{ fontSize: "9.5px", color: "var(--foreground-muted)" }}>
                    🔒 Units × CMP
                  </span>
                </div>
                <div className="modal-price-field-wrap">
                  <input
                    type="number"
                    min="0.01"
                    step="any"
                    value={
                      (Number(editingAsset.quantity) || computedEditHoldings) > 0 && Number(editingAsset.currentPrice || editingAsset.buyPrice) > 0
                        ? ((Number(editingAsset.quantity) || computedEditHoldings) * Number(editingAsset.currentPrice || editingAsset.buyPrice)).toFixed(2)
                        : editingAsset.currentValue
                    }
                    readOnly
                    disabled
                    style={{
                      background: "rgba(0, 0, 0, 0.04)",
                      color: "var(--foreground)",
                      cursor: "not-allowed",
                      paddingRight: isFetchingEditLivePrice ? "132px" : undefined,
                    }}
                    placeholder="0.00"
                  />
                  {isFetchingEditLivePrice && (
                    <span className="modal-price-loader-badge">
                      <IosMiniSpinner />
                      <span>Refreshing total…</span>
                    </span>
                  )}
                </div>
              </label>
            </div>

            {((Number(editingAsset.quantity) || computedEditHoldings) > 0) && (
              <div className="holdings-preview-banner">
                <Sparkles
                  size={14}
                  style={{ color: "var(--apple-blue)", flexShrink: 0 }}
                />
                <span>
                  Holdings: <strong>{(Number(editingAsset.quantity) || computedEditHoldings).toFixed((Number(editingAsset.quantity) || computedEditHoldings) % 1 === 0 ? 0 : 4)} units</strong>
                  <span style={{ opacity: 0.85, marginLeft: "8px", fontSize: "11px" }}>
                    • Exact Live Valuation: {editingAsset.currency === "USD" ? "$" : "₹"}
                    {((Number(editingAsset.quantity) || computedEditHoldings) * (Number(editingAsset.currentPrice) || Number(editingAsset.buyPrice) || 0)).toFixed(2)}
                  </span>
                </span>
              </div>
            )}
          </>
        )}
        </>
        )}

        <div className="modal-actions">
          <button
            type="button"
            className="modal-btn-cancel"
            onClick={() => setEditingAsset(null)}
            disabled={isSubmitting}
          >
            Cancel
          </button>
          <button type="submit" className="modal-btn-save" disabled={isSubmitting}>
            {isSubmitting ? (
              <>
                <IosMiniSpinner />
                <span>Updating…</span>
              </>
            ) : (
              <span>Update Asset</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}

export function DeleteAssetModal() {
  const { deletingAsset: rawDeletingAsset, setDeletingAsset, deleteAsset } = usePortfolio();
  const { shouldRender, isClosing, displayValue: deletingAsset } = useAnimatedModal(rawDeletingAsset);

  if (!shouldRender || !deletingAsset) return null;

  return (
    <div
      className={`modal-overlay${isClosing ? " closing" : ""}`}
      onClick={() => setDeletingAsset(null)}
    >
      <div className="investment-modal modal-sm" onClick={(e) => e.stopPropagation()}>
        <div className="modal-heading">
          <div>
            <h2>Delete asset</h2>
            <p>
              Are you sure you want to remove <strong>{deletingAsset.name}</strong> from your portfolio?
            </p>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setDeletingAsset(null)}
          >
            <X size={18} />
          </button>
        </div>
        <div
          style={{
            padding: "12px 0",
            fontSize: "13px",
            color: "var(--foreground-muted)",
          }}
        >
          This will remove the position permanently.
        </div>
        <div className="modal-actions">
          <button
            type="button"
            className="modal-btn-cancel"
            onClick={() => setDeletingAsset(null)}
          >
            Cancel
          </button>
          <button
            type="button"
            className="modal-btn-delete"
            onClick={() => {
              deleteAsset(deletingAsset.id);
              setDeletingAsset(null);
            }}
          >
            Delete permanently
          </button>
        </div>
      </div>
    </div>
  );
}

export function DbConfigModal() {
  const { dbModal, setDbModal, syncStatus, assets, currentUserId } = usePortfolio();
  const { shouldRender, isClosing } = useAnimatedModal(dbModal, dbModal);

  if (!shouldRender) return null;

  return (
    <div
      className={`modal-overlay${isClosing ? " closing" : ""}`}
      onClick={() => setDbModal(false)}
    >
      <div
        className="investment-modal"
        style={{ width: "min(100%, 540px)", maxHeight: "min(92vh, calc(100dvh - 32px))", overflowY: "auto", scrollbarWidth: "none" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-heading">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              className="apple-brand-icon"
              style={{ width: "32px", height: "32px", fontSize: "14px" }}
            >
              <Database size={16} />
            </div>
            <div>
              <h2>PostgreSQL Database Status</h2>
              <p>Connected via Supabase Realtime Engine • Unified by username</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setDbModal(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            fontSize: "13px",
            color: "var(--foreground)",
            lineHeight: "1.6",
            display: "flex",
            flexDirection: "column",
            gap: "12px",
          }}
        >
          <div
            className="form-row"
            style={{
              gap: "10px",
            }}
          >
            <div
              style={{
                background: "var(--glass-bg-subtle)",
                border: "1px solid var(--border)",
                padding: "12px 14px",
                borderRadius: "14px",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.02)",
              }}
            >
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "var(--foreground-muted, #5e5e6e)",
                  textTransform: "uppercase",
                  letterSpacing: "0.4px",
                }}
              >
                Active User Session
              </div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: "15px",
                  marginTop: "4px",
                  color: "var(--foreground, #111116)",
                  textTransform: "uppercase",
                  letterSpacing: "0.3px",
                }}
              >
                {currentUserId}
              </div>
            </div>
            <div
              style={{
                background: "var(--glass-bg-subtle)",
                border: "1px solid var(--border)",
                padding: "12px 14px",
                borderRadius: "14px",
                boxShadow: "0 2px 8px rgba(0, 0, 0, 0.02)",
              }}
            >
              <div
                style={{
                  fontSize: "11px",
                  fontWeight: 600,
                  color: "var(--foreground-muted, #5e5e6e)",
                  textTransform: "uppercase",
                  letterSpacing: "0.4px",
                }}
              >
                Sync & Multi-Tenant Status
              </div>
              <div
                style={{
                  fontWeight: 700,
                  fontSize: "14px",
                  marginTop: "4px",
                  color: "#16a34a",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px",
                }}
              >
                <span
                  style={{
                    width: "8px",
                    height: "8px",
                    borderRadius: "50%",
                    background: "#22c55e",
                    boxShadow: "0 0 6px rgba(34, 197, 94, 0.6)",
                    display: "inline-block",
                    flexShrink: 0,
                  }}
                />
                <span>
                  {syncStatus.toUpperCase()} ({assets.length} isolated positions)
                </span>
              </div>
            </div>
          </div>

          <div
            style={{
              background: "rgba(22, 163, 74, 0.06)",
              border: "1px solid rgba(22, 163, 74, 0.22)",
              borderRadius: "14px",
              padding: "12px 14px",
              display: "flex",
              alignItems: "center",
              gap: "10px",
            }}
          >
            <span style={{ fontSize: "16px", flexShrink: 0 }}>🔒</span>
            <div style={{ fontSize: "12px", color: "var(--foreground, #111116)", lineHeight: "1.5" }}>
              <strong style={{ color: "#15803d" }}>Multi-tenant isolation active.</strong> Holdings, orders, and portfolio allocations are securely scoped to{" "}
              <code
                style={{
                  background: "rgba(22, 163, 74, 0.12)",
                  color: "#15803d",
                  padding: "1px 6px",
                  borderRadius: "5px",
                  fontWeight: 700,
                  fontSize: "11px",
                }}
              >
                {currentUserId ? currentUserId.toUpperCase() : ""}
              </code>{" "}
              in Supabase PostgreSQL.
            </div>
          </div>
        </div>

        <div className="modal-actions" style={{ marginTop: "16px" }}>
          <button
            type="button"
            className="primary-button"
            onClick={() => setDbModal(false)}
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

export function MarketSessionsModal() {
  const { marketModal, setMarketModal, indianMarket, usMarket } = usePortfolio();
  const { shouldRender, isClosing } = useAnimatedModal(marketModal, marketModal);

  if (!shouldRender) return null;

  return (
    <div
      className={`modal-overlay${isClosing ? " closing" : ""}`}
      onClick={() => setMarketModal(false)}
    >
      <div
        className="investment-modal"
        style={{ width: "min(100%, 560px)" }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-heading">
          <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
            <div
              className="apple-brand-icon"
              style={{ width: "34px", height: "34px", fontSize: "15px" }}
            >
              <Clock size={17} />
            </div>
            <div>
              <h2>Stock Market Trading Sessions</h2>
              <p>Real-time exchange clocks & active trading hours</p>
            </div>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setMarketModal(false)}
          >
            <X size={18} />
          </button>
        </div>

        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "14px",
            marginTop: "8px",
          }}
        >
          {/* Indian Markets */}
          <div className="apple-market-timing-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <strong style={{ fontSize: "14px", color: "var(--foreground)" }}>
                  🇮🇳 National Stock Exchange (NSE / BSE)
                </strong>
                <div
                  style={{
                    fontSize: "11px",
                    color: "var(--muted)",
                    marginTop: "2px",
                  }}
                >
                  Mumbai, India • {indianMarket.timeZone}
                </div>
              </div>
              <MarketTimingBadge status={indianMarket} />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
                borderTop: "1px solid rgba(0,0,0,0.05)",
                paddingTop: "8px",
                marginTop: "4px",
              }}
            >
              <span style={{ color: "var(--foreground-muted)" }}>
                Current Time:
              </span>
              <strong style={{ color: "var(--foreground)" }}>
                {indianMarket.currentTimeStr}
              </strong>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
              }}
            >
              <span style={{ color: "var(--foreground-muted)" }}>
                Trading Hours:
              </span>
              <span>{indianMarket.tradingHoursStr}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
              }}
            >
              <span style={{ color: "var(--foreground-muted)" }}>
                {indianMarket.status === "HOLIDAY" ? "Market Holiday:" : "Next Session:"}
              </span>
              <span
                style={{
                  color: indianMarket.status === "HOLIDAY" ? "#c2410c" : "var(--apple-blue)",
                  fontWeight: 600,
                }}
              >
                {indianMarket.detail}
              </span>
            </div>
          </div>

          {/* US Markets */}
          <div className="apple-market-timing-card">
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <strong style={{ fontSize: "14px", color: "var(--foreground)" }}>
                  🇺🇸 New York Stock Exchange & NASDAQ
                </strong>
                <div
                  style={{
                    fontSize: "11px",
                    color: "var(--muted)",
                    marginTop: "2px",
                  }}
                >
                  New York, United States • {usMarket.timeZone}
                </div>
              </div>
              <MarketTimingBadge status={usMarket} />
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
                borderTop: "1px solid rgba(0,0,0,0.05)",
                paddingTop: "8px",
                marginTop: "4px",
              }}
            >
              <span style={{ color: "var(--foreground-muted)" }}>
                Current Time:
              </span>
              <strong style={{ color: "var(--foreground)" }}>
                {usMarket.currentTimeStr}
              </strong>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
              }}
            >
              <span style={{ color: "var(--foreground-muted)" }}>
                Trading Hours:
              </span>
              <span>{usMarket.tradingHoursStr}</span>
            </div>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                fontSize: "12px",
              }}
            >
              <span style={{ color: "var(--foreground-muted)" }}>
                {usMarket.status === "HOLIDAY" ? "Market Holiday:" : "Next Session:"}
              </span>
              <span
                style={{
                  color: usMarket.status === "HOLIDAY" ? "#c2410c" : "var(--apple-blue)",
                  fontWeight: 600,
                }}
              >
                {usMarket.detail}
              </span>
            </div>
          </div>
        </div>

        <div className="modal-actions" style={{ marginTop: "16px" }}>
          <button
            type="button"
            className="primary-button"
            onClick={() => setMarketModal(false)}
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function OperationResultModal() {
  const { operationResult: rawOperationResult, closeOperationResult } = usePortfolio();
  const { shouldRender, isClosing, displayValue: operationResult } = useAnimatedModal(
    rawOperationResult,
    Boolean(rawOperationResult?.isOpen)
  );

  useEffect(() => {
    if (!rawOperationResult?.isOpen) return;
    const timer = window.setTimeout(() => {
      closeOperationResult();
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [
    rawOperationResult?.isOpen,
    rawOperationResult?.title,
    rawOperationResult?.message,
    closeOperationResult,
  ]);

  if (!shouldRender || !operationResult) return null;

  const isSuccess = operationResult.type === "success";

  return (
    <div
      className={`modal-overlay${isClosing ? " closing" : ""}`}
      onClick={closeOperationResult}
    >
      <div
        className="investment-modal"
        style={{
          width: "min(100%, 450px)",
          textAlign: "center",
          padding: "26px 22px 22px",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "14px",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Status Icon Squircle */}
        <div
          style={{
            width: "56px",
            height: "56px",
            borderRadius: "18px",
            display: "grid",
            placeItems: "center",
            background: isSuccess ? "rgba(34, 197, 94, 0.12)" : "rgba(239, 68, 68, 0.12)",
            color: isSuccess ? "#16a34a" : "#dc2626",
            boxShadow: isSuccess
              ? "0 4px 16px rgba(34, 197, 94, 0.25)"
              : "0 4px 16px rgba(239, 68, 68, 0.25)",
            border: isSuccess
              ? "1px solid rgba(34, 197, 94, 0.25)"
              : "1px solid rgba(239, 68, 68, 0.25)",
          }}
        >
          {isSuccess ? <CheckCircle2 size={30} /> : <AlertTriangle size={28} />}
        </div>

        {/* Title & Message */}
        <div>
          <h2 style={{ fontSize: "19px", fontWeight: 700, margin: 0, color: "var(--foreground)" }}>
            {operationResult.title}
          </h2>
          <p
            style={{
              fontSize: "13px",
              color: "var(--foreground-muted)",
              marginTop: "6px",
              lineHeight: "1.5",
            }}
          >
            {operationResult.message}
          </p>
        </div>

        {/* Details Card if available */}
        {operationResult.details && (
          <div
            style={{
              width: "100%",
              background: "var(--glass-bg-subtle)",
              border: "1px solid var(--border)",
              borderRadius: "14px",
              padding: "12px 14px",
              textAlign: "left",
              display: "flex",
              flexDirection: "column",
              gap: "8px",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <strong style={{ fontSize: "14px", color: "var(--foreground)" }}>
                {operationResult.assetName}
              </strong>
              {operationResult.details.category && (
                <span
                  style={{
                    fontSize: "10.5px",
                    fontWeight: 600,
                    padding: "2px 8px",
                    borderRadius: "6px",
                    background: "rgba(16, 185, 129, 0.14)",
                    color: "var(--apple-blue)",
                  }}
                >
                  {operationResult.details.category}
                </span>
              )}
            </div>

            <div
              className="form-row"
              style={{
                gap: "8px",
                fontSize: "12px",
                borderTop: "1px solid var(--border)",
                paddingTop: "8px",
              }}
            >
              {operationResult.details.quantity !== undefined && (
                <div>
                  <span style={{ color: "var(--foreground-muted)", fontSize: "11px" }}>Quantity:</span>
                  <div style={{ fontWeight: 600 }}>{operationResult.details.quantity} units</div>
                </div>
              )}
              {operationResult.details.currentPrice !== undefined && (
                <div>
                  <span style={{ color: "var(--foreground-muted)", fontSize: "11px" }}>Market Price:</span>
                  <div style={{ fontWeight: 600 }}>
                    {operationResult.details.currency === "USD" ? "$" : "₹"}
                    {operationResult.details.currentPrice}
                  </div>
                </div>
              )}
              {operationResult.details.currentValue !== undefined && (
                <div>
                  <span style={{ color: "var(--foreground-muted)", fontSize: "11px" }}>Valuation:</span>
                  <div style={{ fontWeight: 600, color: "#16a34a" }}>
                    {operationResult.details.currency === "USD" ? "$" : "₹"}
                    {operationResult.details.currentValue}
                  </div>
                </div>
              )}
              {operationResult.details.brokerApp && (
                <div>
                  <span style={{ color: "var(--foreground-muted)", fontSize: "11px" }}>Broker:</span>
                  <div style={{ fontWeight: 600 }}>{operationResult.details.brokerApp}</div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Sync Status Badge */}
        <div
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "6px",
            fontSize: "11px",
            fontWeight: 600,
            color: isSuccess ? "#16a34a" : "#dc2626",
            background: isSuccess ? "rgba(34, 197, 94, 0.08)" : "rgba(239, 68, 68, 0.08)",
            padding: "4px 12px",
            borderRadius: "9999px",
          }}
        >
          <span
            style={{
              width: "6px",
              height: "6px",
              borderRadius: "50%",
              background: isSuccess ? "#22c55e" : "#ef4444",
            }}
          />
          <span>{isSuccess ? "Database synced & verified" : "Action required"}</span>
        </div>

        {/* Modal Actions */}
        <div style={{ display: "flex", gap: "10px", width: "100%", marginTop: "6px" }}>
          {!isSuccess && operationResult.onRetry && (
            <button
              type="button"
              className="secondary-button"
              style={{ flex: 1 }}
              onClick={() => {
                const retryFn = operationResult.onRetry;
                closeOperationResult();
                retryFn?.();
              }}
            >
              Try Again
            </button>
          )}
          <button
            type="button"
            className="primary-button"
            style={{ flex: 1, justifyContent: "center" }}
            onClick={closeOperationResult}
          >
            {isSuccess ? "Done" : "Dismiss"}
          </button>
        </div>
      </div>
    </div>
  );
}

export function IosLoaderModal() {
  const { processingState } = usePortfolio();

  if (!processingState || !processingState.active) return null;

  return (
    <div className="ios-loader-overlay">
      <div className="ios-loader-hud">
        {/* Authentic 12-blade Apple iOS Activity Spinner */}
        <div
          className="ios-spinner"
          role="status"
          aria-label="Loading"
          style={{ transform: "scale(1.25)", margin: "4px 0" }}
        >
          <div /><div /><div /><div /><div /><div />
          <div /><div /><div /><div /><div /><div />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "4px", width: "100%" }}>
          <strong
            style={{
              fontSize: "15px",
              fontWeight: 700,
              color: "var(--foreground)",
              letterSpacing: "-0.2px",
            }}
          >
            {processingState.title}
          </strong>
          {processingState.subtitle && (
            <span
              style={{
                fontSize: "12px",
                color: "var(--foreground-muted)",
                lineHeight: "1.4",
              }}
            >
              {processingState.subtitle}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

export function PortfolioModals() {
  return (
    <>
      <AddAssetModal />
      <EditAssetModal />
      <DeleteAssetModal />
      <DbConfigModal />
      <MarketSessionsModal />
      <AssetDetailModal />
      <IosLoaderModal />
      <OperationResultModal />
    </>
  );
}
