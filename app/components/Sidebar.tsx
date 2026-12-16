"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { Briefcase, CheckSquare, Columns, FileSpreadsheet, X } from "lucide-react";

interface SidebarProps {
  role: string;
  isOpen?: boolean;
  desktopCollapsed?: boolean;
  onClose?: () => void;
}

export default function Sidebar({ role, isOpen = false, desktopCollapsed = false, onClose }: SidebarProps) {
  const pathname = usePathname();

  const getLinks = () => {
    switch (role) {
      case "ADMIN":
      case "SUB_ADMIN":
        return [
          { name: "Dashboard", href: "/dashboard", icon: "/images/sidebar-dashboard.png" },
          { name: "All Leads", href: "/dashboard/leads", icon: "/images/sidebar-all-leads.png" },
          { name: "Lost Leads", href: "/dashboard/leads/lost", icon: "/images/sidebar-lost-leads.png" },
          { name: "Pipeline", href: "/dashboard/pipeline", icon: Columns },
          { name: "Users", href: "/dashboard/users", icon: "/images/sidebar-users.png" },
          { name: "Branches", href: "/dashboard/branches", icon: "/images/sidebar-branches.png" },
          ...(role === "ADMIN" ? [{ name: "Rate Sheet", href: "/dashboard/rate-sheet", icon: FileSpreadsheet }] : []),
          { name: "Reports", href: "/dashboard/reports", icon: "/images/sidebar-reports.png" },
          { name: "Settings", href: "/dashboard/settings", icon: "/images/sidebar-settings.png" },
        ];
      case "MANAGER":
        return [
          { name: "Dashboard", href: "/dashboard", icon: "/images/sidebar-dashboard.png" },
          { name: "All Leads", href: "/dashboard/leads", icon: "/images/sidebar-all-leads.png" },
          { name: "Pipeline", href: "/dashboard/pipeline", icon: Columns },
          { name: "Users", href: "/dashboard/users", icon: "/images/sidebar-users.png" },
          { name: "Branches", href: "/dashboard/branches", icon: "/images/sidebar-branches.png" },
          { name: "Reports", href: "/dashboard/reports", icon: "/images/sidebar-reports.png" },
        ];
      case "TEAM_LEADER":
      case "LEADS_ALLOCATOR":
        return [
          { name: "Dashboard", href: "/dashboard", icon: "/images/sidebar-dashboard.png" },
          { name: "My Team Leads", href: "/dashboard/leads", icon: "/images/sidebar-all-leads.png" },
          { name: "My Leads", href: "/dashboard/leads/my-leads", icon: Briefcase },
          { name: "Converted", href: "/dashboard/converted", icon: CheckSquare },
          { name: "Employees", href: "/dashboard/users", icon: "/images/sidebar-users.png" },
          { name: "Pipeline", href: "/dashboard/pipeline", icon: Columns },
          { name: "Reports", href: "/dashboard/reports", icon: "/images/sidebar-reports.png" },
        ];
      case "EMPLOYEE":
      case "FREELANCE":
        return [
          { name: "Dashboard", href: "/dashboard", icon: "/images/sidebar-dashboard.png" },
          { name: "My Leads", href: "/dashboard/leads/my-leads", icon: Briefcase },
          { name: "Converted", href: "/dashboard/converted", icon: CheckSquare },
          { name: "Lost", href: "/dashboard/lost", icon: "/images/sidebar-lost-leads.png" },
          { name: "Reports", href: "/dashboard/reports", icon: "/images/sidebar-reports.png" },
        ];
      default:
        return [];
    }
  };

  const links = getLinks();

  return (
    <aside id="dashboard-sidebar" className={`w-[var(--dashboard-sidebar-width)] bg-[#23528e] text-white min-h-screen flex flex-col fixed left-0 top-0 overflow-hidden shadow-xl z-40 transition-transform duration-300 ${isOpen ? "visible translate-x-0" : "invisible -translate-x-full"} ${desktopCollapsed ? "md:visible md:translate-x-0 md:w-14" : "md:visible md:translate-x-0"}`}>
      <div className={`relative shrink-0 pb-4 ${desktopCollapsed ? "md:hidden" : ""}`}>
        {onClose && (
          <button 
            suppressHydrationWarning
            onClick={onClose}
            aria-label="Close navigation menu"
            className="absolute top-1 right-1 z-10 rounded bg-[#23528e] p-1 text-white hover:bg-blue-800 md:hidden"
          >
            <X size={20} />
          </button>
        )}
        <div className="flex flex-col items-center text-center">
          <Image 
            src="/images/aspire-holidays-logo.png" 
            alt="Aspire Holidays" 
            width={860} 
            height={290} 
            className="h-[var(--dashboard-header-height)] w-full bg-white object-contain"
            priority
            unoptimized
          />
          <p className="text-[#D9AE32] text-[10px] font-bold uppercase tracking-[0.2em] mt-2">Lead Management</p>
        </div>
      </div>
      
      <nav className="shrink-0 max-h-[50vh] mt-2 overflow-y-auto scrollbar-thin scrollbar-thumb-white/10 scrollbar-track-transparent relative z-20">
        <ul className={`space-y-1 px-3 ${desktopCollapsed ? "md:px-1.5" : ""}`}>
          {links.map((link) => {
            const Icon = link.icon;
            const isActive = pathname === link.href;
            const iconClassName = `size-5 shrink-0 transition-transform duration-300 ${isActive ? "scale-110" : "group-hover:scale-110 group-hover:text-white"}`;
            
            return (
              <li key={link.name}>
                <Link 
                  href={link.href}
                  onNavigate={() => window.scrollTo({ top: 0, behavior: "instant" })}
                  aria-label={link.name}
                  title={desktopCollapsed ? link.name : undefined}
                  onClick={() => {
                    if (typeof window !== "undefined") {
                      sessionStorage.removeItem("returnToLeadId");
                      sessionStorage.removeItem("returnToLeadNumber");
                      sessionStorage.removeItem("returnTimestamp");
                      if (window.innerWidth < 768 && onClose) onClose();
                    }
                  }}
                  className={`flex items-center px-3 py-3 rounded-xl transition-all duration-300 relative group overflow-hidden ${desktopCollapsed ? "md:justify-center md:px-1" : ""} ${
                    isActive ? "bg-[#173d70] text-[#ffe08a] font-semibold shadow-md" : "font-medium text-white hover:text-white hover:bg-white/5"
                  }`}
                >
                  {/* Background for active state */}
                  {isActive && (
                    <div className="absolute inset-0 bg-gradient-to-r from-[#D9AE32]/10 to-transparent border-l-4 border-[#D9AE32]"></div>
                  )}
                  <div className="relative z-10 flex items-center gap-2.5">
                    {typeof Icon === "string" ? (
                      <Image src={Icon} alt="" width={20} height={20} unoptimized className={`${iconClassName} object-contain`} />
                    ) : (
                      <Icon aria-hidden="true" className={iconClassName} />
                    )}
                    <span className={`text-sm leading-5 ${desktopCollapsed ? "md:hidden" : ""}`}>{link.name}</span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
      
      {/* Dedicated artwork container in the remaining gap */}
      <div className={`flex-1 relative flex flex-col justify-center items-center pointer-events-none overflow-hidden mx-4 my-2 ${desktopCollapsed ? "md:hidden" : ""}`}>
        {/* Using the attached compass/mountain image. 
            Using invert and mix-blend-screen to remove the solid background and leave only the white silhouette. */}
        <img 
          src="/images/compass-artwork.png" 
          alt="" 
          className="w-full h-full object-contain invert mix-blend-screen opacity-90 scale-110"
        />
      </div>

    </aside>
  );
}

