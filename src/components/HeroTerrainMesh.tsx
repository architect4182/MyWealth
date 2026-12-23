"use client";

import React, { useEffect, useRef } from "react";

export function HeroTerrainMesh({ isDark }: { isDark: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let animId = 0;
    let t = 0;

    const resize = () => {
      const parent = canvas.parentElement;
      if (!parent) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = parent.clientWidth * dpr;
      canvas.height = parent.clientHeight * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener("resize", resize);

    const cols = 34;
    const rows = 16;

    const draw = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      ctx.clearRect(0, 0, w, h);

      t += 0.012;

      const pts: Array<Array<{ x: number; y: number }>> = [];
      const centerX = w * 0.56;
      const horizonY = h * 0.14;
      const baseSpreadX = w * 0.88;
      const depthSpanY = h * 0.82;

      for (let r = 0; r <= rows; r++) {
        const rowPts: Array<{ x: number; y: number }> = [];
        const v = r / rows; // 0 = far, 1 = near
        const persp = 0.42 + v * 0.62;
        const rowYBase = horizonY + Math.pow(v, 1.15) * depthSpanY;

        for (let c = 0; c <= cols; c++) {
          const u = c / cols - 0.5; // -0.5 to 0.5
          const x = centerX + u * baseSpreadX * persp;

          // Smooth rolling terrain elevation
          const hill =
            Math.sin(u * 4.2 + t * 0.8) * Math.cos(v * 3.1 - t * 0.5) * 26 +
            Math.sin((u + v) * 6.0 + t * 0.4) * 10 +
            Math.exp(-u * u * 6) * (1 - Math.abs(v - 0.45)) * 28;

          const y = rowYBase - hill * (0.4 + v * 0.6);
          rowPts.push({ x, y });
        }
        pts.push(rowPts);
      }

      ctx.lineWidth = 0.85;

      for (let r = 0; r < rows; r++) {
        const v = r / rows;
        const alpha =
          (isDark ? 0.22 : 0.14) *
          Math.sin(Math.min(1, v * 1.1) * Math.PI) *
          (0.65 + 0.35 * v);

        ctx.strokeStyle = isDark
          ? `rgba(45, 212, 191, ${alpha.toFixed(3)})`
          : `rgba(15, 118, 110, ${alpha.toFixed(3)})`;

        ctx.beginPath();
        for (let c = 0; c < cols; c++) {
          const p0 = pts[r][c];
          const p1 = pts[r][c + 1];
          const p2 = pts[r + 1][c];
          const p3 = pts[r + 1][c + 1];

          // Triangle mesh edges
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.lineTo(p3.x, p3.y);
          ctx.lineTo(p0.x, p0.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.lineTo(p3.x, p3.y);
        }
        ctx.stroke();
      }

      animId = window.requestAnimationFrame(draw);
    };

    animId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(animId);
      window.removeEventListener("resize", resize);
    };
  }, [isDark]);

  return (
    <canvas
      ref={canvasRef}
      className="hero-terrain-canvas"
      aria-hidden="true"
    />
  );
}
