"use client";

import { useState } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function NewBranchPage() {
  const { success, error: toastError, warning } = useToast();
  const router = useRouter();
  const [formData, setFormData] = useState({
    branch_name: "",
    active: true,
  });
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setError("");

    try {
      const res = await fetch("/api/branches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData),
      });

      if (!res.ok) {
        const errData = await res.json();
        throw new Error(errData.error || "Failed to create branch");
      }

      success("Branch created successfully");
      router.push("/dashboard/branches");
      router.refresh();
    } catch (err: any) {
      setError(err.message);
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Add New Branch</h1>
        <Link href="/dashboard/branches" className="text-sm font-medium text-slate-500 hover:text-[#081F3A]">
          Cancel
        </Link>
      </div>

      {error && (
        <div className="bg-red-50 text-red-600 p-4 rounded-md text-sm">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Branch Name *</label>
          <input type="text" required value={formData.branch_name} onChange={e => setFormData({ ...formData, branch_name: e.target.value })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]" placeholder="e.g. Madurai" />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
          <select value={formData.active ? "true" : "false"} onChange={e => setFormData({ ...formData, active: e.target.value === "true" })} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]">
            <option value="true">Active</option>
            <option value="false">Inactive</option>
          </select>
        </div>

        <div className="pt-4 flex justify-end">
          <button type="submit" disabled={isLoading} className="bg-[#081F3A] text-white px-6 py-2 rounded-md hover:bg-[#0B2B52] transition font-medium disabled:opacity-50">
            {isLoading ? "Saving..." : "Create Branch"}
          </button>
        </div>
      </form>
    </div>
  );
}
