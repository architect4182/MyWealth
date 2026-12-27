"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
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
import { syncMarketHolidaysWeekly } from "@/lib/market-status";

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
  const [fdUseCustomDays, setFdUseCustomDays] = useState<boolean>(false);
  const [fdTenureDays, setFdTenureDays] = useState<string>("");
  const [fdSchemeName, setFdSchemeName] = useState<string>("");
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
      const parsedDays =
        fdDepositType === "FD" && fdUseCustomDays && Number(fdTenureDays) > 0
          ? Math.round(Number(fdTenureDays))
          : undefined;
      const parsedCustomMat = fdCustomMaturity.trim() !== "" && Number(fdCustomMaturity) > 0 ? Number(fdCustomMaturity) : undefined;
      const calc = calculateFdRdReturns({
        depositType: fdDepositType,
        amount: amt,
        annualRatePct: rate,
        tenureMonths: fdTenureMonths,
        tenureDays: parsedDays,
        startDate: fdStartDate,
        compounding: fdCompounding,
        customMaturity: parsedCustomMat,
      });
      const bankObj = findBankByName(fdBank);
      const shortBank = bankObj?.shortName || fdBank;
      const depositName =
        trimmedName ||
        (fdSchemeName
          ? `${shortBank} ${fdSchemeName}`
          : `${shortBank} ${fdDepositType === "FD" ? "Fixed Deposit" : "Recurring Deposit"}`);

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
            tenureDays: parsedDays,
            schemeName: fdSchemeName || undefined,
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
        <div className="modal-heading" style={{ marginBottom: "10px" }}>
          <h2>
            {assetType === "fdrd"
              ? "Add deposit"
              : assetType === "mf"
              ? "Add mutual fund"
              : "Add stock"}
          </h2>
          <button
            type="button"
            className="icon-button modal-close-btn"
            onClick={() => setModal(false)}
            aria-label="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        {/* Animated Emerald Live Output Banner */}
        <div className="ed-form-out">
          {assetType === "fdrd" ? (() => {
            const rate =
              fdRate.trim() !== "" && Number(fdRate) > 0
                ? Number(fdRate)
                : getBankInterestRate(fdBank, fdDepositType, fdTenureMonths, fdSenior);
            const parsedCustomMat =
              fdCustomMaturity.trim() !== "" && Number(fdCustomMaturity) > 0
                ? Number(fdCustomMaturity)
                : undefined;
            const parsedDays =
              fdDepositType === "FD" && fdUseCustomDays && Number(fdTenureDays) > 0
                ? Math.round(Number(fdTenureDays))
                : undefined;
            const preview = calculateFdRdReturns({
              depositType: fdDepositType,
              amount: Number(fdAmount) || 0,
              annualRatePct: rate,
              tenureMonths: fdTenureMonths,
              tenureDays: parsedDays,
              startDate: fdStartDate,
              compounding: fdCompounding,
              customMaturity: parsedCustomMat,
            });
            return (
              <>
                <span>
                  Maturity value{fdStartDate ? ` on ${preview.maturityDate}` : ""}
                </span>
                <b>₹{preview.maturityValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b>
                <small>
                  Deposited ₹{preview.depositedSoFar.toLocaleString("en-IN", { maximumFractionDigits: 2 })}, interest ₹
                  {Math.max(0, preview.maturityValue - preview.depositedSoFar).toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                </small>
              </>
            );
          })() : assetType === "mf" ? (
            <>
              <span>{isSip ? "Each month" : "Investing"}</span>
              <b>
                ₹{(isSip ? Number(sipAmount) || 0 : Number(investedAmount) || 0).toLocaleString("en-IN", {
                  maximumFractionDigits: 2,
                })}
              </b>
              {Number(currentPrice || buyPrice) > 0 && (
                <small>
                  About{" "}
                  {(
                    (isSip ? Number(sipAmount) || 0 : Number(investedAmount) || 0) /
                    Number(currentPrice || buyPrice)
                  ).toFixed(3)}{" "}
                  units at this NAV
                </small>
              )}
            </>
          ) : (
            <>
              <span>{isSip ? "Monthly amount" : "Total invested"}</span>
              <b>
                {currency === "USD" ? "$" : "₹"}
                {(isSip ? Number(sipAmount) || 0 : Number(investedAmount) || 0).toLocaleString(
                  currency === "USD" ? "en-US" : "en-IN",
                  { maximumFractionDigits: 2 }
                )}
              </b>
              {Number(quantity) > 0 && (
                <small>
                  {Number(quantity).toFixed(4)} shares · Live CMP {currency === "USD" ? "$" : "₹"}
                  {Number(currentPrice || buyPrice || 0).toFixed(2)}
                </small>
              )}
            </>
          )}
        </div>

        {assetType === "fdrd" ? (
          <>
            <div className="ed-seg">
              <button
                type="button"
                className={fdDepositType === "FD" ? "active" : ""}
                onClick={() => setFdDepositType("FD")}
              >
                Fixed deposit
              </button>
              <button
                type="button"
                className={fdDepositType === "RD" ? "active" : ""}
                onClick={() => {
                  setFdDepositType("RD");
                  setFdUseCustomDays(false);
                  setFdTenureDays("");
                  setFdSchemeName("");
                }}
              >
                Recurring deposit
              </button>
            </div>

            <div className="form-row">
              <label>
                Bank
                <select
                  value={fdBank}
                  onChange={(e) => {
                    setFdBank(e.target.value);
                    setFdRate("");
                    setFdSchemeName("");
                    setFdUseCustomDays(false);
                    setFdTenureDays("");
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
                Label
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Optional"
                />
              </label>
            </div>

            <div className="form-row">
              <label>
                <span>{fdDepositType === "FD" ? "Deposit amount ₹" : "Monthly deposit ₹"}</span>
                <input
                  required
                  type="number"
                  min="1"
                  step="any"
                  value={fdAmount}
                  onChange={(e) => setFdAmount(e.target.value)}
                />
              </label>

              <label>
                <span>Interest rate, % a year</span>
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
                />
              </label>
            </div>

            <div className="ed-seg" style={{ marginTop: "2px" }}>
              {[
                { months: 6, label: "6M" },
                { months: 12, label: "12M" },
                { months: 18, label: "18M" },
                { months: 24, label: "2Y" },
                { months: 36, label: "3Y" },
                { months: 60, label: "5Y" },
              ].map((p) => (
                <button
                  key={p.months}
                  type="button"
                  className={!fdUseCustomDays && fdTenureMonths === p.months ? "active" : ""}
                  onClick={() => {
                    setFdUseCustomDays(false);
                    setFdTenureDays("");
                    setFdSchemeName("");
                    setFdTenureMonths(p.months);
                  }}
                >
                  {p.label}
                </button>
              ))}
              {fdDepositType === "FD" && (
                <button
                  type="button"
                  className={fdUseCustomDays ? "active" : ""}
                  onClick={() => {
                    setFdUseCustomDays(true);
                    if (!fdTenureDays) setFdTenureDays("400");
                  }}
                >
                  Days
                </button>
              )}
            </div>

            {fdDepositType === "FD" && ((findBankByName(fdBank)?.schemes?.length ?? 0) > 0 || fdUseCustomDays) && (
              <div className="form-row">
                {(findBankByName(fdBank)?.schemes?.length ?? 0) > 0 && (
                  <label>
                    <span>Bank scheme (optional)</span>
                    <select
                      value={fdSchemeName}
                      onChange={(e) => {
                        const schemeName = e.target.value;
                        const bankObj = findBankByName(fdBank);
                        const scheme = bankObj?.schemes?.find((s) => s.name === schemeName);
                        if (scheme) {
                          setFdSchemeName(scheme.name);
                          setFdUseCustomDays(true);
                          setFdTenureDays(String(scheme.days));
                          setFdRate(
                            String(
                              Number((scheme.fdRate + (fdSenior ? (bankObj?.seniorBonus ?? 0.5) : 0)).toFixed(2))
                            )
                          );
                        } else {
                          setFdSchemeName("");
                          setFdUseCustomDays(false);
                          setFdTenureDays("");
                          setFdRate("");
                        }
                      }}
                    >
                      <option value="">Standard tenure</option>
                      {findBankByName(fdBank)?.schemes?.map((s) => (
                        <option key={s.id} value={s.name}>
                          {s.name} · {s.fdRate}%
                        </option>
                      ))}
                    </select>
                  </label>
                )}

                {fdUseCustomDays && (
                  <label>
                    <span>Tenure (days)</span>
                    <input
                      type="number"
                      min="1"
                      max="3650"
                      step="1"
                      value={fdTenureDays}
                      onChange={(e) => {
                        setFdTenureDays(e.target.value);
                        setFdSchemeName("");
                      }}
                      placeholder="e.g. 400"
                    />
                  </label>
                )}
              </div>
            )}

            <div className="form-row">
              <label>
                <span>Start date</span>
                <input
                  type="date"
                  value={fdStartDate}
                  onChange={(e) => setFdStartDate(e.target.value)}
                />
              </label>

              <label>
                <span>Compounding</span>
                <select
                  value={fdCompounding}
                  onChange={(e) => setFdCompounding(e.target.value as CompoundingFrequency)}
                >
                  <option value="quarterly">Quarterly</option>
                  <option value="monthly">Monthly</option>
                  <option value="yearly">Yearly</option>
                </select>
              </label>
            </div>

            <label className="ed-form-check" style={{ marginBottom: "10px" }}>
              <input
                type="checkbox"
                checked={fdSenior}
                onChange={(e) => setFdSenior(e.target.checked)}
              />
              <span>Senior citizen, adds 0.5%</span>
            </label>

            <label>
              <span>Bank’s maturity value</span>
              <input
                type="number"
                min="1"
                step="any"
                value={fdCustomMaturity}
                onChange={(e) => setFdCustomMaturity(e.target.value)}
                placeholder="Leave blank to calculate"
              />
            </label>
          </>
        ) : (
        <>
        {/* Sub-toggle for Stocks: India vs US */}
        {assetType === "stock" && (
          <div className="ed-seg">
            <button
              type="button"
              className={category === "Indian Equities" ? "active" : ""}
              onClick={() => {
                setCategory("Indian Equities");
                setCurrency("INR");
              }}
            >
              India ₹
            </button>
            <button
              type="button"
              className={category === "US Stocks" ? "active" : ""}
              onClick={() => {
                setCategory("US Stocks");
                setCurrency("USD");
              }}
            >
              US $
            </button>
          </div>
        )}

        {/* 2. Asset / Fund Name with Search Dropdown OR Selected Asset Card */}
        <div ref={searchContainerRef} className="asset-search-container">
          {!isStockSelected ? (
            <label>
              <span>
                {assetType === "stock" ? "Stock or company" : "Scheme"}
                {isFetchingPrice ? " · Fetching price…" : isSearching ? " · Searching…" : ""}
              </span>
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
                    ? "Tata Motors, Apple"
                    : "Parag Parikh, Quant Small Cap"
                }
                autoComplete="off"
              />
            </label>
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

        {/* Simple Checkbox for Monthly SIP */}
        <label className="ed-form-check">
          <input
            type="checkbox"
            checked={isSip}
            onChange={(e) => setIsSip(e.target.checked)}
          />
          <span>Repeat as a monthly SIP</span>
        </label>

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
            <div className="form-row">
              <label>
                <span>Quantity</span>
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
                />
              </label>

              <label>
                <span>Buy price per share</span>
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
                />
              </label>
            </div>

            <label>
              <span>Total invested {currency === "USD" ? "$" : "₹"}</span>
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
              />
            </label>

            {/* SECONDARY ROW: App or broker & Trade date */}
            <div className="form-row modal-broker-date-row">
              <div>
                <label>
                  <span>App or broker</span>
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
            {isSubmitting ? "Saving…" : "Save asset"}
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
            <h2>
              {editingAsset.category === "FD / RD"
                ? "Edit deposit"
                : editingAsset.category === "Mutual Funds"
                  ? "Edit mutual fund"
                  : "Edit stock"}
            </h2>
          </div>
          <button
            type="button"
            className="icon-button"
            onClick={() => setEditingAsset(null)}
          >
            <X size={18} />
          </button>
        </div>

        {/* Animated Emerald Live Output Banner */}
        <div className="ed-form-out">
          {editingAsset.category === "FD / RD" ? (
            (() => {
              const meta = parseFdRdMeta(editingAsset.sipStatus, editingAsset.isSip);
              const startDate = editingAsset.sipStartDate || editingAsset.tradeDate || "";
              const amtStr =
                meta.depositType === "RD"
                  ? editingAsset.sipAmount || editingAsset.investedAmount || ""
                  : editingAsset.investedAmount || "";
              const preview = calculateFdRdReturns({
                depositType: meta.depositType,
                amount: Number(amtStr) || 0,
                annualRatePct: meta.rate,
                tenureMonths: meta.tenureMonths,
                tenureDays: meta.tenureDays,
                startDate,
                compounding: meta.compounding,
                customMaturity: meta.customMaturity,
              });
              return (
                <>
                  <span>Maturity value{preview.maturityDate ? ` on ${preview.maturityDate}` : ""}</span>
                  <b>₹{preview.maturityValue.toLocaleString("en-IN", { maximumFractionDigits: 2 })}</b>
                  <small>
                    Deposited ₹{preview.depositedSoFar.toLocaleString("en-IN", { maximumFractionDigits: 2 })}, interest ₹
                    {preview.maturityInterest.toLocaleString("en-IN", { maximumFractionDigits: 2 })}
                  </small>
                </>
              );
            })()
          ) : (
            <>
              <span>Current valuation</span>
              <b>
                {editingAsset.currency === "USD" ? "$" : "₹"}
                {(
                  (Number(editingAsset.quantity) || computedEditHoldings) *
                  (Number(editingAsset.currentPrice) || Number(editingAsset.buyPrice) || 0)
                ).toLocaleString(editingAsset.currency === "USD" ? "en-US" : "en-IN", {
                  maximumFractionDigits: 2,
                })}
              </b>
              <small>
                Invested {editingAsset.currency === "USD" ? "$" : "₹"}
                {(Number(editingAsset.investedAmount) || 0).toLocaleString(
                  editingAsset.currency === "USD" ? "en-US" : "en-IN",
                  { maximumFractionDigits: 2 }
                )}
              </small>
            </>
          )}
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

            return (
              <>
                <div className="ed-seg">
                  <button
                    type="button"
                    className={meta.depositType === "FD" ? "active" : ""}
                    onClick={() => updateMeta({ depositType: "FD" })}
                  >
                    Fixed deposit
                  </button>
                  <button
                    type="button"
                    className={meta.depositType === "RD" ? "active" : ""}
                    onClick={() => updateMeta({ depositType: "RD" })}
                  >
                    Recurring deposit
                  </button>
                </div>

                <div className="form-row">
                  <label>
                    Bank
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
                    Label
                    <input
                      required
                      value={editingAsset.name}
                      onChange={(e) =>
                        setEditingAsset({ ...editingAsset, name: e.target.value })
                      }
                    />
                  </label>
                </div>

                <div className="form-row">
                  <label>
                    <span>{meta.depositType === "FD" ? "Deposit amount ₹" : "Monthly deposit ₹"}</span>
                    <input
                      required
                      type="number"
                      min="1"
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
                    />
                  </label>

                  <label>
                    <span>Interest rate, % a year</span>
                    <input
                      type="number"
                      min="0.1"
                      max="20"
                      step="0.05"
                      value={String(meta.rate)}
                      onChange={(e) =>
                        updateMeta({ rate: Number(e.target.value) || 0 })
                      }
                    />
                  </label>
                </div>

                <div className="ed-seg" style={{ marginTop: "2px" }}>
                  {TENURE_PRESETS.map((p) => (
                    <button
                      key={p.months}
                      type="button"
                      className={!(meta.tenureDays && meta.tenureDays > 0) && meta.tenureMonths === p.months ? "active" : ""}
                      onClick={() => {
                        const nextRate = getBankInterestRate(
                          bankName,
                          meta.depositType,
                          p.months,
                          meta.isSenior
                        );
                        updateMeta({ tenureMonths: p.months, tenureDays: undefined, schemeName: undefined, rate: nextRate });
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                  {meta.depositType === "FD" && (
                    <button
                      type="button"
                      className={meta.tenureDays && meta.tenureDays > 0 ? "active" : ""}
                      onClick={() =>
                        updateMeta({ tenureDays: meta.tenureDays && meta.tenureDays > 0 ? meta.tenureDays : 400 })
                      }
                    >
                      Days
                    </button>
                  )}
                </div>

                {meta.depositType === "FD" && ((findBankByName(bankName)?.schemes?.length ?? 0) > 0 || (meta.tenureDays && meta.tenureDays > 0)) && (
                  <div className="form-row">
                    {(findBankByName(bankName)?.schemes?.length ?? 0) > 0 && (
                      <label>
                        <span>Bank scheme (optional)</span>
                        <select
                          value={meta.schemeName || ""}
                          onChange={(e) => {
                            const schemeName = e.target.value;
                            const bankObj = findBankByName(bankName);
                            const scheme = bankObj?.schemes?.find((s) => s.name === schemeName);
                            if (scheme) {
                              updateMeta({
                                schemeName: scheme.name,
                                tenureDays: scheme.days,
                                rate: Number((scheme.fdRate + (meta.isSenior ? (bankObj?.seniorBonus ?? 0.5) : 0)).toFixed(2)),
                              });
                            } else {
                              const nextRate = getBankInterestRate(bankName, meta.depositType, meta.tenureMonths, meta.isSenior);
                              updateMeta({ schemeName: undefined, tenureDays: undefined, rate: nextRate });
                            }
                          }}
                        >
                          <option value="">Standard tenure</option>
                          {findBankByName(bankName)?.schemes?.map((s) => (
                            <option key={s.id} value={s.name}>
                              {s.name} · {s.fdRate}%
                            </option>
                          ))}
                        </select>
                      </label>
                    )}
                    {meta.tenureDays && meta.tenureDays > 0 && (
                      <label>
                        <span>Tenure (days)</span>
                        <input
                          type="number"
                          min="1"
                          max="3650"
                          step="1"
                          value={String(meta.tenureDays)}
                          onChange={(e) =>
                            updateMeta({
                              tenureDays: Math.max(1, Math.round(Number(e.target.value) || 1)),
                              schemeName: undefined,
                            })
                          }
                        />
                      </label>
                    )}
                  </div>
                )}

                <div className="form-row">
                  <label>
                    <span>Start date</span>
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

                  <label>
                    <span>Compounding</span>
                    <select
                      value={meta.compounding}
                      onChange={(e) =>
                        updateMeta({ compounding: e.target.value as CompoundingFrequency })
                      }
                    >
                      <option value="quarterly">Quarterly</option>
                      <option value="monthly">Monthly</option>
                      <option value="yearly">Yearly</option>
                    </select>
                  </label>
                </div>

                <label className="ed-form-check" style={{ marginBottom: "10px" }}>
                  <input
                    type="checkbox"
                    checked={meta.isSenior}
                    onChange={() => {
                      const nextSenior = !meta.isSenior;
                      const nextRate = getBankInterestRate(
                        bankName,
                        meta.depositType,
                        meta.tenureMonths,
                        nextSenior
                      );
                      updateMeta({ isSenior: nextSenior, rate: nextRate });
                    }}
                  />
                  <span>Senior citizen, adds 0.5%</span>
                </label>

                <label>
                  <span>Bank’s maturity value</span>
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
                    placeholder="Leave blank to calculate"
                  />
                </label>
              </>
            );
          })()
        ) : editingAsset.category === "Mutual Funds" ? (
        <>
          <div className="ed-seg">
            <button
              type="button"
              className={editingAsset.isSip ? "active" : ""}
              onClick={() =>
                setEditingAsset({
                  ...editingAsset,
                  isSip: true,
                  sipAmount: editingAsset.sipAmount || editingAsset.investedAmount || "",
                })
              }
            >
              Monthly SIP
            </button>
            <button
              type="button"
              className={!editingAsset.isSip ? "active" : ""}
              onClick={() =>
                setEditingAsset({
                  ...editingAsset,
                  isSip: false,
                })
              }
            >
              Lump sum
            </button>
          </div>

          <label style={{ marginBottom: "12px" }}>
            <span>Scheme</span>
            <input required value={editingAsset.name} readOnly disabled />
          </label>

          {editingAsset.isSip ? (
            <>
              <div className="form-row">
                <label>
                  <span>Monthly amount ₹</span>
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
                  <span>Start date</span>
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
                  <span>Debit day each month</span>
                  <select
                    value={editingAsset.sipDay || "5"}
                    onChange={(e) =>
                      setEditingAsset({
                        ...editingAsset,
                        sipDay: e.target.value,
                      })
                    }
                  >
                    {Array.from({ length: 31 }, (_, i) => i + 1).map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </label>

                <label>
                  <span>Current NAV ₹</span>
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={editingAsset.currentPrice || editingAsset.buyPrice}
                    readOnly
                    disabled
                  />
                </label>
              </div>

              <div className="form-row">
                <label>
                  <span>Total invested ₹</span>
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

                <label>
                  <span>SIP status</span>
                  <select
                    value={editingAsset.sipStatus || "active"}
                    onChange={(e) =>
                      setEditingAsset({
                        ...editingAsset,
                        sipStatus: e.target.value as "active" | "paused",
                      })
                    }
                  >
                    <option value="active">Active</option>
                    <option value="paused">Paused</option>
                  </select>
                </label>
              </div>
            </>
          ) : (
            <>
              <div className="form-row">
                <label>
                  <span>Amount ₹</span>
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
                  />
                </label>

                <label>
                  <span>Start date</span>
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
              </div>

              <div className="form-row">
                <label>
                  <span>Units</span>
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
                  />
                </label>

                <label>
                  <span>Current NAV ₹</span>
                  <input
                    type="number"
                    min="0.0001"
                    step="any"
                    value={editingAsset.currentPrice || editingAsset.buyPrice}
                    readOnly
                    disabled
                  />
                </label>
              </div>
            </>
          )}

          <label>
            <span>App or broker</span>
            <select
              value={
                isEditCustomBroker ||
                  (editingAsset.brokerApp &&
                    !getQuickBrokerOptions(editingAsset.category).includes(editingAsset.brokerApp))
                  ? "__custom__"
                  : (editingAsset.brokerApp || "")
              }
              onChange={(e) => {
                if (e.target.value === "__custom__") {
                  setIsEditCustomBroker(true);
                  setEditingAsset({ ...editingAsset, brokerApp: "" });
                } else {
                  setIsEditCustomBroker(false);
                  setEditingAsset({ ...editingAsset, brokerApp: e.target.value });
                }
              }}
            >
              <option value="">Optional</option>
              {getQuickBrokerOptions(editingAsset.category).map((app) => (
                <option key={app} value={app}>
                  {app}
                </option>
              ))}
              <option value="__custom__">Other</option>
            </select>
          </label>
          {(isEditCustomBroker ||
            (editingAsset.brokerApp &&
              !getQuickBrokerOptions(editingAsset.category).includes(editingAsset.brokerApp))) && (
            <input
              style={{ marginTop: "8px" }}
              required
              value={editingAsset.brokerApp || ""}
              onChange={(e) => setEditingAsset({ ...editingAsset, brokerApp: e.target.value })}
              placeholder="Broker name"
            />
          )}
        </>
        ) : (
        <>
          <label style={{ marginBottom: "10px" }}>
            <span>Stock or company</span>
            <input required value={editingAsset.name} readOnly disabled />
          </label>

          <label className="ed-form-check" style={{ marginBottom: "12px" }}>
            <input
              type="checkbox"
              checked={editingAsset.isSip}
              onChange={(e) => {
                const next = e.target.checked;
                setEditingAsset({
                  ...editingAsset,
                  isSip: next,
                  sipAmount: next && !editingAsset.sipAmount ? (editingAsset.investedAmount || "") : editingAsset.sipAmount,
                });
              }}
            />
            <span>Repeat as a monthly SIP</span>
          </label>

          <div className="form-row">
            <label>
              <span>Quantity</span>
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
              />
            </label>

            <label>
              <span>Buy price per share</span>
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
              />
            </label>
          </div>

          <label style={{ marginBottom: "12px" }}>
            <span>
              {editingAsset.isSip ? "Monthly amount " : "Total invested "}
              {editingAsset.currency === "USD" ? "$" : "₹"}
            </span>
            <input
              required
              type="number"
              min="0.01"
              step="any"
              value={editingAsset.isSip ? (editingAsset.sipAmount || editingAsset.investedAmount) : editingAsset.investedAmount}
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
                    sipAmount: editingAsset.isSip ? invStr : editingAsset.sipAmount,
                    quantity: String(cleanQ),
                    currentValue: cp > 0 ? (cleanQ * cp).toFixed(2) : editingAsset.currentValue,
                  });
                } else {
                  setEditingAsset({
                    ...editingAsset,
                    investedAmount: invStr,
                    sipAmount: editingAsset.isSip ? invStr : editingAsset.sipAmount,
                  });
                }
              }}
            />
          </label>

          <div className="form-row">
            <label>
              <span>App or broker</span>
              <select
                value={
                  isEditCustomBroker ||
                    (editingAsset.brokerApp &&
                      !getQuickBrokerOptions(editingAsset.category).includes(editingAsset.brokerApp))
                    ? "__custom__"
                    : (editingAsset.brokerApp || "")
                }
                onChange={(e) => {
                  if (e.target.value === "__custom__") {
                    setIsEditCustomBroker(true);
                    setEditingAsset({ ...editingAsset, brokerApp: "" });
                  } else {
                    setIsEditCustomBroker(false);
                    setEditingAsset({ ...editingAsset, brokerApp: e.target.value });
                  }
                }}
              >
                <option value="">Optional</option>
                {getQuickBrokerOptions(editingAsset.category).map((app) => (
                  <option key={app} value={app}>
                    {app}
                  </option>
                ))}
                <option value="__custom__">Other</option>
              </select>
            </label>

            <label>
              <span>Trade date</span>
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
          </div>
          {(isEditCustomBroker ||
            (editingAsset.brokerApp &&
              !getQuickBrokerOptions(editingAsset.category).includes(editingAsset.brokerApp))) && (
            <input
              style={{ marginTop: "4px" }}
              required
              value={editingAsset.brokerApp || ""}
              onChange={(e) => setEditingAsset({ ...editingAsset, brokerApp: e.target.value })}
              placeholder="Broker name"
            />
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
  const { marketModal, setMarketModal } = usePortfolio();
  const { shouldRender, isClosing } = useAnimatedModal(marketModal, marketModal);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [holidays, setHolidays] = useState<{ in: Record<string, string>; us: Record<string, string> }>({
    in: { "2026-12-25": "Christmas", "2027-01-26": "Republic Day" },
    us: { "2026-12-25": "Christmas", "2027-01-01": "New Year’s Day" },
  });

  useEffect(() => {
    if (!marketModal) return;
    setNowMs(Date.now());
    const id = window.setInterval(() => setNowMs(Date.now()), 15000);
    syncMarketHolidaysWeekly().then((map) => {
      if (map) {
        setHolidays((prev) => ({
          in: { ...prev.in, ...(map.in || {}) },
          us: { ...prev.us, ...(map.us || {}) },
        }));
      }
    });
    return () => window.clearInterval(id);
  }, [marketModal]);

  if (!shouldRender) return null;

  const T = (h: number, m = 0) => h * 60 + m;
  type PhaseType = "ext" | "live";
  type Phase = [string, number, number, PhaseType];
  interface MarketDef {
    name: string;
    city: string;
    tz: string;
    hol: Record<string, string>;
    early: Record<string, number>;
    phases: (isEarly: boolean) => Phase[];
  }

  const markets: MarketDef[] = [
    {
      name: "NSE and BSE",
      city: "Mumbai",
      tz: "Asia/Kolkata",
      hol: holidays.in,
      early: {},
      phases: () => [
        ["Pre-open", T(9), T(9, 15), "ext"],
        ["Open", T(9, 15), T(15, 30), "live"],
        ["Closing auction", T(15, 30), T(15, 40), "ext"],
        ["Post-close", T(15, 50), T(16), "ext"],
      ],
    },
    {
      name: "NYSE and NASDAQ",
      city: "New York",
      tz: "America/New_York",
      hol: holidays.us,
      early: { "2026-12-24": 1 },
      phases: (e) => [
        ["Pre-market", T(4), T(9, 30), "ext"],
        ["Open", T(9, 30), e ? T(13) : T(16), "live"],
        ["After hours", e ? T(13) : T(16), e ? T(17) : T(20), "ext"],
      ],
    },
  ];

  const getParts = (t: number, tz: string) =>
    Object.fromEntries(
      new Intl.DateTimeFormat("en-US", {
        timeZone: tz,
        hourCycle: "h23",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
        .formatToParts(t)
        .map((p) => [p.type, Number(p.value)])
    ) as Record<string, number>;

  const at = (y: number, mo: number, d: number, min: number, tz: string) => {
    const want = Date.UTC(y, mo - 1, d, 0, min);
    let t = want;
    for (let i = 0; i < 2; i++) {
      const p = getParts(t, tz);
      t += want - Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    }
    return t;
  };

  const getStatus = (m: MarketDef, now: number) => {
    const n = getParts(now, m.tz);
    const mins = n.hour * 60 + n.minute;
    const day = (i: number) => {
      const d = new Date(Date.UTC(n.year, n.month - 1, n.day + i));
      const key = d.toISOString().slice(0, 10);
      const weekend = d.getUTCDay() % 6 === 0;
      const holiday = m.hol[key];
      return {
        d,
        weekend,
        holiday,
        early: Boolean(m.early[key]),
        trading: !weekend && !holiday,
      };
    };

    const today = day(0);
    const phases = today.trading ? m.phases(today.early) : [];
    const phase = phases.find((p) => mins >= p[1] && mins < p[2]);
    const instant = (x: ReturnType<typeof day>, min: number) =>
      at(x.d.getUTCFullYear(), x.d.getUTCMonth() + 1, x.d.getUTCDate(), min, m.tz);

    let target = now;
    let what = "Opens in";
    if (phase && phase[3] === "live") {
      target = instant(today, phase[2]);
      what = "Closes in";
    } else {
      for (let i = 0; i < 15; i++) {
        const x = day(i);
        if (!x.trading) continue;
        const livePhase = m.phases(x.early).find((p) => p[3] === "live");
        if (!livePhase) continue;
        const o = instant(x, livePhase[1]);
        if (o > now) {
          target = o;
          what = "Opens in";
          break;
        }
      }
    }

    const type = phase
      ? phase[3]
      : today.holiday
        ? "holiday"
        : today.weekend
          ? "weekend"
          : "closed";
    const label = phase
      ? phase[0]
      : today.holiday
        ? `Holiday: ${today.holiday}`
        : today.weekend
          ? "Weekend"
          : "Closed";

    return { type, label, target, what, phases, mins, early: today.early, off: !today.trading };
  };

  const fmt = (t: number, tz: string) =>
    new Intl.DateTimeFormat("en-US", {
      timeZone: tz,
      weekday: "short",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(t);

  const left = (ms: number) => {
    const m = Math.max(0, Math.ceil(ms / 60000));
    const d = Math.floor(m / 1440);
    const h = Math.floor((m % 1440) / 60);
    return `${d ? `${d}d ` : ""}${h ? `${h}h ` : ""}${m % 60}m`;
  };

  const hm = (x: number) =>
    `${Math.floor(x / 60) % 12 || 12}:${String(x % 60).padStart(2, "0")} ${x < 720 ? "AM" : "PM"}`;

  const IST = "Asia/Kolkata";

  return (
    <div
      className={`modal-overlay${isClosing ? " closing" : ""}`}
      onClick={() => setMarketModal(false)}
    >
      <div
        className="investment-modal ed-sess-dialog"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Market sessions"
      >
        <header className="ed-sess-header">
          <div>
            <h2>Market sessions</h2>
            <span className="ed-sess-mute">Live exchange hours &amp; countdown</span>
          </div>
          <button
            type="button"
            className="ed-sess-x"
            onClick={() => setMarketModal(false)}
            aria-label="Close"
          >
            ✕
          </button>
        </header>

        {markets.map((m) => {
          const s = getStatus(m, nowMs);
          const time = new Intl.DateTimeFormat("en-US", {
            timeZone: m.tz,
            hour: "numeric",
            minute: "2-digit",
          }).format(nowMs);
          const date = new Intl.DateTimeFormat("en-US", {
            timeZone: m.tz,
            weekday: "long",
            day: "numeric",
            month: "short",
          }).format(nowMs);
          const live = s.phases.find((p) => p[3] === "live");

          return (
            <section key={m.name} className="ed-sess-sec">
              <div className="ed-sess-row">
                <div>
                  <h3>{m.name}</h3>
                  <span className="ed-sess-mute">{m.city}</span>
                </div>
                <span className={`ed-sess-chip ${s.type}`}>{s.label}</span>
              </div>

              {!s.off && live && (
                <>
                  <div className="ed-sess-clock">
                    {time}
                    <small>{date}</small>
                  </div>
                  <div className="ed-sess-day">
                    {s.phases.map((p) => (
                      <i
                        key={p[0]}
                        className={`${p[3]} ${s.mins >= p[1] && s.mins < p[2] ? "now" : ""}`}
                        title={`${p[0]}: ${hm(p[1])} to ${hm(p[2])}`}
                        style={{
                          left: `${p[1] / 14.4}%`,
                          width: `${(p[2] - p[1]) / 14.4}%`,
                        }}
                      />
                    ))}
                    <s style={{ left: `${s.mins / 14.4}%` }} />
                  </div>
                  <div className="ed-sess-row ed-sess-mute">
                    <span>12 AM</span>
                    <span>
                      {s.early ? "Early close today. " : ""}
                      Regular {hm(live[1])} to {hm(live[2])}
                    </span>
                    <span>12 AM</span>
                  </div>
                </>
              )}

              <div className="ed-sess-next">
                <div>
                  <span className="ed-sess-mute">{s.what}</span>
                  <b>{left(s.target - nowMs)}</b>
                </div>
                <div>
                  <span className="ed-sess-mute">
                    {m.tz === IST
                      ? s.what === "Closes in"
                        ? "Closes"
                        : "Next session"
                      : `${fmt(s.target, m.tz)} local`}
                  </span>
                  <b>{fmt(s.target, IST)} IST</b>
                </div>
              </div>
            </section>
          );
        })}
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
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!mounted) return null;

  return createPortal(
    <>
      <AddAssetModal />
      <EditAssetModal />
      <DeleteAssetModal />
      <DbConfigModal />
      <MarketSessionsModal />
      <AssetDetailModal />
      <IosLoaderModal />
      <OperationResultModal />
    </>,
    document.body
  );
}
