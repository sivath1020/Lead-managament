import React from "react";
import Link from "next/link";

interface StatCardProps {
  title: string;
  value?: number;
  icon: React.ReactNode;
  colorClass: string; // E.g., 'blue', 'green', 'orange', 'red', 'purple', 'cyan', 'slate', 'yellow'
  href?: string;
}

const colorStyles: Record<
  string,
  { bg: string; border: string; text: string; waveOpacity: string }
> = {
  blue: {
    bg: "from-blue-50 to-blue-100",
    border: "border-blue-200",
    text: "text-blue-700",
    waveOpacity: "opacity-40",
  },
  purple: {
    bg: "from-purple-50 to-fuchsia-100",
    border: "border-purple-200",
    text: "text-purple-700",
    waveOpacity: "opacity-40",
  },
  cyan: {
    bg: "from-cyan-50 to-teal-100",
    border: "border-cyan-200",
    text: "text-teal-700",
    waveOpacity: "opacity-40",
  },
  orange: {
    bg: "from-amber-50 to-orange-100",
    border: "border-orange-200",
    text: "text-orange-700",
    waveOpacity: "opacity-40",
  },
  slate: {
    bg: "from-slate-50 to-slate-100",
    border: "border-slate-200",
    text: "text-slate-700",
    waveOpacity: "opacity-40",
  },
  green: {
    bg: "from-emerald-50 to-green-100",
    border: "border-green-200",
    text: "text-green-700",
    waveOpacity: "opacity-40",
  },
  red: {
    bg: "from-pink-50 to-rose-100",
    border: "border-pink-200",
    text: "text-pink-700",
    waveOpacity: "opacity-40",
  },
  yellow: {
    bg: "from-yellow-50 to-amber-100",
    border: "border-yellow-200",
    text: "text-yellow-700",
    waveOpacity: "opacity-40",
  },
};

export default function StatCard({ title, value, icon, colorClass, href }: StatCardProps) {
  const theme = colorStyles[colorClass] || colorStyles.slate;

  const cardContent = (
    <div
      className={`h-full p-4 sm:p-5 rounded-2xl border ${theme.border} bg-gradient-to-br ${theme.bg} flex flex-col items-center justify-between text-center gap-2.5 sm:gap-3 shadow-sm hover:shadow-md transition-all duration-300 hover:-translate-y-1 relative overflow-hidden group ${
        href ? "cursor-pointer" : ""
      }`}
    >
      {/* Abstract decorative wave shape */}
      <svg
        className={`absolute bottom-0 left-0 w-full h-auto ${theme.waveOpacity} text-white pointer-events-none`}
        viewBox="0 0 1440 320"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path
          fill="currentColor"
          fillOpacity="1"
          d="M0,224L48,229.3C96,235,192,245,288,240C384,235,480,213,576,208C672,203,768,213,864,229.3C960,245,1056,267,1152,261.3C1248,256,1344,224,1392,208L1440,192L1440,320L1392,320C1344,320,1248,320,1152,320C1056,320,960,320,864,320C768,320,672,320,576,320C480,320,384,320,288,320C192,320,96,320,48,320L0,320Z"
        />
      </svg>
      <div className="absolute -right-6 -top-6 w-28 h-28 bg-white/25 rounded-full blur-2xl group-hover:bg-white/35 transition-colors pointer-events-none" />

      {/* Top: Centered Icon Container */}
      <div
        className={`shrink-0 w-10 h-10 sm:w-11 sm:h-11 flex items-center justify-center relative z-10 transition-transform duration-300 group-hover:scale-110 ${theme.text}`}
      >
        {icon}
      </div>

      {/* Middle: Centered Title */}
      <p
        className={`relative z-10 ${theme.text} text-[11px] sm:text-xs font-extrabold uppercase tracking-wider leading-tight line-clamp-2`}
      >
        {title}
      </p>

      {/* Bottom: Large Bold Count */}
      <p
        className={`relative z-10 ${theme.text} text-[clamp(1.625rem,1.25rem+1.1vw,2.25rem)] leading-none font-black tracking-tight tabular-nums`}
      >
        {value?.toLocaleString() ?? "—"}
      </p>
    </div>
  );

  if (href) {
    return (
      <Link href={href} className="block h-full">
        {cardContent}
      </Link>
    );
  }

  return cardContent;
}
