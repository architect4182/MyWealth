"use client";

import React from "react";

export interface AllocationSlice {
  key: string;
  label: string;
  pct: number;
  color: string;
  highlightColor: string;
  shadowColor: string;
}

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? "0" : "1";
  return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArc} 0 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
}

export function AllocationRing3D({
  slices,
  activeKey,
  onHoverSlice,
}: {
  slices: AllocationSlice[];
  activeKey: string | null;
  onHoverSlice: (key: string | null) => void;
}) {
  const nonZero = slices.filter((s) => s.pct > 0);
  const primary =
    (activeKey ? nonZero.find((s) => s.key === activeKey) : null) ||
    [...nonZero].sort((a, b) => b.pct - a.pct)[0] ||
    slices[0];

  const size = 216;
  const cx = size / 2;
  const cy = size / 2;
  const radius = 78;
  const strokeWidth = 26;

  // Gap between segments in degrees
  const gapDeg = nonZero.length > 1 ? 8 : 0;
  const totalGap = gapDeg * nonZero.length;
  const usableDeg = Math.max(10, 360 - totalGap);

  let currentAngle = 52; // Start near 2 o'clock like the reference showcase
  const arcs = nonZero.map((slice) => {
    const sweep = Math.max(6, (slice.pct / 100) * usableDeg);
    const startAngle = currentAngle;
    const endAngle = currentAngle + sweep;
    currentAngle = endAngle + gapDeg;

    const midAngle = (startAngle + endAngle) / 2;
    const isSelected = activeKey === slice.key;
    const offset = isSelected ? 4 : 0;
    const rad = ((midAngle - 90) * Math.PI) / 180;
    const tx = Math.cos(rad) * offset;
    const ty = Math.sin(rad) * offset;

    return {
      ...slice,
      d: describeArc(cx, cy, radius, startAngle, endAngle),
      tx,
      ty,
      isSelected,
    };
  });

  return (
    <div className="alloc-ring-3d-wrap">
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        className="alloc-ring-3d-svg"
        role="img"
        aria-label="Asset allocation breakdown"
      >
        <defs>
          <filter id="ring3dShadow" x="-25%" y="-25%" width="150%" height="150%">
            <feDropShadow dx="0" dy="10" stdDeviation="8" floodColor="#0F172A" floodOpacity="0.16" />
          </filter>
          {nonZero.map((s) => (
            <linearGradient
              key={`grad-${s.key}`}
              id={`ringGrad-${s.key}`}
              x1="0%"
              y1="0%"
              x2="100%"
              y2="100%"
            >
              <stop offset="0%" stopColor={s.highlightColor} />
              <stop offset="55%" stopColor={s.color} />
              <stop offset="100%" stopColor={s.shadowColor} />
            </linearGradient>
          ))}
        </defs>

        {nonZero.length === 0 ? (
          <circle
            cx={cx}
            cy={cy}
            r={radius}
            fill="none"
            stroke="rgba(148, 163, 184, 0.22)"
            strokeWidth={strokeWidth}
          />
        ) : (
          <g filter="url(#ring3dShadow)">
            {arcs.map((arc) => (
              <g
                key={arc.key}
                transform={`translate(${arc.tx.toFixed(2)}, ${arc.ty.toFixed(2)})`}
                style={{ cursor: "pointer", transition: "transform 0.22s ease" }}
                onMouseEnter={() => onHoverSlice(arc.key)}
                onMouseLeave={() => onHoverSlice(null)}
              >
                <path
                  d={arc.d}
                  fill="none"
                  stroke={`url(#ringGrad-${arc.key})`}
                  strokeWidth={arc.isSelected ? strokeWidth + 3 : strokeWidth}
                  strokeLinecap="round"
                  style={{ transition: "stroke-width 0.2s ease" }}
                />
                {/* Subtle specular highlight edge for 3D cylindrical volume */}
                <path
                  d={arc.d}
                  fill="none"
                  stroke="rgba(255, 255, 255, 0.35)"
                  strokeWidth={4}
                  strokeLinecap="round"
                  style={{ pointerEvents: "none" }}
                />
              </g>
            ))}
          </g>
        )}
      </svg>

      <div className="alloc-ring-center">
        <span className="alloc-ring-pct">
          {nonZero.length > 0 ? `${primary.pct}%` : "0%"}
        </span>
        <span className="alloc-ring-label">
          {nonZero.length > 0 ? primary.label : "NO ASSETS"}
        </span>
      </div>
    </div>
  );
}
