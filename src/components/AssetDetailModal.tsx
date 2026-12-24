"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { X, Plus } from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { StockLogoAvatar, getStockTicker, useResolvedStockTicker } from "@/components/Logos";
import { getQuickBrokerOptions, getBrokerDestinationUrl } from "@/utils/brokers";
import { AssetPosition } from "@/types/portfolio";
import { useAnimatedModal } from "@/hooks/useAnimatedModal";

interface ChartPoint {
  timestamp: number;
  date: string;
  price: number;
}

interface StockChartResponse {
  success: boolean;
  symbol: string;
  name: string;
  currency: "INR" | "USD";
  currentPrice: number;
  previousClose: number;
  change: number;
  changePercent: number;
  dayHigh: number;
  dayLow: number;
  fiftyTwoWeekHigh: number;
  fiftyTwoWeekLow: number;
  points: ChartPoint[];
  range: string;
  fundHouse?: string;
  schemeCategory?: string;
  schemeType?: string;
  schemeCode?: number | string;
  isin?: string;
  exchange?: string;
  marketState?: string;
}

const PERIODS = ["1D", "1W", "1M", "3M", "1Y", "ALL"] as const;
type Period = (typeof PERIODS)[number];

function buildSmoothPath(pts: { x: number; y: number }[]): string {
  if (pts.length === 0) return "";
  if (pts.length === 1) return `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  if (pts.length === 2) return `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)} L ${pts[1].x.toFixed(2)},${pts[1].y.toFixed(2)}`;

  let d = `M ${pts[0].x.toFixed(2)},${pts[0].y.toFixed(2)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const tension = 0.18;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = p1.y + (p2.y - p0.y) * tension;
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = p2.y - (p3.y - p1.y) * tension;

    d += ` C ${cp1x.toFixed(2)},${cp1y.toFixed(2)} ${cp2x.toFixed(2)},${cp2y.toFixed(2)} ${p2.x.toFixed(2)},${p2.y.toFixed(2)}`;
  }
  return d;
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
    syncAssetCurrentPrice,
  } = usePortfolio();

  const [selectedPeriod, setSelectedPeriod] = useState<Period>("1M");
  const [chartData, setChartData] = useState<StockChartResponse | null>(null);
  const [isLoadingChart, setIsLoadingChart] = useState(false);
  const [chartError, setChartError] = useState<string | null>(null);

  const [hoveredPoint, setHoveredPoint] = useState<ChartPoint | null>(null);
  const [hoverPosition, setHoverPosition] = useState<{ x: number; y: number } | null>(null);

  const [selectedApp, setSelectedApp] = useState<string>("");
  const [isChangingApp, setIsChangingApp] = useState<boolean>(false);
  const prevPriceRef = useRef<number | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);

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

  const fetchChart = useCallback(
    async (period: Period, silent = false) => {
      if (!viewingAsset) return;
      if (silent && (!marketStatus.isOpen || viewingAsset.category === "Mutual Funds")) {
        return;
      }

      if (!silent) {
        setIsLoadingChart(true);
        setChartError(null);
      }

      try {
        const queryParam = encodeURIComponent(viewingAsset.name);
        const catParam = encodeURIComponent(viewingAsset.category);
        let url = `/api/stock-chart?query=${queryParam}&category=${catParam}&range=${period}`;

        const codeMatch =
          viewingAsset.id?.match(/^(?:MF-)?(\d{5,7})$/i) ||
          viewingAsset.name.match(/\b(\d{5,7})\b/);
        if (codeMatch) {
          url += `&code=${encodeURIComponent(codeMatch[1])}`;
        } else if (viewingAsset.id?.startsWith("trending-")) {
          const trendSym = viewingAsset.id.replace("trending-", "").trim();
          if (trendSym) {
            url += `&symbol=${encodeURIComponent(trendSym)}`;
          }
        } else {
          let sym = ticker || getStockTicker(viewingAsset.name, viewingAsset.category);
          if (sym && sym !== viewingAsset.name && /^[A-Z0-9.^=-]{1,15}$/.test(sym)) {
            if (viewingAsset.category === "Indian Equities" && !sym.endsWith(".NS") && !sym.endsWith(".BO")) {
              sym += ".NS";
            }
            url += `&symbol=${encodeURIComponent(sym)}`;
          }
        }

        const res = await fetch(url, { cache: "no-store" });
        if (!res.ok) {
          throw new Error(`Chart data unavailable (${res.status})`);
        }

        const data: StockChartResponse = await res.json();
        if (!data.success || !data.points || data.points.length === 0) {
          throw new Error("No chart data points returned");
        }

        prevPriceRef.current = data.currentPrice;
        setChartData(data);

        if (
          data.currentPrice &&
          data.currentPrice > 0 &&
          !viewingAsset.id.startsWith("trending-") &&
          Math.abs(viewingAsset.currentPrice - data.currentPrice) > 0.0001
        ) {
          syncAssetCurrentPrice(viewingAsset.id, data.currentPrice);
        }
      } catch (err: unknown) {
        if (!silent) {
          const message = err instanceof Error ? err.message : "Failed to load live chart";
          setChartError(message);
        }
      } finally {
        if (!silent) setIsLoadingChart(false);
      }
    },
    [viewingAsset, ticker, marketStatus.isOpen, syncAssetCurrentPrice]
  );

  const fetchChartRef = useRef(fetchChart);
  fetchChartRef.current = fetchChart;
  const viewingAssetId = viewingAsset?.id || null;

  useEffect(() => {
    if (viewingAssetId) {
      prevPriceRef.current = viewingAsset?.currentPrice ?? null;
      void fetchChartRef.current(selectedPeriod, false);
    } else {
      setChartData(null);
      setHoveredPoint(null);
      setHoverPosition(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [viewingAssetId, selectedPeriod]);

  useEffect(() => {
    if (!viewingAsset) return;
    if (!marketStatus.isOpen || viewingAsset.category === "Mutual Funds") {
      return;
    }

    const pollInterval = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        fetchChart(selectedPeriod, true);
      }
    }, 30000);

    return () => window.clearInterval(pollInterval);
  }, [viewingAsset, selectedPeriod, fetchChart, marketStatus.isOpen]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && viewingAsset) {
        setViewingAsset(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [viewingAsset, setViewingAsset]);

  const chartWidth = 400;
  const chartHeight = 150;

  const activeCurrentPrice = chartData?.currentPrice ?? viewingAsset?.currentPrice ?? 0;
  const referencePrice = chartData?.previousClose || viewingAsset?.buyPrice || 0;

  const points = useMemo(() => {
    if (chartData?.points && chartData.points.length > 0) {
      return chartData.points;
    }
    if (viewingAsset) {
      const now = Math.floor(Date.now() / 1000);
      const prev = referencePrice || viewingAsset.buyPrice || activeCurrentPrice;
      return [
        { timestamp: now - 3600, date: "Prev", price: Number(prev.toFixed(2)) },
        { timestamp: now, date: "Live", price: Number(activeCurrentPrice.toFixed(2)) },
      ];
    }
    return [];
  }, [chartData, viewingAsset, referencePrice, activeCurrentPrice]);

  const displayPrice = hoveredPoint ? hoveredPoint.price : activeCurrentPrice;
  const periodStartPrice = chartData?.points?.[0]?.price || referencePrice;
  const baselineForChange = hoveredPoint ? periodStartPrice : referencePrice;
  const activeChange = displayPrice - baselineForChange;
  const activeChangePct = baselineForChange > 0 ? (activeChange / baselineForChange) * 100 : 0;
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

  let pathD = "";
  let areaD = "";
  let coordinates: { x: number; y: number; point: ChartPoint }[] = [];

  if (points.length >= 2) {
    const prices = points.map((p) => p.price);
    const minP = Math.min(...prices);
    const maxP = Math.max(...prices);
    const priceSpan = maxP - minP || 1;
    const yMin = minP - priceSpan * 0.1;
    const yMax = maxP + priceSpan * 0.15;
    const ySpan = yMax - yMin || 1;

    coordinates = points.map((p, i) => {
      const x = (i / (points.length - 1)) * chartWidth;
      const y = chartHeight - ((p.price - yMin) / ySpan) * chartHeight;
      return { x, y, point: p };
    });

    pathD = buildSmoothPath(coordinates);
    areaD = pathD ? `${pathD} L ${chartWidth},${chartHeight} L 0,${chartHeight} Z` : "";
  } else if (points.length === 1) {
    const p = points[0];
    const y = chartHeight * 0.55;
    coordinates = [
      { x: 0, y, point: p },
      { x: chartWidth, y, point: p },
    ];
    pathD = `M 0,${y.toFixed(2)} L ${chartWidth},${y.toFixed(2)}`;
    areaD = `${pathD} L ${chartWidth},${chartHeight} L 0,${chartHeight} Z`;
  }

  if (!viewingAsset) return null;

  const firstCoordinate = coordinates.length > 0 ? coordinates[0] : null;
  const activeHoverCoord =
    hoverPosition && hoveredPoint
      ? { x: hoverPosition.x, y: hoverPosition.y, point: hoveredPoint }
      : null;

  const handleChartMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (!svgRef.current || coordinates.length === 0) return;
    const rect = svgRef.current.getBoundingClientRect();
    const relX = Math.max(0, Math.min(rect.width, e.clientX - rect.left));
    const ratio = relX / rect.width;
    const index = Math.min(
      coordinates.length - 1,
      Math.max(0, Math.round(ratio * (coordinates.length - 1)))
    );
    const match = coordinates[index];
    if (match) {
      setHoveredPoint(match.point);
      setHoverPosition({ x: match.x, y: match.y });
    }
  };

  const handleChartMouseLeave = () => {
    setHoveredPoint(null);
    setHoverPosition(null);
  };

  const isChartProfit = isOwnedInPortfolio ? isPersonalPositive : isPositive;
  const strokeColor = isChartProfit ? "#08815a" : "#c62b45";
  const gradientId = `chartGrad_${viewingAsset.id}_${isChartProfit ? "gain" : "loss"}`;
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
      ? `${ticker}, AMFI NAV`
      : `${ticker}${chartData?.exchange ? `, ${chartData.exchange}` : ""}${
          marketStatus?.label ? ` · ${marketStatus.label.toLowerCase()}` : ""
        }`;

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
          {displayPrice.toLocaleString(undefined, {
            minimumFractionDigits: decimals,
            maximumFractionDigits: decimals,
          })}
        </div>
        <div className={`ed-pop-gain ${isPositive ? "up" : "down"}`}>
          {isPositive ? "▲" : "▼"} {currencySym}
          {Math.abs(activeChange).toFixed(decimals)} ({Math.abs(activeChangePct).toFixed(2)}%)
          {hoveredPoint ? ` · ${hoveredPoint.date}` : ""}
        </div>

        {/* Clean SVG Chart */}
        <div className="ed-pop-chart-wrap">
          {isLoadingChart && !chartData ? (
            <div className="ed-pop-chart-loading">Loading chart…</div>
          ) : chartError && points.length === 0 ? (
            <div className="ed-pop-chart-loading">{chartError}</div>
          ) : (
            <svg
              ref={svgRef}
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              preserveAspectRatio="none"
              className="ed-pop-svg"
              onMouseMove={handleChartMouseMove}
              onMouseLeave={handleChartMouseLeave}
              onTouchMove={(e) => {
                if (e.touches[0] && svgRef.current && coordinates.length > 0) {
                  const rect = svgRef.current.getBoundingClientRect();
                  const relX = Math.max(0, Math.min(rect.width, e.touches[0].clientX - rect.left));
                  const ratio = relX / rect.width;
                  const index = Math.min(
                    coordinates.length - 1,
                    Math.max(0, Math.round(ratio * (coordinates.length - 1)))
                  );
                  const match = coordinates[index];
                  if (match) {
                    setHoveredPoint(match.point);
                    setHoverPosition({ x: match.x, y: match.y });
                  }
                }
              }}
              onTouchEnd={handleChartMouseLeave}
              aria-label={`${viewingAsset.name} price chart`}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.16" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                </linearGradient>
              </defs>

              {firstCoordinate && (
                <line
                  x1={0}
                  y1={firstCoordinate.y}
                  x2={chartWidth}
                  y2={firstCoordinate.y}
                  stroke="currentColor"
                  strokeOpacity={0.14}
                  strokeDasharray="3 5"
                  strokeWidth="1"
                />
              )}

              {areaD && <path d={areaD} fill={`url(#${gradientId})`} />}

              {pathD && (
                <path
                  d={pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.6"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  vectorEffect="non-scaling-stroke"
                />
              )}

              {activeHoverCoord && (
                <g>
                  <line
                    x1={activeHoverCoord.x}
                    y1={0}
                    x2={activeHoverCoord.x}
                    y2={chartHeight}
                    stroke="currentColor"
                    strokeOpacity={0.22}
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <circle
                    cx={activeHoverCoord.x}
                    cy={activeHoverCoord.y}
                    r="5"
                    fill={strokeColor}
                    stroke="#FFFFFF"
                    strokeWidth="2"
                  />
                </g>
              )}
            </svg>
          )}
        </div>

        {/* Period Tabs */}
        <div className="ed-pop-tabs">
          {PERIODS.map((period) => (
            <button
              key={period}
              type="button"
              aria-pressed={selectedPeriod === period}
              onClick={() => setSelectedPeriod(period)}
            >
              {period === "ALL" ? "All" : period}
            </button>
          ))}
        </div>

        {points.length > 0 && (
          <small className="ed-pop-muted" style={{ display: "block", marginTop: "6px" }}>
            {points[0].date} — {points[points.length - 1].date}
          </small>
        )}

        {/* Position Card (if owned) OR Add CTA */}
        {isOwnedInPortfolio ? (
          <div className="ed-pop-pos">
            <span className="ed-pop-muted">Your value</span>
            <b className="ed-pop-v">{money(personalCurrentVal, viewingAsset.currency)}</b>
            <span className={`ed-pop-gain ${isPersonalPositive ? "up" : "down"}`}>
              {isPersonalPositive ? "+" : "−"}
              {money(Math.abs(personalPnl), viewingAsset.currency)} ({Math.abs(personalPnlPct).toFixed(2)}%) profit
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
          </div>
        ) : (
          <div style={{ margin: "18px 0" }}>
            <button
              type="button"
              className="ed-pop-add-btn"
              onClick={() => {
                const toAdd = {
                  name: chartData?.name || viewingAsset.name,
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
