"use client";

import React from "react";
import { Disc3 } from "lucide-react";
import { buildWheelDisplaySlices } from "@/lib/rng";
import { cn } from "@/lib/utils";

export { buildWheelDisplaySlices };

interface SlicePaletteItem {
  fill: string;
  text: string;
}

const BRIGHT_WHEEL_PALETTE: SlicePaletteItem[] = [
  { fill: "#6366F1", text: "#FFFFFF" }, // Electric Indigo
  { fill: "#EC4899", text: "#FFFFFF" }, // Neon Pink
  { fill: "#06B6D4", text: "#081C2E" }, // Bright Cyan
  { fill: "#F59E0B", text: "#140F05" }, // Luminous Gold
  { fill: "#10B981", text: "#04261B" }, // Vivid Emerald
  { fill: "#8B5CF6", text: "#FFFFFF" }, // Bright Violet
  { fill: "#F97316", text: "#180B03" }, // Bright Tangerine
  { fill: "#38BDF8", text: "#081C2E" }, // Radiant Sky
  { fill: "#E11D48", text: "#FFFFFF" }, // Vivid Rose
  { fill: "#A3E635", text: "#122104" }, // Bright Lime
];

function polarToCartesian(radius: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: radius * Math.cos(rad),
    y: radius * Math.sin(rad),
  };
}

function describeWedge(
  radius: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(radius, endAngle);
  const end = polarToCartesian(radius, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? "0" : "1";
  return [
    "M",
    "0",
    "0",
    "L",
    start.x.toFixed(3),
    start.y.toFixed(3),
    "A",
    radius,
    radius,
    "0",
    largeArcFlag,
    "0",
    end.x.toFixed(3),
    end.y.toFixed(3),
    "Z",
  ].join(" ");
}

function truncateLabel(label: string, maxChars: number): string {
  if (label.length <= maxChars) return label;
  return `${label.slice(0, Math.max(3, maxChars - 1))}…`;
}

export interface PrizeWheelProps {
  items: string[];
  rotation: number;
  transitionDurationSec?: number;
  spinning?: boolean;
  size?: "md" | "lg";
  centerLabel?: string;
  guaranteedWinners?: string[];
  maxSlices?: number;
  className?: string;
}

export function PrizeWheel({
  items,
  rotation,
  transitionDurationSec = 3.8,
  spinning = true,
  size = "lg",
  centerLabel,
  guaranteedWinners,
  maxSlices = 40,
  className,
}: PrizeWheelProps) {
  const displayItems = React.useMemo(
    () => buildWheelDisplaySlices(items, maxSlices, guaranteedWinners),
    [items, maxSlices, guaranteedWinners]
  );

  const count = displayItems.length;
  const sliceAngle = count > 0 ? 360 / count : 360;
  const outerR = 236;
  const hubR = count >= 24 ? 30 : 36;

  // Dynamic typography & max character limit so 40-130 slices stay crisp
  const fontSize =
    count <= 8
      ? 14.5
      : count <= 16
      ? 11.5
      : count <= 28
      ? 9.2
      : count <= 48
      ? 7.2
      : count <= 80
      ? 5.3
      : count <= 110
      ? 4.2
      : 3.6;

  const maxChars =
    count <= 8
      ? 18
      : count <= 16
      ? 16
      : count <= 32
      ? 14
      : count <= 64
      ? 12
      : 10;

  const sizeClass =
    size === "lg"
      ? "h-80 w-80 min-[440px]:h-96 min-[440px]:w-96 sm:h-[440px] sm:w-[440px] lg:h-[470px] lg:w-[470px]"
      : "h-68 w-68 sm:h-84 sm:w-84";

  const getSliceColor = (idx: number): SlicePaletteItem => {
    let pIdx = idx % BRIGHT_WHEEL_PALETTE.length;
    if (count > 1 && idx === count - 1 && pIdx === 0) {
      pIdx = 1;
    }
    return BRIGHT_WHEEL_PALETTE[pIdx];
  };

  return (
    <div className={cn("relative flex flex-col items-center select-none", className)}>
      {/* Crisp Custom SVG Championship Pointer Arrow */}
      <div
        aria-hidden="true"
        className="pointer-events-none relative z-20 -mb-6 drop-shadow-[0_6px_14px_rgba(0,0,0,0.65)]"
      >
        <svg width="46" height="48" viewBox="0 0 46 48" fill="none">
          <defs>
            <linearGradient id="luckyArrowGrad" x1="23" y1="2" x2="23" y2="45" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FEF08A" />
              <stop offset="55%" stopColor="#F59E0B" />
              <stop offset="100%" stopColor="#EA580C" />
            </linearGradient>
          </defs>
          <path
            d="M23 45L6 17C3.2 12.2 6.6 5 12.5 5H33.5C39.4 5 42.8 12.2 40 17L23 45Z"
            fill="url(#luckyArrowGrad)"
            stroke="#FFFFFF"
            strokeWidth="2.8"
            strokeLinejoin="round"
          />
          <circle cx="23" cy="15" r="4.5" fill="#1E1B4B" stroke="#FEF08A" strokeWidth="1.5" />
        </svg>
      </div>

      {/* Wheel Disc */}
      <div className={cn("relative", sizeClass)}>
        {/* Subtle luminous outer glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 rounded-full bg-gradient-to-tr from-[#6366F1]/35 via-[#EC4899]/25 to-[#06B6D4]/35 blur-lg"
        />

        <svg
          viewBox="-260 -260 520 520"
          className="relative h-full w-full drop-shadow-[0_20px_42px_rgba(9,8,24,0.6)]"
          style={{
            transform: `rotate(${rotation}deg)`,
            transition: spinning
              ? `transform ${transitionDurationSec}s cubic-bezier(0.12, 0.85, 0.14, 1)`
              : "none",
          }}
        >
          {/* Metallic outer bezel */}
          <circle
            cx="0"
            cy="0"
            r="252"
            fill="#1A183D"
            stroke="#818CF8"
            strokeWidth="4"
          />

          {/* Decorative bright LED rim dots */}
          {Array.from({ length: 24 }).map((_, dotIdx) => {
            const p = polarToCartesian(244, dotIdx * 15);
            return (
              <circle
                key={dotIdx}
                cx={p.x}
                cy={p.y}
                r={dotIdx % 2 === 0 ? 3.2 : 2.3}
                fill={dotIdx % 2 === 0 ? "#FDE047" : "#E0E7FF"}
              />
            );
          })}

          {count === 0 ? (
            <circle cx="0" cy="0" r={outerR} fill="#26234A" />
          ) : count === 1 ? (
            <>
              <circle
                cx="0"
                cy="0"
                r={outerR}
                fill={BRIGHT_WHEEL_PALETTE[0].fill}
              />
              <text
                x="0"
                y={-outerR * 0.56}
                fill="#FFFFFF"
                fontSize="16"
                fontWeight="700"
                textAnchor="middle"
                dominantBaseline="central"
              >
                {truncateLabel(displayItems[0], 18)}
              </text>
            </>
          ) : (
            displayItems.map((label, idx) => {
              const startAngle = idx * sliceAngle;
              const endAngle = (idx + 1) * sliceAngle;
              const midAngle = startAngle + sliceAngle / 2;
              const palette = getSliceColor(idx);

              // Flip labels on left half so text is never upside down
              const isLeftHalf = midAngle > 180;
              const textRotation = isLeftHalf ? midAngle + 90 : midAngle - 90;
              const labelX = isLeftHalf ? -(outerR - 14) : outerR - 14;
              const anchor = isLeftHalf ? "start" : "end";

              return (
                <g key={`${label}-${idx}`}>
                  <path
                    d={describeWedge(outerR, startAngle, endAngle)}
                    fill={palette.fill}
                    stroke="rgba(255,255,255,0.34)"
                    strokeWidth={count > 64 ? "0.55" : count > 24 ? "0.95" : "1.5"}
                  />
                  <text
                    x={labelX}
                    y="0"
                    fill={palette.text}
                    fontSize={fontSize}
                    fontWeight="700"
                    letterSpacing="0.01em"
                    textAnchor={anchor}
                    dominantBaseline="central"
                    transform={`rotate(${textRotation})`}
                    style={{
                      paintOrder: "stroke",
                      stroke:
                        palette.text === "#FFFFFF"
                          ? "rgba(15, 14, 38, 0.35)"
                          : "rgba(255, 255, 255, 0.25)",
                      strokeWidth: "0.7px",
                    }}
                  >
                    {truncateLabel(label, maxChars)}
                  </text>
                </g>
              );
            })
          )}

          {/* Inner Hub Cap */}
          <circle
            cx="0"
            cy="0"
            r={hubR}
            fill="#141232"
            stroke="#FDE047"
            strokeWidth="3"
          />
          {centerLabel && (
            <text
              x="0"
              y="0"
              fill="#FFFFFF"
              fontSize={count >= 24 ? "11" : "13"}
              fontWeight="800"
              textAnchor="middle"
              dominantBaseline="central"
            >
              {centerLabel}
            </text>
          )}
        </svg>

        {/* Center icon overlay when no numeric label */}
        {!centerLabel && (
          <div className="pointer-events-none absolute top-1/2 left-1/2 flex h-12 w-12 -translate-x-1/2 -translate-y-1/2 items-center justify-center text-[#FDE047]">
            <Disc3 className="h-5 w-5" aria-hidden="true" />
          </div>
        )}
      </div>

      {items.length > maxSlices && (
        <p className="mt-3 text-center text-[11px] text-[#A5A4C4]">
          Showing {maxSlices} representative wheel slices of {items.length} entries (all {items.length} entries appear in the zoom ticker &amp; cryptographic draw pool).
        </p>
      )}
    </div>
  );
}
