"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Briefcase, Filter, Plus, Search, Users, X, XCircle } from "lucide-react";
import { ActiveLeadsIcon, ConvertedLeadsIcon, TotalLeadsIcon } from "@/app/components/LeadSummaryIcons";
import LeadsTable from "@/app/components/LeadsTable";
import { getLeadStatusLabel, getLeadStatusOptions } from "@/app/lib/leadStatus";

interface AdminLeadsViewProps {
  mode?: "all" | "lost" | "total" | "active";
}

export default function AdminLeadsView({ mode = "all" }: AdminLeadsViewProps) {
  const isLostMode = mode === "lost";
  const storageKey = mode === "all" ? "admin_leads_filters" : `admin_${mode}_leads_filters`;
  const baseRoute = mode === "all" ? "/dashboard/leads" : `/dashboard/leads/${mode}`;

  const [leads, setLeads] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState<string>("");
  const router = useRouter();

  // Pagination & Search state
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalLeadsCount, setTotalLeadsCount] = useState<number>(0);
  const [overallLeadsCount, setOverallLeadsCount] = useState<number>(0);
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
  const [activeFilters, setActiveFilters] = useState<{ type: string; value: string; label: string }[]>([]);

  const fetchUnreadRemarks = () => {
    fetch("/api/notifications/unread-leads")
      .then((res) => res.json())
      .then((data) => {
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
    fetch("/api/branches")
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setBranches(data);
      })
      .catch(console.error);
  }, []);

  useEffect(() => {
    const url =
      branchId === "all"
        ? "/api/users?role=TEAM_LEADER"
        : `/api/users?role=TEAM_LEADER&branch_id=${branchId}`;
    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setTeamLeaders(data);
      })
      .catch(console.error);
  }, [branchId]);

  useEffect(() => {
    let url = "/api/users?role=EMPLOYEE,FREELANCE";
    if (branchId !== "all") url += `&branch_id=${branchId}`;
    if (teamLeaderId !== "all") url += `&team_leader_id=${teamLeaderId}`;
    fetch(url)
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data)) setEmployees(data);
      })
      .catch(console.error);
  }, [branchId, teamLeaderId]);

  useEffect(() => {
    setActiveFilters((prev) =>
      prev.map((filter) => {
        if (filter.type === "branch" && branches.length > 0) {
          const b = branches.find((item) => item.id === filter.value);
          if (b) return { ...filter, label: `Branch: ${b.branch_name}` };
        }
        if (filter.type === "teamLeader" && teamLeaders.length > 0) {
          const tl = teamLeaders.find((item) => item.id === filter.value);
          if (tl) return { ...filter, label: `TL: ${tl.name}` };
        }
        if (filter.type === "employee") {
          if (filter.value.startsWith("TL:") && teamLeaders.length > 0) {
            const id = filter.value.substring(3);
            const tl = teamLeaders.find((t) => t.id === id);
            if (tl) return { ...filter, label: `Emp: ${tl.name} (Team Leader)` };
          } else if (employees.length > 0) {
            const id = filter.value.startsWith("EMP:") ? filter.value.substring(4) : filter.value;
            const emp = employees.find((e) => e.id === id);
            if (emp) return { ...filter, label: `Emp: ${emp.name}` };
          }
        }
        return filter;
      })
    );
  }, [branches, teamLeaders, employees]);

  const fetchLeads = (params = "") => {
    setIsLoaded(false);
    const p = new URLSearchParams(
      params ? (params.startsWith("?") ? params.slice(1) : params) : ""
    );
    if (!p.has("page")) p.set("page", "1");
    if (!p.has("limit")) p.set("limit", "30");
    if (isLostMode) {
      p.set("onlyLost", "true");
    } else if (mode === "active") {
      p.set("activeOnly", "true");
    } else if (mode === "all") {
      p.set("excludeLost", "true");
    }

    fetch(`/api/leads?${p.toString()}`)
      .then((res) => res.json())
      .then((data) => {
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
          const conv = data.filter((l) => l.status === "CONVERTED" || l.status === "Converted").length;
          const lost = data.filter((l) => l.status === "LOST" || l.status === "Lost").length;
          setConvertedLeadsCount(conv);
          setActiveLeadsCount(Math.max(0, data.length - conv - lost));
        }
        setIsLoaded(true);
      })
      .catch((err) => {
        console.error(err);
        setIsLoaded(true);
      });
  };

  const getSelectedEmployeeValue = (val = employeeId) => {
    if (val === "all") return "all";
    if (val.startsWith("TL:") || val.startsWith("EMP:")) return val;
    if (teamLeaderId !== "all" && val === teamLeaderId) return `TL:${val}`;
    if (teamLeaders.some((tl) => tl.id === val)) return `TL:${val}`;
    return `EMP:${val}`;
  };

  const applyFiltersFromQuery = (searchQueryStr: string) => {
    const params = new URLSearchParams(searchQueryStr);
    const dRange = params.get("dateRange") || "all";
    const dDate = params.get("date") || "";
    const mRange = params.get("monthRange") || "all";
    const mMonth = params.get("month") || "";
    const mYear = params.get("year") || "";
    const st = isLostMode ? "all" : params.get("status") || "all";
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

    if (!isLostMode && st !== "all") {
      active.push({ type: "status", value: st, label: `Status: ${getLeadStatusLabel(st)}` });
    }

    if (bId !== "all") {
      const b = branches.find((item) => item.id === bId);
      active.push({ type: "branch", value: bId, label: `Branch: ${b ? b.branch_name : bId}` });
    }
    if (tlId !== "all") {
      const tl = teamLeaders.find((item) => item.id === tlId);
      active.push({ type: "teamLeader", value: tlId, label: `TL: ${tl ? tl.name : tlId}` });
    }
    if (empId !== "all") {
      const selectedValue =
        empId.startsWith("TL:") || empId.startsWith("EMP:")
          ? empId
          : (tlId !== "all" && empId === tlId) || teamLeaders.some((tl) => tl.id === empId)
          ? `TL:${empId}`
          : `EMP:${empId}`;

      setEmployeeId(selectedValue);

      if (selectedValue.startsWith("TL:")) {
        const id = selectedValue.substring(3);
        const tl = teamLeaders.find((t) => t.id === id);
        active.push({ type: "employee", value: selectedValue, label: `Emp: ${tl ? tl.name : id} (Team Leader)` });
      } else {
        const id = selectedValue.startsWith("EMP:") ? selectedValue.substring(4) : selectedValue;
        const emp = employees.find((e) => e.id === id);
        active.push({ type: "employee", value: selectedValue, label: `Emp: ${emp ? emp.name : id}` });
      }
    } else {
      setEmployeeId("all");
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
    const curStatus = isLostMode ? "all" : overrides?.status !== undefined ? overrides.status : status;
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
      const selectedValue = getSelectedEmployeeValue(curEmployeeId);
      params.append("employeeId", selectedValue);
    }

    return params;
  };

  const handlePageChange = (newPage: number) => {
    setCurrentPage(newPage);
    const params = buildFilterQuery({ page: newPage });
    const queryParamStr = `?${params.toString()}`;
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + queryParamStr);
      sessionStorage.setItem(storageKey, queryParamStr);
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
        sessionStorage.setItem(storageKey, queryParamStr);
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
      sessionStorage.setItem(storageKey, queryParamStr);
    }
    fetchLeads(queryParamStr);
  };

  useEffect(() => {
    let initialSearch = "";
    if (typeof window !== "undefined") {
      initialSearch = window.location.search;
      if (!initialSearch) {
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
          initialSearch = saved.startsWith("?") ? saved : `?${saved}`;
        }
      }
    }

    if (initialSearch && initialSearch.length > 1) {
      applyFiltersFromQuery(initialSearch);
      fetchLeads(initialSearch);
    } else {
      fetchLeads("?page=1&limit=30");
    }

    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((user) => {
        if (user && user.role) {
          setCurrentUserRole(user.role);
          if (isLostMode && user.role !== "ADMIN" && user.role !== "SUB_ADMIN") {
            router.replace("/dashboard");
          }
        }
      })
      .catch(console.error);
  }, []);

  const executeApplyFilters = (overrides?: {
    dateRange?: string;
    customDate?: string;
    monthRange?: string;
    customMonth?: string;
    customYear?: string;
    status?: string;
    branchId?: string;
    teamLeaderId?: string;
    employeeId?: string;
  }) => {
    setCurrentPage(1);
    const params = buildFilterQuery({ ...overrides, page: 1 });
    const curDateRange = overrides?.dateRange !== undefined ? overrides.dateRange : dateRange;
    const curCustomDate = overrides?.customDate !== undefined ? overrides.customDate : customDate;
    const curMonthRange = overrides?.monthRange !== undefined ? overrides.monthRange : monthRange;
    const curCustomMonth = overrides?.customMonth !== undefined ? overrides.customMonth : customMonth;
    const curCustomYear = overrides?.customYear !== undefined ? overrides.customYear : customYear;
    const curStatus = isLostMode ? "all" : overrides?.status !== undefined ? overrides.status : status;
    const curBranchId = overrides?.branchId !== undefined ? overrides.branchId : branchId;
    const curTeamLeaderId = overrides?.teamLeaderId !== undefined ? overrides.teamLeaderId : teamLeaderId;
    const curEmployeeId = overrides?.employeeId !== undefined ? overrides.employeeId : employeeId;

    const active: { type: string; value: string; label: string }[] = [];

    if (curDateRange !== "all") {
      if (curDateRange === "custom" && curCustomDate) {
        active.push({ type: "date", value: "custom", label: `Date: ${curCustomDate}` });
      } else if (curDateRange !== "custom") {
        active.push({
          type: "dateRange",
          value: curDateRange,
          label: `Date: ${curDateRange === "today" ? "Today" : curDateRange === "yesterday" ? "Yesterday" : "This Week"}`,
        });
      }
    }

    if (curMonthRange !== "all") {
      if (curMonthRange === "custom" && curCustomMonth && curCustomYear) {
        const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
        active.push({ type: "month", value: "custom", label: `Month: ${monthNames[parseInt(curCustomMonth) - 1]} ${curCustomYear}` });
      } else if (curMonthRange !== "custom") {
        active.push({
          type: "monthRange",
          value: curMonthRange,
          label: `Month: ${curMonthRange === "thisMonth" ? "This Month" : "Last Month"}`,
        });
      }
    }

    if (!isLostMode && curStatus !== "all") {
      active.push({ type: "status", value: curStatus, label: `Status: ${getLeadStatusLabel(curStatus)}` });
    }

    if (curBranchId !== "all") {
      const b = branches.find((b) => b.id === curBranchId);
      active.push({ type: "branch", value: curBranchId, label: `Branch: ${b ? b.branch_name : curBranchId}` });
    }

    if (curTeamLeaderId !== "all") {
      const tl = teamLeaders.find((t) => t.id === curTeamLeaderId);
      active.push({ type: "teamLeader", value: curTeamLeaderId, label: `TL: ${tl ? tl.name : curTeamLeaderId}` });
    }

    if (curEmployeeId !== "all") {
      const selectedValue = getSelectedEmployeeValue(curEmployeeId);
      if (selectedValue.startsWith("TL:")) {
        const id = selectedValue.substring(3);
        const tl = teamLeaders.find((t) => t.id === id);
        active.push({ type: "employee", value: selectedValue, label: `Emp: ${tl ? tl.name : id} (Team Leader)` });
      } else {
        const id = selectedValue.startsWith("EMP:") ? selectedValue.substring(4) : selectedValue;
        const emp = employees.find((e) => e.id === id);
        active.push({ type: "employee", value: selectedValue, label: `Emp: ${emp ? emp.name : id}` });
      }
    }

    setActiveFilters(active);
    const queryString = params.toString();
    const queryParamStr = queryString ? `?${queryString}` : "";
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname + queryParamStr);
      if (queryString) {
        sessionStorage.setItem(storageKey, queryParamStr);
      } else {
        sessionStorage.removeItem(storageKey);
      }
    }
    fetchLeads(queryParamStr);
    setShowFilters(false);
  };

  const handleApplyFilters = () => {
    executeApplyFilters();
  };

  const handleResetFilters = () => {
    setDateRange("all");
    setCustomDate("");
    setMonthRange("all");
    setCustomMonth("");
    setCustomYear("");
    setStatus("all");
    setBranchId("all");
    setTeamLeaderId("all");
    setEmployeeId("all");
    setSortBy(null);
    setSortOrder("asc");
    setSearchQuery("");
    setCurrentPage(1);
    setActiveFilters([]);
    const defaultParams = "?page=1&limit=30";
    if (typeof window !== "undefined") {
      window.history.replaceState(null, "", window.location.pathname);
      sessionStorage.removeItem(storageKey);
    }
    fetchLeads(defaultParams);
  };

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
    const overrides: any = {};
    if (type === "date" || type === "dateRange") {
      setDateRange("all");
      setCustomDate("");
      overrides.dateRange = "all";
      overrides.customDate = "";
    } else if (type === "month" || type === "monthRange") {
      setMonthRange("all");
      setCustomMonth("");
      setCustomYear("");
      overrides.monthRange = "all";
      overrides.customMonth = "";
      overrides.customYear = "";
    } else if (type === "status") {
      setStatus("all");
      overrides.status = "all";
    } else if (type === "branch") {
      setBranchId("all");
      setTeamLeaderId("all");
      setEmployeeId("all");
      overrides.branchId = "all";
      overrides.teamLeaderId = "all";
      overrides.employeeId = "all";
    } else if (type === "teamLeader") {
      setTeamLeaderId("all");
      setEmployeeId("all");
      overrides.teamLeaderId = "all";
      overrides.employeeId = "all";
    } else if (type === "employee") {
      setEmployeeId("all");
      overrides.employeeId = "all";
    }
    executeApplyFilters(overrides);
  };


  const isAdminOrSubAdmin = currentUserRole === "ADMIN" || currentUserRole === "SUB_ADMIN";

  const useUsersLayout = !isLostMode && isAdminOrSubAdmin;
  const leadSummary = [
    { label: "Total Leads", href: "/dashboard/leads/total?page=1", count: overallLeadsCount, icon: TotalLeadsIcon, color: "text-[#081F3A]" },
    { label: "Active Leads", href: "/dashboard/leads/active?page=1", count: activeLeadsCount, icon: ActiveLeadsIcon, color: "text-blue-700" },
    { label: "Converted", href: "/dashboard/leads?status=CONVERTED", count: convertedLeadsCount, icon: ConvertedLeadsIcon, color: "text-emerald-700" },
  ];

  return (
    <div aria-busy={!isLoaded} className={useUsersLayout ? "font-sans bg-[#f8fafc] min-h-full pb-8" : "font-sans pb-12"}>
      {useUsersLayout ? (
        <header className="relative isolate flex flex-col justify-between gap-4 overflow-hidden border-b border-slate-200 bg-white px-6 py-6 sm:flex-row sm:items-center">
          <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 w-3/5 bg-[url('/images/sea.jpg')] bg-cover bg-center" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-white from-45% via-white/85 via-70% to-white/20" />
          <div className="flex items-center gap-4">
            <div className="size-11 shrink-0 rounded-xl bg-slate-100 text-[#081F3A] grid place-items-center">
              <Briefcase size={24} aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold leading-tight tracking-tight text-[#081F3A]">{mode === "active" ? "Active Leads" : "All Leads"}</h1>
              <p className="text-[13px] font-medium text-slate-500 mt-0.5">Manage, track and convert all travel enquiries.</p>
            </div>
          </div>
          <Link
            href="/dashboard/leads/new"
            className="crm-add-button crm-lead-create hover:bg-blue-700 mb-2.5 self-start sm:self-auto"
          >
            <Plus size={18} aria-hidden="true" /> New Lead
          </Link>
        </header>
      ) : (
        <div
          className="rounded-2xl shadow-sm border border-slate-200/60 p-6 sm:p-8 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 bg-cover bg-center bg-no-repeat"
          style={{ backgroundImage: "url('/ooty.jpg.jpg')" }}
        >
          <div
            className="absolute inset-0 pointer-events-none z-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0.78) 30%, rgba(255,255,255,0.25) 55%, rgba(255,255,255,0.05) 100%)",
            }}
          ></div>

          <div className="relative z-10">
            <div className="flex items-center gap-3 mb-2">
              <div className="w-10 h-10 rounded-xl bg-white/90 backdrop-blur-md text-[#081F3A] flex items-center justify-center shadow-sm border border-slate-200">
                {isLostMode ? <XCircle size={20} className="text-red-500" /> : <Users size={20} />}
              </div>
              <div>
                <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A] tracking-tight">
                  {isLostMode
                    ? "Lost Leads"
                    : currentUserRole === "EMPLOYEE" || currentUserRole === "FREELANCE"
                    ? "My Leads"
                    : "My Team Leads"}
                </h1>
                <p className="text-sm font-medium text-slate-700 mt-0.5">
                  {isLostMode
                    ? "View and manage all lost leads."
                    : currentUserRole === "EMPLOYEE" || currentUserRole === "FREELANCE"
                    ? "Manage and track your assigned travel enquiries"
                    : "Manage, track and convert your team's travel enquiries."}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 mt-6">
              {isLostMode ? (
                <>
                  <Link href="#lost-leads-results" className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] transition-colors hover:bg-blue-700 [&:hover_span]:text-white">
                    <span className="text-[10px] font-bold text-red-600 uppercase tracking-wider mb-0.5">Lost Leads</span>
                    <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-red-700 leading-none">{totalLeadsCount}</span>
                  </Link>
                  <Link href="/dashboard/leads/total?page=1" className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] transition-colors hover:bg-blue-700 [&:hover_span]:text-white">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-0.5"><span className="inline-flex items-center gap-1.5"><TotalLeadsIcon size={22} />Total Leads</span></span>
                    <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] leading-none">{overallLeadsCount}</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link href="/dashboard/leads/total?page=1" className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] transition-colors hover:bg-blue-700 [&:hover_span]:text-white focus-visible:outline-2 focus-visible:outline-blue-700">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-0.5"><span className="inline-flex items-center gap-1.5"><TotalLeadsIcon size={22} />Total Leads</span></span>
                    <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] leading-none">{overallLeadsCount}</span>
                  </Link>
                  <Link href="/dashboard/leads/active?page=1" className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] transition-colors hover:bg-blue-700 [&:hover_span]:text-white focus-visible:outline-2 focus-visible:outline-blue-700">
                    <span className="text-[10px] font-bold text-blue-600 uppercase tracking-wider mb-0.5"><span className="inline-flex items-center gap-1.5"><ActiveLeadsIcon size={22} />Active Leads</span></span>
                    <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-blue-700 leading-none">{activeLeadsCount}</span>
                  </Link>
                  <Link href="/dashboard/leads?status=CONVERTED" className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px] transition-colors hover:bg-blue-700 [&:hover_span]:text-white focus-visible:outline-2 focus-visible:outline-blue-700">
                    <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5"><span className="inline-flex items-center gap-1.5"><ConvertedLeadsIcon size={22} />Converted</span></span>
                    <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-emerald-700 leading-none">{convertedLeadsCount}</span>
                  </Link>
                </>
              )}
            </div>
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row items-center gap-3 mt-4 md:mt-0">
            <button
              onClick={() => setShowFilters(!showFilters)}
              className="w-full sm:w-auto flex items-center justify-center gap-2 bg-white/90 backdrop-blur-md border border-slate-200 text-[#081F3A] px-5 py-2.5 rounded-lg hover:bg-white transition-all text-sm font-semibold shadow-sm"
            >
              <Filter size={16} /> Filters
            </button>
            {!isLostMode && currentUserRole !== "EMPLOYEE" && currentUserRole !== "FREELANCE" && (
              <Link href="/dashboard/leads/new" className="crm-add-button crm-lead-create hover:bg-blue-700 self-center">
                <Plus size={18} aria-hidden="true" /> New Lead
              </Link>
            )}
          </div>
        </div>

      )}

      <div className={useUsersLayout ? "px-4 sm:px-6 pt-6 max-w-[1600px] mx-auto space-y-6" : "mt-6 space-y-6"}>
        {useUsersLayout && (
          <>
            <nav aria-label="Lead summary" className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-3">
              {leadSummary.map(({ label, href, count, icon: Icon, color }) => (
                <Link key={label} href={href} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
                  <div className={`shrink-0 grid place-items-center ${color}`}>
                    <Icon size={30} />
                  </div>
                  <div>
                    <p className="text-xs font-medium leading-tight text-slate-600">{label}</p>
                    <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{count}</p>
                  </div>
                </Link>
              ))}
            </nav>

            <div className="flex flex-col sm:flex-row gap-2 justify-between sm:items-center bg-white p-2 rounded-[14px] border border-slate-200 shadow-sm">
              <div className="relative w-full sm:max-w-80">
                <Search size={16} aria-hidden="true" className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" />
                <input
                  type="search"
                  aria-label="Search leads by customer name"
                  placeholder="Search customer name..."
                  value={searchQuery}
                  onChange={(e) => handleSearchChange(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") handleSearchChange("");
                  }}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-[10px] text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 placeholder-slate-400"
                />
              </div>
              <button
                type="button"
                aria-expanded={showFilters}
                onClick={() => setShowFilters(!showFilters)}
                className="flex items-center justify-center gap-2 px-3 py-2 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-[10px] text-sm font-medium text-slate-700"
              >
                <Filter size={16} aria-hidden="true" /> Filters
              </button>
            </div>
          </>
        )}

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
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition"
                >
                  <option value="all">All Dates</option>
                  <option value="today">Today</option>
                  <option value="yesterday">Yesterday</option>
                  <option value="thisWeek">This Week</option>
                  <option value="custom">Custom Date</option>
                </select>
                {dateRange === "custom" && (
                  <input
                    type="date"
                    value={customDate}
                    onChange={(e) => setCustomDate(e.target.value)}
                    className="mt-2 w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50"
                  />
                )}
              </div>

              <div>
                <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Month</label>
                <select
                  value={monthRange}
                  onChange={(e) => setMonthRange(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition"
                >
                  <option value="all">All Months</option>
                  <option value="thisMonth">This Month</option>
                  <option value="lastMonth">Last Month</option>
                  <option value="custom">Custom Month</option>
                </select>
                {monthRange === "custom" && (
                  <div className="flex gap-2 mt-2">
                    <select
                      value={customMonth}
                      onChange={(e) => setCustomMonth(e.target.value)}
                      className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50"
                    >
                      <option value="">Month</option>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => (
                        <option key={m} value={m}>
                          {new Date(0, m - 1).toLocaleString("default", { month: "short" })}
                        </option>
                      ))}
                    </select>
                    <select
                      value={customYear}
                      onChange={(e) => setCustomYear(e.target.value)}
                      className="flex-1 border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50"
                    >
                      <option value="">Year</option>
                      {[0, 1, 2].map((y) => {
                        const year = new Date().getFullYear() - y;
                        return (
                          <option key={year} value={year}>
                            {year}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Status</label>
                {isLostMode ? (
                  <select
                    value="LOST"
                    disabled
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-500 bg-slate-100 cursor-not-allowed"
                  >
                    <option value="LOST">Lost</option>
                  </select>
                ) : (
                  <select
                    value={status}
                    onChange={(e) => setStatus(e.target.value)}
                    className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition"
                  >
                    <option value="all">All Status</option>
                    {getLeadStatusOptions({ excludeLost: isAdminOrSubAdmin }).map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-5">
              <div>
                <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Branch</label>
                <select
                  value={branchId}
                  onChange={handleBranchChange}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition"
                >
                  <option value="all">All Branches</option>
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.branch_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Team Leader / Allocator</label>
                <select
                  value={teamLeaderId}
                  onChange={handleTeamLeaderChange}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition"
                >
                  <option value="all">All Team Leaders</option>
                  {teamLeaders.map((tl) => (
                    <option key={tl.id} value={tl.id}>
                      {tl.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] md:text-[12px] font-bold text-slate-500 uppercase tracking-wider mb-2">Employee</label>
                <select
                  value={getSelectedEmployeeValue()}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full border border-slate-200 rounded-xl px-4 py-2.5 text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 bg-slate-50/50 hover:bg-slate-50 transition"
                >
                  <option value="all">All Employees</option>
                  {teamLeaderId !== "all" ? (
                    (() => {
                      const selectedTL = teamLeaders.find((tl) => tl.id === teamLeaderId);
                      return selectedTL ? (
                        <option key={`TL:${selectedTL.id}`} value={`TL:${selectedTL.id}`}>
                          {selectedTL.name} (Team Leader)
                        </option>
                      ) : null;
                    })()
                  ) : (
                    teamLeaders.map((tl) => (
                      <option key={`TL:${tl.id}`} value={`TL:${tl.id}`}>
                        {tl.name} (Team Leader)
                      </option>
                    ))
                  )}
                  {employees.map((emp) => (
                    <option key={emp.id} value={`EMP:${emp.id}`}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-6 pt-5 border-t border-slate-100">
              <button
                onClick={handleResetFilters}
                className="px-5 py-2.5 text-sm font-bold text-slate-600 border border-slate-200 rounded-xl hover:bg-slate-50 transition shadow-sm"
              >
                Reset Filters
              </button>
              <button
                onClick={handleApplyFilters}
                className="px-5 py-2.5 text-sm font-bold bg-[#081F3A] text-white rounded-xl hover:bg-[#0B2B52] transition shadow-sm"
              >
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
              <span
                key={i}
                className="inline-flex items-center gap-1.5 px-3 py-1 bg-blue-50 text-blue-700 border border-blue-200 rounded-md font-medium text-xs"
              >
                {filter.label}
                <button onClick={() => handleRemoveFilter(filter.type)} className="hover:text-blue-900 transition">
                  <X size={12} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div id={isLostMode ? "lost-leads-results" : undefined} className={useUsersLayout ? "min-w-0" : "scroll-mt-20 bg-white rounded-2xl shadow-sm border border-slate-200/60 p-6 overflow-hidden min-w-0"}>
          <LeadsTable
            leads={leads}
            unreadLeadIds={unreadRemarkLeadIds}
            returnRoute={`${baseRoute}${typeof window !== "undefined" ? window.location.search : ""}`}
            emptyTitle={
              isLostMode
                ? "No lost leads found"
                : currentUserRole === "EMPLOYEE" || currentUserRole === "FREELANCE"
                ? "No leads found"
                : "No team leads found"
            }
            emptySubtitle={
              isLostMode
                ? "No leads match the current filters with status Lost."
                : currentUserRole === "EMPLOYEE" || currentUserRole === "FREELANCE"
                ? "Wait for leads to be assigned."
                : "Create a new enquiry to get started."
            }
            showCreateButton={!isLostMode && currentUserRole !== "EMPLOYEE" && currentUserRole !== "FREELANCE"}
            createButtonHref="/dashboard/leads/new"
            currentPage={currentPage}
            totalPages={totalPages}
            totalLeads={totalLeadsCount}
            pageSize={30}
            onPageChange={handlePageChange}
            searchQuery={searchQuery}
            onSearchChange={handleSearchChange}
            showSearch={!useUsersLayout}
            isLoading={!isLoaded}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
          />
        </div>
      </div>
    </div>
  );
}

