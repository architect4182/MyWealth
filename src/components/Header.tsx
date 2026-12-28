"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ChartNoAxesCombined,
  Wallet,
  Landmark,
  Database,
  LogOut,
  User,
  Loader2,
  Sun,
  Moon,
  Plus,
  TrendingUp,
  Building2,
} from "lucide-react";
import { usePortfolio } from "@/context/PortfolioContext";
import { MyWealthLogo } from "@/components/MyWealthLogo";

function IosCurrencyToggle({
  checked,
  onToggle,
  rate,
}: {
  checked: boolean;
  onToggle: () => void;
  rate: number;
}) {
  return (
    <div
      className="ios-toggle-pill"
      onClick={onToggle}
      role="button"
      tabIndex={0}
      title={
        checked
          ? `Displaying US Dollar holdings in Rupee (₹) at live $1 = ₹${rate.toFixed(2)}. Click to switch to USD ($).`
          : `Displaying US Dollar holdings in USD ($). Click to switch to Rupee (₹) at live $1 = ₹${rate.toFixed(2)}.`
      }
    >
      <span className="ios-toggle-symbol">{checked ? "₹" : "$"}</span>
      <span className="ios-toggle-label">{checked ? "USD in ₹" : "USD ($)"}</span>
      <span className={`ios-switch ${checked ? "active" : ""}`}>
        <span className="ios-switch-knob" />
      </span>
    </div>
  );
}

function IosThemeToggle({
  isDark,
  onToggle,
}: {
  isDark: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      className={`liquid-glass-theme-toggle ${isDark ? "is-dark" : "is-light"}`}
      onClick={onToggle}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle();
        }
      }}
      role="switch"
      aria-checked={isDark}
      tabIndex={0}
      title={isDark ? "Dark Mode (Click for Light)" : "Light Mode (Click for Dark)"}
      aria-label={isDark ? "Switch to Light Mode" : "Switch to Dark Mode"}
      suppressHydrationWarning
    >
      <span className="liquid-glass-orb">
        {isDark ? (
          <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" className="liquid-glass-orb-icon">
            <defs>
              <linearGradient id="moonGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#f8fafc" />
                <stop offset="100%" stopColor="#cbd5e1" />
              </linearGradient>
            </defs>
            <path
              d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z"
              fill="url(#moonGrad)"
            />
            <circle cx="17.5" cy="5.5" r="1.1" fill="#fde68a" />
            <circle cx="20" cy="9" r="0.7" fill="#fef3c7" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true" className="liquid-glass-orb-icon">
            <defs>
              <radialGradient id="sunGrad" cx="45%" cy="40%" r="60%">
                <stop offset="0%" stopColor="#fde047" />
                <stop offset="65%" stopColor="#f59e0b" />
                <stop offset="100%" stopColor="#d97706" />
              </radialGradient>
            </defs>
            <circle cx="12" cy="12" r="5" fill="url(#sunGrad)" />
            <g stroke="#f59e0b" strokeWidth="2" strokeLinecap="round">
              <line x1="12" y1="2.2" x2="12" y2="4.4" />
              <line x1="12" y1="19.6" x2="12" y2="21.8" />
              <line x1="2.2" y1="12" x2="4.4" y2="12" />
              <line x1="19.6" y1="12" x2="21.8" y2="12" />
              <line x1="5.1" y1="5.1" x2="6.6" y2="6.6" />
              <line x1="17.4" y1="17.4" x2="18.9" y2="18.9" />
              <line x1="5.1" y1="18.9" x2="6.6" y2="17.4" />
              <line x1="17.4" y1="6.6" x2="18.9" y2="5.1" />
            </g>
          </svg>
        )}
      </span>
    </div>
  );
}

export const Header = React.memo(function Header({
  showSidePanel,
  setShowSidePanel,
}: {
  showSidePanel?: boolean;
  setShowSidePanel?: React.Dispatch<React.SetStateAction<boolean>>;
}) {
  const pathname = usePathname();
  const [addMenuOpen, setAddMenuOpen] = useState(false);
  const [isDockVisible, setIsDockVisible] = useState(true);
  const dockWrapRef = useRef<HTMLDivElement>(null);
  const dockNavRef = useRef<HTMLElement>(null);
  const dockMapRef = useRef<SVGFEImageElement>(null);
  const lastScrollYRef = useRef(0);

  useEffect(() => {
    const navEl = dockNavRef.current;
    const mapEl = dockMapRef.current;
    if (!navEl || !mapEl) return;
    const isChromium = typeof window !== "undefined" && Boolean((window as unknown as { chrome?: unknown }).chrome);
    if (!isChromium) return;

    const updateDisplacementMap = () => {
      const w = Math.max(1, Math.round(navEl.offsetWidth));
      const h = Math.max(1, Math.round(navEl.offsetHeight));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const img = ctx.createImageData(w, h);
      const r = h / 2;
      const bezel = 24;
      for (let j = 0; j < h; j++) {
        for (let i = 0; i < w; i++) {
          const dx = i + 0.5 - Math.min(Math.max(i + 0.5, r), w - r);
          const dy = j + 0.5 - r;
          const d = Math.hypot(dx, dy) || 1;
          const t = Math.min(Math.max((d - (r - bezel)) / bezel, 0), 1);
          const k = t * t;
          const o = (j * w + i) * 4;
          img.data[o] = Math.round(128 - (dx / d) * k * 127);
          img.data[o + 1] = Math.round(128 - (dy / d) * k * 127);
          img.data[o + 2] = 128;
          img.data[o + 3] = 255;
        }
      }
      ctx.putImageData(img, 0, 0);
      mapEl.setAttribute("href", canvas.toDataURL());
      mapEl.setAttribute("width", String(w));
      mapEl.setAttribute("height", String(h));
    };

    const ro = new ResizeObserver(updateDisplacementMap);
    ro.observe(navEl, { box: "border-box" });
    updateDisplacementMap();
    navEl.classList.add("has-refraction");

    return () => {
      ro.disconnect();
    };
  }, []);

  useEffect(() => {
    setAddMenuOpen(false);
    setIsDockVisible(true);
  }, [pathname]);

  useEffect(() => {
    let ticking = false;
    const handleScroll = () => {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(() => {
        const currentY = window.scrollY || document.documentElement.scrollTop || 0;
        const diff = currentY - lastScrollYRef.current;
        if (!addMenuOpen) {
          if (diff > 6 && currentY > 40) {
            setIsDockVisible(false);
          } else if (diff < -6 || currentY <= 40) {
            setIsDockVisible(true);
          }
        }
        lastScrollYRef.current = currentY;
        ticking = false;
      });
    };
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => window.removeEventListener("scroll", handleScroll);
  }, [addMenuOpen]);

  useEffect(() => {
    if (!addMenuOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (dockWrapRef.current && !dockWrapRef.current.contains(e.target as Node)) {
        setAddMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAddMenuOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [addMenuOpen]);

  const handleOpenAddType = (cat: "Indian Equities" | "Mutual Funds" | "FD / RD") => {
    setAddMenuOpen(false);
    setDefaultCategory(cat);
    setModal(true);
  };
  const {
    indianMarket,
    usMarket,
    showUsdInRupees,
    toggleUsdInRupees,
    theme,
    toggleTheme,
    usdInrRate,
    setDbModal,
    setMarketModal,
    setModal,
    setDefaultCategory,
    currentUserId,
    isLoggingOut,
    handleLogout,
  } = usePortfolio();

  const navigation = [
    { name: "Overview", href: "/", icon: LayoutDashboard },
    { name: "Stocks", href: "/stocks", icon: ChartNoAxesCombined },
    { name: "MF", href: "/mutual-funds", icon: Wallet },
    { name: "FD/RD", href: "/fd-rd", icon: Landmark },
  ];

  return (
    <>
      <header className="apple-island-header">
        {/* Left: Brand + Market Status */}
        <div className="apple-header-left">
          <Link href="/" style={{ textDecoration: "none", color: "inherit" }}>
            <MyWealthLogo size={42} textSize={18} />
          </Link>

          {/* Dual Live Stock Market Timings Capsule (Stocks page only) */}
          {pathname === "/stocks" && (
            <div
              className="apple-market-header-capsule"
              onClick={() => setMarketModal(true)}
              title="Stock Market Trading Sessions • Click for live hours & schedule"
            >
              <div
                className="apple-market-capsule-item"
                title={`${indianMarket.marketName}: ${indianMarket.label} • ${indianMarket.detail}`}
              >
                {indianMarket.status === "LIVE" ? (
                  <>
                    <span className="apple-live-radar-wrap">
                      <span className="apple-live-radar-ping" />
                      <span className="apple-live-radar-core" />
                    </span>
                    <span className="apple-market-code">NSE</span>
                    <span className="apple-market-state live">LIVE</span>
                  </>
                ) : (
                  <>
                    <span
                      className={`apple-live-dot ${indianMarket.isOpen
                        ? "pre-mkt"
                        : indianMarket.status === "HOLIDAY"
                          ? "holiday"
                          : "closed"
                        }`}
                    />
                    <span className="apple-market-code">NSE</span>
                    <span
                      className={`apple-market-state ${indianMarket.isOpen
                        ? "live"
                        : indianMarket.status === "HOLIDAY"
                          ? "holiday"
                          : "closed"
                        }`}
                    >
                      {indianMarket.status === "PRE-MARKET"
                        ? "PRE"
                        : indianMarket.status === "HOLIDAY"
                          ? "HOLIDAY"
                          : "CLOSED"}
                    </span>
                  </>
                )}
              </div>
              <span className="apple-capsule-divider">|</span>
              <div
                className="apple-market-capsule-item"
                title={`${usMarket.marketName}: ${usMarket.label} • ${usMarket.detail}`}
              >
                {usMarket.status === "LIVE" ? (
                  <>
                    <span className="apple-live-radar-wrap">
                      <span className="apple-live-radar-ping" />
                      <span className="apple-live-radar-core" />
                    </span>
                    <span className="apple-market-code">NYSE</span>
                    <span className="apple-market-state live">LIVE</span>
                  </>
                ) : (
                  <>
                    <span
                      className={`apple-live-dot ${usMarket.isOpen
                        ? "pre-mkt"
                        : usMarket.status === "HOLIDAY"
                          ? "holiday"
                          : "closed"
                        }`}
                    />
                    <span className="apple-market-code">NYSE</span>
                    <span
                      className={`apple-market-state ${usMarket.isOpen
                        ? "live"
                        : usMarket.status === "HOLIDAY"
                          ? "holiday"
                          : "closed"
                        }`}
                    >
                      {usMarket.status === "PRE-MARKET"
                        ? "PRE"
                        : usMarket.status === "AFTER-HOURS"
                          ? "AFTER"
                          : usMarket.status === "HOLIDAY"
                            ? "HOLIDAY"
                            : "CLOSED"}
                    </span>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Right: Theme Toggle + Currency Toggle + DB Setup */}
        <div className="apple-header-right">
          <IosThemeToggle
            isDark={theme === "dark"}
            onToggle={toggleTheme}
          />
          <IosCurrencyToggle
            checked={showUsdInRupees}
            onToggle={toggleUsdInRupees}
            rate={usdInrRate}
          />
          <button
            type="button"
            className="apple-circle-icon-btn"
            title="PostgreSQL Configuration"
            onClick={() => setDbModal(true)}
          >
            <Database size={15} />
          </button>
          {currentUserId ? (
            <div
              className="apple-user-combo-pill"
              title={`Signed in as ${currentUserId.toUpperCase()} (Click to sign out)`}
              suppressHydrationWarning
            >
              <div
                className="apple-combo-user-part"
                onClick={() => handleLogout()}
                style={{ cursor: "pointer" }}
                title="Click to sign out"
              >
                <User size={13} strokeWidth={2.2} />
                <span className="apple-user-label" suppressHydrationWarning>
                  {currentUserId.toUpperCase()}
                </span>
              </div>
              <span className="apple-combo-divider" aria-hidden="true" />
              <button
                type="button"
                className="apple-combo-signout-btn"
                title={isLoggingOut ? "Signing out…" : `Sign Out (${currentUserId.toUpperCase()})`}
                onClick={(e) => {
                  e.stopPropagation();
                  handleLogout();
                }}
                disabled={isLoggingOut}
                aria-label="Sign out"
                suppressHydrationWarning
              >
                {isLoggingOut ? <Loader2 size={13} className="apple-auth-spin" /> : <LogOut size={13} strokeWidth={2.2} />}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="apple-circle-icon-btn apple-signout-btn"
              title={isLoggingOut ? "Signing out…" : "Lock & Sign Out"}
              onClick={() => handleLogout()}
              disabled={isLoggingOut}
              aria-label="Sign out"
              suppressHydrationWarning
            >
              {isLoggingOut ? <Loader2 size={14} className="apple-auth-spin" /> : <LogOut size={14} />}
            </button>
          )}
        </div>

        {/* Route Navigation Luminous Micro-Glow Track */}
        <div className="apple-header-glow-track" aria-hidden="true">
          <div key={pathname} className="apple-header-glow-pulse" />
        </div>
      </header>

      {/* Bottom Floating Liquid Glass Dock */}
      <div
        ref={dockWrapRef}
        className={`lg-dock-wrap ${!isDockVisible && !addMenuOpen ? "is-hidden" : ""}`}
      >
        <div
          id="lg-dock-menu"
          className={addMenuOpen ? "open" : ""}
          role="menu"
          aria-label="Add asset"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => handleOpenAddType("Indian Equities")}
          >
            <i style={{ background: "linear-gradient(135deg,#0f766e,#064e45)" }}>
              <svg viewBox="0 0 24 24">
                <path d="M7 3v3M7 16v5M17 3v5M17 18v3" />
                <rect x="4.5" y="6" width="5" height="10" rx="1" />
                <rect x="14.5" y="8" width="5" height="10" rx="1" />
              </svg>
            </i>
            <span>
              <b>Add My Shares</b>
              <small>Shares you already own</small>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleOpenAddType("Mutual Funds")}
          >
            <i style={{ background: "linear-gradient(135deg,#0ea5e9,#0369a1)" }}>
              <svg viewBox="0 0 24 24">
                <path d="M11 3a9 9 0 1010 10H11z" />
                <path d="M15 3a7 7 0 016 6h-6z" />
              </svg>
            </i>
            <span>
              <b>Add My Funds</b>
              <small>SIPs and lump sums you’ve made</small>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => handleOpenAddType("FD / RD")}
          >
            <i style={{ background: "linear-gradient(135deg,#f59e0b,#d97706)" }}>
              <svg viewBox="0 0 24 24">
                <rect x="3" y="4" width="18" height="15" rx="2" />
                <circle cx="12" cy="11.5" r="3.5" />
                <path d="M12 8v2M7 19v2M17 19v2" />
              </svg>
            </i>
            <span>
              <b>Add My Deposits</b>
              <small>FDs and RDs you already have</small>
            </span>
          </button>
        </div>

        <nav ref={dockNavRef} className="lg-dock" aria-label="Main Navigation">
          {navigation.map(({ name, href, icon: Icon }) => {
            const isTabActive = pathname === href;
            return (
              <Link
                key={name}
                href={href}
                className="lg-dock-tab"
                aria-current={isTabActive ? "page" : undefined}
                aria-label={name}
                title={name}
              >
                <Icon size={19} strokeWidth={1.9} className="lg-dock-i" />
                <span>{name}</span>
              </Link>
            );
          })}
          <hr className="lg-dock-hr" />
          <button
            type="button"
            className="lg-dock-add"
            aria-label={addMenuOpen ? "Close add menu" : "Add asset"}
            aria-haspopup="menu"
            aria-expanded={addMenuOpen}
            title="Add Investment"
            onClick={() => setAddMenuOpen((prev) => !prev)}
          >
            <Plus size={20} strokeWidth={2.2} className="lg-dock-i" />
          </button>
        </nav>

        <svg width="0" height="0" style={{ position: "absolute" }} aria-hidden="true">
          <filter id="lg-dock-filter" x="0" y="0" width="100%" height="100%" colorInterpolationFilters="sRGB">
            <feImage ref={dockMapRef} x="0" y="0" preserveAspectRatio="none" result="m" />
            <feDisplacementMap in="SourceGraphic" in2="m" scale="44" xChannelSelector="R" yChannelSelector="G" />
          </filter>
        </svg>
      </div>
    </>
  );
});
