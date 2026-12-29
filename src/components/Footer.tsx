"use client";

import React from "react";

export const Footer = React.memo(function Footer() {
  return (
    <div className="mw-footer-wrap">
      <footer className="mw-footer" aria-label="MyWealth Footer">
        <div className="mw-footer-top">
          <h2>
            Your wealth, <span>in one clear view.</span>
          </h2>
        </div>
        <div className="mw-footer-info">
          <span>NSE · BSE · NASDAQ · NYSE · AMFI · USD/INR</span>
          <span>
            Created by Chay ·{" "}
            <a
              href="https://github.com/architect4182"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub ↗
            </a>
          </span>
        </div>
        <p className="mw-footer-note">
          © 2026 MyWealth. For personal tracking only, not financial or investment advice.
        </p>
        <div className="mw-footer-word" aria-hidden="true">
          MyWealth
        </div>
      </footer>
    </div>
  );
});
