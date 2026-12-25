"use client";

import React, { useState, useEffect, useMemo } from "react";
import { X, Plus } from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { StockLogoAvatar, useResolvedStockTicker } from "@/components/Logos";
import { getQuickBrokerOptions, getBrokerDestinationUrl } from "@/utils/brokers";
import { AssetPosition } from "@/types/portfolio";
import { useAnimatedModal } from "@/hooks/useAnimatedModal";

function formatDetailDate(dateStr?: string): string {
  if (!dateStr) return "";
  const parsed = new Date(dateStr.includes("T") ? dateStr : `${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function AssetDetailModal() {
  const { viewingAsset } = usePortfolio();
  const { shouldRender, isClosing, displayValue } = useAnimatedModal(viewingAsset);

  if (!shouldRender || !displayValue) return null;
  return <AssetDetailModalInner viewingAsset={displayValue} isClosing={isClosing} />;
}

function AssetDetailModalInner({
  viewingAsset,
  isClosing,
}: {
  viewingAsset: AssetPosition;
  isClosing: boolean;
}) {
  const {
    assets,
    setViewingAsset,
    startEditing,
    setDeletingAsset,
    money,
    indianMarket,
    usMarket,
    openAddModalWithPrefill,
    updateAsset,
    totalCurrentINR,
    usdInrRate,
  } = usePortfolio();

  const [selectedApp, setSelectedApp] = useState<string>("");
  const [isChangingApp, setIsChangingApp] = useState<boolean>(false);

  const marketStatus = useMemo(() => {
    return viewingAsset?.category === "US Stocks" ? usMarket : indianMarket;
  }, [viewingAsset?.category, indianMarket, usMarket]);

  const resolvedTicker = useResolvedStockTicker(
    viewingAsset?.name || "",
    viewingAsset?.category
  );
  const ticker = viewingAsset ? resolvedTicker : "";

  useEffect(() => {
    if (!viewingAsset) return;
    setIsChangingApp(false);
    if (viewingAsset.brokerApp) {
      setSelectedApp(viewingAsset.brokerApp);
      return;
    }
    try {
      const saved = localStorage.getItem(`app:${ticker}`);
      setSelectedApp(saved || "");
    } catch {
      setSelectedApp("");
    }
  }, [viewingAsset, ticker]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && viewingAsset) {
        setViewingAsset(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewingAsset, setViewingAsset]);

  const activeCurrentPrice = viewingAsset?.currentPrice ?? 0;
  const referencePrice = viewingAsset?.buyPrice || 0;
  const activeChange = activeCurrentPrice - referencePrice;
  const activeChangePct = referencePrice > 0 ? (activeChange / referencePrice) * 100 : 0;
  const isPositive = activeChange >= 0;

  const isOwnedInPortfolio = assets.some((a) => a.id === viewingAsset.id);
  const totalQuantity = viewingAsset.quantity;
  const avgBuyPrice = viewingAsset.buyPrice;
  const personalInvested =
    viewingAsset.investedAmount !== undefined && viewingAsset.investedAmount > 0
      ? viewingAsset.investedAmount
      : totalQuantity * avgBuyPrice;
  const personalCurrentVal = totalQuantity * activeCurrentPrice;
  const personalPnl = personalCurrentVal - personalInvested;
  const personalPnlPct = personalInvested > 0 ? (personalPnl / personalInvested) * 100 : 0;
  const isPersonalPositive = personalPnl >= 0;

  if (!viewingAsset) return null;

  const formatUnits = (q: number) => {
    if (!Number.isFinite(q)) return "0";
    if (Math.abs(q - Math.round(q)) < 1e-8) return String(Math.round(q));
    return Number(q.toFixed(6)).toString();
  };

  const activeBrokerApp = isChangingApp ? "" : (selectedApp || viewingAsset.brokerApp || "");
  const quickApps = getQuickBrokerOptions(viewingAsset.category).slice(0, 4);
  const currencySym = viewingAsset.currency === "USD" ? "$" : "₹";
  const decimals = viewingAsset.category === "Mutual Funds" ? 4 : 2;
  const sessionLabel =
    viewingAsset.category === "Mutual Funds"
      ? `${ticker} · AMFI NAV`
      : `${ticker} · ${viewingAsset.category}${
          marketStatus?.label ? ` · ${marketStatus.label.toLowerCase()}` : ""
        }`;
  const personalInrVal =
    viewingAsset.currency === "USD" ? personalCurrentVal * usdInrRate : personalCurrentVal;
  const portfolioSharePct =
    totalCurrentINR > 0 ? (personalInrVal / totalCurrentINR) * 100 : 0;
  const tradeDateLabel = formatDetailDate(viewingAsset.tradeDate || viewingAsset.sipStartDate);

  return (
    <div
      className={`modal-overlay${isClosing ? " closing" : ""}`}
      onClick={() => setViewingAsset(null)}
      role="dialog"
      aria-modal="true"
      aria-labelledby="asset-detail-title"
    >
      <div className="ed-stock-popup" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="ed-pop-row">
          <div className="ed-pop-ident">
            <div
              className="apple-avatar-squircle"
              style={{ width: "36px", height: "36px", minWidth: "36px", borderRadius: "10px" }}
            >
              <StockLogoAvatar name={viewingAsset.name} ticker={ticker} category={viewingAsset.category} />
            </div>
            <div style={{ minWidth: 0 }}>
              <h2 id="asset-detail-title">{viewingAsset.name}</h2>
              <span className="ed-pop-muted">{sessionLabel}</span>
            </div>
          </div>
          <button
            type="button"
            className="ed-pop-btn"
            onClick={() => setViewingAsset(null)}
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>

        {/* Big Price + Gain */}
        <div className="ed-pop-price">
          {currencySym}
          {activeCurrentPrice.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })}
        </div>
        {referencePrice > 0 && (
          <div className={`ed-pop-gain ${isPositive ? "up" : "down"}`}>
            {isPositive ? "▲" : "▼"} {currencySym}
            {Math.abs(activeChange).toFixed(decimals)} ({Math.abs(activeChangePct).toFixed(2)}%) vs avg buy
          </div>
        )}

        {/* Position Card (if owned) OR Add CTA */}
        {isOwnedInPortfolio ? (
          <div className="ed-pop-pos">
            <span className="ed-pop-muted">Your value</span>
            <b className="ed-pop-v">{money(personalCurrentVal, viewingAsset.currency)}</b>
            <span className={`ed-pop-gain ${isPersonalPositive ? "up" : "down"}`}>
              {isPersonalPositive ? "+" : "−"}
              {money(Math.abs(personalPnl), viewingAsset.currency)} ({Math.abs(personalPnlPct).toFixed(2)}%){" "}
              {isPersonalPositive ? "profit" : "loss"}
            </span>
            <div className="ed-pop-row ed-pop-pos-row">
              <span>Invested</span>
              <b>{money(personalInvested, viewingAsset.currency)}</b>
            </div>
            <div className="ed-pop-row ed-pop-pos-row">
              <span>{viewingAsset.category === "Mutual Funds" ? "Units" : "Shares"}</span>
              <b>{formatUnits(viewingAsset.quantity)}</b>
            </div>
            <div className="ed-pop-row ed-pop-pos-row">
              <span>Average buy price</span>
              <b>
                {currencySym}
                {viewingAsset.buyPrice.toFixed(decimals)}
              </b>
            </div>
            <div className="ed-pop-row ed-pop-pos-row">
              <span>{viewingAsset.category === "Mutual Funds" ? "Current NAV" : "CMP"}</span>
              <b>
                {currencySym}
                {activeCurrentPrice.toFixed(decimals)}
              </b>
            </div>
            {portfolioSharePct > 0 && (
              <div className="ed-pop-row ed-pop-pos-row">
                <span>Portfolio share</span>
                <b>{portfolioSharePct.toFixed(1)}%</b>
              </div>
            )}
            {viewingAsset.isSip && (
              <div className="ed-pop-row ed-pop-pos-row">
                <span>Monthly SIP</span>
                <b>
                  {money(viewingAsset.sipAmount || 0, viewingAsset.currency)} · Day {viewingAsset.sipDay || 1}
                </b>
              </div>
            )}
            {tradeDateLabel && (
              <div className="ed-pop-row ed-pop-pos-row">
                <span>{viewingAsset.isSip ? "Start date" : "Trade date"}</span>
                <b>{tradeDateLabel}</b>
              </div>
            )}
          </div>
        ) : (
          <div style={{ margin: "18px 0" }}>
            <button
              type="button"
              className="ed-pop-add-btn"
              onClick={() => {
                const toAdd = {
                  name: viewingAsset.name,
                  category: viewingAsset.category,
                  price: activeCurrentPrice,
                  currency: viewingAsset.currency,
                };
                setViewingAsset(null);
                openAddModalWithPrefill(toAdd);
              }}
            >
              <Plus size={15} /> Add to Portfolio
            </button>
          </div>
        )}

        {/* Investing App Selector / Quick Launch */}
        <div className="ed-pop-row" style={{ marginTop: "4px" }}>
          <b id="ed-pop-app-title">
            {activeBrokerApp ? "Your investing app" : "Which app did you use?"}
          </b>
          {activeBrokerApp && (
            <button
              type="button"
              className="ed-pop-btn"
              onClick={() => {
                setIsChangingApp(true);
                setSelectedApp("");
                try {
                  localStorage.removeItem(`app:${ticker}`);
                } catch {}
              }}
            >
              Change app
            </button>
          )}
        </div>

        <div
          className="ed-pop-apps"
          style={{ gridTemplateColumns: activeBrokerApp ? "1fr" : "1fr 1fr" }}
        >
          {(activeBrokerApp ? [activeBrokerApp] : quickApps).map((appName) => (
            <a
              key={appName}
              href={getBrokerDestinationUrl(
                appName,
                viewingAsset.name,
                ticker,
                viewingAsset.category
              )}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => {
                setSelectedApp(appName);
                setIsChangingApp(false);
                try {
                  localStorage.setItem(`app:${ticker}`, appName);
                } catch {}
                if (isOwnedInPortfolio && viewingAsset.brokerApp !== appName) {
                  const updated = { ...viewingAsset, brokerApp: appName };
                  setViewingAsset(updated);
                  void updateAsset(updated);
                }
              }}
            >
              {activeBrokerApp ? `Open ${appName} ↗` : appName}
            </a>
          ))}
        </div>

        {/* Bottom Actions */}
        {isOwnedInPortfolio && (
          <div className="ed-pop-row">
            <button
              type="button"
              className="ed-pop-btn"
              onClick={() => {
                const assetToEdit = viewingAsset;
                setViewingAsset(null);
                startEditing(assetToEdit);
              }}
            >
              Edit holding
            </button>
            <button
              type="button"
              className="ed-pop-btn del"
              onClick={() => {
                const assetToDelete = viewingAsset;
                setViewingAsset(null);
                setDeletingAsset(assetToDelete);
              }}
            >
              Delete holding
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
