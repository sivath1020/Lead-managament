"use client";

import { PhoneIcon, LocationIcon } from "@/app/components/ContactIcons";
import { useState, useEffect, useRef, useCallback } from "react";
import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, ChevronDown, Inbox, Search } from "lucide-react";
import { formatDateDDMMYYYY } from "@/app/lib/dateFormat";

const COLUMNS = [
  { id: "Not Started", label: "Not Contacted", accent: "border-t-cyan-600 bg-cyan-50/50", header: "bg-cyan-100/80 text-cyan-950", count: "bg-white/80 text-cyan-900" },
  { id: "Contacted", label: "Contacted", accent: "border-t-blue-600 bg-blue-50/50", header: "bg-blue-100/80 text-blue-950", count: "bg-white/80 text-blue-900" },
  { id: "Hold", label: "Hold", accent: "border-t-amber-500 bg-amber-50/50", header: "bg-amber-100/80 text-amber-950", count: "bg-white/80 text-amber-900" },
  { id: "Follow-up", label: "Follow-up", accent: "border-t-indigo-600 bg-indigo-50/50", header: "bg-indigo-100/80 text-indigo-950", count: "bg-white/80 text-indigo-900" },
  { id: "Cold", label: "Cold", accent: "border-t-slate-500 bg-slate-100/60", header: "bg-slate-200/80 text-slate-950", count: "bg-white/80 text-slate-800" },
  { id: "Converted", label: "Converted", accent: "border-t-emerald-600 bg-emerald-50/50", header: "bg-emerald-100/80 text-emerald-950", count: "bg-white/80 text-emerald-900" },
];

const filterClass = "h-9 w-full rounded-md border border-slate-300 bg-white text-sm text-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700";

interface ColumnState {
  leads: any[];
  total: number;
  hasMore: boolean;
}

export default function PipelinePage() {
  const [columnsData, setColumnsData] = useState<Record<string, ColumnState>>({
    "Not Started": { leads: [], total: 0, hasMore: false },
    "Contacted": { leads: [], total: 0, hasMore: false },
    "Hold": { leads: [], total: 0, hasMore: false },
    "Follow-up": { leads: [], total: 0, hasMore: false },
    "Cold": { leads: [], total: 0, hasMore: false },
    "Converted": { leads: [], total: 0, hasMore: false },
  });

  const [loadingMore, setLoadingMore] = useState<Record<string, boolean>>({});
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [teamMemberFilter, setTeamMemberFilter] = useState("all");
  const [timeFilter, setTimeFilter] = useState("all");
  const [teamLeaders, setTeamLeaders] = useState<any[]>([]);

  const requestIdRef = useRef(0);
  const [filtersRestored, setFiltersRestored] = useState(false);

  // Debounce search input to avoid excessive API requests while typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  // Load team leaders dropdown
  useEffect(() => {
    fetch("/api/users?role=TEAM_LEADER")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setTeamLeaders(data);
      })
      .catch(console.error);
  }, []);

  // Fetch initial pipeline batch (10 leads per column)
  const fetchPipelineBatch = useCallback((search: string, teamMember: string, time: string, targetColTakes?: Record<string, number>) => {
    const currentReqId = ++requestIdRef.current;
    setLoadError(false);

    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (teamMember !== "all") params.set("teamMember", teamMember);
    if (time !== "all") params.set("time", time);
    params.set("take", "10");

    fetch(`/api/leads/pipeline?${params.toString()}`)
      .then(res => {
        if (!res.ok) throw new Error("Failed to load pipeline");
        return res.json();
      })
      .then(data => {
        if (currentReqId !== requestIdRef.current) return; // Stale request, ignore

        if (data.columns) {
          setColumnsData(data.columns);
        }
        setIsLoaded(true);
      })
      .catch(err => {
        if (currentReqId !== requestIdRef.current) return;
        console.error(err);
        setLoadError(true);
        setIsLoaded(true);
      });
  }, []);

  // Restore saved state from sessionStorage on mount (for return-to-pipeline)
  useEffect(() => {
    let clickedLeadId: string | null = null;

    try {
      const saved = sessionStorage.getItem("pipeline_state");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (parsed.searchQuery !== undefined) {
          setSearchQuery(parsed.searchQuery);
          setDebouncedSearch(parsed.searchQuery);
        }
        if (parsed.teamMemberFilter !== undefined) {
          setTeamMemberFilter(parsed.teamMemberFilter);
        }
        if (parsed.timeFilter !== undefined) {
          setTimeFilter(parsed.timeFilter);
        }
        if (parsed.clickedLeadId) {
          clickedLeadId = parsed.clickedLeadId;
        }
      }
    } catch (e) {
      console.error("Failed to restore pipeline state:", e);
    }

    setFiltersRestored(true);

    if (clickedLeadId) {
      setTimeout(() => {
        const el = document.getElementById(`lead-card-${clickedLeadId}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
          el.classList.add("ring-2", "ring-blue-400");
          setTimeout(() => el.classList.remove("ring-2", "ring-blue-400"), 2000);
        }
      }, 500);
    }
  }, []);

  // Re-fetch when debounced search or filters change (after initial mount)
  useEffect(() => {
    if (!filtersRestored) return;
    fetchPipelineBatch(debouncedSearch, teamMemberFilter, timeFilter);
  }, [filtersRestored, debouncedSearch, teamMemberFilter, timeFilter, fetchPipelineBatch]);

  // Independent Load More for a specific column
  const handleLoadMore = async (colId: string) => {
    if (loadingMore[colId]) return;

    setLoadingMore(prev => ({ ...prev, [colId]: true }));

    try {
      const currentLeads = columnsData[colId]?.leads || [];
      const params = new URLSearchParams();
      if (debouncedSearch.trim()) params.set("search", debouncedSearch.trim());
      if (teamMemberFilter !== "all") params.set("teamMember", teamMemberFilter);
      if (timeFilter !== "all") params.set("time", timeFilter);
      params.set("statusColumn", colId);
      params.set("skip", currentLeads.length.toString());
      params.set("take", "10");

      const res = await fetch(`/api/leads/pipeline?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to load more leads");
      const data = await res.json();

      setColumnsData(prev => {
        const existing = prev[colId] || { leads: [], total: 0, hasMore: false };
        const existingIds = new Set(existing.leads.map(l => l.id));
        const newLeads = (data.leads || []).filter((l: any) => !existingIds.has(l.id));
        const updatedLeads = [...existing.leads, ...newLeads];
        return {
          ...prev,
          [colId]: {
            leads: updatedLeads,
            total: data.total ?? existing.total,
            hasMore: data.hasMore ?? (updatedLeads.length < (data.total ?? existing.total)),
          }
        };
      });
    } catch (err) {
      console.error(`Error loading more leads for column ${colId}:`, err);
    } finally {
      setLoadingMore(prev => ({ ...prev, [colId]: false }));
    }
  };

  // Save state before navigating to lead details
  const handleLeadClick = (leadId: string) => {
    try {
      const state = {
        searchQuery,
        teamMemberFilter,
        timeFilter,
        clickedLeadId: leadId
      };
      sessionStorage.setItem("pipeline_state", JSON.stringify(state));
      sessionStorage.setItem("returnRoute", "/dashboard/pipeline");
    } catch (e) {
      console.error("Failed to save pipeline state:", e);
    }
  };

  return (
    <section aria-busy={!isLoaded} className="@container min-w-0 overflow-hidden rounded-xl border border-slate-200 bg-white">
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 border-b border-slate-200 px-4 py-4 sm:px-5">
        <h1 className="text-xl font-semibold tracking-tight text-[#081F3A]">Lead Pipeline</h1>
        <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap">
          <div className="relative col-span-2 sm:w-52">
            <Search aria-hidden="true" size={15} className="pointer-events-none absolute top-3 left-3 text-slate-500" />
            <input
              type="search"
              aria-label="Search leads"
              placeholder="Search leads…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`${filterClass} pr-3 pl-9`}
            />
          </div>
          <div className="relative min-w-0 sm:w-44">
            <select
              aria-label="Team member"
              value={teamMemberFilter}
              onChange={(e) => setTeamMemberFilter(e.target.value)}
              className={`${filterClass} appearance-none truncate pr-8 pl-3`}
            >
              <option value="all">All Team Members</option>
              {teamLeaders.map(tl => <option key={tl.id} value={tl.id}>{tl.name}</option>)}
            </select>
            <ChevronDown aria-hidden="true" size={14} className="pointer-events-none absolute top-3 right-3 text-slate-500" />
          </div>
          <div className="relative min-w-0 sm:w-32">
            <select
              aria-label="Date range"
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value)}
              className={`${filterClass} appearance-none truncate pr-8 pl-3`}
            >
              <option value="all">All Time</option>
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
            </select>
            <ChevronDown aria-hidden="true" size={14} className="pointer-events-none absolute top-3 right-3 text-slate-500" />
          </div>
        </div>
      </header>

      {loadError && <p role="alert" className="px-4 py-3 text-sm text-red-700">Could not load the pipeline.</p>}
      <div role="region" aria-label="Pipeline stages" tabIndex={0} className="grid auto-cols-[minmax(12rem,1fr)] grid-flow-col gap-3 overflow-x-auto bg-slate-100/70 p-3 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:p-4">
        {COLUMNS.map(col => {
          const { leads, total, hasMore } = columnsData[col.id] ?? { leads: [], total: 0, hasMore: false };
          const isLoading = !!loadingMore[col.id];

          return (
            <section key={col.id} aria-label={col.label} className={`flex h-[min(60vh,31rem)] min-h-56 min-w-0 flex-col overflow-hidden pipeline-stage border border-slate-200 border-t-2 shadow-sm ${col.accent}`}>
              <div className={`flex shrink-0 items-center justify-between gap-2 border-b border-slate-900/10 px-3 py-3 ${col.header}`}>
                <h2 className="text-sm font-semibold tracking-tight">{col.label}</h2>
                <span className={`shrink-0 pipeline-card px-2 py-0.5 text-xs font-semibold tabular-nums ${col.count}`}>{isLoaded && !loadError ? total : "—"}</span>
              </div>

              <div role="region" aria-label={`${col.label} leads`} tabIndex={0} className="min-h-0 flex-1 space-y-2.5 overflow-y-auto p-2.5 [scrollbar-width:thin] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700">
                {isLoaded && !loadError && leads.length === 0 && <div className="flex w-full items-center gap-3 pipeline-card border border-dashed border-slate-300 px-3 py-4 text-sm text-slate-600"><Inbox aria-hidden="true" size={18} className="shrink-0 text-slate-500" />No leads in this stage</div>}
                {leads.map(lead => (
                  <Link
                    href={`/dashboard/leads/${lead.id}`}
                    key={lead.id}
                    id={`lead-card-${lead.id}`}
                    onClick={() => handleLeadClick(lead.id)}
                    className="group block min-w-0 pipeline-card border border-slate-200 bg-white p-3 shadow-sm transition hover:border-blue-300 hover:shadow-md focus-visible:outline-2 focus-visible:outline-blue-700"
                  >
                    <div className="mb-2 flex items-start justify-between gap-1.5">
                      <h3 className="text-sm font-semibold text-[#081F3A] [overflow-wrap:anywhere]">
                        {lead.customer_name || lead.clientName || "Unknown customer"}
                      </h3>
                      <ArrowUpRight aria-hidden="true" size={13} className="mt-0.5 shrink-0 text-slate-400 group-hover:text-blue-700" />
                    </div>
                    <div className="space-y-1.5 text-xs text-slate-600">
                      <div className="flex items-start gap-1.5">
                        <LocationIcon />
                        <span className="min-w-0 [overflow-wrap:anywhere]">{lead.destination || "No destination"}</span>
                      </div>
                      <div className="flex items-start gap-1.5">
                        <PhoneIcon />
                        <span className="min-w-0 tabular-nums [overflow-wrap:anywhere]">{lead.phone || "No phone number"}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Image src="/images/pipeline-calendar.png" alt="" width={14} height={14} unoptimized className="shrink-0" />
                        <span className="tabular-nums">{formatDateDDMMYYYY(lead.created_at)}</span>
                      </div>
                    </div>
                  </Link>
                ))}
                {hasMore && (
                  <button
                    type="button"
                    disabled={isLoading}
                    onClick={() => handleLoadMore(col.id)}
                    className="w-full pipeline-card border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-blue-700 disabled:opacity-60"
                  >
                    {isLoading ? "Loading…" : `Load more (${leads.length} of ${total})`}
                  </button>
                )}
              </div>
            </section>
          );
        })}
      </div>
    </section>
  );
}
