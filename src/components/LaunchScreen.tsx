"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { Quicksand } from "next/font/google";
import { usePortfolio } from "@/context/PortfolioContext";

const quicksand = Quicksand({
  subsets: ["latin"],
  weight: ["500", "700"],
  display: "swap",
});

const BUBBLES = [
  { left: "0%", width: "5px", delay: "0.00s", duration: "2.4s" },
  { left: "37%", width: "12px", delay: "0.37s", duration: "2.9s" },
  { left: "74%", width: "6px", delay: "0.74s", duration: "3.4s" },
  { left: "14%", width: "13px", delay: "1.11s", duration: "3.9s" },
  { left: "51%", width: "7px", delay: "1.48s", duration: "2.4s" },
  { left: "88%", width: "14px", delay: "1.85s", duration: "2.9s" },
  { left: "28%", width: "8px", delay: "2.22s", duration: "3.4s" },
  { left: "65%", width: "15px", delay: "2.59s", duration: "3.9s" },
  { left: "5%", width: "9px", delay: "2.96s", duration: "2.4s" },
  { left: "42%", width: "16px", delay: "0.33s", duration: "2.9s" },
  { left: "79%", width: "10px", delay: "0.70s", duration: "3.4s" },
  { left: "19%", width: "17px", delay: "1.07s", duration: "3.9s" },
  { left: "56%", width: "11px", delay: "1.44s", duration: "2.4s" },
  { left: "93%", width: "5px", delay: "1.81s", duration: "2.9s" },
  { left: "33%", width: "12px", delay: "2.18s", duration: "3.4s" },
  { left: "70%", width: "6px", delay: "2.55s", duration: "3.9s" },
];

const WAVE_PATH =
  "M0 40q50 -36 100 0t100 0q50 -36 100 0t100 0q50 -36 100 0t100 0q50 -36 100 0t100 0V100H0Z";

export function LaunchScreen() {
  const pathname = usePathname();
  const { currentUserId } = usePortfolio();
  const [visible, setVisible] = useState(false);
  const [isFull, setIsFull] = useState(false);
  const [isDone, setIsDone] = useState(false);

  useEffect(() => {
    if (pathname === "/login") {
      document.documentElement.classList.remove("launch-pending");
      return;
    }
    if (!currentUserId) return;

    try {
      if (sessionStorage.getItem("mywealth_launched") === "1") {
        document.documentElement.classList.remove("launch-pending");
        return;
      }
      sessionStorage.setItem("mywealth_launched", "1");
    } catch {
      // ignore storage errors
    }

    setVisible(true);
    setIsFull(false);
    setIsDone(false);

    let rafId = 0;
    let clearPendingRaf = 0;
    let doneTimer = 0;
    let unmountTimer = 0;
    const t0 = performance.now();

    clearPendingRaf = requestAnimationFrame(() => {
      document.documentElement.classList.remove("launch-pending");
    });

    const tick = (t: number) => {
      const p = Math.min(Math.max((t - t0) / 3400, 0), 1);
      if (p > 0.45) {
        setIsFull(true);
      }
      if (p < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        doneTimer = window.setTimeout(() => {
          setIsDone(true);
          unmountTimer = window.setTimeout(() => {
            setVisible(false);
          }, 820);
        }, 1100);
      }
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      cancelAnimationFrame(clearPendingRaf);
      clearTimeout(doneTimer);
      clearTimeout(unmountTimer);
    };
  }, [pathname, currentUserId]);

  if (!visible) return null;

  return (
    <div
      id="mywealth-launch"
      className={`${quicksand.className} ${isFull ? "full" : ""} ${isDone ? "done" : ""}`}
      role="status"
      aria-label="Loading MyWealth"
    >
      <div className="launch-sea">
        <svg className="launch-w a" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={WAVE_PATH} />
        </svg>
        <svg className="launch-w b" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={WAVE_PATH} />
        </svg>
        <svg className="launch-w c" viewBox="0 0 800 100" preserveAspectRatio="none" aria-hidden="true">
          <path d={WAVE_PATH} />
        </svg>
        <div className="launch-sea-fill" />
      </div>

      {BUBBLES.map((b, i) => (
        <span
          key={i}
          className="launch-bubble"
          style={{
            left: b.left,
            width: b.width,
            animationDelay: b.delay,
            animationDuration: b.duration,
          }}
          aria-hidden="true"
        />
      ))}

      <div className="launch-mid">
        <div className="launch-lg">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/logo.png" alt="MyWealth" />
        </div>
        <h1 className="launch-h1" aria-label="MyWealth">
          <span style={{ animationDelay: "0.3s" }}>My</span>
          <span style={{ animationDelay: "0.5s" }}>Wealth</span>
        </h1>
        <p className="launch-hi">
          Welcome<strong>{currentUserId}</strong>
        </p>
      </div>
    </div>
  );
}
