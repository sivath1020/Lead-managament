import React from 'react';

export interface DonutChartData {
  label: string;
  value: number;
  color: string;
}

const SOURCE_COLOR_MAP: Record<string, string> = {
  other: "#3B82F6",
  "meta ads": "#8B5CF6",
  website: "#10B981",
  instagram: "#EC4899",
  facebook: "#06B6D4",
  referral: "#F59E0B",
  whatsapp: "#22C55E",
  "walk-in": "#EF4444",
};

const SOURCE_FALLBACK_PALETTE = [
  "#3B82F6",
  "#8B5CF6",
  "#10B981",
  "#EC4899",
  "#06B6D4",
  "#F59E0B",
  "#22C55E",
  "#EF4444",
];

export function getSourceColor(source: string | null | undefined, index: number): string {
  const key = (source || "").trim().toLowerCase();
  if (key && SOURCE_COLOR_MAP[key]) {
    return SOURCE_COLOR_MAP[key];
  }
  return SOURCE_FALLBACK_PALETTE[index % SOURCE_FALLBACK_PALETTE.length];
}

interface DonutPerformanceChartProps {
  data: DonutChartData[];
  totalLabel?: string;
  emptyMessage?: string;
  size?: number;
}

export default function DonutPerformanceChart({
  data,
  totalLabel = "Total",
  emptyMessage = "No data available",
  size = 180,
}: DonutPerformanceChartProps) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  const strokeWidth = 24;
  const center = size / 2;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;

  let currentOffset = 0;

  if (data.length === 0) {
    return (
      <div className="flex items-center justify-center h-48 w-full text-slate-400 text-sm font-medium">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className="flex w-full min-w-0 flex-wrap items-center justify-center gap-x-5 gap-y-4">
      {/* Chart Section */}
      <div className="relative aspect-square max-w-full shrink-0" style={{ width: size }}>
        <svg aria-hidden="true" className="block h-full w-full" viewBox={`0 0 ${size} ${size}`}>
          {/* Background circle for 0 total or empty */}
          <circle
            cx={center}
            cy={center}
            r={radius}
            fill="transparent"
            stroke="#f1f5f9"
            strokeWidth={strokeWidth}
          />
          
          {total > 0 && data.map((item, i) => {
            if (item.value === 0) return null;
            const percentage = item.value / total;
            const dash = percentage * circumference;
            const space = circumference - dash;
            
            const segment = (
              <circle
                key={i}
                cx={center}
                cy={center}
                r={radius}
                fill="transparent"
                stroke={item.color}
                strokeWidth={strokeWidth}
                strokeDasharray={`${dash} ${space}`}
                strokeDashoffset={-currentOffset}
                transform={`rotate(-90 ${center} ${center})`}
                className="transition-all duration-700 ease-out"
                strokeLinecap={percentage > 0.02 ? "round" : "butt"} // Optional: round caps if segment is big enough
              />
            );
            
            currentOffset += dash;
            return segment;
          })}
        </svg>

        {/* Center Text */}
        <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
          <span className="text-3xl font-black text-[#081F3A] leading-none mb-1">
            {total}
          </span>
          <span className="text-[10px] uppercase font-bold tracking-wider text-slate-400 text-center px-2">
            {totalLabel}
          </span>
        </div>
      </div>

      {/* Legend Section */}
      <div className="min-w-0 flex-[1_1_14rem] divide-y divide-slate-100">
        {data.map((item, i) => {
          const rawPct = total > 0 ? (item.value / total) * 100 : 0;
          const percentageDisplay =
            rawPct === 0
              ? "0%"
              : rawPct < 0.1
                ? "<0.1%"
                : `${Number(rawPct.toFixed(1))}%`;
          return (
            <div key={i} className="grid grid-cols-[minmax(0,1fr)_auto_auto] items-baseline gap-x-3 py-2">
              <div className="flex min-w-0 items-baseline gap-2">
                <div 
                  className="size-2.5 shrink-0 self-center rounded-full" 
                  style={{ backgroundColor: item.color }}
                />
                <span className="min-w-0 text-sm font-medium text-slate-700 [overflow-wrap:anywhere]">
                  {item.label}
                </span>
              </div>
              
              <span className="text-right text-sm font-semibold tabular-nums text-slate-700">{item.value}</span>
              <span className="min-w-[3rem] text-right text-sm tabular-nums text-slate-600">{percentageDisplay}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
