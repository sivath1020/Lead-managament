"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon, ArrowRight } from "lucide-react";
import { formatDateDDMMYYYY } from "@/app/lib/dateFormat";

interface EmployeeFollowupPanelProps {
  leads: any[];
  isTeamLeader?: boolean;
  splitLayout?: boolean;
  currentUserId?: string;
}

const AVATAR_COLORS = [
  "bg-blue-100 text-blue-700",
  "bg-purple-100 text-purple-700",
  "bg-emerald-100 text-emerald-700",
  "bg-amber-100 text-amber-700",
  "bg-pink-100 text-pink-700",
  "bg-cyan-100 text-cyan-700",
];

export function getISTDateString(dateInput: Date | string): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return "";
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(d);
}

function formatFollowupDateLabel(dateStr: string, todayStr: string): string {
  if (dateStr === todayStr) return "Today";
  return formatDateDDMMYYYY(dateStr);
}

function formatTime12h(timeStr: string | null | undefined): string {
  if (!timeStr) return "";
  const parts = timeStr.split(":");
  if (parts.length < 2) return timeStr;
  const h = parseInt(parts[0], 10);
  const m = parts[1];
  if (isNaN(h)) return timeStr;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 || 12;
  return `${h12}:${m} ${ampm}`;
}

export default function EmployeeFollowupPanel({
  leads,
  isTeamLeader = false,
  splitLayout = false,
  currentUserId = "",
}: EmployeeFollowupPanelProps) {
  const todayIST = useMemo(() => getISTDateString(new Date()), []);
  const [todayYear, todayMonth] = useMemo(() => {
    const [y, m] = todayIST.split("-").map(Number);
    return [y, m - 1];
  }, [todayIST]);

  const [viewYear, setViewYear] = useState<number>(todayYear);
  const [viewMonth, setViewMonth] = useState<number>(todayMonth);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [employeeFilter, setEmployeeFilter] = useState<string>("all");

  // Unique team members for Team Leader filter dropdown
  const teamEmployees = useMemo(() => {
    if (!isTeamLeader) return [];
    const map = new Map<string, string>();
    (leads || []).forEach((l) => {
      if (l.employee_id && l.employee?.name && l.employee_id !== currentUserId) {
        map.set(l.employee_id, l.employee.name);
      }
    });
    return Array.from(map.entries())
      .map(([id, name]) => ({ id, name }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [leads, isTeamLeader, currentUserId]);

  // Scope leads by employee filter (when Team Leader)
  const scopedLeads = useMemo(() => {
    if (!isTeamLeader || employeeFilter === "all") return leads || [];
    if (employeeFilter === "my") {
      return (leads || []).filter((l) => l.employee_id === currentUserId);
    }
    return (leads || []).filter((l) => l.employee_id === employeeFilter);
  }, [leads, isTeamLeader, employeeFilter, currentUserId]);

  // Extract all scheduled follow-ups
  const scheduledFollowups = useMemo(() => {
    return scopedLeads
      .filter((l) => {
        if (!l.next_followup_date) return false;
        const st = (l.status || "").toUpperCase();
        if (st === "CONVERTED" || st === "LOST") return false;
        return true;
      })
      .map((l) => {
        const dateKey = getISTDateString(l.next_followup_date);
        return {
          ...l,
          followupDateKey: dateKey,
        };
      })
      .filter((l) => Boolean(l.followupDateKey))
      .sort((a, b) => {
        const cmp = a.followupDateKey.localeCompare(b.followupDateKey);
        if (cmp !== 0) return cmp;
        return (a.next_followup_time || "23:59").localeCompare(b.next_followup_time || "23:59");
      });
  }, [scopedLeads]);

  const datesWithFollowups = useMemo(() => {
    const map = new Map<string, "overdue" | "today" | "upcoming">();
    scheduledFollowups.forEach((f) => {
      const status =
        f.followupDateKey < todayIST
          ? "overdue"
          : f.followupDateKey === todayIST
            ? "today"
            : "upcoming";
      const existing = map.get(f.followupDateKey);
      if (!existing || status === "today" || (status === "overdue" && existing === "upcoming")) {
        map.set(f.followupDateKey, status);
      }
    });
    return map;
  }, [scheduledFollowups, todayIST]);

  const displayedFollowups = useMemo(() => {
    if (selectedDate) {
      return scheduledFollowups.filter((f) => f.followupDateKey === selectedDate);
    }
    return scheduledFollowups.filter((f) => f.followupDateKey >= todayIST).slice(0, 6);
  }, [scheduledFollowups, selectedDate, todayIST]);

  const monthTitle = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).toLocaleDateString("en-US", {
      month: "long",
      year: "numeric",
    });
  }, [viewYear, viewMonth]);

  const calendarDays = useMemo(() => {
    const firstDayOfWeek = new Date(viewYear, viewMonth, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = [];
    for (let i = 0; i < firstDayOfWeek; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else {
      setViewMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else {
      setViewMonth((m) => m + 1);
    }
  };

  const handleReturnToToday = () => {
    setViewYear(todayYear);
    setViewMonth(todayMonth);
    setSelectedDate(null);
  };

  const panelClass = "min-w-0 border border-slate-200 bg-white p-5";

  return (
    <div className={splitLayout ? "grid min-w-0 items-stretch gap-5 @min-[49rem]:grid-cols-2" : `${panelClass} space-y-5`}>
      {/* Calendar Header */}
      <div className={splitLayout ? panelClass : undefined}>
        <div className="flex items-center justify-between mb-4 gap-2">
          <h3 className="text-[16px] font-bold text-[#081F3A] truncate">{monthTitle}</h3>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleReturnToToday}
              className="px-2 py-1 rounded-lg text-[11px] font-bold text-blue-600 bg-blue-50 hover:bg-blue-100 transition cursor-pointer mr-1"
            >
              Today
            </button>
            <button
              type="button"
              onClick={handlePrevMonth}
              aria-label="Previous month"
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#081F3A] hover:bg-slate-100 transition cursor-pointer"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              onClick={handleNextMonth}
              aria-label="Next month"
              className="p-1.5 rounded-lg text-slate-500 hover:text-[#081F3A] hover:bg-slate-100 transition cursor-pointer"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Weekday Headers */}
        <div className="grid grid-cols-7 text-center text-[11px] font-semibold text-slate-400 mb-2">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
            <div key={day} className="py-1">
              {day}
            </div>
          ))}
        </div>

        {/* Calendar Days Grid */}
        <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
          {calendarDays.map((day, idx) => {
            if (day === null) {
              return <div key={`empty-${idx}`} className="h-8" />;
            }
            const dateStr = `${viewYear}-${String(viewMonth + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
            const isToday = dateStr === todayIST;
            const isSelected = dateStr === selectedDate;
            const dotType = datesWithFollowups.get(dateStr);

            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => setSelectedDate(isSelected ? null : dateStr)}
                className={`relative h-8 w-8 mx-auto rounded-lg flex flex-col items-center justify-center font-semibold transition cursor-pointer ${
                  isToday
                    ? "bg-blue-600 text-white shadow-xs"
                    : isSelected
                      ? "bg-indigo-100 text-indigo-700 ring-1 ring-indigo-400"
                      : "text-slate-700 hover:bg-slate-100"
                }`}
              >
                <span>{day}</span>
                {dotType && (
                  <span
                    className={`w-1.5 h-1.5 rounded-full mt-0.5 ${
                      isToday
                        ? "bg-white"
                        : dotType === "overdue"
                          ? "bg-rose-500"
                          : "bg-blue-500"
                    }`}
                  />
                )}
              </button>
            );
          })}
        </div>
      </div>

      <div
        id={splitLayout ? "employee-followups" : undefined}
        className={splitLayout ? `${panelClass} flex scroll-mt-20 flex-col gap-3` : "border-t border-slate-100 pt-4 space-y-3"}
      >
        {/* Upcoming Follow-ups Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <h4 className="text-[15px] font-bold text-[#081F3A] truncate">
              {selectedDate
                ? `Follow-ups (${formatFollowupDateLabel(selectedDate, todayIST)})`
                : "Upcoming Follow-ups"}
            </h4>
            {selectedDate && (
              <button
                type="button"
                onClick={() => setSelectedDate(null)}
                className="text-[11px] font-semibold text-blue-600 hover:underline cursor-pointer"
              >
                Show all upcoming
              </button>
            )}
          </div>
        </div>

        {/* Team Leader Employee Filter */}
        {isTeamLeader && (
          <div>
            <select
              aria-label="Filter follow-ups by team member"
              value={employeeFilter}
              onChange={(e) => setEmployeeFilter(e.target.value)}
              className="w-full bg-slate-50 border border-slate-200 text-slate-700 text-xs font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500"
            >
              <option value="all">All Team Members</option>
              <option value="my">My Follow-ups</option>
              {teamEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Follow-ups List */}
        {displayedFollowups.length === 0 ? (
          <div className="py-8 text-center space-y-1.5 bg-slate-50/70 rounded-xl border border-slate-100">
            <CalendarIcon size={20} className="mx-auto text-slate-300" />
            <p className="text-xs font-medium text-slate-500">
              {selectedDate
                ? "No follow-ups scheduled for this date."
                : "No upcoming follow-ups scheduled."}
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {displayedFollowups.map((lead, idx) => {
              const name = lead.customer_name || lead.clientName || "Customer";
              const initials =
                name
                  .split(" ")
                  .filter(Boolean)
                  .slice(0, 2)
                  .map((p: string) => p[0]?.toUpperCase())
                  .join("") || "C";
              const avatarClass = AVATAR_COLORS[idx % AVATAR_COLORS.length];
              const dateLabel = formatFollowupDateLabel(lead.followupDateKey, todayIST);
              const timeLabel = formatTime12h(lead.next_followup_time);

              const isOverdue = lead.followupDateKey < todayIST;
              const isTodayItem = lead.followupDateKey === todayIST;

              return (
                <Link
                  key={lead.id}
                  href={`/dashboard/leads/${lead.id}`}
                  className={`group flex gap-2.5 rounded-xl border border-slate-100 p-2.5 transition hover:border-blue-200 hover:bg-blue-50/30 ${isTeamLeader ? "flex-col items-start" : "items-center justify-between"}`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${avatarClass}`}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <p className={`text-xs font-bold text-[#081F3A] group-hover:text-blue-700 ${isTeamLeader ? "[overflow-wrap:anywhere]" : "truncate"}`}>
                        {name}
                      </p>
                      <p className={`text-[11px] text-slate-500 ${isTeamLeader ? "[overflow-wrap:anywhere]" : "truncate"}`}>
                        {lead.lead_number ? `${lead.lead_number} • ` : ""}
                        {lead.destination || "No destination"}
                      </p>
                      {isTeamLeader && lead.employee?.name && (
                        <p className="text-[10px] font-medium text-slate-600 [overflow-wrap:anywhere]">
                          Assigned: {lead.employee.name}
                        </p>
                      )}
                    </div>
                  </div>
                  <div className={isTeamLeader ? "max-w-full pl-[2.625rem]" : "shrink-0 text-right"}>
                    <p
                      className={`text-[11px] font-semibold whitespace-nowrap ${
                        isOverdue
                          ? "text-rose-600"
                          : isTodayItem
                            ? "text-blue-600"
                            : "text-slate-700"
                      }`}
                    >
                      {dateLabel}
                      {timeLabel ? `, ${timeLabel}` : ""}
                    </p>
                    {isOverdue && (
                      <span className="inline-block text-[9px] font-bold uppercase tracking-wider text-rose-600 bg-rose-50 px-1.5 py-0.5 rounded mt-0.5">
                        Overdue
                      </span>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Footer Link */}
        <div className={`border-t border-slate-100 pt-3 text-center ${splitLayout ? "mt-auto" : ""}`}>
          <Link
            href="/dashboard/followups"
            className="inline-flex items-center gap-1.5 text-xs font-bold text-blue-600 hover:text-blue-700 transition"
          >
            <span>View All Follow-ups</span>
            <ArrowRight size={13} />
          </Link>
        </div>
      </div>
    </div>
  );
}
