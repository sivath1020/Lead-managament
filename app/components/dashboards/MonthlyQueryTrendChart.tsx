"use client";

import React, { useState, useRef, useEffect, useMemo } from "react";
import { ChevronDown } from "lucide-react";

export interface QueryTrendPoint {
  label: string;
  shortLabel: string;
  total: number | null;
  converted: number | null;
}

export interface QueryTrendPeriodData {
  items: QueryTrendPoint[];
  totalQueries: number;
  totalConverted: number;
}

export interface QueryTrendData {
  availableYears?: number[];
  thisMonth: QueryTrendPeriodData;
  thisYear: QueryTrendPeriodData;
  custom?: QueryTrendPeriodData | null;
}

const MONTH_OPTIONS = [
  { value: "all", label: "All Months" },
  { value: "1", label: "January" },
  { value: "2", label: "February" },
  { value: "3", label: "March" },
  { value: "4", label: "April" },
  { value: "5", label: "May" },
  { value: "6", label: "June" },
  { value: "7", label: "July" },
  { value: "8", label: "August" },
  { value: "9", label: "September" },
  { value: "10", label: "October" },
  { value: "11", label: "November" },
  { value: "12", label: "December" },
];

interface MonthlyQueryTrendChartProps {
  queryTrend?: QueryTrendData;
}

function buildSmoothPath(points: { x: number; y: number }[], minY: number, maxY: number): string {
  if (points.length === 0) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;

  const clampY = (y: number) => Math.max(minY, Math.min(maxY, y));

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const tension = 0.22;
    const cp1x = p1.x + (p2.x - p0.x) * tension;
    const cp1y = clampY(p1.y + (p2.y - p0.y) * tension);
    const cp2x = p2.x - (p3.x - p1.x) * tension;
    const cp2y = clampY(p2.y - (p3.y - p1.y) * tension);

    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`;
  }
  return d;
}

export default function MonthlyQueryTrendChart({ queryTrend }: MonthlyQueryTrendChartProps) {
  const [period, setPeriod] = useState<"thisMonth" | "thisYear" | "custom">("thisMonth");
  const [previousPeriod, setPreviousPeriod] = useState<"thisMonth" | "thisYear" | "custom">("thisMonth");
  const [showCustomPanel, setShowCustomPanel] = useState(false);

  const availableYears = useMemo(() => {
    if (queryTrend?.availableYears && queryTrend.availableYears.length > 0) {
      return queryTrend.availableYears;
    }
    return [new Date().getFullYear()];
  }, [queryTrend?.availableYears]);

  const [draftMonth, setDraftMonth] = useState<string>("all");
  const [draftYear, setDraftYear] = useState<string>(() => String(availableYears[0] || new Date().getFullYear()));
  const [appliedLabel, setAppliedLabel] = useState<string>("Custom");
  const [customData, setCustomData] = useState<QueryTrendPeriodData | null>(null);
  const [isApplying, setIsApplying] = useState(false);

  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [containerWidth, setContainerWidth] = useState<number>(600);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(Number(draftYear))) {
      setDraftYear(String(availableYears[0]));
    }
  }, [availableYears, draftYear]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        if (entry.contentRect.width > 0) {
          setContainerWidth(entry.contentRect.width);
        }
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const activeData: QueryTrendPeriodData = useMemo(() => {
    if (period === "custom" && customData) {
      return customData;
    }
    if (!queryTrend) {
      return { items: [], totalQueries: 0, totalConverted: 0 };
    }
    return period === "thisYear" ? queryTrend.thisYear : queryTrend.thisMonth;
  }, [queryTrend, period, customData]);

  const items = activeData.items;

  // Chart coordinate system
  const svgWidth = Math.max(320, Math.round(containerWidth));
  const svgHeight = 220;
  const padLeft = 36;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 28;
  const plotWidth = Math.max(100, svgWidth - padLeft - padRight);
  const plotHeight = svgHeight - padTop - padBottom;

  const maxVal = useMemo(() => {
    let max = 0;
    for (const item of items) {
      if (item.total !== null && item.total > max) max = item.total;
      if (item.converted !== null && item.converted > max) max = item.converted;
    }
    if (max <= 4) return 4;
    // Nice rounded ceiling
    const step = Math.ceil(max / 4);
    return step * 4;
  }, [items]);

  const yTicks = [0, maxVal * 0.25, maxVal * 0.5, maxVal * 0.75, maxVal];

  const getX = (index: number) => {
    if (items.length <= 1) return padLeft + plotWidth / 2;
    return padLeft + (index / (items.length - 1)) * plotWidth;
  };

  const getY = (val: number) => {
    return padTop + plotHeight - (val / maxVal) * plotHeight;
  };

  const totalPoints = useMemo(() => {
    const pts: { x: number; y: number; index: number; val: number }[] = [];
    items.forEach((item, idx) => {
      if (item.total !== null) {
        pts.push({ x: getX(idx), y: getY(item.total), index: idx, val: item.total });
      }
    });
    return pts;
  }, [items, plotWidth, maxVal]);

  const convertedPoints = useMemo(() => {
    const pts: { x: number; y: number; index: number; val: number }[] = [];
    items.forEach((item, idx) => {
      if (item.converted !== null) {
        pts.push({ x: getX(idx), y: getY(item.converted), index: idx, val: item.converted });
      }
    });
    return pts;
  }, [items, plotWidth, maxVal]);

  const baselineY = padTop + plotHeight;
  const totalLinePath = useMemo(() => buildSmoothPath(totalPoints, padTop, baselineY), [totalPoints, padTop, baselineY]);
  const convertedLinePath = useMemo(() => buildSmoothPath(convertedPoints, padTop, baselineY), [convertedPoints, padTop, baselineY]);
  const totalAreaPath = useMemo(() => {
    if (totalPoints.length === 0) return "";
    const first = totalPoints[0];
    const last = totalPoints[totalPoints.length - 1];
    return `${totalLinePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
  }, [totalLinePath, totalPoints, baselineY]);

  const convertedAreaPath = useMemo(() => {
    if (convertedPoints.length === 0) return "";
    const first = convertedPoints[0];
    const last = convertedPoints[convertedPoints.length - 1];
    return `${convertedLinePath} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;
  }, [convertedLinePath, convertedPoints, baselineY]);

  // Responsive X-axis label thinning so labels never overlap
  const labelStep = useMemo(() => {
    const isMonthlyView = period === "thisMonth" || (period === "custom" && items.length > 12);
    const minLabelSpacing = isMonthlyView ? 28 : 36;
    const maxLabels = Math.max(2, Math.floor(plotWidth / minLabelSpacing));
    return Math.max(1, Math.ceil(items.length / maxLabels));
  }, [items.length, plotWidth, period]);

  const handlePeriodChange = (val: string) => {
    setHoveredIndex(null);
    if (val === "custom") {
      setPreviousPeriod(period);
      setShowCustomPanel(true);
    } else {
      setShowCustomPanel(false);
      setPeriod(val as "thisMonth" | "thisYear");
    }
  };

  const handleApplyCustom = async () => {
    setIsApplying(true);
    try {
      const res = await fetch(`/api/dashboard?trendYear=${encodeURIComponent(draftYear)}&trendMonth=${encodeURIComponent(draftMonth)}`);
      if (res.ok) {
        const json = await res.json();
        if (json?.queryTrend?.custom) {
          setCustomData(json.queryTrend.custom);
          const monthObj = MONTH_OPTIONS.find((m) => m.value === draftMonth);
          const monthShort = draftMonth === "all" ? "All Months" : (monthObj?.label.slice(0, 3) || draftMonth);
          setAppliedLabel(`${monthShort} ${draftYear}`);
          setPeriod("custom");
          setShowCustomPanel(false);
          setHoveredIndex(null);
        }
      }
    } catch (err) {
      console.error("Failed to fetch custom query trend:", err);
    } finally {
      setIsApplying(false);
    }
  };

  const handleCancelCustom = () => {
    setShowCustomPanel(false);
    if (period === "custom" && !customData) {
      setPeriod(previousPeriod);
    }
  };

  const hoveredItem = hoveredIndex !== null ? items[hoveredIndex] : null;
  const hoveredX = hoveredIndex !== null ? getX(hoveredIndex) : 0;

  return (
    <div className="w-full flex flex-col">
      {/* Top-right Filter Control */}
      <div className="flex flex-col items-end gap-2 mb-3">
        <div className="relative inline-block">
          <select
            aria-label="Select query trend time period"
            value={showCustomPanel ? "custom" : period}
            onChange={(e) => handlePeriodChange(e.target.value)}
            className="appearance-none bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg pl-3 pr-7 py-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          >
            <option value="thisMonth">This Month</option>
            <option value="thisYear">This Year</option>
            <option value="custom">{period === "custom" && customData ? appliedLabel : "Custom"}</option>
          </select>
          <ChevronDown
            size={14}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
        </div>

        {/* Compact Custom Date Selection Panel */}
        {showCustomPanel && (
          <div className="w-full sm:w-auto bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-wrap items-center justify-end gap-2 shadow-xs">
            <select
              aria-label="Select custom month"
              value={draftMonth}
              onChange={(e) => setDraftMonth(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              {MONTH_OPTIONS.map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Select custom year"
              value={draftYear}
              onChange={(e) => setDraftYear(e.target.value)}
              className="bg-white border border-slate-200 text-slate-700 text-xs font-medium rounded-lg px-2.5 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              {availableYears.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleApplyCustom}
                disabled={isApplying}
                className="px-3 py-1.5 bg-[#081F3A] hover:bg-[#0B2B52] text-white text-xs font-semibold rounded-lg transition disabled:opacity-60 cursor-pointer"
              >
                {isApplying ? "Applying..." : "Apply"}
              </button>
              <button
                type="button"
                onClick={handleCancelCustom}
                disabled={isApplying}
                className="px-2.5 py-1.5 bg-white hover:bg-slate-100 border border-slate-200 text-slate-600 text-xs font-semibold rounded-lg transition cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Wave Area Chart Container */}
      <div
        ref={containerRef}
        className="relative w-full select-none"
        onMouseLeave={() => setHoveredIndex(null)}
      >
        <svg
          width={svgWidth}
          height={svgHeight}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          className="w-full h-auto overflow-visible"
        >
          <defs>
            <linearGradient id="mqt-blue-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#2563EB" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#2563EB" stopOpacity="0.01" />
            </linearGradient>
            <linearGradient id="mqt-green-grad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#16A34A" stopOpacity="0.22" />
              <stop offset="100%" stopColor="#16A34A" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          {/* Horizontal Grid Lines & Y-axis Labels */}
          {yTicks.map((tickVal, i) => {
            const y = getY(tickVal);
            return (
              <g key={i}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={svgWidth - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth="1"
                  strokeDasharray={i === 0 ? undefined : "3 3"}
                />
                <text
                  x={padLeft - 8}
                  y={y + 3.5}
                  textAnchor="end"
                  className="fill-slate-400 text-[10px] font-medium"
                >
                  {Math.round(tickVal)}
                </text>
              </g>
            );
          })}

          {/* Area Fills */}
          {totalAreaPath && <path d={totalAreaPath} fill="url(#mqt-blue-grad)" />}
          {convertedAreaPath && <path d={convertedAreaPath} fill="url(#mqt-green-grad)" />}

          {/* Smooth Wave Lines */}
          {totalLinePath && (
            <path
              d={totalLinePath}
              fill="none"
              stroke="#2563EB"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}
          {convertedLinePath && (
            <path
              d={convertedLinePath}
              fill="none"
              stroke="#16A34A"
              strokeWidth="2.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {/* Hover Vertical Guide Line */}
          {hoveredIndex !== null && hoveredItem && hoveredItem.total !== null && (
            <line
              x1={hoveredX}
              y1={padTop}
              x2={hoveredX}
              y2={baselineY}
              stroke="#94A3B8"
              strokeWidth="1"
              strokeDasharray="3 3"
            />
          )}

          {/* Data Point Markers (Total Queries) */}
          {totalPoints.map((pt) => {
            const isActive = hoveredIndex === pt.index;
            return (
              <circle
                key={`t-${pt.index}`}
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 5 : 2.5}
                fill={isActive ? "#2563EB" : "#FFFFFF"}
                stroke="#2563EB"
                strokeWidth={isActive ? 2 : 1.75}
                className="transition-all duration-150"
              />
            );
          })}

          {/* Data Point Markers (Converted Leads) */}
          {convertedPoints.map((pt) => {
            const isActive = hoveredIndex === pt.index;
            return (
              <circle
                key={`c-${pt.index}`}
                cx={pt.x}
                cy={pt.y}
                r={isActive ? 5 : 2.5}
                fill={isActive ? "#16A34A" : "#FFFFFF"}
                stroke="#16A34A"
                strokeWidth={isActive ? 2 : 1.75}
                className="transition-all duration-150"
              />
            );
          })}

          {/* X-Axis Labels */}
          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            if (idx % labelStep !== 0 && !isLast) return null;
            // Avoid crowding the last label if too close to previous shown label
            if (isLast && idx % labelStep !== 0 && idx % labelStep < Math.ceil(labelStep / 2)) {
              return null;
            }
            return (
              <text
                key={`x-${idx}`}
                x={getX(idx)}
                y={svgHeight - 6}
                textAnchor="middle"
                className="fill-slate-400 text-[10px] font-medium"
              >
                {item.shortLabel}
              </text>
            );
          })}

          {/* Invisible Interactive Hit Columns */}
          {items.map((item, idx) => {
            if (item.total === null) return null;
            const colW = items.length > 1 ? plotWidth / (items.length - 1) : plotWidth;
            const x = getX(idx) - colW / 2;
            return (
              <rect
                key={`hit-${idx}`}
                x={Math.max(padLeft, x)}
                y={padTop}
                width={Math.max(10, colW)}
                height={plotHeight}
                fill="transparent"
                className="cursor-pointer"
                onMouseEnter={() => setHoveredIndex(idx)}
                onClick={() => setHoveredIndex(idx)}
              />
            );
          })}
        </svg>

        {/* Interactive Tooltip */}
        {hoveredIndex !== null && hoveredItem && hoveredItem.total !== null && (
          <div
            className="absolute top-1 z-20 pointer-events-none bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-lg px-3 py-2 text-xs whitespace-nowrap"
            style={{
              left: `${Math.min(Math.max((hoveredX / svgWidth) * 100, 12), 88)}%`,
              transform: "translateX(-50%)",
            }}
          >
            <p className="font-bold text-[#081F3A] mb-1">{hoveredItem.label}</p>
            <p className="flex items-center justify-between gap-4 text-slate-600">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
                Total Queries:
              </span>
              <span className="font-bold text-[#081F3A] tabular-nums">{hoveredItem.total}</span>
            </p>
            <p className="flex items-center justify-between gap-4 text-slate-600 mt-0.5">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#16A34A]" />
                Converted:
              </span>
              <span className="font-bold text-[#16A34A] tabular-nums">{hoveredItem.converted ?? 0}</span>
            </p>
          </div>
        )}
      </div>

      {/* Dynamic Summary Counts */}
      <div className="flex flex-wrap items-center justify-center gap-6 mt-4 pt-3 border-t border-slate-100 text-xs sm:text-sm">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#2563EB] shrink-0" />
          <span className="text-slate-500 font-medium">Total Queries</span>
          <span className="font-black text-[#081F3A] tabular-nums">
            {activeData.totalQueries.toLocaleString()}
          </span>
        </div>
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-[#16A34A] shrink-0" />
          <span className="text-slate-500 font-medium">Converted</span>
          <span className="font-black text-[#16A34A] tabular-nums">
            {activeData.totalConverted.toLocaleString()}
          </span>
        </div>
      </div>
    </div>
  );
}
