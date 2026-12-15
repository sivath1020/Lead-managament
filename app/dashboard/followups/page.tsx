"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function FollowupsPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const router = useRouter();

  useEffect(() => {
    fetch("/api/leads")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          // Filter for follow-ups
          const followups = data.filter(l => l.status === "Follow-up" || l.status === "FOLLOW_UP");
          setLeads(followups);
        }
        setIsLoaded(true);
      })
      .catch(err => {
        console.error(err);
        setIsLoaded(true);
      });
  }, []);

  if (!isLoaded) return <div className="p-8 text-slate-500">Loading...</div>;

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Follow-ups</h1>
      </div>

      <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 min-w-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 text-sm text-slate-500">
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Lead ID</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Customer</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Destination</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Priority</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-orange-600">Next Follow-up</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-500">No follow-ups found.</td>
                </tr>
              ) : leads.map((lead) => (
                <tr key={lead.id} className="border-b border-slate-100 hover:bg-slate-50">
                  <td className="py-3 text-slate-600">{lead.lead_number}</td>
                  <td className="py-3 font-medium text-[#081F3A]">
                    <div>{lead.customer_name || lead.clientName}</div>
                    <div className="text-xs text-slate-500 font-normal">{lead.phone}</div>
                  </td>
                  <td className="py-3 text-slate-600">{lead.destination}</td>
                  <td className="py-3">
                    <span className={`px-2 py-1 rounded-md text-[11px] md:text-[12px] font-bold ${
                      lead.priority === 'HIGH' ? 'bg-red-100 text-red-700' :
                      lead.priority === 'MEDIUM' ? 'bg-orange-100 text-orange-700' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {lead.priority || 'Normal'}
                    </span>
                  </td>
                  <td className="py-3 text-orange-600 font-semibold">
                    {lead.next_followup_date ? new Date(lead.next_followup_date).toLocaleDateString() : "Pending"}
                    {lead.next_followup_time ? ` at ${lead.next_followup_time}` : ""}
                  </td>
                  <td className="py-3 text-right">
                    <button onClick={() => router.push(`/dashboard/leads/${lead.id}`)} className="text-blue-600 hover:underline text-[11px] md:text-[12px] font-bold">View</button>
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
