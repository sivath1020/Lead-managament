"use client";

import { useState, useEffect } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewUserPage() {
  const { success, error: toastError, warning } = useToast();
  const router = useRouter();
  const [formData, setFormData] = useState({
    employee_id: "",
    name: "",
    email: "",
    phone: "",
    role: "EMPLOYEE",
    password: "",
    branch_id: "",
    team_leader_id: "",
    active: true,
  });

  const [branches, setBranches] = useState<any[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [currentUserRole, setCurrentUserRole] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(data => {
        setCurrentUserRole(data.role);
      });
  }, []);

  useEffect(() => {
    fetch("/api/branches")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setBranches(data.filter((b: any) => b.active));
      });
  }, []);

  useEffect(() => {
    if ((formData.role === "EMPLOYEE" || formData.role === "FREELANCE") && formData.branch_id) {
      fetch(`/api/users?role=TEAM_LEADER&branch_id=${formData.branch_id}`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setTeamLeaders(data);
        });
    } else {
      setTeamLeaders([]);
      setFormData(prev => ({ ...prev, team_leader_id: "" }));
    }
  }, [formData.role, formData.branch_id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to create user");
      }

      success("User created successfully");
      router.push("/dashboard/users");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Add New User</h1>
        <Link href="/dashboard/users" className="text-sm font-medium text-slate-500 hover:text-[#081F3A]">
          Cancel
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-md text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Employee ID *</label>
            <input type="text" required value={formData.employee_id} onChange={e => setFormData({ ...formData, employee_id: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Full Name *</label>
            <input type="text" required value={formData.name} onChange={e => setFormData({ ...formData, name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
            <input type="email" value={formData.email} onChange={e => setFormData({ ...formData, email: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Phone Number</label>
            <input type="tel" inputMode="numeric" pattern="[0-9]{10}" maxLength={10} title="Enter exactly 10 digits" value={formData.phone} onChange={e => setFormData({ ...formData, phone: e.target.value.replace(/\D/g, "").slice(0, 10) })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Role *</label>
            <select required value={formData.role} onChange={e => setFormData({ ...formData, role: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]">
              <option value="EMPLOYEE">Employee</option>
              <option value="TEAM_LEADER">Team Leader / Leads Allocator</option>
              {currentUserRole === "ADMIN" && <option value="MANAGER">Manager</option>}
              {currentUserRole === "ADMIN" && <option value="SUB_ADMIN">Sub Admin</option>}
              {currentUserRole === "ADMIN" && <option value="FREELANCE">Freelance</option>}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password *</label>
            <input type="password" required value={formData.password} onChange={e => setFormData({ ...formData, password: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]" />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Branch *</label>
            <select required value={formData.branch_id} onChange={e => setFormData({ ...formData, branch_id: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]">
              <option value="">Select a branch</option>
              {branches.map(b => (
                <option key={b.id} value={b.id}>{b.branch_name}</option>
              ))}
            </select>
          </div>
          
          {(formData.role === "EMPLOYEE" || formData.role === "FREELANCE") && (
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Assigned Team Leader / Leads Allocator</label>
              <select value={formData.team_leader_id} onChange={e => setFormData({ ...formData, team_leader_id: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]">
                <option value="">No Team Leader / Leads Allocator</option>
                {teamLeaders.map(tl => (
                  <option key={tl.id} value={tl.id}>{tl.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="pt-4 flex justify-end">
          <button type="submit" disabled={isLoading} className="bg-[#081F3A] text-white px-6 py-2 rounded-md hover:bg-[#0B2B52] transition font-medium disabled:opacity-50">
            {isLoading ? "Saving..." : "Create User"}
          </button>
        </div>
      </form>
    </div>
  );
}
