"use client";

import { ConvertedLeadsIcon, TotalLeadsIcon } from "@/app/components/LeadSummaryIcons";
import { useState, useEffect } from "react";
import { ListTodo } from "lucide-react";
import Link from "next/link";
import { getISTDateString } from "./EmployeeFollowupPanel";
import TaskWidget from "./TaskWidget";
import LeadsTable from "../LeadsTable";
import { getLeadStatusBadgeClass, getLeadStatusLabel } from "@/app/lib/leadStatus";
import EmployeeFollowupPanel from "./EmployeeFollowupPanel";

export default function EmployeeDashboard({ userName }: { userName?: string }) {
  const [myLeads, setMyLeads] = useState<any[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);
  const [showOnlyNew, setShowOnlyNew] = useState(false);
  const [unreadAssignedLeadIds, setUnreadAssignedLeadIds] = useState<string[]>([]);
  const [loadError, setLoadError] = useState(false);

  // Restore filter state on mount
  useEffect(() => {
    const savedFilter = sessionStorage.getItem('dashboard_showOnlyNew');
    if (savedFilter === 'true') setShowOnlyNew(true);
  }, []);

  // Save filter state on change
  useEffect(() => {
    sessionStorage.setItem('dashboard_showOnlyNew', showOnlyNew.toString());
  }, [showOnlyNew]);

  const fetchUnreadAssignedLeads = () => {
    fetch("/api/notifications/unread-leads")
      .then(res => res.json())
      .then(data => {
        if (data && Array.isArray(data.unreadAssignedLeadIds)) {
          setUnreadAssignedLeadIds(data.unreadAssignedLeadIds);
        }
      })
      .catch(console.error);
  };

  useEffect(() => {
    fetchUnreadAssignedLeads();
    const interval = setInterval(fetchUnreadAssignedLeads, 60000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    fetch("/api/leads")
      .then(async res => {
        if (!res.ok) throw new Error("Failed to fetch");
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data)) setMyLeads(data);
        setIsLoaded(true);
      })
      .catch(err => {
        console.error(err);
        setLoadError(true);
        setIsLoaded(true);
      });
  }, []);

  const today = getISTDateString(new Date());
  const followUpLeads = myLeads.filter(lead =>
    lead.next_followup_date &&
    !["CONVERTED", "LOST"].includes(lead.status?.toUpperCase()) &&
    getISTDateString(lead.next_followup_date) === today
  ).length;
  const closedLeads = myLeads.filter(lead => ["LOST", "CONVERTED"].includes(lead.status?.toUpperCase()));
  const newLeadsCount = myLeads.filter(l => l.status === "NOT_STARTED" || l.status === "NEW_LEAD").length;
  const displayedLeads = showOnlyNew ? myLeads.filter(l => l.status === "NOT_STARTED" || l.status === "NEW_LEAD") : myLeads;


  return (
    <div aria-busy={!isLoaded} className="@container space-y-5 pb-12 font-sans">
      <section className="relative isolate overflow-hidden border border-slate-200 bg-[#081F3A] px-5 py-6 sm:px-6">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-2/5 bg-[url('/images/sea.jpg')] bg-cover bg-center sm:block" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-[#081F3A] from-60% to-transparent" />
        <h1 className="text-2xl font-semibold tracking-tight text-white">{userName ? `Welcome, ${userName}` : "My lead overview"}</h1>
        <p className="mt-1 text-sm text-slate-200">Review your assigned leads and scheduled follow-ups.</p>
      </section>

      <nav aria-label="Lead summary" className="grid grid-cols-1 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-3">
        {[
          { label: "My Total Leads", value: myLeads.length, Icon: TotalLeadsIcon, href: "/dashboard/leads/my-leads", color: "text-blue-700" },
          { label: "Follow-ups Today", value: followUpLeads, Icon: ListTodo, href: "#employee-followups", color: "text-amber-700" },
          { label: "Converted", value: myLeads.filter(lead => lead.status?.toUpperCase() === "CONVERTED").length, Icon: ConvertedLeadsIcon, href: "/dashboard/converted", color: "text-emerald-700" },
        ].map(({ label, value, Icon, href, color }) => (
          <Link key={label} href={href} className="flex min-w-0 items-center gap-3 bg-white px-4 py-3 transition-colors hover:bg-blue-700 [&:hover_span]:text-white [&:hover_svg]:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700">
            <Icon aria-hidden="true" size={Icon === TotalLeadsIcon || Icon === ConvertedLeadsIcon ? 26 : 18} className={`shrink-0 ${color}`} />
            <span className="min-w-0 text-sm text-slate-600">
              {label}
              <span className="mt-1 block text-2xl font-semibold leading-none tabular-nums text-[#081F3A]">{isLoaded && !loadError ? value : "—"}</span>
            </span>
          </Link>
        ))}
      </nav>

      <TaskWidget deferUntilOpen />

      {loadError && <p role="alert" className="text-sm text-red-700">Could not load your assigned leads.</p>}

      <EmployeeFollowupPanel leads={myLeads} splitLayout />

      <section className="@container min-w-0 border border-slate-200 bg-white p-4 sm:p-5">
        <div className="mb-4 flex items-start justify-between">
          <div>
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex flex-wrap items-center gap-2">
              My Assigned Leads
              {newLeadsCount > 0 && (
                <button 
                  onClick={() => setShowOnlyNew(!showOnlyNew)}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md text-[11px] md:text-[12px] font-bold transition shadow-sm ${showOnlyNew ? 'bg-indigo-600 text-white' : 'bg-indigo-50 border border-indigo-100 text-indigo-700 hover:bg-indigo-100'}`}
                  title="Click to filter new leads"
                >
                  <span className="relative flex h-2 w-2 mr-1">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
                  </span>
                  New Leads <span className="ml-1 bg-white/20 px-1.5 rounded text-[10px]">{newLeadsCount}</span>
                </button>
              )}
            </h3>
            <p className="text-sm text-slate-500 mt-1">Only showing leads assigned to you.</p>
          </div>
        </div>

        <LeadsTable
          leads={displayedLeads}
          unreadLeadIds={unreadAssignedLeadIds}
          returnRoute="/dashboard"
          responsiveToContainer
          scrollVisibleRows={3}
          pageSize={Math.max(1, displayedLeads.length)}
          isLoading={!isLoaded}
          emptyTitle={loadError ? "Leads unavailable." : showOnlyNew ? "No new leads." : "No leads assigned yet."}
        />
      </section>

      <section className="min-w-0 border border-slate-200 bg-white">
        <h3 id="employee-closed-leads" className="border-b border-slate-200 px-4 py-3 text-base font-semibold text-[#081F3A]">
          Lost &amp; Converted Leads
        </h3>
        {closedLeads.length > 0 ? (
          <ul aria-labelledby="employee-closed-leads" tabIndex={closedLeads.length > 3 ? 0 : undefined} className="max-h-48 overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700">
            {closedLeads.map(lead => (
              <li key={lead.id} className="h-16 border-b border-slate-100 last:border-0">
                <Link href={`/dashboard/leads/${lead.id}`} className="flex h-full min-w-0 items-center justify-between gap-2 px-4 hover:bg-slate-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-[#081F3A]">{lead.customer_name}</span>
                    <span className="block truncate text-xs text-slate-600">{lead.lead_number}{lead.destination ? ` · ${lead.destination}` : ""}</span>
                  </span>
                  <span className={`shrink-0 whitespace-nowrap rounded border px-1.5 py-0.5 text-xs font-medium ${getLeadStatusBadgeClass(lead.status)}`}>{getLeadStatusLabel(lead.status)}</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : isLoaded && !loadError ? (
          <p className="px-4 py-5 text-sm text-slate-600">No lost or converted leads.</p>
        ) : null}
      </section>
    </div>
  );
}
