"use client";

import styles from "./DashboardLayoutClient.module.css";
import { useState } from "react";
import Sidebar from "@/app/components/Sidebar";
import NotificationBell from "@/app/components/NotificationBell";
import LogoutButton from "@/app/components/LogoutButton";
import NotificationPrompt from "@/app/components/NotificationPrompt";
import InAppNotificationListener from "@/app/components/InAppNotificationListener";
import { ChevronLeft, ChevronRight, Menu } from "lucide-react";

interface DashboardLayoutClientProps {
  children: React.ReactNode;
  role: string;
  name: string;
}

export default function DashboardLayoutClient({ children, role, name }: DashboardLayoutClientProps) {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const sidebarToggleLabel = desktopCollapsed ? "Expand sidebar" : "Collapse sidebar";

  return (
    <div className={`min-h-screen bg-[#F4F7F9] flex relative overflow-x-clip [--dashboard-sidebar-width:13rem] [--dashboard-header-height:3.5rem] sm:[--dashboard-header-height:4rem] ${desktopCollapsed ? "[--dashboard-sidebar-offset:3.5rem]" : "[--dashboard-sidebar-offset:var(--dashboard-sidebar-width)]"}`}>
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute top-0 right-0 w-[800px] h-[600px] bg-gradient-to-bl from-[#D9AE32]/5 to-transparent rounded-full blur-3xl -z-0 pointer-events-none transform translate-x-1/3 -translate-y-1/3"></div>
        <div className="absolute bottom-0 left-0 md:left-[var(--dashboard-sidebar-offset)] w-[1000px] h-[800px] bg-gradient-to-tr from-[#081F3A]/5 via-blue-500/5 to-transparent rounded-full blur-3xl -z-0 pointer-events-none transform -translate-x-1/4 translate-y-1/3"></div>
      </div>

      {/* Mobile Sidebar Overlay */}
      {isSidebarOpen && (
        <div 
          className="fixed inset-0 bg-[#081F3A]/40 backdrop-blur-sm z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <Sidebar 
        role={role} 
        isOpen={isSidebarOpen}
        desktopCollapsed={desktopCollapsed} 
        onClose={() => setIsSidebarOpen(false)} 
      />
      
      <button
        type="button"
        aria-controls="dashboard-sidebar"
        aria-expanded={!desktopCollapsed}
        aria-label={sidebarToggleLabel}
        title={sidebarToggleLabel}
        suppressHydrationWarning
        onClick={() => setDesktopCollapsed(collapsed => !collapsed)}
        className={`fixed top-1/2 left-[var(--dashboard-sidebar-offset)] z-50 hidden size-8 -translate-y-1/2 items-center justify-center border border-blue-200 bg-white text-[#23528e] shadow-sm transition-[left,translate,background-color] hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-blue-700 md:flex -translate-x-1/2 crm-round-control`}
      >
        {desktopCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
      </button>

      {/* Main Content Area */}
      <div className="flex-1 md:ml-[var(--dashboard-sidebar-offset)] flex flex-col min-h-screen relative z-10 min-w-0 max-w-full transition-all duration-300">
        {/* Header */}
        <header className="bg-white/90 md:bg-white/80 backdrop-blur-md border-b border-slate-200/60 h-[var(--dashboard-header-height)] flex items-center justify-between px-3 sm:px-5 lg:px-8 sticky top-0 z-20 shadow-sm gap-2">
          <div className="flex items-center gap-2 sm:gap-3 min-w-0">
            <button 
              onClick={() => setIsSidebarOpen(true)}
              className="p-2 -ml-1 sm:-ml-2 rounded-lg text-slate-600 hover:bg-slate-100 md:hidden shrink-0"
              suppressHydrationWarning aria-label="Open navigation menu"
            >
              <Menu size={22} />
            </button>
            <h2 className="crm-fluid-h2 font-[650] text-[#081F3A] tracking-tight truncate">
              {(role === "ADMIN" || role === "SUB_ADMIN") ? "Admin Dashboard" : 
               role === "MANAGER" ? "Manager Dashboard" :
               role === "TEAM_LEADER" ? "Team Leader Dashboard" : 
               "My Dashboard"}
            </h2>
          </div>
          
          <div className="flex items-center gap-3 md:gap-5">
            <div className="text-right hidden sm:block">
              <p className="text-sm font-bold text-[#081F3A] leading-tight">{name}</p>
              <p className="text-[10px] font-bold text-[#D9AE32] uppercase tracking-wider">{role === "TEAM_LEADER" ? "TEAM LEADER / TEAM ALLOCATOR" : role.replace("_", " ")}</p>
            </div>
            <div className="w-8 h-8 md:w-10 md:h-10 crm-round-control shadow-md bg-gradient-to-br from-[#081F3A] to-[#1a3a5f] text-[#D9AE32] flex items-center justify-center font-black text-sm md:text-lg border border-[#D9AE32]/20">
              {name.charAt(0).toUpperCase()}
            </div>
            <div>
              <LogoutButton />
            </div>
            <div className="hidden h-8 w-px bg-slate-200 sm:block" />
            <NotificationBell />
          </div>
        </header>

        {/* Page Content */}
        <main className={`flex-1 p-3 sm:p-5 lg:p-6 xl:p-8 w-full min-w-0 ${styles.content}`}>
          <InAppNotificationListener />
          {children}
          <NotificationPrompt />
        </main>
      </div>
    </div>
  );
}
