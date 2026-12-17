"use client";

import React from "react";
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

          {/* Dual Live Stock Market Timings Capsule */}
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

      {/* Bottom Floating iOS 26 Clear Liquid Glass Dock */}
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
          className="ios-dock-pill ios-dock-add-btn"
          aria-label="Add Investment"
          title="Add Investment"
          onClick={() => {
            if (pathname === "/fd-rd") {
              setDefaultCategory("FD / RD");
            } else if (pathname === "/mutual-funds") {
              setDefaultCategory("Mutual Funds");
            } else {
              setDefaultCategory("Indian Equities");
            }
            setModal(true);
          }}
        >
          <Plus size={18} strokeWidth={2.5} className="ios-dock-icon" />
          <span className="ios-dock-label">Add</span>
        </button>
      </nav>
    </>
  );
});
