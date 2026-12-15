"use client";

import { useState, useEffect, useCallback } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { Briefcase, CheckSquare, XCircle, TrendingUp, AlertCircle, PhoneCall, MessageCircle, FileText, Download, ChevronDown, Lock } from "lucide-react";
import * as XLSX from "xlsx";
import { LEAD_STATUS_OPTIONS } from "@/app/lib/leadStatus";

type ReportData = {
  summary: any;
  employeePerformance: any[];
  teamLeaderPerformance: any[];
  branchPerformance: any[];
  charts: {
    monthlyTrend: any[];
    leadSourcePerformance: any[];
  };
};

export default function ReportsPage() {
  const { success, error: toastError, warning } = useToast();
  const [data, setData] = useState<ReportData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [branches, setBranches] = useState<any[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  
  const [filters, setFilters] = useState({
    dateRange: "All",
    startDate: "",
    endDate: "",
    branchId: "",
    teamLeaderId: "",
    employeeId: "",
    status: "",
    leadSource: "",
    destination: ""
  });

  const [activeTab, setActiveTab] = useState("Overview");

  // Fetch current user
  useEffect(() => {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        if (user && user.id) {
          setCurrentUser(user);
          if (user.role === "TEAM_LEADER") {
            setFilters(prev => ({ 
              ...prev, 
              branchId: user.branch_id || "", 
              teamLeaderId: user.id 
            }));
          }
        }
      })
      .catch(console.error);
  }, []);

  // Fetch initial dropdown options
  useEffect(() => {
    if (!currentUser) return;
    
    // Only fetch all branches if Admin/Manager
    if (currentUser.role !== "TEAM_LEADER") {
      fetch("/api/branches")
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setBranches(data.filter((b: any) => b.active));
        });
    }
  }, [currentUser]);

  // Update TLs and Employees when Branch changes or User loads
  useEffect(() => {
    if (!currentUser) return;

    const fetchBranchId = currentUser.role === "TEAM_LEADER" ? currentUser.branch_id : filters.branchId;

    if (fetchBranchId) {
      if (currentUser.role !== "TEAM_LEADER") {
        fetch(`/api/users?role=TEAM_LEADER&branch_id=${fetchBranchId}`)
          .then(res => res.json())
          .then(data => {
            if (Array.isArray(data)) setTeamLeaders(data);
          });
      }
        
      fetch(`/api/users?role=EMPLOYEE,FREELANCE&branch_id=${fetchBranchId}`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setEmployees(data);
        });
    } else {
      setTeamLeaders([]);
      setEmployees([]);
    }
  }, [filters.branchId, currentUser]);

  const loadReportData = useCallback(async () => {
    if (!currentUser) return;
    setIsLoading(true);
    setError("");
    try {
      const queryParams = new URLSearchParams();
      if (filters.startDate && filters.endDate) {
        queryParams.append("startDate", filters.startDate);
        queryParams.append("endDate", filters.endDate);
      } else if (filters.dateRange !== "All" && filters.dateRange !== "Custom") {
        const end = new Date();
        let start = new Date();
        if (filters.dateRange === "Today") {
          // start is today
        } else if (filters.dateRange === "Yesterday") {
          start.setDate(start.getDate() - 1);
          end.setDate(end.getDate() - 1);
        } else if (filters.dateRange === "This Week") {
          start.setDate(start.getDate() - start.getDay());
        } else if (filters.dateRange === "This Month") {
          start.setDate(1);
        } else if (filters.dateRange === "Last Month") {
          start.setMonth(start.getMonth() - 1);
          start.setDate(1);
          end.setDate(0); // last day of previous month
        }
        queryParams.append("startDate", start.toISOString().split("T")[0]);
        queryParams.append("endDate", end.toISOString().split("T")[0]);
      }

      if (filters.branchId) queryParams.append("branchId", filters.branchId);
      if (filters.teamLeaderId) queryParams.append("teamLeaderId", filters.teamLeaderId);
      if (filters.employeeId) queryParams.append("employeeId", filters.employeeId);
      if (filters.status) queryParams.append("status", filters.status);
      if (filters.leadSource) queryParams.append("leadSource", filters.leadSource);
      if (filters.destination) queryParams.append("destination", filters.destination);

      const res = await fetch(`/api/reports?${queryParams.toString()}`);
      if (!res.ok) {
        if (res.status === 403 || res.status === 401) {
          window.location.href = "/dashboard";
          return;
        }
        throw new Error("Failed to load report data");
      }
      const jsonData = await res.json();
      setData(jsonData);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [filters, currentUser]);

  useEffect(() => {
    loadReportData();
  }, [loadReportData]);

  const exportToExcel = () => {
    if (!data) return;
    const wb = XLSX.utils.book_new();

    // 1. Summary
    const summaryData = [
      { Metric: "Total Leads", Value: data.summary.total },
      { Metric: "Not Started", Value: data.summary.notStarted || data.summary.newLead },
      { Metric: "Contacted", Value: data.summary.contacted },
      { Metric: "Not Responded", Value: data.summary.notResponded },
      { Metric: "Hold", Value: data.summary.hold },
      { Metric: "Follow-up", Value: data.summary.followUp },
      { Metric: "Converted", Value: data.summary.converted },
      { Metric: "Lost", Value: data.summary.lost },
      { Metric: "Cold", Value: data.summary.cold },
      { Metric: "Conversion Rate", Value: `${data.summary.conversionRate}%` },
      { Metric: "Lost Rate", Value: `${data.summary.lostRate}%` },
      { Metric: "Active Leads", Value: data.summary.activeLeads },
      { Metric: "Total Follow-ups", Value: data.summary.totalFollowups },
    ];
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(summaryData), "Summary");

    // 2. Branch Performance
    if (currentUser?.role !== "TEAM_LEADER") {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.branchPerformance), "Branch Performance");
    }
    
    // 3. Team Leader Performance
    if (currentUser?.role !== "TEAM_LEADER") {
      XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.teamLeaderPerformance), "TL Performance");
    }
    
    // 4. Employee Performance
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(data.employeePerformance), "Employee Performance");

    XLSX.writeFile(wb, `Aspire_CRM_Report_${new Date().toISOString().split("T")[0]}.xlsx`);
  };

  const exportToCSV = () => {
    if (!data || !data.employeePerformance.length) return warning("No employee data to export");
    const ws = XLSX.utils.json_to_sheet(data.employeePerformance);
    const csv = XLSX.utils.sheet_to_csv(ws);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `Aspire_CRM_Employee_Report_${new Date().toISOString().split("T")[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const [isExportingLeads, setIsExportingLeads] = useState(false);

  const exportAssignedLeads = async () => {
    setIsExportingLeads(true);
    try {
      const queryParams = new URLSearchParams();
      if (filters.startDate && filters.endDate) {
        queryParams.append("startDate", filters.startDate);
        queryParams.append("endDate", filters.endDate);
      } else if (filters.dateRange !== "All" && filters.dateRange !== "Custom") {
        const end = new Date();
        let start = new Date();
        if (filters.dateRange === "Today") {
          // start is today
        } else if (filters.dateRange === "Yesterday") {
          start.setDate(start.getDate() - 1);
          end.setDate(end.getDate() - 1);
        } else if (filters.dateRange === "This Week") {
          start.setDate(start.getDate() - start.getDay());
        } else if (filters.dateRange === "This Month") {
          start.setDate(1);
        } else if (filters.dateRange === "Last Month") {
          start.setMonth(start.getMonth() - 1);
          start.setDate(1);
          end.setDate(0); // last day of previous month
        }
        queryParams.append("startDate", start.toISOString().split("T")[0]);
        queryParams.append("endDate", end.toISOString().split("T")[0]);
      }

      if (filters.branchId) queryParams.append("branchId", filters.branchId);
      if (filters.teamLeaderId) queryParams.append("teamLeaderId", filters.teamLeaderId);
      if (filters.employeeId) queryParams.append("employeeId", filters.employeeId);
      if (filters.status) queryParams.append("status", filters.status);
      if (filters.leadSource) queryParams.append("leadSource", filters.leadSource);
      if (filters.destination) queryParams.append("destination", filters.destination);

      const res = await fetch(`/api/reports/assigned-leads/export?${queryParams.toString()}`);
      if (!res.ok) throw new Error("Failed to export leads");
      const result = await res.json();
      
      const formattedLeads = result.leads.map((lead: any) => ({
        "Lead No": lead.lead_number || "",
        "Customer Name": lead.customer_name || "",
        "Mobile Number": lead.phone || "",
        "WhatsApp": lead.whatsapp || "",
        "Destination": lead.destination || "",
        "Departure City": lead.departure_city || "",
        "Travel Date": lead.travel_date || "",
        "Branch": lead.branch?.branch_name || "",
        "Team Leader / Leads Allocator": lead.team_leader?.name || "",
        "Employee": lead.employee?.name || "",
        "Lead Source": lead.lead_source || "",
        "Priority": lead.priority || "",
        "Status": lead.status || "",
        "Created Date": lead.created_at ? new Date(lead.created_at).toLocaleDateString() : "",
        "Assigned Date": lead.updated_at ? new Date(lead.updated_at).toLocaleDateString() : ""
      }));

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.json_to_sheet(formattedLeads);
      XLSX.utils.book_append_sheet(wb, ws, "Assigned Leads");
      const today = new Date().toISOString().split("T")[0];
      XLSX.writeFile(wb, `Assigned_Leads_Report_${today}.xlsx`);
    } catch (err) {
      toastError("Error exporting assigned leads.");
    } finally {
      setIsExportingLeads(false);
    }
  };

  const isTeamLeader = currentUser?.role === "TEAM_LEADER";
  const isEmployee = currentUser?.role === "EMPLOYEE";

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Reports</h1>
          <p className="text-[13px] md:text-[14px] font-medium text-slate-500 mt-0.5">View and generate reports for your branch and team.</p>
        </div>
        <div className="flex gap-2 flex-wrap justify-end">
          <button onClick={exportAssignedLeads} disabled={isExportingLeads} className="bg-emerald-600 text-white px-4 py-2 rounded-md hover:bg-emerald-700 transition font-medium flex items-center gap-2 text-[13px] md:text-[14px] disabled:opacity-50">
            <Download className="w-4 h-4" /> {isExportingLeads ? "Exporting..." : "Download Report"}
          </button>
          {!isTeamLeader && !isEmployee && (
            <>
              <button onClick={exportToCSV} className="bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-50 transition font-medium flex items-center gap-2 text-[13px] md:text-[14px]">
                <FileText className="w-4 h-4" /> Analytics CSV
              </button>
              <button onClick={exportToExcel} className="bg-[#081F3A] text-white px-4 py-2 rounded-md hover:bg-[#0B2B52] transition font-medium flex items-center gap-2 text-[13px] md:text-[14px]">
                <FileText className="w-4 h-4" /> Analytics Excel
              </button>
            </>
          )}
        </div>
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-4 rounded-[12px] shadow-sm border border-slate-200 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4 items-end">
        <div>
          <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">Date Range</label>
          <div className="relative">
            <select value={filters.dateRange} onChange={e => setFilters({ ...filters, dateRange: e.target.value })} className="w-full appearance-none pl-3 pr-8 py-2 text-[13px] md:text-[14px] font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer">
              <option value="All">All Time</option>
              <option value="Today">Today</option>
              <option value="Yesterday">Yesterday</option>
              <option value="This Week">This Week</option>
              <option value="This Month">This Month</option>
              <option value="Last Month">Last Month</option>
              <option value="Custom">Custom Range</option>
            </select>
            <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
              <ChevronDown size={14} />
            </div>
          </div>
        </div>
        
        {filters.dateRange === "Custom" && (
          <>
            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">Start Date</label>
              <input type="date" value={filters.startDate} onChange={e => setFilters({ ...filters, startDate: e.target.value })} className="w-full px-3 py-2 text-[13px] md:text-[14px] font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
            </div>
            <div>
              <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">End Date</label>
              <input type="date" value={filters.endDate} onChange={e => setFilters({ ...filters, endDate: e.target.value })} className="w-full px-3 py-2 text-[13px] md:text-[14px] font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500" />
            </div>
          </>
        )}

        {isTeamLeader && !isEmployee && (
          <div>
            <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">Branch</label>
            <div className="w-full px-3 py-2 text-[13px] md:text-[14px] font-semibold bg-slate-100 border border-slate-200 rounded-[8px] text-[#081F3A] cursor-not-allowed flex items-center gap-2">
              <span className="opacity-70">🏢</span> {currentUser?.branch?.branch_name || "Branch"} <Lock size={12} className="ml-auto opacity-50" />
            </div>
          </div>
        )}
        {(!isTeamLeader && !isEmployee) && (
          <div>
            <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">Branch</label>
            <div className="relative">
              <select value={filters.branchId} onChange={e => setFilters({ ...filters, branchId: e.target.value, teamLeaderId: "", employeeId: "" })} className="w-full appearance-none pl-3 pr-8 py-2 text-[13px] md:text-[14px] font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer">
                <option value="">All Branches</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.branch_name}</option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                <ChevronDown size={14} />
              </div>
            </div>
          </div>
        )}

        {!isTeamLeader && !isEmployee && (
          <div>
            <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">Team Leader</label>
            <div className="relative">
              <select value={filters.teamLeaderId} onChange={e => setFilters({ ...filters, teamLeaderId: e.target.value, employeeId: "" })} className="w-full appearance-none pl-3 pr-8 py-2 text-[13px] md:text-[14px] font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer">
                <option value="">All Team Leaders</option>
                {teamLeaders.map(tl => (
                  <option key={tl.id} value={tl.id}>{tl.name}</option>
                ))}
              </select>
              <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                <ChevronDown size={14} />
              </div>
            </div>
          </div>
        )}

        {!isEmployee && (
          <div>
            <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">Employee</label>
            <div className="relative">
              <select 
                value={
                  !filters.employeeId || filters.employeeId.startsWith("TL:") || filters.employeeId.startsWith("EMP:")
                    ? filters.employeeId
                    : (filters.teamLeaderId && filters.employeeId === filters.teamLeaderId ? `TL:${filters.employeeId}` : `EMP:${filters.employeeId}`)
                } 
                onChange={e => setFilters({ ...filters, employeeId: e.target.value })} 
                className="w-full appearance-none pl-3 pr-8 py-2 text-[13px] md:text-[14px] font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
              >
                <option value="">{isTeamLeader ? "All My Team Members" : "All Employees"}</option>
                {filters.teamLeaderId ? (
                  (() => {
                    const selectedTL = teamLeaders.find(tl => tl.id === filters.teamLeaderId);
                    return selectedTL ? (
                      <option key={`TL:${selectedTL.id}`} value={`TL:${selectedTL.id}`}>
                        {selectedTL.name} (Team Leader)
                      </option>
                    ) : null;
                  })()
                ) : (
                  teamLeaders.map(tl => (
                    <option key={`TL:${tl.id}`} value={`TL:${tl.id}`}>
                      {tl.name} (Team Leader)
                    </option>
                  ))
                )}
                {employees
                  .filter(e => !filters.teamLeaderId || e.team_leader_id === filters.teamLeaderId)
                  .map(e => (
                    <option key={e.id} value={`EMP:${e.id}`}>{e.name}</option>
                  ))}
              </select>
              <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                <ChevronDown size={14} />
              </div>
            </div>
          </div>
        )}

        <div>
          <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-1">Status</label>
          <div className="relative">
            <select value={filters.status} onChange={e => setFilters({ ...filters, status: e.target.value })} className="w-full appearance-none pl-3 pr-8 py-2 text-[13px] md:text-[14px] font-medium bg-slate-50 border border-slate-200 rounded-[8px] text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer">
              <option value="">All Statuses</option>
              {LEAD_STATUS_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
              <ChevronDown size={14} />
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="p-8 text-slate-500 text-center font-medium">Loading Report Analytics...</div>
      ) : error ? (
        <div className="p-8 text-red-600 text-center font-medium bg-red-50 rounded-[12px] border border-red-100">{error}</div>
      ) : data ? (
        <>
          {/* KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-4">
            <StatCard title="Total Leads" value={data.summary.total} color="bg-blue-50 border-blue-100 text-blue-700" />
            <StatCard title="Active Leads" value={data.summary.activeLeads} color="bg-indigo-50 border-indigo-100 text-indigo-700" />
            <StatCard title="Converted" value={data.summary.converted} color="bg-emerald-50 border-emerald-100 text-emerald-700" />
            <StatCard title="Conversion Rate" value={`${data.summary.conversionRate}%`} color="bg-teal-50 border-teal-100 text-teal-700" />
            <StatCard title="Lost Rate" value={`${data.summary.lostRate}%`} color="bg-rose-50 border-rose-100 text-rose-700" />
            
            <StatCard title="Follow-ups" value={data.summary.totalFollowups} color="bg-orange-50 border-orange-100 text-orange-700" />
            <StatCard title="Not Started" value={data.summary.notStarted || data.summary.newLead} color="bg-slate-50 border-slate-200 text-slate-700" />
            <StatCard title="Contacted" value={data.summary.contacted} color="bg-cyan-50 border-cyan-100 text-cyan-700" />
            <StatCard title="Hold" value={data.summary.hold} color="bg-amber-50 border-amber-100 text-amber-700" />
            <StatCard title="Cold" value={data.summary.cold} color="bg-slate-50 border-slate-200 text-slate-700" />
            <StatCard title="Lost" value={data.summary.lost} color="bg-red-50 border-red-100 text-red-700" />
          </div>

          {/* Tabs */}
          <div className="border-b border-slate-200 overflow-x-auto">
            <nav className="-mb-px flex space-x-8 min-w-max px-1">
              {['Overview', !isEmployee ? 'Employee Performance' : null, !isTeamLeader && !isEmployee ? 'Team Performance' : null, !isTeamLeader && !isEmployee ? 'Branch Performance' : null]
                .filter(Boolean)
                .map((tab) => (
                <button
                  key={tab as string}
                  onClick={() => setActiveTab(tab as string)}
                  className={`
                    whitespace-nowrap py-4 px-1 border-b-2 font-semibold text-[14px] md:text-[15px] transition-colors
                    ${activeTab === tab 
                      ? 'border-[#081F3A] text-[#081F3A]'
                      : 'border-transparent text-slate-500 hover:text-slate-800 hover:border-slate-300'
                    }
                  `}
                >
                  {tab}
                </button>
              ))}
            </nav>
          </div>

          {/* Tab Content */}
          <div className="bg-white p-6 rounded-[16px] shadow-sm border border-slate-200 rounded-tl-none">
            
            {activeTab === 'Overview' && (
              <div className="space-y-6">
                <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A]">Monthly Trend</h3>
                <div className="overflow-x-auto rounded-[12px] border border-slate-200">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50/80">
                        <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Month</th>
                        <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Total Leads</th>
                        <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Converted</th>
                        <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Lost</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.charts.monthlyTrend.map((m: any, idx: number) => (
                        <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors h-[55px]">
                          <td className="p-4 font-semibold text-[#081F3A]">{m.month}</td>
                          <td className="p-4 font-medium text-slate-600">{m.total}</td>
                          <td className="p-4 font-bold text-emerald-600">{m.converted}</td>
                          <td className="p-4 font-bold text-rose-600">{m.lost}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {activeTab === 'Employee Performance' && (
              <div className="overflow-x-auto rounded-[12px] border border-slate-200">
                <table className="w-full text-left border-collapse min-w-[1000px]">
                  <thead>
                    <tr className="bg-slate-50/80">
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Employee</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Branch</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Total Leads</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Conv %</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Converted</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Follow-ups</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Calls</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">WhatsApp</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Plans Sent</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.employeePerformance.map((e: any, idx: number) => (
                      <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors h-[55px]">
                        <td className="p-4 font-semibold text-[#081F3A]">{e.name}</td>
                        <td className="p-4 font-medium text-slate-600">{e.branch}</td>
                        <td className="p-4 font-bold text-[#081F3A] text-center">{e.totalAssigned}</td>
                        <td className="p-4 font-bold text-teal-600 text-center">{e.conversionRate}%</td>
                        <td className="p-4 font-bold text-emerald-600 text-center">{e.converted}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{e.followups}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{e.calls}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{e.whatsapp}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{e.plansSentYes}</td>
                      </tr>
                    ))}
                    {data.employeePerformance.length === 0 && (
                      <tr>
                        <td colSpan={9} className="p-8 text-center text-[14px] md:text-[15px] font-medium text-slate-500">No employee data found for the current filters.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            )}

            {!isTeamLeader && activeTab === 'Team Performance' && (
              <div className="overflow-x-auto rounded-[12px] border border-slate-200">
                <table className="w-full text-left border-collapse min-w-[800px]">
                  <thead>
                    <tr className="bg-slate-50/80">
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Team Leader / Leads Allocator</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Branch</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Employees</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Total Leads</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Conv %</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Converted</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Total Follow-ups</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.teamLeaderPerformance.map((t: any, idx: number) => (
                      <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors h-[55px]">
                        <td className="p-4 font-semibold text-[#081F3A]">{t.name}</td>
                        <td className="p-4 font-medium text-slate-600">{t.branch}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{t.numEmployees}</td>
                        <td className="p-4 font-bold text-[#081F3A] text-center">{t.totalLeads}</td>
                        <td className="p-4 font-bold text-teal-600 text-center">{t.conversionRate}%</td>
                        <td className="p-4 font-bold text-emerald-600 text-center">{t.converted}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{t.followups}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!isTeamLeader && activeTab === 'Branch Performance' && (
              <div className="overflow-x-auto rounded-[12px] border border-slate-200">
                <table className="w-full text-left border-collapse min-w-[800px]">
                  <thead>
                    <tr className="bg-slate-50/80">
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200">Branch</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Team Leaders</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Employees</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Total Leads</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Conv %</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Converted</th>
                      <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 p-4 border-b border-slate-200 text-center">Lost</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.branchPerformance.map((b: any, idx: number) => (
                      <tr key={idx} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors h-[55px]">
                        <td className="p-4 font-semibold text-[#081F3A]">{b.name}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{b.numTls}</td>
                        <td className="p-4 font-medium text-slate-600 text-center">{b.numEmployees}</td>
                        <td className="p-4 font-bold text-[#081F3A] text-center">{b.totalLeads}</td>
                        <td className="p-4 font-bold text-teal-600 text-center">{b.conversionRate}%</td>
                        <td className="p-4 font-bold text-emerald-600 text-center">{b.converted}</td>
                        <td className="p-4 font-bold text-rose-600 text-center">{b.lost}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

          </div>
        </>
      ) : null}
    </div>
  );
}

function StatCard({ title, value, color }: { title: string, value: number | string, color: string }) {
  return (
    <div className={`p-4 rounded-[14px] flex flex-col shadow-sm ${color}`}>
      <p className="text-[11px] md:text-[12px] font-bold tracking-wider uppercase opacity-80 mb-1">{title}</p>
      <p className="text-[28px] md:text-[34px] font-bold leading-none">{value}</p>
    </div>
  );
}
