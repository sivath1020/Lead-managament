"use client";

import RosterPagination, { ROSTER_PAGE_SIZE } from "@/app/components/RosterPagination";

import { PhoneIcon, LocationIcon } from "@/app/components/ContactIcons";
import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { 
  Users, UserPlus, Search, Pencil, 
  ChevronDown, Shield, Eye
} from "lucide-react";

function UserStatus({ active, name, onToggle, pending }: {
  active: boolean;
  name: string;
  onToggle?: () => void;
  pending: boolean;
}) {
  const label = active ? "Active" : "Inactive";
  const style = `inline-flex min-h-9 items-center gap-2 whitespace-nowrap text-sm font-semibold ${
    active ? "text-emerald-800" : "text-red-800"
  }`;

  if (!onToggle) return <span className={style}>{label}</span>;

  return (
    <button
      type="button"
      role="switch"
      aria-label={`Active status for ${name}`}
      aria-checked={active}
      onClick={onToggle}
      disabled={pending}
      className={`${style} cursor-pointer transition-colors hover:brightness-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60`}
    >
      <span aria-hidden="true" className={`flex h-5 w-9 shrink-0 items-center rounded-full px-0.5 ${active ? "justify-end bg-emerald-700" : "justify-start bg-red-700"}`}>
        <span className="size-4 rounded-full bg-white" />
      </span>
      {label}
    </button>
  );
}

export default function UsersPage() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [savingStatus, setSavingStatus] = useState<Record<string, boolean>>({});
  const [statusError, setStatusError] = useState("");

  useEffect(() => {
    Promise.all([fetch("/api/auth/me"), fetch("/api/users?includeInactive=true")])
      .then(async ([res, usersResponse]) => {
        if (!res.ok) {
          if (res.status === 401) {
            router.push("/login");
            return;
          }
          throw new Error("Failed to authenticate");
        }
        const data = await res.json();
        setUserRole(data.role);
        
        if (data.role !== "ADMIN" && data.role !== "SUB_ADMIN" && data.role !== "TEAM_LEADER" && data.role !== "MANAGER") {
          setError("You do not have permission to view this page.");
          setIsLoaded(true);
          return;
        }

        return usersResponse;
      })
      .then(async res => {
        if (!res) return; // Handled above
        if (!res.ok) {
          if (res.status === 401) {
            router.push("/login");
            return;
          }
          if (res.status === 403) {
            setError("You do not have permission to view users.");
            setIsLoaded(true);
            return;
          }
          const errData = await res.json().catch(() => ({}));
          throw new Error(errData.error || "Failed to fetch users");
        }
        return res.json();
      })
      .then(data => {
        if (data && Array.isArray(data)) {
          setUsers(data);
          setIsLoaded(true);
        }
      })
      .catch(err => {
        if (!error && !isLoaded) {
          console.error(err);
          setError(err.message);
          setIsLoaded(true);
        }
      });
  }, [router]);


  if (error) {
    return (
      <div className="p-12 text-center bg-slate-50 min-h-screen">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-red-600">Access Denied</h1>
        <p className="text-slate-500 mt-2">{error}</p>
      </div>
    );
  }

  const isAdmin = userRole === "ADMIN" || userRole === "SUB_ADMIN" || userRole === "MANAGER";

  const toggleStatus = async (user: { id: string; active: boolean }) => {
    setSavingStatus(previous => ({ ...previous, [user.id]: true }));
    setStatusError("");
    try {
      const response = await fetch(`/api/users/${user.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ active: !user.active }),
      });
      const updated = await response.json();
      if (!response.ok) throw new Error(updated.error || "Could not update user status.");

      setUsers(previous => previous.map(row => row.id === user.id ? { ...row, active: updated.active } : row));
    } catch (err) {
      setStatusError(err instanceof Error ? err.message : "Could not update user status.");
    } finally {
      setSavingStatus(previous => ({ ...previous, [user.id]: false }));
    }
  };

  const statusControl = (user: { id: string; active: boolean; name: string; role: string }) => {
    const canToggle = user.role !== "ADMIN" &&
      (userRole === "ADMIN" || (isAdmin && !["SUB_ADMIN", "MANAGER"].includes(user.role)));
    return <UserStatus active={user.active} name={user.name}
      onToggle={canToggle ? () => toggleStatus(user) : undefined} pending={!!savingStatus[user.id]} />;
  };

  // Derived data for filters and summaries
  const uniqueRoles = Array.from(new Set(users.map(u => u.role).filter(Boolean)));
  const uniqueBranches = Array.from(new Set(users.map(u => u.branch?.branch_name).filter(Boolean)));

  const showSummary = (role: string, status: string) => {
    setPage(1);
    setSearchQuery("");
    setBranchFilter("all");
    setRoleFilter(role);
    setStatusFilter(status);
  };

  const filteredUsers = users.filter(user => {
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      const match = 
        (user.name || "").toLowerCase().includes(q) ||
        (user.employee_id || "").toLowerCase().includes(q) ||
        (user.role || "").toLowerCase().includes(q) ||
        (user.branch?.branch_name || "").toLowerCase().includes(q) ||
        (user.phone || "").toLowerCase().includes(q);
      if (!match) return false;
    }
    if (roleFilter !== "all" && user.role !== roleFilter) return false;
    if (branchFilter !== "all" && user.branch?.branch_name !== branchFilter) return false;
    if (statusFilter !== "all") {
      const isActive = statusFilter === "active";
      if (user.active !== isActive) return false;
    }
    return true;
  });

  const paginateEmployees = userRole === "TEAM_LEADER";
  const currentPage = Math.min(page, Math.max(1, Math.ceil(filteredUsers.length / ROSTER_PAGE_SIZE)));
  const pageStart = (currentPage - 1) * ROSTER_PAGE_SIZE;
  const visibleUsers = paginateEmployees
    ? filteredUsers.slice(pageStart, pageStart + ROSTER_PAGE_SIZE)
    : filteredUsers;

  const totalUsers = users.length;
  const employeesCount = users.filter(u => u.role === "EMPLOYEE").length;
  const teamLeadersCount = users.filter(u => u.role === "TEAM_LEADER").length;
  const activeUsersCount = users.filter(u => u.active).length;

  const getRoleStyle = (role: string) => {
    if (role === 'ADMIN' || role === 'SUB_ADMIN') return 'bg-indigo-50 text-indigo-700 border-indigo-100';
    if (role === 'TEAM_LEADER') return 'bg-purple-50 text-purple-700 border-purple-100';
    if (role === 'MANAGER') return 'bg-orange-50 text-orange-700 border-orange-100';
    return 'bg-blue-50 text-blue-700 border-blue-100';
  };

  return (
    <div aria-busy={!isLoaded} className="font-sans bg-[#f8fafc] min-h-full pb-8">
      
      {/* Page Header */}
      <div className="bg-white px-6 py-6 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Image src="/images/users-total.png" alt="" width={44} height={44} unoptimized className="shrink-0 object-contain" />
          <div>
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-[#081F3A]">
              {userRole === "TEAM_LEADER" ? "Employees" : "Users"}
            </h1>
            <p className="text-[13px] font-medium text-slate-500 mt-0.5">Manage your team members, roles and branch access.</p>
          </div>
        </div>

        {isAdmin && (
          <Link href="/dashboard/users/new" className="crm-add-button mb-2.5 inline-flex self-start items-center gap-1.5 bg-[#081F3A] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-blue-700 sm:self-auto">
            <UserPlus size={14} aria-hidden="true" />
            Add User
          </Link>
        )}
      </div>

      <div className="px-6 pt-6 max-w-[1600px] mx-auto space-y-6">
        
        {/* Summary Cards */}
        {isAdmin && (
          <div className="grid grid-cols-2 gap-px border border-slate-200 bg-slate-200 lg:grid-cols-4">
            {/* Total Users */}
            <button type="button" onClick={() => showSummary("all", "all")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
              <Image src="/images/users-total.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
              <div>
                <p className="text-xs font-medium leading-tight text-slate-600">Total Users</p>
                <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{totalUsers}</p>
              </div>
            </button>

            {/* Employees */}
            <button type="button" onClick={() => showSummary("EMPLOYEE", "all")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
              <Image src="/images/users-employee.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
              <div>
                <p className="text-xs font-medium leading-tight text-slate-600">Employees</p>
                <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{employeesCount}</p>
              </div>
            </button>

            {/* Team Leaders */}
            <button type="button" onClick={() => showSummary("TEAM_LEADER", "all")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
              <Image src="/images/users-team-leader.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
              <div>
                <p className="text-xs font-medium leading-tight text-slate-600">Team Leaders</p>
                <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{teamLeadersCount}</p>
              </div>
            </button>

            {/* Active Users */}
            <button type="button" onClick={() => showSummary("all", "active")} className="group flex min-w-0 items-center gap-2.5 bg-white px-3 py-3 text-left transition-colors hover:bg-blue-700 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4 [&:hover_p]:text-white">
              <Image src="/images/users-active.png" alt="" width={40} height={40} unoptimized className="size-8 shrink-0 object-contain sm:size-10" />
              <div>
                <p className="text-xs font-medium leading-tight text-slate-600">Active Users</p>
                <p className="mt-1 text-xl font-semibold leading-none tabular-nums text-[#081F3A]">{activeUsersCount}</p>
              </div>
            </button>
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col lg:flex-row gap-3 justify-between items-center bg-white p-2 rounded-[14px] border border-slate-200 shadow-sm">
          {/* Search */}
          <div className="relative w-full lg:w-80">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <Search size={16} className="text-slate-400" />
            </div>
            <input 
              suppressHydrationWarning
              type="text" 
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => { setSearchQuery(e.target.value); setPage(1); }}
              className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-[10px] text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all placeholder-slate-400"
            />
          </div>

          {/* Filters */}
          <div className="flex flex-wrap lg:flex-nowrap gap-2 w-full lg:w-auto">
            {isAdmin && (
              <div className="relative flex-1 lg:flex-none lg:w-40">
                <select
                  suppressHydrationWarning
                  value={roleFilter}
                  onChange={(e) => { setRoleFilter(e.target.value); setPage(1); }}
                  className="w-full appearance-none pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-[10px] text-[13px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
                >
                  <option value="all">All Roles</option>
                  {uniqueRoles.map((r, i) => <option key={i} value={r}>{r.replace('_', ' ')}</option>)}
                </select>
                <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                  <ChevronDown size={14} />
                </div>
              </div>
            )}

            <div className="relative flex-1 lg:flex-none lg:w-44">
              <select
                suppressHydrationWarning
                value={branchFilter}
                onChange={(e) => { setBranchFilter(e.target.value); setPage(1); }}
                className="w-full appearance-none pl-3 pr-8 py-2 bg-slate-50 border border-slate-200 rounded-[10px] text-[13px] font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 cursor-pointer"
              >
                <option value="all">All Branches</option>
                {uniqueBranches.map((b, i) => <option key={i} value={b}>{b}</option>)}
              </select>
              <div className="absolute inset-y-0 right-0 pr-2.5 flex items-center pointer-events-none text-slate-400">
                <ChevronDown size={14} />
              </div>
            </div>

            <div className="relative flex-1 lg:flex-none lg:w-36">
              <select
                suppressHydrationWarning
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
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
        </div>

        {statusError && <p role="alert" className="text-sm text-red-700">{statusError}</p>}
        {/* Mobile Users Cards */}
        <div className="lg:hidden flex flex-col gap-4">
          {filteredUsers.length === 0 ? (
            <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-8 text-center">
              <Users size={32} className="text-slate-300 mb-3 mx-auto" />
              <h3 className="text-[17px] font-[650] leading-snug text-[#081F3A] mb-1">
                {userRole === "TEAM_LEADER" ? "No employees found" : "No users found"}
              </h3>
            </div>
          ) : (
            visibleUsers.map((user) => (
              <div key={user.id} className="bg-white rounded-xl shadow-sm border border-slate-200 p-4 flex flex-col gap-3 relative">
                <div className="flex justify-between items-start">
                  <div>
                    <div className="font-bold text-[#081F3A] text-[16px]">{user.name}</div>
                    <div className="text-sm text-slate-500 font-medium">ID: {user.employee_id || "—"}</div>
                  </div>
                  {statusControl(user)}
                </div>

                <div className="flex flex-col gap-2 mt-1">
                  {isAdmin && (
                    <div className="flex items-center gap-2">
                      <span className={`px-2 py-0.5 rounded-[6px] text-[10px] font-bold tracking-wide border ${getRoleStyle(user.role)}`}>
                        {user.role === 'TEAM_LEADER' ? 'TEAM LEADER' : user.role?.replace('_', ' ')}
                      </span>
                    </div>
                  )}
                  {user.branch?.branch_name && (
                    <div className="flex items-center gap-2 text-sm text-[#081F3A] font-medium">
                      <LocationIcon size={14} />
                      {user.branch.branch_name}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 mt-2">
                  {user.phone ? (
                    <a href={`tel:${user.phone}`} className="flex items-center justify-center gap-1.5 bg-blue-50/50 text-blue-600 hover:bg-blue-100 border border-blue-100 p-2 rounded-xl transition-colors col-span-1">
                      <PhoneIcon size={14} />
                      <span className="min-w-0 text-[11px] font-bold tabular-nums [overflow-wrap:anywhere]">{user.phone}</span>
                    </a>
                  ) : (
                    <div className="flex items-center justify-center gap-1.5 bg-slate-50 text-slate-400 border border-slate-100 p-2 rounded-xl col-span-1 cursor-not-allowed">
                      <PhoneIcon size={14} />
                      <span className="text-[11px] font-bold">No Phone</span>
                    </div>
                  )}
                  
                  {isAdmin ? (
                    <Link href={`/dashboard/users/${user.id}/edit`} className="col-span-1">
                      <button className="w-full flex flex-col items-center justify-center gap-1.5 bg-indigo-50/50 text-indigo-700 hover:bg-indigo-100 border border-indigo-100 p-2 rounded-xl transition-colors h-full">
                        <Pencil size={14} />
                        <span className="text-[11px] font-bold">Edit</span>
                      </button>
                    </Link>
                  ) : (
                    <Link href={`/dashboard/users/${user.id}`} className="col-span-1">
                      <button className="w-full flex flex-col items-center justify-center gap-1.5 bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200 p-2 rounded-xl transition-colors h-full">
                        <Eye size={14} />
                        <span className="text-[11px] font-bold">View</span>
                      </button>
                    </Link>
                  )}
                </div>
              </div>
            ))
          )}
        </div>

        {/* Users Table */}
        <div className="hidden lg:block bg-white border border-slate-200 overflow-hidden min-w-0">
          <table className="w-full text-left border-collapse [overflow-wrap:anywhere]">
            <thead className="[overflow-wrap:normal]">
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[12px] font-bold text-slate-500 tracking-wider uppercase">
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">Employee ID</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">Name</th>
                {isAdmin && <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">Role</th>}
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">Branch</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">Phone</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">Status</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-[14px]">
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan={isAdmin ? 7 : 6} className="px-6 py-12 text-center">
                    <div className="flex flex-col items-center justify-center">
                      <Users size={32} className="text-slate-300 mb-3" />
                      <span className="text-[14px] font-medium text-slate-500">
                        {userRole === "TEAM_LEADER" ? "No employees found in your branch." : "No users found matching your criteria."}
                      </span>
                    </div>
                  </td>
                </tr>
              ) : visibleUsers.map((user) => (
                <tr key={user.id} className="border-b border-slate-100 hover:bg-blue-50/30 transition-colors group">
                    
                  <td className="px-6 font-bold text-[#081F3A]">{user.employee_id || "—"}</td>
                    
                  <td className="px-6">
                    <span className="font-bold text-[#081F3A]">{user.name}</span>
                  </td>
                    
                  {isAdmin && (
                    <td className="px-6">
                      <span className={`inline-block border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700`}>
                        {user.role === 'TEAM_LEADER' ? 'TEAM LEADER / ALLOCATOR' : user.role?.replace('_', ' ')}
                      </span>
                    </td>
                  )}
                    
                  <td className="px-6">
                    {user.branch?.branch_name ? (
                      <div className="flex items-center gap-2 font-medium text-[#081F3A]">
                        <LocationIcon size={14} />
                        {user.branch.branch_name}
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium">—</span>
                    )}
                  </td>
                    
                  <td className="px-6">
                    {user.phone ? (
                      <div className="flex items-center gap-2 font-medium text-slate-600">
                        <PhoneIcon size={14} />
                        {user.phone}
                      </div>
                    ) : (
                      <span className="text-slate-400 font-medium">—</span>
                    )}
                  </td>
                    
                  <td className="px-6">
                    {statusControl(user)}
                  </td>
                    
                  <td className="px-6 text-right">
                    {isAdmin ? (
                      <Link href={`/dashboard/users/${user.id}/edit`} className="inline-flex items-center gap-1.5 whitespace-nowrap border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700">
                        <Pencil size={13} />
                        Edit
                        </Link>
                    ) : (
                      <Link href={`/dashboard/users/${user.id}`} className="inline-flex items-center gap-1.5 whitespace-nowrap border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-slate-500 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700">
                        <Eye size={13} />
                        View
                        </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          
          {/* Subtle Table Footer */}
          {!paginateEmployees && (
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex justify-between items-center text-[13px] font-medium text-slate-500">
              <span>Showing {filteredUsers.length} users</span>
            </div>
          )}

        </div>
        {paginateEmployees && filteredUsers.length > 0 && (
          <RosterPagination page={currentPage} total={filteredUsers.length} itemLabel="employees" onPageChange={setPage} />
        )}
      </div>
    </div>
  );
}
