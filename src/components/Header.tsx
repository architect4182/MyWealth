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
      <span className="liquid-glass-track-label">
        {isDark ? "Dark" : "Light"}
      </span>
      <span className="liquid-glass-orb">
        <span className="liquid-glass-orb-sheen" aria-hidden="true" />
        {isDark ? (
          <Sun size={15} strokeWidth={2.3} className="liquid-glass-orb-icon" />
        ) : (
          <Moon size={14} strokeWidth={2.3} fill="currentColor" className="liquid-glass-orb-icon" />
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
  const lastScrollYRef = useRef(0);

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
    { name: "Mutual Funds", href: "/mutual-funds", icon: Wallet },
    { name: "FD / RD", href: "/fd-rd", icon: Landmark },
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
        <div className="apple-header-right">fix t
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

      {/* Bottom Floating iOS 26 Clear Liquid Glass Dock */}
        <div
          ref={dockWrapRef}
          className={`ios-dock-wrap ${!isDockVisible && !addMenuOpen ? "is-hidden" : ""}`}
        >
          {addMenuOpen && (
            <div className="ios-dock-add-menu" role="menu" aria-label="Add investment options">
              <button
                type="button"
                role="menuitem"
                className="ios-dock-add-item"
                onClick={() => handleOpenAddType("Indian Equities")}
              >
                <span className="ios-dock-add-item-icon stocks">
                  <TrendingUp size={16} strokeWidth={2.3} />
                </span>
                <span className="ios-dock-add-item-text">
                  <strong>Stocks &amp; Equities</strong>
                  <small>NSE / BSE &amp; US Stocks</small>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="ios-dock-add-item"
                onClick={() => handleOpenAddType("Mutual Funds")}
              >
                <span className="ios-dock-add-item-icon mf">
                  <Wallet size={16} strokeWidth={2.3} />
                </span>
                <span className="ios-dock-add-item-text">
                  <strong>Mutual Funds</strong>
                  <small>SIP &amp; Lumpsum AMFI</small>
                </span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="ios-dock-add-item"
                onClick={() => handleOpenAddType("FD / RD")}
              >
                <span className="ios-dock-add-item-icon fdrd">
                  <Building2 size={16} strokeWidth={2.3} />
                </span>
                <span className="ios-dock-add-item-text">
                  <strong>FD / RD Deposits</strong>
                  <small>Fixed &amp; Recurring Bank Rates</small>
                </span>
              </button>
            </div>
          )}

          <nav className="ios-bottom-dock" aria-label="Main Navigation">
            <span className="ios-dock-sheen" aria-hidden="true" />
            {navigation.map(({ name, href, icon: Icon }) => {
              const isTabActive = pathname === href;
              return (
                <Link
                  key={name}
                  href={href}
                  className={`ios-dock-pill ${isTabActive ? "active" : ""}`}
                  style={{ textDecoration: "none" }}
                  aria-label={name}
                  title={name}
                >
                  <Icon size={18} strokeWidth={isTabActive ? 2.4 : 1.9} className="ios-dock-icon" />
                  <span className="ios-dock-label">{name}</span>
                </Link>
              );
            })}
            <span className="ios-dock-divider" aria-hidden="true" />
            <button
              type="button"
              className={`ios-dock-pill ios-dock-add-btn ${addMenuOpen ? "is-open" : ""}`}
              aria-label={addMenuOpen ? "Close Add Menu" : "Add Investment"}
              aria-expanded={addMenuOpen}
              title="Add Investment"
              onClick={() => setAddMenuOpen((prev) => !prev)}
            >
              <Plus size={18} strokeWidth={2.5} className="ios-dock-icon ios-dock-plus-icon" />
              <span className="ios-dock-label">{addMenuOpen ? "Close" : "Add"}</span>
            </button>
          </nav>
        </div>
      </>
      );
});
