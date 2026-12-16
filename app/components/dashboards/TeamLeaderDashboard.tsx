"use client";

import { ConvertedLeadsIcon, TotalLeadsIcon } from "@/app/components/LeadSummaryIcons";
import { LocationIcon } from "@/app/components/ContactIcons";
import { useState, useEffect, useMemo } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { Users, TrendingUp, AlertCircle, XCircle, Clock, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TaskWidget from "./TaskWidget";
import DonutPerformanceChart, { getSourceColor } from "./DonutPerformanceChart";
import MonthlyQueryTrendChart from "./MonthlyQueryTrendChart";
import TopDestinationsChart from "./TopDestinationsChart";
import LeadsTable from "../LeadsTable";
import EmployeeFollowupPanel from "./EmployeeFollowupPanel";
import { formatDateDDMMYYYY } from "@/app/lib/dateFormat";
import { getTodayISTString, isUpcomingOrTodayTour, normalizeDateToISTString } from "@/app/lib/tourUtils";

// Temporarily disabled Team Leader / Leads Allocator dashboard widgets. Set to true to restore.
const TEAM_LEADER_DASHBOARD_WIDGETS_ENABLED = false;

export default function TeamLeaderDashboard() {
  const { success, error: toastError, warning } = useToast();
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [userName, setUserName] = useState("Team Leader");
  
  // Keep original recent leads state for the table & bulk assignment
  const [teamLeads, setTeamLeads] = useState<any[]>([]);
  const [selectedLeads, setSelectedLeads] = useState<string[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState("");
  const [isAssigning, setIsAssigning] = useState(false);
  const [showOnlyNew, setShowOnlyNew] = useState(false);
  const [unreadAssignedLeadIds, setUnreadAssignedLeadIds] = useState<string[]>([]);
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [activeTab, setActiveTab] = useState<"team" | "my">("team");

  const router = useRouter();

  // Restore filter and tab state on mount
  useEffect(() => {
    if (typeof window !== "undefined") {
      const savedTab = sessionStorage.getItem("tl_dashboard_activeTab");
      if (savedTab === "team" || savedTab === "my") {
        setActiveTab(savedTab);
      }
      const savedNew = sessionStorage.getItem("tl_dashboard_showOnlyNew");
      if (savedNew === "true") {
        setShowOnlyNew(true);
      }
    }
  }, []);

  // Save filter and tab state on change
  useEffect(() => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("tl_dashboard_activeTab", activeTab);
      sessionStorage.setItem("tl_dashboard_showOnlyNew", showOnlyNew.toString());
    }
  }, [activeTab, showOnlyNew]);

  const fetchUnreadAssignedLeads = () => {
    fetch("/api/notifications/unread-leads")
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.unreadAssignedLeadIds)) {
          setUnreadAssignedLeadIds(data.unreadAssignedLeadIds);
        }
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchUnreadAssignedLeads();
    const interval = setInterval(fetchUnreadAssignedLeads, 60000);
    return () => clearInterval(interval);
  }, []);

  const fetchData = () => {
    fetch("/api/dashboard")
      .then(async res => {
        if (!res.ok) throw new Error("Failed to fetch dashboard data");
        return res.json();
      })
      .then(data => {
        setDashboardData(data);
        setIsLoaded(true);
      })
      .catch(console.error);
      
    fetch("/api/leads")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setTeamLeads(data);
      })
      .catch(console.error);
  };

  const [todayIST, setTodayIST] = useState(getTodayISTString);

  useEffect(() => {
    fetchData();
    
    // Fetch employees for the bulk assignment modal
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        if (user && user.name) {
          setUserName(user.name);
        }
        if (user && user.id) {
          setCurrentUserId(user.id);
        }
        if (user && user.branch_id) {
          fetch(`/api/users?role=EMPLOYEE&branch_id=${user.branch_id}`)
            .then(res => res.json())
            .then(data => setEmployees(Array.isArray(data) ? data : []))
            .catch(console.error);
        }
      })
      .catch(console.error);

    // Monitor midnight IST rollover so yesterday's tours automatically disappear even when dashboard remains open
    const timer = setInterval(() => {
      const currentIST = getTodayISTString();
      if (currentIST !== todayIST) {
        setTodayIST(currentIST);
        fetchData();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [todayIST]);

  const { summary, monthlyTrend, queryTrend, topDestinations, topDestinationsTrend, leadSourcePerformance, teamPerformance, tours, followups, prioritySummary } = dashboardData || {};

  const upcomingTours = useMemo(() => {
    if (!tours || !Array.isArray(tours)) return [];
    return tours
      .filter((t: any) => isUpcomingOrTodayTour(t.travel_date, todayIST))
      .sort((a: any, b: any) => {
        const dateA = normalizeDateToISTString(a.travel_date) || a.travel_date || "";
        const dateB = normalizeDateToISTString(b.travel_date) || b.travel_date || "";
        return dateA.localeCompare(dateB);
      });
  }, [tours, todayIST]);

  if (!isLoaded || !dashboardData) return <div className="p-8 text-slate-500">Loading...</div>;

  const myLeads = teamLeads.filter(l => l.employee_id === currentUserId);
  const currentLeadsData = activeTab === "team" ? teamLeads : myLeads;

  const newLeadsCount = currentLeadsData.filter(l => l.status === "NOT_STARTED" || l.status === "NEW_LEAD").length;
  const displayedLeads = showOnlyNew ? currentLeadsData.filter(l => l.status === "NOT_STARTED" || l.status === "NEW_LEAD") : currentLeadsData;

  const maxMonthlyTotal = Math.max(...monthlyTrend.map((m: any) => m.total), 1);
  const unassignedLeads = currentLeadsData.filter(l => l.employee_id === null).length;

  const sourceColors = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#EF4444'];

  const toggleSelectLead = (id: string) => {
    setSelectedLeads(prev => 
      prev.includes(id) ? prev.filter(leadId => leadId !== id) : [...prev, id]
    );
  };

  const handleSelectAllUnassigned = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      const unassignedIds = currentLeadsData.filter(l => l.employee_id === null).map(l => l.id);
      setSelectedLeads(unassignedIds);
    } else {
      setSelectedLeads([]);
    }
  };

  const handleBulkAssign = async () => {
    if (selectedLeads.length === 0 || !selectedEmployeeId) return;
    
    setIsAssigning(true);
    try {
      const res = await fetch("/api/leads/bulk-assign-employee", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lead_ids: selectedLeads,
          employee_id: selectedEmployeeId
        })
      });

      if (!res.ok) {
        const error = await res.json();
        throw new Error(error.error || "Failed to assign leads");
      }

      success("Leads assigned successfully");
      setIsModalOpen(false);
      setSelectedLeads([]);
      fetchData(); // refresh dashboard and leads
    } catch (err: any) {
      toastError(err.message);
    } finally {
      setIsAssigning(false);
    }
  };

  return (
    <div className="@container space-y-5 font-sans">
      
      <section className="relative isolate flex flex-wrap items-center justify-between gap-4 overflow-hidden border border-slate-200 bg-[#081F3A] px-5 py-6 sm:px-6">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-2/5 bg-[url('/images/sea.jpg')] bg-cover bg-center sm:block" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-[#081F3A] from-60% to-transparent" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-white">Welcome Back, {userName}! <span aria-hidden="true">👋</span></h1>
          <p className="mt-1 text-sm text-slate-200">Here's what's happening with your team today.</p>
        </div>
        <p className="hidden bg-[#081F3A]/75 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-white @min-[50rem]:block">Plan · Travel · Repeat</p>
      </section>

      <nav aria-label="Lead summary" className="grid grid-cols-2 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-4 @min-[48rem]:grid-cols-7">
        {[
          { label: "Total Leads", href: "/dashboard/leads/total?page=1", value: summary.total, Icon: TotalLeadsIcon, color: "text-blue-700" },
          { label: "Not Started", href: "/dashboard/leads?status=NOT_STARTED", value: summary.newLead, Icon: TrendingUp, color: "text-indigo-700" },
          { label: "Contacted", href: "/dashboard/leads?status=CONTACTED", value: summary.contacted, Icon: Users, color: "text-cyan-700" },
          { label: "Follow-up", href: "/dashboard/leads?status=FOLLOW_UP", value: summary.followUp, Icon: AlertCircle, color: "text-amber-700" },
          { label: "Cold", href: "/dashboard/leads?status=COLD", value: summary.cold, Icon: AlertCircle, color: "text-slate-600" },
          { label: "Converted", href: "/dashboard/leads?status=CONVERTED", value: summary.converted, Icon: ConvertedLeadsIcon, color: "text-emerald-700" },
          { label: "Lost Leads", href: "/dashboard/leads?status=LOST", value: summary.lost, Icon: XCircle, color: "text-rose-700" },
        ].map(({ label, href, value, Icon, color }) => (
          <Link key={label} href={href} className="min-w-0 bg-white px-3 py-3 transition-colors hover:bg-blue-700 hover:text-white [&:hover_span]:text-white [&:hover_svg]:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4">
            <span className="flex items-center gap-1.5 text-xs font-medium leading-tight text-slate-600">
              <Icon aria-hidden="true" size={Icon === TotalLeadsIcon || Icon === ConvertedLeadsIcon ? 26 : 18} className={`shrink-0 ${color}`} />
              {label}
            </span>
            <span className="mt-2 block text-2xl font-semibold tabular-nums text-[#081F3A]">{value ?? "—"}</span>
          </Link>
        ))}
      </nav>

      <TaskWidget deferUntilOpen />

      <EmployeeFollowupPanel
        leads={teamLeads}
        isTeamLeader
        currentUserId={currentUserId}
        splitLayout
      />

      {/* Team's Recent Leads and Bulk Assignment */}
      <section className="@container min-w-0 border border-slate-200 bg-white p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 mb-3 border-b border-slate-200">
                <button 
                  onClick={() => setActiveTab("team")}
                  className={`text-[17px] md:text-[20px] font-[650] leading-snug pb-2 transition-colors ${activeTab === "team" ? "text-indigo-600 border-b-2 border-indigo-600" : "text-slate-400 hover:text-[#081F3A]"}`}
                >
                  Team's Recent Leads
                </button>
                <button 
                  onClick={() => setActiveTab("my")}
                  className={`text-[17px] md:text-[20px] font-[650] leading-snug pb-2 transition-colors ${activeTab === "my" ? "text-indigo-600 border-b-2 border-indigo-600" : "text-slate-400 hover:text-[#081F3A]"}`}
                >
                  My Leads
                </button>
              </div>
              <div className="flex items-center gap-2">
                {newLeadsCount > 0 && (
                  <button 
                    onClick={() => setShowOnlyNew(!showOnlyNew)}
                    className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] md:text-[12px] font-bold transition shadow-sm ${showOnlyNew ? 'bg-indigo-600 text-white' : 'bg-indigo-50 border border-indigo-100 text-indigo-700 hover:bg-indigo-100'}`}
                    title="Click to filter new leads"
                  >
                    <span className="relative flex h-2 w-2 mr-1">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                    </span>
                    New Leads <span className="ml-1 bg-white/20 px-1.5 rounded text-[10px]">{newLeadsCount}</span>
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-3 mt-1">
              {selectedLeads.length > 0 && (
                <button 
                  onClick={() => setIsModalOpen(true)}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-lg text-[13px] font-bold hover:bg-indigo-700 transition shadow-sm"
                >
                  Assign Selected ({selectedLeads.length})
                </button>
              )}
            </div>
          </div>

          <LeadsTable
            leads={displayedLeads}
            responsiveToContainer
            unreadLeadIds={unreadAssignedLeadIds}
            returnRoute="/dashboard"
            emptyTitle={showOnlyNew ? "No new leads." : activeTab === "team" ? "No leads assigned to your team yet." : "No leads assigned yet."}
            selectable={activeTab === "team"}
            highlightUnassignedEmployee={activeTab === "team"}
            selectedLeads={selectedLeads}
            onToggleSelect={toggleSelectLead}
            onSelectAll={handleSelectAllUnassigned}
            isAllSelected={selectedLeads.length > 0 && selectedLeads.length === unassignedLeads}
          />
      </section>

      {TEAM_LEADER_DASHBOARD_WIDGETS_ENABLED && (
        <>
          {/* Second Row: Monthly Trend & Upcoming Tours */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Monthly Query Trend */}
            <div className="bg-white/90 backdrop-blur-md p-7 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden group min-w-0">
              <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50/50 rounded-full blur-3xl -z-10 group-hover:bg-emerald-100/50 transition-colors"></div>
              <div className="absolute bottom-0 left-0 w-40 h-40 bg-blue-50/50 rounded-full blur-2xl -z-10"></div>
              
              <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-3 flex items-center gap-2">
                <span className="w-1.5 h-5 bg-gradient-to-b from-blue-400 to-emerald-400 rounded-full"></span> Monthly Query Trend
              </h3>
              <MonthlyQueryTrendChart queryTrend={queryTrend} />
            </div>

            {/* Ongoing & Upcoming Tours */}
            <div className="bg-white/90 backdrop-blur-md p-7 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow flex flex-col relative overflow-hidden min-w-0">
              <div className="absolute -top-10 -right-10 w-40 h-40 bg-orange-50/80 rounded-full blur-2xl -z-10"></div>
              
              <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-6 flex items-center justify-between relative z-10">
                <span className="flex items-center gap-3">
                  <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-500 flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                  </div>
                  Ongoing & Upcoming Tours
                </span>
                <span className="text-[10px] font-black tracking-wider text-orange-600 bg-orange-100 px-3 py-1.5 rounded-full uppercase">{upcomingTours.length} Tours</span>
              </h3>
              <div className="overflow-y-auto flex-1 max-h-64 pr-2 space-y-3 relative z-10">
                {upcomingTours.length === 0 ? (
                  <div className="text-center text-slate-400 py-10 font-medium">No upcoming tours scheduled.</div>
                ) : (
                  upcomingTours.map((tour: any) => (
                    <div key={tour.id} className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex justify-between items-center group cursor-pointer" onClick={() => router.push(`/dashboard/leads/${tour.id}`)}>
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-blue-500 group-hover:bg-blue-50 transition-colors">
                          <FileText size={18} />
                        </div>
                        <div>
                          <h4 className="font-bold text-[#081F3A] group-hover:text-blue-600 transition">{tour.customer_name}</h4>
                          <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 font-medium">
                            <span className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md text-slate-600"><Clock size={10} /> {formatDateDDMMYYYY(normalizeDateToISTString(tour.travel_date)).replaceAll("/", "-")}</span>
                            <span className="text-slate-500">{tour.destination}</span>
                          </div>
                        </div>
                      </div>
                      <div className="text-right flex flex-col items-end">
                        <span className={`px-3 py-1 rounded-full text-[9px] uppercase tracking-widest font-black border ${tour.status === 'Ongoing' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
                          {tour.status === 'Ongoing' ? 'ONGOING' : 'UPCOMING'}
                        </span>
                        <div className="text-[10px] text-slate-400 mt-2 font-semibold">{tour.employee_name || 'Unassigned'}</div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Third Row: Tables */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Top Destinations */}
            <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden min-w-0">
              <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-fuchsia-50/80 to-transparent -z-10"></div>
              <div className="absolute bottom-0 left-0 w-full opacity-10 pointer-events-none -z-10">
                <svg viewBox="0 0 100 20" xmlns="http://www.w3.org/2000/svg"><path d="M0 20 L10 15 L20 18 L30 10 L40 16 L50 8 L60 14 L70 5 L80 12 L90 7 L100 15 L100 20 Z" fill="#c026d3"/></svg>
              </div>
              <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-5 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-1.5 h-5 bg-fuchsia-500 rounded-full"></span> Top Destinations
                </span>
                <div className="w-8 h-8 rounded-full bg-fuchsia-100 text-fuchsia-500 flex items-center justify-center">
                  <LocationIcon size={14} />
                </div>
              </h3>
              <div className="relative z-10">
                <TopDestinationsChart topDestinationsTrend={topDestinationsTrend} />
              </div>
            </div>

            {/* Lead Source Performance */}
            <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-center min-w-0">
              <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-cyan-50/80 to-transparent -z-10"></div>
              <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-8 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-1.5 h-6 bg-cyan-500 rounded-full"></span> Source Performance
                </span>
                <div className="w-10 h-10 rounded-full bg-cyan-100 text-cyan-500 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 22v-4a2 2 0 0 1-2-2v-1.2l-3-1.8H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.2l3-1.8V2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2h-4zM22 6a4 4 0 0 1 0 8v-8z"></path></svg>
                </div>
              </h3>
              <div className="relative z-10 w-full flex-1 flex items-center justify-center">
                <DonutPerformanceChart 
                  data={leadSourcePerformance.map((s: any, i: number) => ({
                    label: s.source,
                    value: s.total,
                    color: getSourceColor(s.source, i)
                  }))}
                  totalLabel="Total Leads"
                  size={200}
                />
              </div>
            </div>

            {/* Employee Team Performance */}
            <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden flex flex-col min-w-0">
              <div className="absolute bottom-0 right-0 w-64 h-64 bg-emerald-50/50 rounded-full blur-3xl -z-10"></div>
              <div className="absolute top-0 right-10 w-40 h-40 bg-teal-50/50 rounded-full blur-2xl -z-10"></div>
              <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-8 flex items-center justify-between relative z-10">
                <span className="flex items-center gap-2">
                  <span className="w-1.5 h-6 bg-emerald-500 rounded-full"></span> Employee Workload
                </span>
                <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                  <Users size={16} />
                </div>
              </h3>
              <div className="overflow-y-auto max-h-64 relative z-10 flex-1 pr-2">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 text-slate-400 sticky top-0 bg-white">
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Employee Name</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Assigned</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Conv.</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">%</th>
                    </tr>
                  </thead>
                  <tbody>
                    {teamPerformance.map((t: any, i: number) => (
                      <tr key={i} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                        <td className="py-4">
                          <div className="text-[#081F3A] font-bold truncate max-w-[120px]">{t.name}</div>
                        </td>
                        <td className="py-4 text-right text-slate-600 font-medium">{t.total}</td>
                        <td className="py-4 text-right text-emerald-600 font-bold">{t.converted}</td>
                        <td className="py-4 text-right">
                          <span className="inline-block px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-md text-[11px] md:text-[12px] font-bold tracking-wide">
                            {t.total > 0 ? Math.round((t.converted / t.total) * 100) : 0}%
                          </span>
                        </td>
                      </tr>
                    ))}
                    {teamPerformance.length === 0 && (
                      <tr><td colSpan={4} className="py-8 text-center text-slate-400 text-sm">No data available</td></tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Fourth Row: Follow-ups & Priority */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            
            {/* Today's / Pending Follow-ups */}
            <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden flex flex-col min-w-0">
              <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-rose-50/80 to-transparent -z-10"></div>
              <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-6 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <span className="w-1.5 h-5 bg-rose-500 rounded-full"></span> Pending Follow-ups
                </span>
                <span className="text-[10px] font-black tracking-wider text-rose-600 bg-rose-100 px-3 py-1.5 rounded-full uppercase">{followups.length} Tasks</span>
              </h3>
              <div className="overflow-y-auto max-h-64 flex-1 pr-2">
                {followups.length === 0 ? (
                  <div className="text-center text-slate-400 py-10 font-medium">No pending follow-ups!</div>
                ) : (
                  <div className="space-y-3">
                    {followups.map((f: any) => (
                      <div key={f.id} className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group cursor-pointer" onClick={() => router.push(`/dashboard/leads/${f.id}`)}>
                        <div className="flex justify-between items-start">
                          <div>
                            <h4 className="font-bold text-[#081F3A] group-hover:text-blue-600 transition">{f.customer_name}</h4>
                            <div className="text-xs text-slate-500 mt-1 font-medium">{f.destination}</div>
                          </div>
                          <div className="text-right">
                            <span className="inline-block px-3 py-1 bg-orange-50 border border-orange-100 text-orange-600 rounded-full text-[10px] font-black uppercase tracking-widest">
                              {f.followup_date} {f.followup_time}
                            </span>
                          </div>
                        </div>
                        <div className="mt-3 pt-3 border-t border-slate-50 text-[11px] text-slate-500 flex items-center justify-between font-medium">
                          <span>TL: <span className="text-slate-700">{f.team_leader_name}</span></span>
                          <span>Emp: <span className="text-slate-700">{f.employee_name}</span></span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Priority */}
            <div className="flex flex-col gap-6">
              <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow min-w-0">
                <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-5 flex items-center gap-2">
                  <span className="w-1.5 h-5 bg-[#D9AE32] rounded-full"></span> Lead Priority Summary
                </h3>
                <div className="grid grid-cols-3 gap-4">
                  <div className="text-center p-5 rounded-xl bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
                    <div className="text-rose-600 font-black text-4xl mb-1">{prioritySummary.high}</div>
                    <div className="text-[10px] text-rose-800 font-black uppercase tracking-widest opacity-70">High</div>
                  </div>
                  <div className="text-center p-5 rounded-xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
                    <div className="text-amber-500 font-black text-4xl mb-1">{prioritySummary.medium}</div>
                    <div className="text-[10px] text-amber-800 font-black uppercase tracking-widest opacity-70">Medium</div>
                  </div>
                  <div className="text-center p-5 rounded-xl bg-gradient-to-br from-blue-50 to-sky-50 border border-blue-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
                    <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
                    <div className="text-blue-500 font-black text-4xl mb-1">{prioritySummary.low}</div>
                    <div className="text-[10px] text-blue-800 font-black uppercase tracking-widest opacity-70">Low</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Retained Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl w-full max-w-md p-6">
            <h2 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4">Assign Leads to Employee</h2>
            <p className="text-sm text-slate-600 mb-6">
              You are assigning {selectedLeads.length} leads to an employee in your branch.
            </p>
            
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Employee *</label>
                <select 
                  value={selectedEmployeeId} 
                  onChange={e => setSelectedEmployeeId(e.target.value)} 
                  className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <option value="" disabled>Select Employee</option>
                  <option value="ASSIGN_MYSELF" className="font-semibold text-indigo-700">Assign to Myself</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>{emp.name}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-3 mt-8">
              <button 
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 font-medium hover:bg-slate-50 transition"
              >
                Cancel
              </button>
              <button 
                onClick={handleBulkAssign}
                disabled={isAssigning || !selectedEmployeeId}
                className="px-4 py-2 bg-indigo-600 text-white rounded-md font-medium hover:bg-indigo-700 transition disabled:opacity-50"
              >
                {isAssigning ? "Assigning..." : "Assign Leads"}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
