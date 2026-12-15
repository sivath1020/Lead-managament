"use client";

import { useState } from "react";
import { ChevronDown, ChevronUp } from "lucide-react";

export default function CollapsibleDashboardSection({
  children,
  title,
  defaultOpen = false,
  alwaysOpen = false,
  onOpenChange,
  className = "",
  backgroundDecoration = null
}: any) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={`bg-white/90 backdrop-blur-md p-6 sm:p-7 rounded-2xl shadow-sm border border-slate-200/60 transition-shadow relative overflow-hidden flex flex-col min-w-0 ${className}`}>
      {backgroundDecoration}

      {alwaysOpen ? (
        <div className="relative z-10">{title}</div>
      ) : (
        <div
          className="flex items-center justify-between cursor-pointer group relative z-10 select-none"
          onClick={() => {
            setIsOpen(!isOpen);
            onOpenChange?.(!isOpen);
          }}
          role="button"
          aria-expanded={isOpen}
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key !== "Enter" && event.key !== " ") return;
            event.preventDefault();
            setIsOpen(!isOpen);
            onOpenChange?.(!isOpen);
          }}
        >
          <div className="flex-1 w-full">
            {title}
          </div>
          <div className="ml-4 flex-shrink-0 text-slate-400 group-hover:text-slate-700 transition-colors flex items-center justify-center p-1 rounded-full hover:bg-slate-100">
            {isOpen ? <ChevronUp size={20} /> : <ChevronDown size={20} />}
          </div>
        </div>
      )}

      <div
        inert={!alwaysOpen && !isOpen}
        className={`transition-all duration-300 ease-in-out relative z-10 flex-1 flex flex-col w-full ${alwaysOpen ? "mt-6" : isOpen ? "opacity-100 max-h-[1500px] mt-6" : "opacity-0 max-h-0 overflow-hidden mt-0"}`}
      >
        {children}
      </div>
    </div>
  );
}
