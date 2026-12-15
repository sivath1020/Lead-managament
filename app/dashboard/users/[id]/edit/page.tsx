"use client";

import { useState, useEffect, use } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function EditUserPage({ params }: { params: Promise<{ id: string }> }) {
  const { success, error: toastError, warning } = useToast();
  const resolvedParams = use(params);
  const router = useRouter();
  
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    phone: "",
    role: "EMPLOYEE",
    password: "",
    branch_id: "",
    team_leader_id: "",
    active: true,
  });
  const [employeeId, setEmployeeId] = useState("");
  const [originalRole, setOriginalRole] = useState("");
  const [branches, setBranches] = useState<any[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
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
    Promise.all([
      fetch(`/api/users/${resolvedParams.id}`).then(res => res.json()),
      fetch("/api/branches").then(res => res.json())
    ])
    .then(([userData, branchesData]) => {
      if (userData.error) throw new Error(userData.error);
      
      setEmployeeId(userData.employee_id);
      setOriginalRole(userData.role);
      setFormData({
        name: userData.name || "",
        email: userData.email || "",
        phone: userData.phone || "",
        role: userData.role,
        password: "",
        branch_id: userData.branch_id || "",
        team_leader_id: userData.team_leader_id || "",
        active: userData.active,
      });

      if (Array.isArray(branchesData)) {
        setBranches(branchesData);
      }
      setIsLoading(false);
    })
    .catch(err => {
      setError(err.message);
      setIsLoading(false);
    });
  }, [resolvedParams.id]);

  useEffect(() => {
    if ((formData.role === "EMPLOYEE" || formData.role === "FREELANCE") && formData.branch_id) {
      fetch(`/api/users?role=TEAM_LEADER&branch_id=${formData.branch_id}`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) setTeamLeaders(data);
        });
    } else {
      setTeamLeaders([]);
      if (formData.role !== "EMPLOYEE" && formData.role !== "FREELANCE") {
        setFormData(prev => ({ ...prev, team_leader_id: "" }));
      }
    }
  }, [formData.role, formData.branch_id]);

  const [isDeleting, setIsDeleting] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm("Are you sure you want to permanently delete this user?")) return;
    
    setIsDeleting(true);
    setError("");
    try {
      const res = await fetch(`/api/users/${resolvedParams.id}`, {
        method: "DELETE",
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to delete user");
      }

      success("User deleted successfully.");
      router.push("/dashboard/users");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
      setIsDeleting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    setError("");

    try {
      const res = await fetch(`/api/users/${resolvedParams.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to update user");
      }

      success("User updated successfully");
      router.push(`/dashboard/users/${resolvedParams.id}`);
      router.refresh();
    } catch (err: any) {
      setError(err.message);
      setIsSaving(false);
    }
  };

  if (isLoading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (error && !employeeId) return <div className="p-8 text-red-600">{error}</div>;

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Edit User</h1>
        <Link href={`/dashboard/users/${resolvedParams.id}`} className="text-sm font-medium text-slate-500 hover:text-[#081F3A]">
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
            <label className="block text-sm font-medium text-slate-700 mb-1">Employee ID</label>
            <input type="text" disabled value={employeeId} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-50 text-slate-500 cursor-not-allowed" />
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
            <select 
              required 
              value={formData.role} 
              onChange={e => setFormData({ ...formData, role: e.target.value })} 
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]"
              disabled={originalRole === "ADMIN"}
            >
              <option value="EMPLOYEE">Employee</option>
              <option value="TEAM_LEADER">Team Leader / Leads Allocator</option>
              {(currentUserRole === "ADMIN" || originalRole === "MANAGER") && <option value="MANAGER">Manager</option>}
              {(currentUserRole === "ADMIN" || originalRole === "SUB_ADMIN") && <option value="SUB_ADMIN">Sub Admin</option>}
              {(currentUserRole === "ADMIN" || originalRole === "FREELANCE") && <option value="FREELANCE">Freelance</option>}
              {originalRole === "ADMIN" && <option value="ADMIN">Admin</option>}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
            <select 
              value={formData.active ? "true" : "false"} 
              onChange={e => setFormData({ ...formData, active: e.target.value === "true" })} 
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]"
              disabled={originalRole === "ADMIN"}
            >
              <option value="true">Active</option>
              <option value="false">Inactive</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Branch</label>
            <select value={formData.branch_id} onChange={e => setFormData({ ...formData, branch_id: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]">
              <option value="">No Branch</option>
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
        
        <div className="pt-4 border-t border-slate-100 mt-6">
          <h3 className="text-sm font-semibold text-[#081F3A] mb-3">Reset Password</h3>
          <div className="grid grid-cols-1 md:grid-cols-2">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">New Password</label>
              <input 
                type="password" 
                value={formData.password} 
                onChange={e => setFormData({ ...formData, password: e.target.value })} 
                placeholder="Leave blank to keep unchanged"
                className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]" 
              />
            </div>
          </div>
        </div>

        <div className="pt-4 flex justify-end gap-3 mt-6">
          {originalRole !== "ADMIN" && (
            <button 
              type="button" 
              onClick={handleDelete}
              disabled={isDeleting || isSaving}
              className="bg-red-50 border border-red-200 text-red-600 px-6 py-2 rounded-md hover:bg-red-100 transition font-medium mr-auto"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </button>
          )}
          <Link href={`/dashboard/users/${resolvedParams.id}`}>
            <button type="button" className="bg-white border border-slate-300 text-slate-700 px-6 py-2 rounded-md hover:bg-slate-50 transition font-medium">
              Cancel
            </button>
          </Link>
          <button type="submit" disabled={isSaving || isDeleting} className="bg-[#081F3A] text-white px-6 py-2 rounded-md hover:bg-[#0B2B52] transition font-medium disabled:opacity-50">
            {isSaving ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
