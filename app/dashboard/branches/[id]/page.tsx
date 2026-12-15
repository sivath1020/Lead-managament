"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Users, Briefcase } from "lucide-react";

export default function BranchDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const [branch, setBranch] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/branches/${resolvedParams.id}`)
      .then(async res => {
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || "Failed to load branch");
        }
        return res.json();
      })
      .then(data => {
        setBranch(data);
        setIsLoaded(true);
      })
      .catch(err => {
        setError(err.message);
        setIsLoaded(true);
      });
  }, [resolvedParams.id]);

  if (!isLoaded) return <div className="p-8 text-slate-500">Loading...</div>;
  if (error) return <div className="p-8 text-red-600">{error}</div>;
  if (!branch) return <div className="p-8 text-slate-500">Branch not found</div>;

  const teamLeaders = branch.users?.filter((u: any) => u.role === "TEAM_LEADER") || [];
  const employees = branch.users?.filter((u: any) => u.role === "EMPLOYEE" || u.role === "FREELANCE") || [];
  const activeUsers = branch.users?.filter((u: any) => u.active).length || 0;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">{branch.branch_name} Branch</h1>
        <div className="flex gap-3">
          <Link href="/dashboard/branches" className="bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-50 transition text-sm font-medium">
            Back
          </Link>
          <Link href={`/dashboard/branches/${branch.id}/edit`} className="bg-[#081F3A] text-white px-4 py-2 rounded-md hover:bg-[#0B2B52] transition text-sm font-medium">
            Edit Branch
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <StatCard title="Team Leaders / Leads Allocators" value={teamLeaders.length} />
        <StatCard title="Employees" value={employees.length} />
        <StatCard title="Total Leads" value={branch._count?.leads || 0} />
        <StatCard title="Active Users" value={activeUsers} />
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 min-w-0">
        <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4 border-b pb-2">Team Leaders / Leads Allocators</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-sm text-slate-500">
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Employee ID</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Name</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Phone</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Employee Count</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Status</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {teamLeaders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No Team Leaders / Leads Allocators assigned.</td>
                </tr>
              ) : teamLeaders.map((tl: any) => (
                <tr key={tl.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 font-medium text-[#081F3A]">{tl.employee_id}</td>
                  <td className="py-3 text-slate-600">{tl.name}</td>
                  <td className="py-3 text-slate-600">{tl.phone || "-"}</td>
                  <td className="py-3 text-slate-600 font-medium">{tl._count?.employees || 0}</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded-md text-[11px] md:text-[12px] font-bold ${tl.active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                      {tl.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <Link href={`/dashboard/users/${tl.id}`}>
                      <button className="text-blue-600 hover:underline text-[11px] md:text-[12px] font-bold">View</button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 min-w-0">
        <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4 border-b pb-2">Employees</h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-sm text-slate-500">
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Employee ID</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Name</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Assigned Team Leader / Leads Allocator</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Phone</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Status</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {employees.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No Employees assigned.</td>
                </tr>
              ) : employees.map((emp: any) => (
                <tr key={emp.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 font-medium text-[#081F3A]">{emp.employee_id}</td>
                  <td className="py-3 text-slate-600">{emp.name}</td>
                  <td className="py-3 text-slate-600">{emp.team_leader?.name || "-"}</td>
                  <td className="py-3 text-slate-600">{emp.phone || "-"}</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded-md text-[11px] md:text-[12px] font-bold ${emp.active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                      {emp.active ? "Active" : "Inactive"}
                    </span>
                  </td>
                  <td className="py-3 text-right">
                    <Link href={`/dashboard/users/${emp.id}`}>
                      <button className="text-blue-600 hover:underline text-[11px] md:text-[12px] font-bold">View</button>
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function StatCard({ title, value }: { title: string, value: number }) {
  return (
    <div className="p-4 bg-white rounded-lg border border-slate-200 shadow-sm">
      <p className="text-sm font-medium text-slate-500">{title}</p>
      <p className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] mt-1 text-[#081F3A]">{value}</p>
    </div>
  );
}
