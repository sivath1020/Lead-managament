"use client";

import { ConvertedLeadsIcon, TotalLeadsIcon } from "@/app/components/LeadSummaryIcons";
import { LocationIcon } from "@/app/components/ContactIcons";
import { useState, useEffect, useMemo } from "react";
import { Users, TrendingUp, AlertCircle, XCircle, Clock, Building, Plane, MapPin, FileText } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import TaskWidget from "./TaskWidget";
import StatCard from "../StatCard";
import DonutPerformanceChart, { getSourceColor } from "./DonutPerformanceChart";
import MonthlyQueryTrendChart from "./MonthlyQueryTrendChart";
import TopDestinationsChart from "./TopDestinationsChart";
import { getTodayISTString, isUpcomingOrTodayTour, normalizeDateToISTString } from "@/app/lib/tourUtils";

export default function ManagerDashboard() {
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [branchCount, setBranchCount] = useState<number>();
  const [userName, setUserName] = useState("Manager");
  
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
    // Fetch user profile for the name
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(user => {
        if (user && user.name) {
          setUserName(user.name);
        }
      })
      .catch(console.error);

    fetchDashboardData();

    // Monitor midnight IST rollover so yesterday's tours automatically disappear even when dashboard remains open
    const timer = setInterval(() => {
      const currentIST = getTodayISTString();
      if (currentIST !== todayIST) {
        setTodayIST(currentIST);
        fetchDashboardData();
      }
    }, 30000);
    return () => clearInterval(timer);
  }, [todayIST]);

  useEffect(() => {
    fetch("/api/branches").then(res => res.ok ? res.json() : null).then(data => {
      if (Array.isArray(data)) setBranchCount(data.length);
    }).catch(console.error);
  }, []);

  const { summary, monthlyTrend, queryTrend, topDestinations, topDestinationsTrend, leadSourcePerformance, teamPerformance, branchPerformance, tours, followups, prioritySummary } = dashboardData || {};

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

  if (!isLoaded || !dashboardData) return <div className="p-8 text-slate-500">Loading...</div>;

  const maxMonthlyTotal = Math.max(...monthlyTrend.map((m: any) => m.total), 1);

  const sourceColors = ['#3B82F6', '#8B5CF6', '#10B981', '#F59E0B', '#EC4899', '#06B6D4', '#EF4444'];
  const branchColors = ['#a855f7', '#3b82f6', '#06b6d4', '#10b981', '#f97316', '#ec4899'];

  return (
    <div className="space-y-6 pb-12 font-sans">
      
      {/* Hero Section */}
      <div 
        className="relative overflow-hidden rounded-2xl shadow-sm p-8 flex flex-col md:flex-row items-center justify-between min-h-[140px] bg-cover bg-center bg-no-repeat border border-slate-200/50"
        style={{ backgroundImage: "url('/images/sea.jpg')" }}
      >
        {/* Subtle white gradient overlay on the left for text readability */}
        <div 
          className="absolute inset-0 pointer-events-none" 
          style={{ background: "linear-gradient(90deg, rgba(255,255,255,0.95) 0%, rgba(255,255,255,0.75) 30%, rgba(255,255,255,0.15) 55%, rgba(255,255,255,0) 75%)" }}
        ></div>

        {/* Left Content */}
        <div className="relative z-10 text-center md:text-left">
          <h1 className="text-3xl font-black text-[#081F3A] tracking-tight mb-2 flex items-center justify-center md:justify-start gap-2">
            Welcome Back, {userName}! <span className="animate-wave inline-block origin-bottom-right">👋</span>
          </h1>
          <p className="text-[#081F3A] font-semibold">Here's what's happening with your leads today.</p>
        </div>

        {/* Right Content / Decorative */}
        <div className="relative z-10 hidden md:flex flex-col items-end gap-0.5 mt-4 md:mt-0 pr-8">
          <p 
            className="font-sans font-semibold text-white text-lg tracking-wide uppercase pr-16"
            style={{ textShadow: "0 2px 8px rgba(0, 35, 70, 0.55)" }}
          >
            Plan
          </p>
          <div className="flex items-center gap-4">
            <p 
              className="font-sans font-extrabold text-white text-4xl tracking-tight uppercase"
              style={{ textShadow: "0 2px 8px rgba(0, 35, 70, 0.55)" }}
            >
              Travel
            </p>
            <div className="relative">
              {/* Subtle dotted path */}
              <svg viewBox="0 0 100 50" className="w-16 h-8 text-white/50 absolute -left-14 top-2" style={{ strokeDasharray: '4,4' }}>
                <path d="M 0 30 Q 50 -10 100 10" fill="none" stroke="currentColor" strokeWidth="2" />
              </svg>
              <Plane size={36} className="text-white transform rotate-45 relative z-10 drop-shadow-[0_2px_8px_rgba(0,35,70,0.55)]" />
            </div>
          </div>
          <div className="flex items-center gap-3 pr-8 mt-1">
            <p 
              className="font-sans font-bold text-[#FFC83D] text-xl tracking-wider uppercase"
              style={{ textShadow: "0 2px 8px rgba(0, 35, 70, 0.55)" }}
            >
              Repeat
            </p>
            <MapPin size={24} className="text-[#FFC83D] drop-shadow-[0_2px_8px_rgba(0,35,70,0.55)]" />
          </div>
        </div>
      </div>
      
      {/* Top Row: Overall Lead Summary */}
      <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-7 gap-3 sm:gap-4">
        <StatCard title="Total Leads" value={summary.total} icon={<TotalLeadsIcon size={32} />} colorClass="blue" href="/dashboard/leads/total?page=1" />
        <StatCard title="Not Started" value={summary.newLead} icon={<TrendingUp size={24} />} colorClass="purple" href="/dashboard/leads?status=NOT_STARTED" />
        <StatCard title="Contacted" value={summary.contacted} icon={<Users size={24} />} colorClass="cyan" href="/dashboard/leads?status=CONTACTED" />
        <StatCard title="Follow-up" value={summary.followUp} icon={<AlertCircle size={24} />} colorClass="orange" href="/dashboard/leads?status=FOLLOW_UP" />
        <StatCard title="Cold" value={summary.cold} icon={<AlertCircle size={24} />} colorClass="slate" href="/dashboard/leads?status=COLD" />
        <StatCard title="Converted" value={summary.converted} icon={<ConvertedLeadsIcon size={32} />} colorClass="green" href="/dashboard/leads?status=CONVERTED" />
        {/* Manager sees Branches instead of Lost, but we style it beautifully */}
        <StatCard title="Active Branches" value={branchCount} icon={<Building size={24} />} colorClass="slate" href="/dashboard/branches" />
      </div>

      <TaskWidget />
      
      {/* Second Row: Monthly Trend & Upcoming Tours */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Monthly Query Trend */}
        <div className="bg-white/90 backdrop-blur-md p-7 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden group min-w-0">
          {/* Subtle light background pattern */}
          <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-50/50 rounded-full blur-3xl -z-10 group-hover:bg-emerald-100/50 transition-colors"></div>
          <div className="absolute bottom-0 left-0 w-40 h-40 bg-blue-50/50 rounded-full blur-2xl -z-10"></div>
          
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-3 flex items-center gap-2">
            <span className="w-1.5 h-5 bg-gradient-to-b from-blue-400 to-emerald-400 rounded-full"></span> Monthly Query Trend
          </h3>
          <MonthlyQueryTrendChart queryTrend={queryTrend} />
        </div>

        {/* Ongoing & Upcoming Tours */}
        <div className="bg-white/90 backdrop-blur-md p-7 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow flex flex-col relative overflow-hidden min-w-0">
          {/* Soft orange decorative wave */}
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-orange-50/80 rounded-full blur-2xl -z-10"></div>
          
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-6 flex items-center justify-between relative z-10">
            <span className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-orange-100 text-orange-500 flex items-center justify-center">
                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
              </div>
              Ongoing & Upcoming Tours
            </span>
            <span className="text-[10px] font-black tracking-wider text-orange-600 bg-orange-100 px-3 py-1.5 rounded-full uppercase">{upcomingTours.length} Tours</span>
          </h3>
          <div className="overflow-y-auto flex-1 max-h-64 pr-2 space-y-3 relative z-10">
            {upcomingTours.length === 0 ? (
              <div className="text-center text-slate-400 py-10 font-medium">No upcoming tours scheduled.</div>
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
        </div>
      </div>

      {/* Third Row: Top Destinations & Pending Follow-ups */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Top Destinations */}
        <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden min-w-0">
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-fuchsia-50/80 to-transparent -z-10"></div>
          {/* Subtle location wave/silhouette background */}
          <div className="absolute bottom-0 left-0 w-full opacity-10 pointer-events-none -z-10">
            <svg viewBox="0 0 100 20" xmlns="http://www.w3.org/2000/svg"><path d="M0 20 L10 15 L20 18 L30 10 L40 16 L50 8 L60 14 L70 5 L80 12 L90 7 L100 15 L100 20 Z" fill="#c026d3"/></svg>
          </div>
          
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-5 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-5 bg-fuchsia-500 rounded-full"></span> Top Destinations
            </span>
            <div className="w-8 h-8 rounded-full bg-fuchsia-100 text-fuchsia-500 flex items-center justify-center">
              <LocationIcon size={14} />
            </div>
          </h3>
          <div className="relative z-10">
            <TopDestinationsChart topDestinationsTrend={topDestinationsTrend} />
          </div>
        </div>

        {/* Today's / Pending Follow-ups */}
        <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden flex flex-col min-w-0">
          <div className="absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-rose-50/80 to-transparent -z-10"></div>
          
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-6 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-5 bg-rose-500 rounded-full"></span> Pending Follow-ups
            </span>
            <span className="text-[10px] font-black tracking-wider text-rose-600 bg-rose-100 px-3 py-1.5 rounded-full uppercase">{followups.length} Tasks</span>
          </h3>
          <div className="overflow-y-auto flex-1 max-h-64 pr-2">
            {followups.length === 0 ? (
              <div className="text-center text-slate-400 py-10 font-medium">No pending follow-ups!</div>
            ) : (
              <div className="space-y-3">
                {followups.map((f: any) => (
                  <div key={f.id} className="p-4 border border-slate-100 rounded-xl bg-white shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all group cursor-pointer" onClick={() => router.push(`/dashboard/leads/${f.id}`)}>
                    <div className="flex justify-between items-start">
                      <div>
                        <h4 className="font-bold text-[#081F3A] group-hover:text-blue-600 transition">{f.customer_name}</h4>
                        <div className="text-xs text-slate-500 mt-1 font-medium">{f.destination}</div>
                      </div>
                      <div className="text-right">
                        <span className="inline-block px-3 py-1 bg-orange-50 border border-orange-100 text-orange-600 rounded-full text-[10px] font-black uppercase tracking-widest">
                          {f.followup_date} {f.followup_time}
                        </span>
                      </div>
                    </div>
                    <div className="mt-3 pt-3 border-t border-slate-50 text-[11px] text-slate-500 flex items-center justify-between font-medium">
                      <span>TL: <span className="text-slate-700">{f.team_leader_name}</span></span>
                      <span>Emp: <span className="text-slate-700">{f.employee_name}</span></span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Fourth Row: Source & Team Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Lead Source Performance */}
        <div className="bg-white/90 backdrop-blur-md p-7 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-center min-w-0">
          <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-cyan-50/80 to-transparent -z-10"></div>
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-8 flex items-center justify-between">
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-6 bg-cyan-500 rounded-full"></span> Source Performance
            </span>
            <div className="w-10 h-10 rounded-full bg-cyan-100 text-cyan-500 flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M12 22v-4a2 2 0 0 1-2-2v-1.2l-3-1.8H4a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h3.2l3-1.8V2a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v20a2 2 0 0 1-2 2h-4zM22 6a4 4 0 0 1 0 8v-8z"></path></svg>
            </div>
          </h3>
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
        </div>

        {/* Team Performance */}
        <div className="bg-white/90 backdrop-blur-md p-7 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden flex flex-col justify-center min-w-0">
          <div className="absolute bottom-0 right-0 w-64 h-64 bg-emerald-50/50 rounded-full blur-3xl -z-10"></div>
          <div className="absolute top-0 right-10 w-40 h-40 bg-teal-50/50 rounded-full blur-2xl -z-10"></div>
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-8 flex items-center justify-between relative z-10">
            <span className="flex items-center gap-2">
              <span className="w-1.5 h-6 bg-emerald-500 rounded-full"></span> Team Performance
            </span>
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center">
              <Users size={16} />
            </div>
          </h3>
          <div className="overflow-y-auto max-h-64 relative z-10 flex-1 pr-2">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 text-slate-400 sticky top-0 bg-white">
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
        </div>
      </div>

      {/* Fifth Row: Lead Priority Summary & Branch Performance */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* Lead Priority Summary */}
        <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow min-w-0">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-5 flex items-center gap-2">
            <div className="w-1.5 h-5 bg-[#D9AE32] rounded-full"></div> Lead Priority Summary
          </h3>
          <div className="grid grid-cols-3 gap-4">
            <div className="text-center p-5 rounded-xl bg-gradient-to-br from-rose-50 to-pink-50 border border-rose-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
              <div className="text-rose-600 font-black text-4xl mb-1">{prioritySummary.high}</div>
              <div className="text-[10px] text-rose-800 font-black uppercase tracking-widest opacity-70">High</div>
            </div>
            <div className="text-center p-5 rounded-xl bg-gradient-to-br from-amber-50 to-yellow-50 border border-amber-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
              <div className="text-amber-500 font-black text-4xl mb-1">{prioritySummary.medium}</div>
              <div className="text-[10px] text-amber-800 font-black uppercase tracking-widest opacity-70">Medium</div>
            </div>
            <div className="text-center p-5 rounded-xl bg-gradient-to-br from-blue-50 to-sky-50 border border-blue-100 shadow-sm relative overflow-hidden group hover:-translate-y-1 transition-all">
              <div className="absolute top-0 right-0 w-16 h-16 bg-white/40 rounded-full blur-xl -mr-8 -mt-8 pointer-events-none"></div>
              <div className="text-blue-500 font-black text-4xl mb-1">{prioritySummary.low}</div>
              <div className="text-[10px] text-blue-800 font-black uppercase tracking-widest opacity-70">Low</div>
            </div>
          </div>
        </div>

        {/* Branch Performance */}
        <div className="bg-white/90 backdrop-blur-md p-6 rounded-2xl shadow-sm border border-slate-200/60 hover:shadow-md transition-shadow relative overflow-hidden min-w-0">
          <div className="absolute bottom-0 right-0 w-full opacity-[0.03] pointer-events-none -z-10">
             {/* Subtle city silhouette */}
             <svg viewBox="0 0 100 20" xmlns="http://www.w3.org/2000/svg"><path d="M0 20 L0 15 L5 15 L5 10 L10 10 L10 15 L15 15 L15 5 L20 5 L20 12 L25 12 L25 8 L30 8 L30 20 Z M40 20 L40 10 L45 8 L50 10 L50 20 Z" fill="#000"/></svg>
          </div>
          
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-5 flex items-center gap-2">
             <span className="w-1.5 h-5 bg-indigo-500 rounded-full"></span> Branch Performance
          </h3>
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
        </div>
      </div>
    </div>
  );
}
