"use client";

import { ActiveLeadsIcon, ConvertedLeadsIcon, TotalLeadsIcon } from "@/app/components/LeadSummaryIcons";
import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Filter, X, Plus, Users, MapPin, Eye, Clock, CheckCircle2, Pencil } from "lucide-react";
import LeadsTable from "@/app/components/LeadsTable";
import { LEAD_STATUS_OPTIONS, getLeadStatusLabel } from "@/app/lib/leadStatus";

export default function MyLeadsPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const router = useRouter();

  // Pagination & Search state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalLeadsCount, setTotalLeadsCount] = useState<number>(0);
  const [overallLeadsCount, setOverallLeadsCount] = useState(0);
  const [activeLeadsCount, setActiveLeadsCount] = useState<number>(0);
  const [convertedLeadsCount, setConvertedLeadsCount] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState<string>("");
  const searchTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const [showFilters, setShowFilters] = useState(false);
  const [dateRange, setDateRange] = useState("all");
  const [customDate, setCustomDate] = useState("");
  const [monthRange, setMonthRange] = useState("all");
  const [customMonth, setCustomMonth] = useState("");
  const [customYear, setCustomYear] = useState("");
  const [status, setStatus] = useState("all");
  const [branchId, setBranchId] = useState("all");
  const [teamLeaderId, setTeamLeaderId] = useState("all");
  const [employeeId, setEmployeeId] = useState("all");
  const [sortBy, setSortBy] = useState<"dueDate" | "followupDate" | null>(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const [branches, setBranches] = useState<any[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);

  const [unreadRemarkLeadIds, setUnreadRemarkLeadIds] = useState<string[]>([]);

  const [activeFilters, setActiveFilters] = useState<{ type: string, value: string, label: string }[]>([]);

  const fetchUnreadRemarks = () => {
    fetch("/api/notifications/unread-leads")
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.unreadRemarkLeadIds)) {
          setUnreadRemarkLeadIds(data.unreadRemarkLeadIds);
        }
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchUnreadRemarks();
    const interval = setInterval(fetchUnreadRemarks, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetch("/api/branches").then(res => res.json()).then(data => { if (Array.isArray(data)) setBranches(data); }).catch(console.error);
  }, []);

  useEffect(() => {
    const url = branchId === "all" ? "/api/users?role=TEAM_LEADER" : `/api/users?role=TEAM_LEADER&branch_id=${branchId}`;
    fetch(url).then(res => res.json()).then(data => { if(Array.isArray(data)) setTeamLeaders(data); }).catch(console.error);
  }, [branchId]);

  useEffect(() => {
    let url = "/api/users?role=EMPLOYEE,FREELANCE";
    if (branchId !== "all") url += `&branch_id=${branchId}`;
    if (teamLeaderId !== "all") url += `&team_leader_id=${teamLeaderId}`;
    fetch(url).then(res => res.json()).then(data => { if(Array.isArray(data)) setEmployees(data); }).catch(console.error);
  }, [branchId, teamLeaderId]);

  const fetchLeads = (params = "") => {
    setIsLoaded(false);
    let finalParams = params;
    if (!finalParams) {
      const p = new URLSearchParams();
      p.set("page", "1");
      p.set("limit", "30");
      if (currentUserId) p.set("employeeId", currentUserId);
      finalParams = `?${p.toString()}`;
    } else {
      const p = new URLSearchParams(finalParams.startsWith("?") ? finalParams.slice(1) : finalParams);
      if (!p.has("page")) p.set("page", "1");
      if (!p.has("limit")) p.set("limit", "30");
      if (!p.has("employeeId") && currentUserId) p.set("employeeId", currentUserId);
      finalParams = `?${p.toString()}`;
    }

    fetch(`/api/leads${finalParams}`)
      .then(res => res.json())
      .then(data => {
        if (data && data.pagination) {
          setLeads(data.leads || []);
          setCurrentPage(data.pagination.page);
          setTotalPages(data.pagination.totalPages);
          setTotalLeadsCount(data.pagination.total);
          setOverallLeadsCount(data.pagination.overallTotal ?? data.pagination.total);
          if (data.pagination.activeCount !== undefined) {
            setActiveLeadsCount(data.pagination.activeCount);
          }
          if (data.pagination.convertedCount !== undefined) {
            setConvertedLeadsCount(data.pagination.convertedCount);
          }
        } else if (Array.isArray(data)) {
          setLeads(data);
          setTotalLeadsCount(data.length);
          setOverallLeadsCount(data.length);
          setTotalPages(Math.ceil(data.length / 30) || 1);
          const conv = data.filter(l => l.status === 'CONVERTED' || l.status === 'Converted').length;
          const lost = data.filter(l => l.status === 'LOST' || l.status === 'Lost').length;
          setConvertedLeadsCount(conv);
          setActiveLeadsCount(Math.max(0, data.length - conv - lost));
        }
        setIsLoaded(true);
      })
      .catch(err => {
        console.error(err);
        setIsLoaded(true);
      });
  };

  const applyFiltersFromQuery = (searchQueryStr: string) => {
    const params = new URLSearchParams(searchQueryStr);
    const dRange = params.get("dateRange") || "all";
    const dDate = params.get("date") || "";
    const mRange = params.get("monthRange") || "all";
    const mMonth = params.get("month") || "";
    const mYear = params.get("year") || "";
    const st = params.get("status") || "all";
    const bId = params.get("branchId") || "all";
    const tlId = params.get("teamLeaderId") || "all";
    const empId = params.get("employeeId") || "all";
    const pPage = parseInt(params.get("page") || "1", 10) || 1;
    const pSearch = params.get("search") || params.get("q") || "";
    const sBy = params.get("sortBy");
    const sOrder = params.get("sortOrder");

    setCurrentPage(pPage);
    setSearchQuery(pSearch);

    if (sBy === "dueDate" || sBy === "followupDate") {
      setSortBy(sBy);
      setSortOrder(sOrder === "desc" ? "desc" : "asc");
    } else {
      setSortBy(null);
      setSortOrder("asc");
    }

    if (dDate) {
      setDateRange("custom");
      setCustomDate(dDate);
    } else {
      setDateRange(dRange);
    }

    if (mMonth && mYear) {
      setMonthRange("custom");
      setCustomMonth(mMonth);
      setCustomYear(mYear);
    } else {
      setMonthRange(mRange);
    }

    setStatus(st);
    setBranchId(bId);
    setTeamLeaderId(tlId);
    setEmployeeId(empId);

    const active: { type: string; value: string; label: string }[] = [];
    if (dDate) {
      active.push({ type: "date", value: "custom", label: `Date: ${dDate}` });
    } else if (dRange !== "all") {
      active.push({
        type: "dateRange",
        value: dRange,
        label: `Date: ${dRange === "today" ? "Today" : dRange === "yesterday" ? "Yesterday" : "This Week"}`,
      });
    }

    if (mMonth && mYear) {
      const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
      active.push({ type: "month", value: "custom", label: `Month: ${monthNames[parseInt(mMonth) - 1]} ${mYear}` });
    } else if (mRange !== "all") {
      active.push({
        type: "monthRange",
        value: mRange,
        label: `Month: ${mRange === "thisMonth" ? "This Month" : "Last Month"}`,
      });
    }

    if (st !== "all") {
      active.push({ type: "status", value: st, label: `Status: ${st === "ACTIVE" ? "Active Leads" : getLeadStatusLabel(st)}` });
    }

    if (bId !== "all") {
      const b = branches.find(item => item.id === bId);
      active.push({ type: "branch", value: bId, label: `Branch: ${b ? b.branch_name : bId}` });
    }
    if (tlId !== "all") {
      const tl = teamLeaders.find(item => item.id === tlId);
      active.push({ type: "teamLeader", value: tlId, label: `TL: ${tl ? tl.name : tlId}` });
    }
    if (empId !== "all") {
      const emp = employees.find(item => item.id === empId);
      active.push({ type: "employee", value: empId, label: `Emp: ${emp ? emp.name : empId}` });
    }

    setActiveFilters(active);
  };

  const buildFilterQuery = (overrides?: {
    page?: number;
    search?: string;
    dateRange?: string;
    customDate?: string;
    monthRange?: string;
    customMonth?: string;
    customYear?: string;
    status?: string;
    branchId?: string;
    teamLeaderId?: string;
    employeeId?: string;
    sortBy?: "dueDate" | "followupDate" | null;
    sortOrder?: "asc" | "desc";
  }) => {
    const curPage = overrides?.page !== undefined ? overrides.page : currentPage;
    const curSearch = overrides?.search !== undefined ? overrides.search : searchQuery;
    const curDateRange = overrides?.dateRange !== undefined ? overrides.dateRange : dateRange;
    const curCustomDate = overrides?.customDate !== undefined ? overrides.customDate : customDate;
    const curMonthRange = overrides?.monthRange !== undefined ? overrides.monthRange : monthRange;
    const curCustomMonth = overrides?.customMonth !== undefined ? overrides.customMonth : customMonth;
    const curCustomYear = overrides?.customYear !== undefined ? overrides.customYear : customYear;
    const curStatus = overrides?.status !== undefined ? overrides.status : status;
    const curBranchId = overrides?.branchId !== undefined ? overrides.branchId : branchId;
    const curTeamLeaderId = overrides?.teamLeaderId !== undefined ? overrides.teamLeaderId : teamLeaderId;
    const curEmployeeId = overrides?.employeeId !== undefined ? overrides.employeeId : employeeId;
    const curSortBy = overrides?.sortBy !== undefined ? overrides.sortBy : sortBy;
    const curSortOrder = overrides?.sortOrder !== undefined ? overrides.sortOrder : sortOrder;

    const params = new URLSearchParams();
    params.set("page", curPage.toString());
    params.set("limit", "30");

    if (curSortBy) {
      params.set("sortBy", curSortBy);
      params.set("sortOrder", curSortOrder);
    }

    if (curSearch && curSearch.trim()) {
      params.set("search", curSearch.trim());
    }

    if (curDateRange !== "all") {
      if (curDateRange === "custom" && curCustomDate) {
        params.append("date", curCustomDate);
      } else if (curDateRange !== "custom") {
        params.append("dateRange", curDateRange);
      }
    }

    if (curMonthRange !== "all") {
      if (curMonthRange === "custom" && curCustomMonth && curCustomYear) {
        params.append("month", curCustomMonth);
        params.append("year", curCustomYear);
      } else if (curMonthRange !== "custom") {
        params.append("monthRange", curMonthRange);
      }
    }

    if (curStatus !== "all") {
      params.append("status", curStatus);
    }

    if (curBranchId !== "all") {
      params.append("branchId", curBranchId);
    }

    if (curTeamLeaderId !== "all") {
      params.append("teamLeaderId", curTeamLeaderId);
    }

    if (curEmployeeId !== "all") {
      params.append("employeeId", curEmployeeId);
    } else if (currentUserId) {
      params.append("employeeId", currentUserId);
    }

    return params;
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    const params = buildFilterQuery({ page: newPage });
    const queryParamStr = `?${params.toString()}`;
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + queryParamStr);
      sessionStorage.setItem("my_leads_filters", queryParamStr);
    }
    fetchLeads(queryParamStr);
  };

  const handleSearchChange = (newSearch: string) => {
    setSearchQuery(newSearch);
    setCurrentPage(1);
    if (searchTimeoutRef.current) {
      clearTimeout(searchTimeoutRef.current);
    }
    searchTimeoutRef.current = setTimeout(() => {
      const params = buildFilterQuery({ page: 1, search: newSearch });
      const queryParamStr = `?${params.toString()}`;
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", window.location.pathname + queryParamStr);
        sessionStorage.setItem("my_leads_filters", queryParamStr);
      }
      fetchLeads(queryParamStr);
    }, 300);
  };

  const handleSortChange = (column: "dueDate" | "followupDate") => {
    let newOrder: "asc" | "desc" = "asc";
    if (sortBy === column) {
      newOrder = sortOrder === "asc" ? "desc" : "asc";
    } else {
      newOrder = column === "followupDate" ? "desc" : "asc";
    }
    setSortBy(column);
    setSortOrder(newOrder);
    setCurrentPage(1);

    const params = buildFilterQuery({
      page: 1,
      sortBy: column,
      sortOrder: newOrder,
    });
    const queryParamStr = `?${params.toString()}`;
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + queryParamStr);
      sessionStorage.setItem("my_leads_filters", queryParamStr);
    }
    fetchLeads(queryParamStr);
  };

  useEffect(() => {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        if (user && user.id) {
          setCurrentUserId(user.id);

          let initialSearch = "";
          if (typeof window !== "undefined") {
            initialSearch = window.location.search;
            if (!initialSearch) {
              const saved = sessionStorage.getItem("my_leads_filters");
              if (saved) {
                initialSearch = saved.startsWith("?") ? saved : `?${saved}`;
              }
            }
          }

          if (initialSearch && initialSearch.length > 1) {
            applyFiltersFromQuery(initialSearch);
            const params = new URLSearchParams(initialSearch);
            if (!params.get("employeeId")) {
              params.set("employeeId", user.id);
            }
            if (!params.get("page")) {
              params.set("page", "1");
            }
            if (!params.get("limit")) {
              params.set("limit", "30");
            }
            fetchLeads(`?${params.toString()}`);
          } else {
            fetchLeads(`?page=1&limit=30&employeeId=${user.id}`);
          }
        }
      })
      .catch(console.error);
  }, []);

  const handleApplyFilters = () => {
    setCurrentPage(1);
    const params = buildFilterQuery({ page: 1 });
    const curDateRange = dateRange;
    const curCustomDate = customDate;
    const curMonthRange = monthRange;
    const curCustomMonth = customMonth;
    const curCustomYear = customYear;
    const curStatus = status;
    const curBranchId = branchId;
    const curTeamLeaderId = teamLeaderId;
    const curEmployeeId = employeeId;

    const active: { type: string; value: string; label: string }[] = [];

    if (curDateRange !== "all") {
      if (curDateRange === "custom" && curCustomDate) {
        active.push({ type: "date", value: "custom", label: `Date: ${curCustomDate}` });
      } else if (curDateRange !== "custom") {
        active.push({ type: "dateRange", value: curDateRange, label: `Date: ${curDateRange === "today" ? "Today" : curDateRange === "yesterday" ? "Yesterday" : "This Week"}` });
      }
    }

    if (curMonthRange !== "all") {
      if (curMonthRange === "custom" && curCustomMonth && curCustomYear) {
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        active.push({ type: "month", value: "custom", label: `Month: ${monthNames[parseInt(curCustomMonth)-1]} ${curCustomYear}` });
      } else if (curMonthRange !== "custom") {
        active.push({ type: "monthRange", value: curMonthRange, label: `Month: ${curMonthRange === "thisMonth" ? "This Month" : "Last Month"}` });
      }
    }

    if (curStatus !== "all") {
      active.push({ type: "status", value: curStatus, label: `Status: ${curStatus === "ACTIVE" ? "Active Leads" : getLeadStatusLabel(curStatus)}` });
    }

    if (curBranchId !== "all") {
      const b = branches.find(b => b.id === curBranchId);
      active.push({ type: "branch", value: curBranchId, label: `Branch: ${b ? b.branch_name : curBranchId}` });
    }

    if (curTeamLeaderId !== "all") {
      const tl = teamLeaders.find(t => t.id === curTeamLeaderId);
      active.push({ type: "teamLeader", value: curTeamLeaderId, label: `TL: ${tl ? tl.name : curTeamLeaderId}` });
    }

    if (curEmployeeId !== "all") {
      const emp = employees.find(e => e.id === curEmployeeId);
      active.push({ type: "employee", value: curEmployeeId, label: `Emp: ${emp ? emp.name : curEmployeeId}` });
    }

    setActiveFilters(active);
    const queryString = params.toString();
    const queryParamStr = queryString ? `?${queryString}` : "";
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + queryParamStr);
      if (queryString) {
        sessionStorage.setItem("my_leads_filters", queryParamStr);
      } else {
        sessionStorage.removeItem("my_leads_filters");
      }
    }
    fetchLeads(queryParamStr);
    setShowFilters(false);
  };

  const showLeadBucket = (nextStatus: "all" | "ACTIVE" | "CONVERTED") => {
    setDateRange("all");
    setCustomDate("");
    setMonthRange("all");
    setCustomMonth("");
    setCustomYear("");
    setStatus(nextStatus);
    setBranchId("all");
    setTeamLeaderId("all");
    setEmployeeId("all");
    setSortBy(null);
    setSortOrder("asc");
    setSearchQuery("");
    setCurrentPage(1);
    setActiveFilters(nextStatus === "all" ? [] : [{
      type: "status",
      value: nextStatus,
      label: nextStatus === "ACTIVE" ? "Status: Active Leads" : "Status: Converted",
    }]);
    const params = new URLSearchParams({ page: "1", limit: "30" });
    if (currentUserId) params.set("employeeId", currentUserId);
    if (nextStatus !== "all") params.set("status", nextStatus);
    const query = `?${params.toString()}`;
    window.history.replaceState(null, "", window.location.pathname + (nextStatus === "all" ? "" : query));
    if (nextStatus === "all") sessionStorage.removeItem("my_leads_filters");
    else sessionStorage.setItem("my_leads_filters", query);
    fetchLeads(query);
  };

  const handleResetFilters = () => showLeadBucket("all");

  const handleBranchChange = (e: any) => {
    setBranchId(e.target.value);
    setTeamLeaderId("all");
    setEmployeeId("all");
  };

  const handleTeamLeaderChange = (e: any) => {
    setTeamLeaderId(e.target.value);
    setEmployeeId("all");
  };

  const handleRemoveFilter = (type: string) => {
    if (type === "date" || type === "dateRange") {
      setDateRange("all");
      setCustomDate("");
    } else if (type === "month" || type === "monthRange") {
      setMonthRange("all");
      setCustomMonth("");
      setCustomYear("");
    } else if (type === "status") {
      setStatus("all");
    } else if (type === "branch") {
      setBranchId("all");
      setTeamLeaderId("all");
      setEmployeeId("all");
    } else if (type === "teamLeader") {
      setTeamLeaderId("all");
      setEmployeeId("all");
    } else if (type === "employee") {
      setEmployeeId("all");
    }
    // We need to re-apply the remaining active filters
    // A simple way is to use a setTimeout to let state update, then call apply
    setTimeout(handleApplyFilters, 0);
  };

  if (!isLoaded && leads.length === 0) return <div className="p-8 text-slate-500">Loading...</div>;

  const totalLeads = overallLeadsCount;
  const convertedLeads = convertedLeadsCount;
  const activeLeads = activeLeadsCount;

  return (
    <div className="space-y-6 pb-12 font-sans">
      
      {/* Premium Hero / Header */}
      <div 
        className="rounded-2xl shadow-sm border border-slate-200/60 p-6 sm:p-8 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/ooty.jpg.jpg')" }}
      >
        {/* Controlled Light Gradient Overlay on Left Side */}
        <div 
          className="absolute inset-0 pointer-events-none z-0"
          style={{ 
            background: "linear-gradient(90deg, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0.78) 30%, rgba(255,255,255,0.25) 55%, rgba(255,255,255,0.05) 100%)" 
          }}
        ></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-white/90 backdrop-blur-md text-[#081F3A] flex items-center justify-center shadow-sm border border-slate-200">
              <Users size={20} />
            </div>
            <div>
              <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A] tracking-tight">My Leads</h1>
              <p className="text-sm font-medium text-slate-700 mt-0.5">Leads assigned directly to you</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 mt-6">
            <button type="button" onClick={() => showLeadBucket("all")} className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] text-left transition-colors hover:bg-blue-700 [&:hover_span]:text-white focus-visible:outline-2 focus-visible:outline-blue-700">
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-0.5"><span className="inline-flex items-center gap-1.5"><TotalLeadsIcon size={22} />Total Leads</span></span>
              <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] leading-none">{totalLeads}</span>
            </button>
            <button type="button" onClick={() => showLeadBucket("ACTIVE")} className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] text-left transition-colors hover:bg-blue-700 [&:hover_span]:text-white focus-visible:outline-2 focus-visible:outline-blue-700">
              <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-0.5"><span className="inline-flex items-center gap-1.5"><ActiveLeadsIcon size={22} />Active Leads</span></span>
              <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-blue-700 leading-none">{activeLeads}</span>
            </button>
            <button type="button" onClick={() => showLeadBucket("CONVERTED")} className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] text-left transition-colors hover:bg-blue-700 [&:hover_span]:text-white focus-visible:outline-2 focus-visible:outline-blue-700">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5"><span className="inline-flex items-center gap-1.5"><ConvertedLeadsIcon size={22} />Converted</span></span>
              <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-emerald-700 leading-none">{convertedLeads}</span>
            </button>
          </div>
        </div>

        <div className="relative z-10 flex flex-col sm:flex-row items-center gap-3 mt-4 md:mt-0">
          <button 
            onClick={() => setShowFilters(!showFilters)}
            className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/90 backdrop-blur-md border border-slate-200 text-[#081F3A] px-5 py-2.5 rounded-lg hover:bg-white transition-all text-sm font-semibold shadow-sm"
          >
            <Filter size={16} /> Filters
          </button>
          <Link href="/dashboard/leads/new" className="w-full sm:w-auto">
            <button className="crm-add-button crm-lead-create hover:bg-blue-700 w-full shadow-sm">
              <Plus size={18} /> New Lead
            </button>
          </Link>
        </div>
      </div>

      {/* Filters Panel */}
      {showFilters && (
        <div className="bg-white p-6 rounded-2xl shadow-sm border border-slate-200/60 animate-in fade-in slide-in-from-top-4 duration-200">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-bold text-[#081F3A] flex items-center gap-2">
              <Filter size={16} className="text-blue-500" /> Filter Leads
            </h3>
            <button onClick={() => setShowFilters(false)} className="text-slate-400 hover:text-slate-600 transition">
              <X size={18} />
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Date</label>
              <select value={dateRange} onChange={e => setDateRange(e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition">
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="yesterday">Yesterday</option>
                <option value="thisWeek">This Week</option>
                <option value="custom">Custom Date</option>
              </select>
              {dateRange === "custom" && (
                <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="mt-2 w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50" />
              )}
            </div>
            
            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Month</label>
              <select value={monthRange} onChange={e => setMonthRange(e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition">
                <option value="all">All Months</option>
                <option value="thisMonth">This Month</option>
                <option value="lastMonth">Last Month</option>
                <option value="custom">Custom Month</option>
              </select>
              {monthRange === "custom" && (
                <div className="flex gap-2 mt-2">
                  <select value={customMonth} onChange={e => setCustomMonth(e.target.value)} className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50">
                    <option value="">Month</option>
                    {Array.from({length: 12}, (_, i) => i + 1).map(m => (
                      <option key={m} value={m}>{new Date(0, m - 1).toLocaleString('default', { month: 'short' })}</option>
                    ))}
                  </select>
                  <select value={customYear} onChange={e => setCustomYear(e.target.value)} className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50">
                    <option value="">Year</option>
                    {[0, 1, 2].map(y => {
                      const year = new Date().getFullYear() - y;
                      return <option key={year} value={year}>{year}</option>
                    })}
                  </select>
                </div>
              )}
            </div>
            
            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition">
                <option value="all">All Status</option>
                <option value="ACTIVE">Active Leads</option>
                {LEAD_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Branch</label>
              <select value={branchId} onChange={handleBranchChange} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition">
                <option value="all">All Branches</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.branch_name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Team Leader / Allocator</label>
              <select value={teamLeaderId} onChange={handleTeamLeaderChange} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition">
                <option value="all">All Team Leaders</option>
                {teamLeaders.map(tl => (
                  <option key={tl.id} value={tl.id}>{tl.name}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Employee</label>
              <select value={employeeId} onChange={e => setEmployeeId(e.target.value)} className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition">
                <option value="all">All Employees</option>
                {employees.map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-slate-100">
            <button onClick={handleResetFilters} className="px-5 py-2.5 text-sm font-bold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-sm">
              Reset Filters
            </button>
            <button onClick={handleApplyFilters} className="px-5 py-2.5 text-sm font-bold bg-[#081F3A] text-white rounded-xl hover:bg-[#0B2B52] transition shadow-sm">
              Apply Filters
            </button>
          </div>
        </div>
      )}

      {/* Active Filters */}
      {activeFilters.length > 0 && (
        <div className="flex flex-wrap gap-2 items-center text-sm bg-white p-3 rounded-xl border border-slate-200 shadow-sm">
          <span className="text-slate-500 font-bold ml-1 text-xs uppercase tracking-wider">Filters:</span>
          {activeFilters.map((filter, i) => (
            <span key={i} className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-md font-medium text-xs">
              {filter.label}
              <button onClick={() => handleRemoveFilter(filter.type)} className="hover:text-blue-900 transition">
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}

      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/60 p-6 overflow-hidden min-w-0">
        <LeadsTable
          leads={leads}
          unreadLeadIds={unreadRemarkLeadIds}
          returnRoute={`/dashboard/leads/my-leads${typeof window !== "undefined" ? window.location.search : ""}`}
          emptyTitle="No leads found"
          emptySubtitle="Create a new enquiry to get started."
          showCreateButton={true}
          createButtonHref="/dashboard/leads/new"
          currentPage={currentPage}
          totalPages={totalPages}
          totalLeads={totalLeads}
          pageSize={30}
          onPageChange={handlePageChange}
          searchQuery={searchQuery}
          onSearchChange={handleSearchChange}
          isLoading={!isLoaded}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
        />
      </div>
    </div>
  );
}
