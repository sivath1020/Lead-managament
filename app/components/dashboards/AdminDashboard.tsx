"use client";

import { ConvertedLeadsIcon, TotalLeadsIcon } from "@/app/components/LeadSummaryIcons";
import { LocationIcon } from "@/app/components/ContactIcons";
import { useState, useEffect, useMemo } from "react";
import { Users, TrendingUp, AlertCircle, XCircle, Clock, Building, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TaskWidget from "./TaskWidget";
import DonutPerformanceChart, { getSourceColor } from "./DonutPerformanceChart";
import CollapsibleDashboardSection from "./CollapsibleDashboardSection";
import MonthlyQueryTrendChart from "./MonthlyQueryTrendChart";
import TopDestinationsChart from "./TopDestinationsChart";
import { getTodayISTString, isUpcomingOrTodayTour, normalizeDateToISTString } from "@/app/lib/tourUtils";

export default function AdminDashboard() {
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  
  const router = useRouter();
  
  const [todayIST, setTodayIST] = useState(getTodayISTString);

  const fetchDashboardData = () => {
    fetch("/api/dashboard")
      .then(async res => {
        if (!res.ok) throw new Error("Failed to fetch dashboard data");
        return res.json();
      })
      .then(data => {
        setDashboardData(data);
        setIsLoaded(true);
      })
      .catch(err => {
        console.error(err);
        setIsLoaded(true);
      });
  };

  useEffect(() => {
    fetchDashboardData();
    // Monitor midnight IST rollover so yesterday's tours automatically disappear even when dashboard remains open
    const timer = setInterval(() => {
      const currentIST = getTodayISTString();
      if (currentIST !== todayIST) {
        setTodayIST(currentIST);
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [todayIST]);

  const { summary = {}, queryTrend, topDestinationsTrend, leadSourcePerformance = [],
    teamPerformance = [], branchPerformance = [], tours, prioritySummary = {} } = dashboardData || {};

  const upcomingTours = useMemo(() => {
    if (!tours || !Array.isArray(tours)) return [];
    return tours
      .filter((t: any) => isUpcomingOrTodayTour(t.travel_date, todayIST))
      .sort((a: any, b: any) => {
        const dateA = normalizeDateToISTString(a.travel_date) || a.travel_date || "";
        const dateB = normalizeDateToISTString(b.travel_date) || b.travel_date || "";
        return dateA.localeCompare(dateB);
      });
  }, [tours, todayIST]);


  const sourceColors = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#EF4444'];
  const branchColors = ['#a855f7', '#3b82f6', '#06b6d4', '#10b981', '#f97316', '#ec4899'];

  return (
    <div aria-busy={!isLoaded} className="@container space-y-5 pb-12 font-sans">
      
      <section className="relative isolate overflow-hidden border border-slate-200 bg-[#081F3A] px-5 py-6 sm:px-6">
        <div aria-hidden="true" className="absolute inset-y-0 right-0 -z-10 hidden w-2/5 bg-[url('/images/sea.jpg')] bg-cover bg-center sm:block" />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-linear-to-r from-[#081F3A] from-60% to-transparent" />
        <h1 className="text-2xl font-semibold tracking-tight text-white">Lead overview</h1>
        <p className="mt-1 text-sm text-slate-200">Monitor lead activity and follow-ups across branches.</p>
      </section>

      {isLoaded && !dashboardData && <p role="alert" className="text-sm text-red-700">Could not load dashboard data.</p>}

      <nav aria-label="Lead summary" className="grid grid-cols-2 gap-px border border-slate-200 bg-slate-200 sm:grid-cols-4 @min-[48rem]:grid-cols-7">
        {[
          { label: "Total Leads", href: "/dashboard/leads/total?page=1", value: summary.total, Icon: TotalLeadsIcon, color: "text-blue-700" },
          { label: "Not Started", href: "/dashboard/leads?status=NOT_STARTED", value: summary.newLead, Icon: TrendingUp, color: "text-indigo-700" },
          { label: "Contacted", href: "/dashboard/leads?status=CONTACTED", value: summary.contacted, Icon: Users, color: "text-cyan-700" },
          { label: "Follow-up", href: "/dashboard/leads?status=FOLLOW_UP", value: summary.followUp, Icon: AlertCircle, color: "text-amber-700" },
          { label: "Cold", href: "/dashboard/leads?status=COLD", value: summary.cold, Icon: AlertCircle, color: "text-slate-600" },
          { label: "Converted", href: "/dashboard/leads?status=CONVERTED", value: summary.converted, Icon: ConvertedLeadsIcon, color: "text-emerald-700" },
          { label: "Lost Leads", href: "/dashboard/leads/lost?page=1", value: summary.lost, Icon: XCircle, color: "text-rose-700" },
        ].map(({ label, href, value, Icon, color }) => (
          <Link key={label} href={href} className="min-w-0 bg-white px-3 py-3 transition-colors hover:bg-blue-700 hover:text-white [&:hover_span]:text-white [&:hover_svg]:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700 sm:px-4">
            <span className="flex items-center gap-1.5 text-xs font-medium leading-tight text-slate-600">
              <Icon aria-hidden="true" size={Icon === TotalLeadsIcon || Icon === ConvertedLeadsIcon ? 26 : 18} className={`shrink-0 ${color}`} />
              {label}
            </span>
            <span className="mt-2 block text-2xl font-semibold tabular-nums text-[#081F3A]">{value ?? "—"}</span>
          </Link>
        ))}
      </nav>

      
      <TaskWidget deferUntilOpen />

      {/* Second Row: Monthly Trend & Upcoming Tours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Query Trend */}
        <CollapsibleDashboardSection
          className="min-w-0 rounded-none! bg-white! shadow-none!"
          alwaysOpen
          title={
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex items-center gap-2">
              <span className="w-1.5 h-5 bg-gradient-to-b from-blue-400 to-emerald-400 rounded-full"></span> Monthly Query Trend
            </h3>
          }
        >
          {queryTrend && <MonthlyQueryTrendChart queryTrend={queryTrend} />}
        </CollapsibleDashboardSection>

        {/* Ongoing & Upcoming Tours */}
        <CollapsibleDashboardSection
          className="min-w-0 rounded-none! bg-white! shadow-none!"
          alwaysOpen
          title={
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex items-center justify-between relative z-10">
              <span className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-500 flex items-center justify-center">
                  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                </div>
                Ongoing & Upcoming Tours
              </span>
              <span className="text-[10px] font-black tracking-wider text-orange-600 bg-orange-100 px-3 py-1.5 rounded-full uppercase">{upcomingTours.length} Tours</span>
            </h3>
          }
        >
          <div className="overflow-y-auto flex-1 max-h-64 pr-2 space-y-3 relative z-10">
            {upcomingTours.length === 0 ? (
              isLoaded && dashboardData && <div className="text-center text-slate-400 py-10 font-medium">No upcoming tours scheduled.</div>
            ) : (
              upcomingTours.map((tour: any) => (
                <div key={tour.id} className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all flex justify-between items-center group cursor-pointer" onClick={() => router.push(`/dashboard/leads/${tour.id}`)}>
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-full bg-slate-50 flex items-center justify-center text-slate-400 group-hover:text-blue-500 group-hover:bg-blue-50 transition-colors">
                      <FileText size={18} />
                    </div>
                    <div>
                      <h4 className="font-bold text-[#081F3A] group-hover:text-blue-600 transition">{tour.customer_name}</h4>
                      <div className="text-xs text-slate-500 mt-1 flex items-center gap-3 font-medium">
                        <span className="flex items-center gap-1.5 bg-slate-50 border border-slate-100 px-2 py-0.5 rounded-md text-slate-600"><Clock size={10} /> {tour.travel_date}</span>
                        <span className="text-slate-500">{tour.destination}</span>
                      </div>
                    </div>
                  </div>
                  <div className="text-right flex flex-col items-end">
                    <span className={`px-3 py-1 rounded-full text-[9px] uppercase tracking-widest font-black border ${tour.status === 'Ongoing' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' : 'bg-blue-50 text-blue-600 border-blue-100'}`}>
                      {tour.status === 'Ongoing' ? 'ONGOING' : 'UPCOMING'}
                    </span>
                    <div className="text-[10px] text-slate-400 mt-2 font-semibold">{tour.employee_name || 'Unassigned'}</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </CollapsibleDashboardSection>
      </div>

      {/* Third Row: Top Destinations */}
      <div className="grid grid-cols-1 gap-6">
        {/* Top Destinations */}
        <CollapsibleDashboardSection
          className="min-w-0 rounded-none! bg-white! shadow-none!"
          alwaysOpen
          title={
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-1.5 h-5 bg-fuchsia-500 rounded-full"></span> Top Destinations
              </span>
              <div className="w-8 h-8 rounded-full bg-fuchsia-100 text-fuchsia-500 flex items-center justify-center">
                <LocationIcon size={14} />
              </div>
            </h3>
          }
        >
          <div className="relative z-10">
            {topDestinationsTrend && <TopDestinationsChart topDestinationsTrend={topDestinationsTrend} />}
          </div>
        </CollapsibleDashboardSection>
      </div>

      {/* Fourth Row: Source & Team Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lead Source Performance */}
        <CollapsibleDashboardSection
          className="hover:shadow-md justify-center min-w-0"
          alwaysOpen
          title={
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex items-center justify-between">
              <span className="flex items-center gap-2">
                <span className="w-1.5 h-6 bg-cyan-500 rounded-full"></span> Source Performance
              </span>
              <div className="w-10 h-10 rounded-full bg-cyan-100 text-cyan-500 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 22v-4a2 2 0 0 1-2-2v-1.2l-3-1.8H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.2l3-1.8V2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2h-4zM22 6a4 4 0 0 1 0 8v-8z"></path></svg>
              </div>
            </h3>
          }
        >
          <div className="relative z-10 w-full flex-1 flex items-center justify-center">
            <DonutPerformanceChart 
              data={leadSourcePerformance.map((s: any, i: number) => ({
                label: s.source,
                value: s.total,
                color: getSourceColor(s.source, i)
              }))}
              totalLabel="Total Leads"
              size={200}
            />
          </div>
        </CollapsibleDashboardSection>

        {/* Team Performance */}
        <CollapsibleDashboardSection
          className="hover:shadow-md justify-center min-w-0"
          alwaysOpen
          title={
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex items-center justify-between relative z-10">
              <span className="flex items-center gap-2">
                <span className="w-1.5 h-6 bg-emerald-500 rounded-full"></span> Team Performance
              </span>
              <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
                <Users size={16} />
              </div>
            </h3>
          }
        >
          <div className="overflow-x-auto relative z-10 flex-1">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400">
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">Team Leader / Leads Allocator</th>
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Leads</th>
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">Conv.</th>
                  <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right">%</th>
                </tr>
              </thead>
              <tbody>
                {teamPerformance.map((t: any, i: number) => (
                  <tr key={i} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50 transition-colors">
                    <td className="py-4">
                      <div className="text-[#081F3A] font-bold truncate max-w-[200px]">{t.name}</div>
                      <div className="text-xs text-slate-500 mt-1">{t.branchName}</div>
                    </td>
                    <td className="py-4 text-right text-slate-600 font-medium">{t.total}</td>
                    <td className="py-4 text-right text-emerald-600 font-bold">{t.converted}</td>
                    <td className="py-4 text-right">
                      <span className="inline-block px-2.5 py-1 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-md text-[11px] md:text-[12px] font-bold tracking-wide">
                        {t.total > 0 ? Math.round((t.converted / t.total) * 100) : 0}%
                      </span>
                    </td>
                  </tr>
                ))}
                {teamPerformance.length === 0 && (
                  <tr><td colSpan={4} className="py-8 text-center text-slate-400 text-sm">No data available</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </CollapsibleDashboardSection>
      </div>

      {/* Fifth Row: Lead Priority Summary & Branch Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        <CollapsibleDashboardSection
          className="min-w-0 rounded-none! bg-white! shadow-none!"
          alwaysOpen
          title={
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex items-center gap-2">
              <div className="w-1.5 h-5 bg-[#D9AE32] rounded-full"></div> Lead Priority Summary
            </h3>
          }
        >
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-5 rounded-xl bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
              <div className="text-rose-600 font-black text-4xl mb-1">{prioritySummary.high ?? "—"}</div>
              <div className="text-[10px] text-rose-800 font-black uppercase tracking-widest opacity-70">High</div>
            </div>
            <div className="text-center p-5 rounded-xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
              <div className="text-amber-500 font-black text-4xl mb-1">{prioritySummary.medium ?? "—"}</div>
              <div className="text-[10px] text-amber-800 font-black uppercase tracking-widest opacity-70">Medium</div>
            </div>
            <div className="text-center p-5 rounded-xl bg-gradient-to-br from-blue-50 to-sky-50 border border-blue-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
              <div className="text-blue-500 font-black text-4xl mb-1">{prioritySummary.low ?? "—"}</div>
              <div className="text-[10px] text-blue-800 font-black uppercase tracking-widest opacity-70">Low</div>
            </div>
          </div>
        </CollapsibleDashboardSection>

        {/* Branch Performance */}
        <CollapsibleDashboardSection
          className="min-w-0 rounded-none! bg-white! shadow-none!"
          alwaysOpen
          title={
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] flex items-center gap-2">
               <span className="w-1.5 h-5 bg-indigo-500 rounded-full"></span> Branch Performance
            </h3>
          }
        >
          <div className="relative z-10 mt-2">
            <DonutPerformanceChart 
              data={branchPerformance.map((b: any, i: number) => ({
                label: b.name,
                value: b.total,
                color: branchColors[i % branchColors.length]
              }))}
              totalLabel="Total Leads"
            />
          </div>
          <div className="absolute bottom-4 right-4 text-right pointer-events-none opacity-60 hidden sm:block">
            <p className="font-serif italic text-indigo-600 text-sm font-bold -rotate-3">Grow Together</p>
            <p className="font-serif italic text-indigo-400 text-sm font-bold -rotate-3 ml-4">Explore Further!</p>
          </div>
        </CollapsibleDashboardSection>
      </div>

    </div>
  );
}
