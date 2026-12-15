"use client";

import React, { useState, useMemo, useEffect } from "react";
import { ChevronDown } from "lucide-react";

export interface DestinationBreakdownItem {
  destination: string;
  count: number;
  percentage: number;
}

export interface DestinationBreakdownPeriod {
  items: DestinationBreakdownItem[];
  totalLeads: number;
}

export interface TopDestinationsTrendData {
  availableYears?: number[];
  thisMonth: DestinationBreakdownPeriod;
  thisYear: DestinationBreakdownPeriod;
  custom?: DestinationBreakdownPeriod | null;
}

const DESTINATION_PALETTE = [
  "#3B82F6", // First destination: Blue
  "#8B5CF6", // Second destination: Purple
  "#10B981", // Third destination: Emerald Green
  "#F59E0B", // Fourth destination: Amber Orange
  "#EC4899", // Fifth destination: Pink
  "#CBD5E1", // Others: Light Slate Grey
];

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

interface TopDestinationsChartProps {
  topDestinationsTrend?: TopDestinationsTrendData;
}

export default function TopDestinationsChart({ topDestinationsTrend }: TopDestinationsChartProps) {
  const [period, setPeriod] = useState<"thisMonth" | "thisYear" | "custom">("thisMonth");
  const [previousPeriod, setPreviousPeriod] = useState<"thisMonth" | "thisYear" | "custom">("thisMonth");
  const [showCustomPanel, setShowCustomPanel] = useState(false);

  const availableYears = useMemo(() => {
    if (topDestinationsTrend?.availableYears && topDestinationsTrend.availableYears.length > 0) {
      return topDestinationsTrend.availableYears;
    }
    return [new Date().getFullYear()];
  }, [topDestinationsTrend?.availableYears]);

  const [draftMonth, setDraftMonth] = useState<string>("all");
  const [draftYear, setDraftYear] = useState<string>(() => String(availableYears[0] || new Date().getFullYear()));
  const [appliedLabel, setAppliedLabel] = useState<string>("Custom");
  const [customData, setCustomData] = useState<DestinationBreakdownPeriod | null>(null);
  const [isApplying, setIsApplying] = useState(false);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  useEffect(() => {
    if (availableYears.length > 0 && !availableYears.includes(Number(draftYear))) {
      setDraftYear(String(availableYears[0]));
    }
  }, [availableYears, draftYear]);

  const activeData: DestinationBreakdownPeriod = useMemo(() => {
    if (period === "custom" && customData) {
      return customData;
    }
    if (!topDestinationsTrend) {
      return { items: [], totalLeads: 0 };
    }
    return period === "thisYear" ? topDestinationsTrend.thisYear : topDestinationsTrend.thisMonth;
  }, [topDestinationsTrend, period, customData]);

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
      const res = await fetch(
        `/api/dashboard?destYear=${encodeURIComponent(draftYear)}&destMonth=${encodeURIComponent(draftMonth)}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json?.topDestinationsTrend?.custom) {
          setCustomData(json.topDestinationsTrend.custom);
          const monthObj = MONTH_OPTIONS.find((m) => m.value === draftMonth);
          const monthShort = draftMonth === "all" ? "All Months" : monthObj?.label.slice(0, 3) || draftMonth;
          setAppliedLabel(`${monthShort} ${draftYear}`);
          setPeriod("custom");
          setShowCustomPanel(false);
          setHoveredIndex(null);
        }
      }
    } catch (err) {
      console.error("Failed to fetch custom top destinations:", err);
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

  // Donut geometry
  const size = 176;
  const strokeWidth = 26;
  const center = size / 2;
  const radius = center - strokeWidth / 2;
  const circumference = 2 * Math.PI * radius;

  const segments = useMemo(() => {
    let accumulated = 0;
    return activeData.items.map((item, idx) => {
      const fraction = activeData.totalLeads > 0 ? item.count / activeData.totalLeads : 0;
      const dashLength = fraction * circumference;
      const dashOffset = -accumulated * circumference;
      accumulated += fraction;
      const color =
        item.destination === "Others"
          ? DESTINATION_PALETTE[5]
          : DESTINATION_PALETTE[idx % 5];
      return {
        ...item,
        color,
        dashLength,
        dashOffset,
      };
    });
  }, [activeData, circumference]);

  const hoveredSegment = hoveredIndex !== null ? segments[hoveredIndex] : null;

  return (
    <div className="w-full flex flex-col">
      {/* Top-right Compact Blue Filter Dropdown */}
      <div className="flex flex-col items-end gap-2 mb-4">
        <div className="relative inline-block">
          <select
            aria-label="Select top destinations time period"
            value={showCustomPanel ? "custom" : period}
            onChange={(e) => handlePeriodChange(e.target.value)}
            className="appearance-none bg-blue-50 hover:bg-blue-100/80 border border-blue-200 text-blue-700 text-xs font-semibold rounded-lg pl-3 pr-7 py-1.5 cursor-pointer focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition"
          >
            <option value="thisMonth">This Month</option>
            <option value="thisYear">This Year</option>
            <option value="custom">{period === "custom" && customData ? appliedLabel : "Custom"}</option>
          </select>
          <ChevronDown
            size={14}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-blue-500 pointer-events-none"
          />
        </div>

        {/* Compact Custom Date Panel */}
        {showCustomPanel && (
          <div className="w-full sm:w-auto bg-slate-50 border border-slate-200 rounded-xl p-2.5 flex flex-wrap items-center justify-end gap-2 shadow-xs">
            <select
              aria-label="Select custom destination month"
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
              aria-label="Select custom destination year"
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

      {/* Content Area: Donut Left, Breakdown Right */}
      {activeData.totalLeads === 0 || segments.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-400 font-medium">
          No destination data available for the selected period.
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
          {/* Donut Chart */}
          <div className="relative shrink-0 flex items-center justify-center" onMouseLeave={() => setHoveredIndex(null)}>
            <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
              <circle
                cx={center}
                cy={center}
                r={radius}
                fill="none"
                stroke="#F1F5F9"
                strokeWidth={strokeWidth}
              />
              {segments.map((seg, idx) => {
                const isHovered = hoveredIndex === idx;
                return (
                  <circle
                    key={seg.destination}
                    cx={center}
                    cy={center}
                    r={radius}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={isHovered ? strokeWidth + 4 : strokeWidth}
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={seg.dashOffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredIndex(idx)}
                  />
                );
              })}
            </svg>

            {/* Center Total Count */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center px-2">
              <span className="text-2xl font-black text-[#081F3A] tabular-nums leading-none">
                {activeData.totalLeads.toLocaleString()}
              </span>
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 mt-1">
                Total Leads
              </span>
            </div>

            {/* Segment Hover Tooltip */}
            {hoveredSegment && (
              <div className="absolute -top-2 left-1/2 -translate-x-1/2 -translate-y-full z-20 pointer-events-none bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-lg px-3 py-1.5 text-xs whitespace-nowrap">
                <span className="font-bold text-[#081F3A]">{hoveredSegment.destination}:</span>{" "}
                <span className="font-bold text-blue-700 tabular-nums">{hoveredSegment.count}</span>{" "}
                <span className="text-slate-400">({hoveredSegment.percentage}%)</span>
              </div>
            )}
          </div>

          {/* Destination Breakdown List */}
          <div className="w-full flex-1 min-w-0 space-y-2.5">
            {segments.map((seg, idx) => {
              const isHovered = hoveredIndex === idx;
              return (
                <div
                  key={seg.destination}
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                  className={`flex items-center justify-between gap-3 px-2.5 py-1.5 rounded-lg transition-colors cursor-default ${
                    isHovered ? "bg-blue-50/70" : "hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: seg.color }}
                    />
                    <span className="text-xs sm:text-sm font-semibold text-slate-700 truncate">
                      {seg.destination}
                    </span>
                  </div>
                  <div className="flex items-center gap-2.5 shrink-0 text-xs sm:text-sm tabular-nums">
                    <span className="text-slate-400 font-medium">{seg.percentage}%</span>
                    <span className="font-bold text-[#081F3A] min-w-[24px] text-right">
                      {seg.count.toLocaleString()}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
