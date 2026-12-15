"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { Building2, Plus, Search, ChevronDown } from "lucide-react";

export default function BranchesPage() {
  const [branches, setBranches] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [staffFilter, setStaffFilter] = useState("all");

  useEffect(() => {
    fetch("/api/branches")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setBranches(data);
        setIsLoaded(true);
      })
      .catch(err => {
        console.error(err);
        setIsLoaded(true);
      });
  }, []);

  const showSummary = (status: string, staff: string) => {
    setSearchQuery("");
    setStatusFilter(status);
    setStaffFilter(staff);
  };

  const filteredBranches = branches.filter(branch => {
    if (staffFilter !== "all" && !branch.users?.some(({ role }: { role: string }) =>
      role === staffFilter || (staffFilter === "EMPLOYEE" && role === "FREELANCE")
    )) return false;
    if (searchQuery) {
      if (!branch.branch_name?.toLowerCase().includes(searchQuery.toLowerCase())) return false;
    }
    if (statusFilter !== "all") {
      const isActive = statusFilter === "active";
      if (branch.active !== isActive) return false;
    }
    return true;
  });

  const totalBranches = branches.length;
  const totalTeamLeaders = branches.reduce((acc, branch) => acc + (branch.users?.filter((u: any) => u.role === "TEAM_LEADER").length || 0), 0);
  const totalEmployees = branches.reduce((acc, branch) => acc + (branch.users?.filter((u: any) => u.role === "EMPLOYEE" || u.role === "FREELANCE").length || 0), 0);
  const activeBranches = branches.filter(b => b.active).length;

  const ICONS_COLORS = [
    "bg-blue-100 text-blue-600",
    "bg-red-100 text-red-600",
    "bg-amber-100 text-amber-600",
    "bg-purple-100 text-purple-600",
    "bg-teal-100 text-teal-600"
  ];


  return (
    <div aria-busy={!isLoaded} className="font-sans bg-[#f8fafc] min-h-full pb-8">
      
      {/* Page Header */}
      <div className="bg-white px-6 py-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Image src="/images/branches-total.png" alt="" width={44} height={44} unoptimized className="shrink-0 object-contain" />
          <div>
            <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Branches</h1>
            <p className="text-[13px] md:text-[14px] font-medium text-slate-500 mt-0.5">Manage your branches, team leaders and team members.</p>
          </div>
        </div>

        <Link href="/dashboard/branches/new">
          <button className="flex items-center gap-2 bg-[#081F3A] hover:bg-[#0B2B52] text-white px-4 py-2.5 rounded-[12px] text-[13px] md:text-[14px] font-bold shadow-sm transition-all active:scale-[0.98]">
            <Plus size={16} />
            Add Branch
          </button>
        </Link>
      </div>

      <div className="px-6 pt-6 max-w-[1600px] mx-auto space-y-5">
        
        {/* Summary Cards */}
        <div className="grid grid-cols-2 gap-px border border-slate-200 bg-slate-200 lg:grid-cols-4">
          
          <button type="button" onClick={() => showSummary("all", "all")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
            <Image src="/images/branches-total.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
            <div>
              <p className="text-xs font-medium leading-tight text-slate-600">Total Branches</p>
              <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{totalBranches}</p>
            </div>
          </button>

          <button type="button" onClick={() => showSummary("all", "TEAM_LEADER")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
            <Image src="/images/users-team-leader.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
            <div>
              <p className="text-xs font-medium leading-tight text-slate-600">Team Leaders</p>
              <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{totalTeamLeaders}</p>
            </div>
          </button>

          <button type="button" onClick={() => showSummary("all", "EMPLOYEE")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
            <Image src="/images/users-total.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
            <div>
              <p className="text-xs font-medium leading-tight text-slate-600">Total Employees</p>
              <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{totalEmployees}</p>
            </div>
          </button>

          <button type="button" onClick={() => showSummary("active", "all")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
            <Image src="/images/users-active.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
            <div>
              <p className="text-xs font-medium leading-tight text-slate-600">Active Branches</p>
              <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{activeBranches}</p>
            </div>
          </button>
        </div>

        {staffFilter !== "all" && (
          <button type="button" className="text-sm font-medium text-blue-700 hover:underline" onClick={() => setStaffFilter("all")}>
            Clear {staffFilter === "TEAM_LEADER" ? "team leader" : "employee"} branch filter
          </button>
        )}

        {/* Search & Filter Row */}
        <div className="flex flex-col sm:flex-row gap-3 justify-between items-center bg-white p-2 rounded-[14px] border border-slate-200 shadow-sm">
          
          <div className="relative w-full sm:w-80">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={16} className="text-slate-400" />
            </div>
            <input 
              type="text" 
              placeholder="Search branches..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-[10px] text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder-slate-400"
            />
          </div>

          <div className="relative w-full sm:w-44">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full appearance-none pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-[10px] text-[13px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
            >
              <option value="all">All Status</option>
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
            <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
              <ChevronDown size={14} />
            </div>
          </div>
        </div>

        {/* Mobile Branches Cards */}
        <div className="md:hidden flex flex-col gap-4">
          {filteredBranches.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center text-[14px] font-medium text-slate-500">
              No branches found matching your search.
            </div>
          ) : (
            filteredBranches.map((branch, index) => {
              const teamLeadersCount = branch.users?.filter((u: any) => u.role === "TEAM_LEADER").length || 0;
              const employeesCount = branch.users?.filter((u: any) => u.role === "EMPLOYEE" || u.role === "FREELANCE").length || 0;
              const iconColorClass = ICONS_COLORS[index % ICONS_COLORS.length];

              return (
                <div key={branch.id} className="bg-white border border-slate-200 p-4 flex flex-col gap-3 relative">
                  <div className="flex justify-between items-start">
                    <div className="flex items-center gap-3">
                      <div className={`w-[34px] h-[34px] rounded-full flex items-center justify-center shadow-sm ${iconColorClass}`}>
                        <Building2 size={16} strokeWidth={2.5} />
                      </div>
                      <div className="font-bold text-[#081F3A] text-[16px]">{branch.branch_name}</div>
                    </div>
                    <div className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-[10px] font-bold ${branch.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      <div className={`w-1.5 h-1.5 rounded-full ${branch.active ? 'bg-emerald-500' : 'bg-slate-400'}`}></div>
                      {branch.active ? "Active" : "Inactive"}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-1 bg-slate-50 p-2.5 rounded-lg border border-slate-100">
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Team Leaders</span>
                      <span className="text-sm font-semibold text-[#081F3A]">{teamLeadersCount}</span>
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Employees</span>
                      <span className="text-sm font-semibold text-[#081F3A]">{employeesCount}</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 mt-2">
                    <Link href={`/dashboard/branches/${branch.id}`} className="col-span-1">
                      <button className="w-full flex items-center justify-center gap-1.5 bg-slate-50 hover:bg-slate-100 text-slate-700 px-3 py-2 text-[12px] font-bold transition-colors border border-slate-200">
                        <Image src="/images/branch-view.png" alt="" width={15} height={15} unoptimized className="shrink-0" />
                        View
                      </button>
                    </Link>
                    <Link href={`/dashboard/branches/${branch.id}/edit`} className="col-span-1">
                      <button className="w-full flex items-center justify-center gap-1.5 bg-blue-50/80 hover:bg-blue-100 text-blue-700 px-3 py-2 text-[12px] font-bold transition-colors border border-blue-100/50">
                        <Image src="/images/lead-edit.png" alt="" width={15} height={15} unoptimized className="shrink-0" />
                        Edit
                      </button>
                    </Link>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Branches Table */}
        <div className="hidden md:block bg-white border border-slate-200 overflow-hidden min-w-0">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse [overflow-wrap:anywhere]">
              <thead className="[overflow-wrap:normal]">
                <tr className="bg-slate-50/80 border-b border-slate-200 text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500">
                  <th className="px-6 py-4">Branch Name</th>
                  <th className="px-6 py-4 text-center">Team Leaders / Leads Allocators</th>
                  <th className="px-6 py-4 text-center">Employees</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="text-[14px] md:text-[15px] font-medium leading-relaxed text-[#081F3A]">
                {filteredBranches.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[14px] md:text-[15px] font-medium leading-relaxed text-[#081F3A]">
                      No branches found matching your search.
                    </td>
                  </tr>
                ) : filteredBranches.map((branch) => {
                  const teamLeadersCount = branch.users?.filter((u: any) => u.role === "TEAM_LEADER").length || 0;
                  const employeesCount = branch.users?.filter((u: any) => u.role === "EMPLOYEE" || u.role === "FREELANCE").length || 0;
                  

                  return (
                    <tr key={branch.id} className="border-b border-slate-100 hover:bg-blue-50/30 transition-colors ">
                      
                      <td className="px-6 font-semibold">
                        <div className="flex items-center gap-3">
                          <Building2 aria-hidden="true" size={16} className="shrink-0 text-slate-500" />
                          {branch.branch_name}
                        </div>
                      </td>
                      
                      <td className="px-6 text-center tabular-nums text-[#081F3A]">{teamLeadersCount}</td>
                      <td className="px-6 text-center tabular-nums text-[#081F3A]">{employeesCount}</td>
                      
                      <td className="px-6">
                        <div className={`inline-flex items-center gap-1.5 px-2 py-0.5 text-xs font-medium whitespace-nowrap ${branch.active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                          <div className={`w-1.5 h-1.5 rounded-full ${branch.active ? 'bg-emerald-500' : 'bg-slate-400'}`}></div>
                          {branch.active ? "Active" : "Inactive"}
                        </div>
                      </td>
                      
                      <td className="px-6 text-right">
                        <div className="flex flex-wrap items-center justify-end gap-2">
                          <Link href={`/dashboard/branches/${branch.id}`} className="inline-flex items-center gap-1.5 whitespace-nowrap border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700">
                            <Image src="/images/branch-view.png" alt="" width={15} height={15} unoptimized className="shrink-0" />
                            View
                            </Link>
                          <Link href={`/dashboard/branches/${branch.id}/edit`} className="inline-flex items-center gap-1.5 whitespace-nowrap border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700">
                            <Image src="/images/lead-edit.png" alt="" width={15} height={15} unoptimized className="shrink-0" />
                            Edit
                            </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          
          {/* Table Footer */}
          <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center text-[12px] md:text-[13px] font-medium leading-snug text-slate-500">
            <span>Showing {filteredBranches.length > 0 ? 1 : 0} - {filteredBranches.length} of {filteredBranches.length} branches</span>
          </div>

        </div>
      </div>
    </div>
  );
}
