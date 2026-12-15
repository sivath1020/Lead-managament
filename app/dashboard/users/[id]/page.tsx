"use client";

import { PhoneIcon } from "@/app/components/ContactIcons";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { use } from "react";

export default function UserDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const resolvedParams = use(params);
  const router = useRouter();
  const [user, setUser] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/users/${resolvedParams.id}`)
      .then(async res => {
        if (!res.ok) {
          const errData = await res.json();
          throw new Error(errData.error || "Failed to load user");
        }
        return res.json();
      })
      .then(data => {
        setUser(data);
        setIsLoaded(true);
      })
      .catch(err => {
        setError(err.message);
        setIsLoaded(true);
      });
  }, [resolvedParams.id]);

  if (!isLoaded) return <div className="p-8 text-slate-500">Loading...</div>;
  if (error) return <div className="p-8 text-red-600">{error}</div>;
  if (!user) return <div className="p-8 text-slate-500">User not found</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">User Details</h1>
        <div className="flex gap-3">
          <Link href="/dashboard/users" className="bg-white border border-slate-300 text-slate-700 px-4 py-2 rounded-md hover:bg-slate-50 transition text-sm font-medium">
            Back
          </Link>
          <Link href={`/dashboard/users/${user.id}/edit`} className="bg-[#081F3A] text-white px-4 py-2 rounded-md hover:bg-[#0B2B52] transition text-sm font-medium">
            Edit User
          </Link>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
        <div className="grid grid-cols-2 gap-y-6 gap-x-8">
          <div>
            <p className="text-sm font-medium text-slate-500">Employee ID</p>
            <p className="mt-1 text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A]">{user.employee_id}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Full Name</p>
            <p className="mt-1 text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A]">{user.name}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Role</p>
            <p className="mt-1 text-[#081F3A]">
              <span className="px-2 py-1 rounded-md text-[11px] md:text-[12px] font-bold bg-blue-50 text-blue-700">
                {user.role === 'TEAM_LEADER' ? 'Team Leader / Leads Allocator' : user.role}
              </span>
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Status</p>
            <p className="mt-1 text-[#081F3A]">
              <span className={`px-2 py-1 rounded-md text-[11px] md:text-[12px] font-bold ${user.active ? 'bg-green-50 text-green-700' : 'bg-red-50 text-red-700'}`}>
                {user.active ? "Active" : "Inactive"}
              </span>
            </p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Email</p>
            <p className="mt-1 text-[#081F3A]">{user.email || "-"}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Phone</p>
            <p className="mt-1 flex items-center gap-2 text-[#081F3A]">{user.phone && <PhoneIcon />}{user.phone || "-"}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Branch</p>
            <p className="mt-1 text-[#081F3A]">{user.branch?.branch_name || "-"}</p>
          </div>
          <div>
            <p className="text-sm font-medium text-slate-500">Team Leader / Leads Allocator</p>
            <p className="mt-1 text-[#081F3A]">{user.team_leader?.name || "-"}</p>
          </div>
        </div>
      </div>

      {user.role === "TEAM_LEADER" && (
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 mt-6 min-w-0">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4 border-b pb-2">Team Members</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-sm text-slate-500">
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Employee ID</th>
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Name</th>
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Phone</th>
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Status</th>
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {user.employees && user.employees.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">No team members found.</td>
                  </tr>
                ) : user.employees?.map((emp: any) => (
                  <tr key={emp.id} className="border-b border-slate-100 hover:bg-slate-50">
                    <td className="py-3 font-medium text-[#081F3A]">{emp.employee_id}</td>
                    <td className="py-3 text-slate-600">{emp.name}</td>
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
      )}
    </div>
  );
}
