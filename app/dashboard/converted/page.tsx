"use client";

import { LocationIcon } from "@/app/components/ContactIcons";
import RosterPagination, { ROSTER_PAGE_SIZE } from "@/app/components/RosterPagination";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Eye, Users } from "lucide-react";

export default function ConvertedPage() {
  const [leads, setLeads] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [unreadRemarkLeadIds, setUnreadRemarkLeadIds] = useState<string[]>([]);
  const [currentUserRole, setCurrentUserRole] = useState<string>("");
  const [page, setPage] = useState(1);
  const router = useRouter();

  const fetchUnreadRemarks = () => {
    fetch("/api/notifications/unread-leads")
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.unreadRemarkLeadIds)) {
          setUnreadRemarkLeadIds(data.unreadRemarkLeadIds);
        }
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchUnreadRemarks();
    const interval = setInterval(fetchUnreadRemarks, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        if (user && user.role) {
          setCurrentUserRole(user.role);
        }
      })
      .catch(console.error);

    fetch("/api/leads")
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) {
          // Filter for converted leads
          const converted = data.filter(l => l.status === "Converted" || l.status === "CONVERTED");
          setLeads(converted);
        }
        setIsLoaded(true);
      })
      .catch(err => {
        console.error(err);
        setIsLoaded(true);
      });
  }, []);

  if (!isLoaded && leads.length === 0) return <div className="p-8 text-slate-500 font-medium">Loading...</div>;

  const convertedCount = leads.length;
  const isTeamLeader = currentUserRole === "TEAM_LEADER";
  const pageStart = (page - 1) * ROSTER_PAGE_SIZE;
  const visibleLeads = isTeamLeader ? leads.slice(pageStart, pageStart + ROSTER_PAGE_SIZE) : leads;

  return (
    <div className="space-y-6 pb-12 font-sans">
      
      {/* Premium Hero / Header */}
      <div 
        className="rounded-2xl shadow-sm border border-slate-200/60 p-6 sm:p-8 relative overflow-hidden flex flex-col md:flex-row md:items-center justify-between gap-6 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: "url('/images/sea.jpg')" }}
      >
        {/* Controlled Light Gradient Overlay on Left Side */}
        <div 
          className="absolute inset-0 pointer-events-none z-0"
          style={{ 
            background: "linear-gradient(90deg, rgba(255,255,255,0.94) 0%, rgba(255,255,255,0.78) 30%, rgba(255,255,255,0.25) 55%, rgba(255,255,255,0.05) 100%)" 
          }}
        ></div>
        
        <div className="relative z-10">
          <div className="flex items-center gap-3 mb-2">
            <div className="w-10 h-10 rounded-xl bg-white/90 backdrop-blur-md text-[#081F3A] flex items-center justify-center shadow-sm border border-slate-200">
              <CheckCircle2 size={20} className="text-emerald-600" />
            </div>
            <div>
              <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A] tracking-tight">Converted Leads</h1>
              <p className="text-sm font-medium text-slate-700 mt-0.5">Successfully converted travel enquiries assigned to you.</p>
            </div>
          </div>
          
          <div className="flex flex-wrap items-center gap-3 mt-6">
            <div className="flex flex-col bg-white/80 backdrop-blur-md border border-white/60 px-4 py-2 rounded-[10px] shadow-sm min-w-[110px]">
              <span className="text-[10px] font-bold text-emerald-600 uppercase tracking-wider mb-0.5">Converted Leads</span>
              <span className="text-[17px] md:text-[20px] font-[650] leading-snug text-emerald-700 leading-none">{convertedCount}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Leads Table Card */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden min-w-0">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] md:text-[12px] font-bold text-slate-600 tracking-wide">
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">LEAD ID</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">CUSTOMER</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">DESTINATION</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">STATUS</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4">ASSIGNED TO</th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 px-6 py-4 text-right">ACTIONS</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {leads.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-16 text-center">
                    <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-1">No converted leads found</h3>
                    <p className="text-slate-500 text-sm mb-6">Convert enquiries to see them here.</p>
                  </td>
                </tr>
              ) : visibleLeads.map((lead) => (
                <tr key={lead.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2 font-medium text-blue-600 hover:text-blue-800 cursor-pointer transition" onClick={() => router.push(`/dashboard/leads/${lead.id}`)}>
                      {lead.lead_number}
                      {unreadRemarkLeadIds.includes(lead.id) && (
                        <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full inline-block" title="New unread remark"></span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <div className="font-semibold text-[#081F3A]">{lead.customer_name || lead.clientName}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{lead.phone}</div>
                  </td>
                  <td className="px-6 py-4 text-slate-700">
                    <div className="flex items-center gap-1.5">
                      {lead.destination && <LocationIcon size={12} />}
                      {lead.destination ? lead.destination.charAt(0).toUpperCase() + lead.destination.slice(1) : ''}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium border bg-green-50 text-green-700 border-green-200">
                      <CheckCircle2 size={10} className="mr-1" />
                      Converted
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-700 text-xs font-medium">
                    {lead.employee?.name || 'Unassigned'}
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex items-center justify-end gap-3">
                      {(currentUserRole === 'EMPLOYEE' || currentUserRole === 'FREELANCE' || currentUserRole === 'TEAM_LEADER') && (
                        <a href={`/dashboard/leads/${lead.id}/edit`} className="text-indigo-600 hover:text-indigo-800 text-[11px] md:text-[12px] font-bold flex items-center gap-1">
                          <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path></svg> Edit
                        </a>
                      )}
                      <button 
                        onClick={() => router.push(`/dashboard/leads/${lead.id}`)} 
                        className="inline-flex items-center gap-1.5 bg-blue-50/50 text-blue-600 hover:bg-blue-100 border border-blue-100 px-3 py-1.5 rounded-lg text-[11px] md:text-[12px] font-bold transition-colors"
                      >
                        <Eye size={14} /> View
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {isTeamLeader && convertedCount > 0 && (
          <RosterPagination page={page} total={convertedCount} itemLabel="converted leads" onPageChange={setPage} />
        )}
      </div>
    </div>
  );
}
