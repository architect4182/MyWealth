"use client";

import React, { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

const ROUTE_ORDER = ["/", "/stocks", "/mutual-funds", "/fd-rd"];

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const prevPathRef = useRef<string>(pathname);

  useEffect(() => {
    const prevIdx = ROUTE_ORDER.indexOf(prevPathRef.current);
    const nextIdx = ROUTE_ORDER.indexOf(pathname);
    if (prevIdx !== -1 && nextIdx !== -1 && prevIdx !== nextIdx) {
      document.documentElement.style.setProperty("--dir", nextIdx > prevIdx ? "1" : "-1");
    }
    prevPathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    const handlePointerOrigin = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      const b = target?.closest("button, [role='button'], a");
      if (!b || b.closest(".modal-overlay") || b.closest("dialog")) return;
      const r = b.getBoundingClientRect();
      const root = document.documentElement.style;
      root.setProperty("--dx", `${Math.round(r.left + r.width / 2 - window.innerWidth / 2)}px`);
      root.setProperty("--dy", `${Math.round(r.top + r.height / 2 - window.innerHeight / 2)}px`);
    };

    document.addEventListener("click", handlePointerOrigin, true);
    return () => document.removeEventListener("click", handlePointerOrigin, true);
  }, []);

  return (
    <>
      <div
        key={`route-bar-${pathname}`}
        className="apple-route-progress-bar"
        aria-hidden="true"
      />
      <div key={pathname} className="apple-route-stage">
        {children}
      </div>
    </>
  );
}

