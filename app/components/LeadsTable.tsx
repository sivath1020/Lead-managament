"use client";

import { PhoneIcon, LocationIcon } from "@/app/components/ContactIcons";
import React, { useState, useEffect, useRef, useMemo, useDeferredValue } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Plus, Info, X, Search, ChevronLeft, ChevronRight, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { LeadSortColumn, LeadSortOrder, sortLeadsList } from "@/app/lib/leadSortUtils";
import { getLeadStatusBadgeClass, getLeadStatusLabel } from "@/app/lib/leadStatus";
import { formatDateDDMMYYYY } from "@/app/lib/dateFormat";

function LeadActions({ id, onNavigate }: { id: string; onNavigate: () => void }) {
  const detailsHref = `/dashboard/leads/${id}`;

  return (
    <>
      <Link
        href={`${detailsHref}/edit`}
        onClick={onNavigate}
        aria-label="Edit lead"
        title="Edit lead"
        className="inline-flex min-h-7 shrink-0 items-center justify-center gap-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2 text-[11px] font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#203a82]"
      >
        <Image src="/images/lead-edit.png" alt="" width={13} height={13} unoptimized />
        Edit
      </Link>
      <Link
        href={detailsHref}
        onClick={onNavigate}
        className="inline-flex min-h-7 items-center justify-center whitespace-nowrap rounded-md bg-[#203a82] px-2 text-[11px] font-semibold text-white transition-colors hover:bg-[#172c65] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#203a82]"
      >
        View Details
      </Link>
    </>
  );
}

export interface LeadsTableProps {
  leads: any[];
  unreadLeadIds?: string[];
  returnRoute?: string;
  emptyTitle?: string;
  emptySubtitle?: string;
  showCreateButton?: boolean;
  createButtonHref?: string;
  // Bulk selection props for Team Leader
  selectable?: boolean;
  highlightUnassignedEmployee?: boolean;
  selectedLeads?: string[];
  onToggleSelect?: (id: string) => void;
  onSelectAll?: (e: React.ChangeEvent<HTMLInputElement>) => void;
  isAllSelected?: boolean;
  // Customer Search Props
  searchQuery?: string;
  onSearchChange?: (query: string) => void;
  showSearch?: boolean;
  responsiveToContainer?: boolean;
  scrollVisibleRows?: number;
  searchPlaceholder?: string;
  // Pagination Props
  currentPage?: number;
  totalPages?: number;
  totalLeads?: number;
  pageSize?: number;
  onPageChange?: (page: number) => void;
  isLoading?: boolean;
  // Sorting Props
  sortBy?: "dueDate" | "followupDate" | null;
  sortOrder?: "asc" | "desc";
  onSortChange?: (column: "dueDate" | "followupDate") => void;
}

export function getPageNumbers(currentPage: number, totalPages: number): (number | string)[] {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }

  if (currentPage <= 4) {
    return [1, 2, 3, 4, 5, "...", totalPages];
  }

  if (currentPage >= totalPages - 3) {
    return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
  }

  return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
}

// Module-level shared formatters to avoid expensive re-initialization on every row render
const leadDateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "2-digit",
});

const kolkataTimeFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Kolkata",
  hour: "2-digit",
  minute: "2-digit",
  hour12: true,
});

export function formatLeadDate(dateStr: string | Date | null | undefined): string {
  return formatDateDDMMYYYY(dateStr);
}

function formatLeadCreatedTime(value: string | Date | null | undefined): string {
  if (!value || (typeof value === "string" && !/[T ]\d{2}:\d{2}/.test(value))) return "—";

  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? "—" : kolkataTimeFormatter.format(date);
}

export function getAssignmentTime(lead: any): string {
  if (!lead) return "—";

  const currentEmpId = lead.employee_id;
  const currentEmpName = lead.employee?.name ? String(lead.employee.name).trim() : null;
  const currentTLId = lead.team_leader_id;
  const currentTLName = lead.team_leader?.name ? String(lead.team_leader.name).trim() : null;

  const hasEmployee = Boolean(currentEmpId || currentEmpName);
  const hasTeamLeader = Boolean(currentTLId || currentTLName);

  // If neither employee nor team leader is assigned, lead is unassigned
  if (!hasEmployee && !hasTeamLeader) {
    return "—";
  }

  const assignmentTimestamps: number[] = [];

  if (hasEmployee) {
    // 1. Employee assignment activities for the CURRENT assignee
    if (Array.isArray(lead.activities)) {
      lead.activities.forEach((a: any) => {
        if (!a || !a.created_at) return;
        if (a.action === "EMPLOYEE_ASSIGNED" || a.action === "EMPLOYEE_REASSIGNED") {
          // If employee name is known, ensure this activity belongs to the current employee
          if (currentEmpName && a.new_value) {
            if (String(a.new_value).trim().toLowerCase() === currentEmpName.toLowerCase()) {
              const t = new Date(a.created_at).getTime();
              if (!isNaN(t)) assignmentTimestamps.push(t);
            }
          } else if (!currentEmpName) {
            const t = new Date(a.created_at).getTime();
            if (!isNaN(t)) assignmentTimestamps.push(t);
          }
        }
      });
    }

    // 2. LEAD_ASSIGNED notifications for the CURRENT assignee
    if (Array.isArray(lead.notifications)) {
      lead.notifications.forEach((n: any) => {
        if (!n || !n.created_at) return;
        const isAssignEvent = !n.event_type || n.event_type === "LEAD_ASSIGNED";
        if (isAssignEvent) {
          // Verify notification belongs to the current employee ID
          const matchesCurrentEmp = currentEmpId
            ? (n.employee_id === currentEmpId || n.user_id === currentEmpId)
            : true;
          if (matchesCurrentEmp) {
            const t = new Date(n.created_at).getTime();
            if (!isNaN(t)) assignmentTimestamps.push(t);
          }
        }
      });
    }
  } else if (hasTeamLeader) {
    // 3. If employee is not assigned, but Team Leader is assigned
    if (Array.isArray(lead.activities)) {
      lead.activities.forEach((a: any) => {
        if (!a || !a.created_at) return;
        if (a.action === "TEAM_LEADER_ASSIGNED" || a.action === "TEAM_LEADER_CHANGED") {
          if (currentTLName && a.new_value) {
            if (String(a.new_value).trim().toLowerCase() === currentTLName.toLowerCase()) {
              const t = new Date(a.created_at).getTime();
              if (!isNaN(t)) assignmentTimestamps.push(t);
            }
          } else if (!currentTLName) {
            const t = new Date(a.created_at).getTime();
            if (!isNaN(t)) assignmentTimestamps.push(t);
          }
        }
      });
    }
  }

  // If no reliable assignment activity or notification timestamp exists, display "—"
  if (assignmentTimestamps.length === 0) {
    return "—";
  }

  // Use the most recent valid assignment timestamp for the current assignee
  const latestTime = Math.max(...assignmentTimestamps);
  const date = new Date(latestTime);
  if (isNaN(date.getTime())) return "—";

  return kolkataTimeFormatter.format(date);
}

export function getLastActivityTime(lead: any): string {
  if (!lead) return "Not updated";
  const timestamps: number[] = [];

  if (Array.isArray(lead.remarks)) {
    lead.remarks.forEach((r: any) => {
      if (r && r.created_at) {
        const t = new Date(r.created_at).getTime();
        if (!isNaN(t)) timestamps.push(t);
      }
    });
  }

  if (Array.isArray(lead.activities)) {
    lead.activities.forEach((a: any) => {
      if (
        a &&
        ["STATUS_CHANGED", "REMARK_ADDED", "FOLLOWUP_UPDATED"].includes(a.action) &&
        a.created_at
      ) {
        const t = new Date(a.created_at).getTime();
        if (!isNaN(t)) timestamps.push(t);
      }
    });
  }

  if (timestamps.length === 0) return "Not updated";

  const maxTime = Math.max(...timestamps);
  const now = Date.now();
  const diffMs = now - maxTime;

  if (diffMs < 60000) return "Just now";

  const diffMins = Math.floor(diffMs / 60000);
  if (diffMins < 60) return `${diffMins} minute${diffMins !== 1 ? "s" : ""} ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hour${diffHours !== 1 ? "s" : ""} ago`;

  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays} day${diffDays !== 1 ? "s" : ""} ago`;
}

export function getDueDateDisplay(lead: any): React.ReactNode {
  if (!lead || !lead.created_at) {
    return <span className="text-slate-500 font-bold tracking-wide text-xs">—</span>;
  }

  const getDaysDiff = (start: string, end: string | Date) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);
    return Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
  };

  const isConverted = lead.status === "CONVERTED" || lead.status === "Converted";
  const isLost = lead.status === "LOST" || lead.status === "Lost";

  if (isConverted) {
    let convertDate = lead.updated_at;
    if (lead.activities && Array.isArray(lead.activities)) {
      const convertedActivity = lead.activities.find(
        (a: any) =>
          a.action === "STATUS_CHANGED" &&
          (a.new_value === "CONVERTED" || a.new_value === "Converted")
      );
      if (convertedActivity) {
        convertDate = convertedActivity.created_at;
      }
    }
    const days = getDaysDiff(lead.created_at, convertDate);
    return (
      <span className="whitespace-nowrap text-xs font-bold tracking-wide text-emerald-600">
        Converted
        <span className="block">in {days} Day{days !== 1 ? "s" : ""}</span>
      </span>
    );
  } else if (isLost) {
    let lostDate = lead.updated_at;
    if (lead.activities && Array.isArray(lead.activities)) {
      const lostActivity = lead.activities.find(
        (a: any) =>
          a.action === "STATUS_CHANGED" && (a.new_value === "LOST" || a.new_value === "Lost")
      );
      if (lostActivity) {
        lostDate = lostActivity.created_at;
      }
    }
    const days = getDaysDiff(lead.created_at, lostDate);
    return (
      <span className="text-slate-500 font-bold tracking-wide text-xs">
        {days} Day{days !== 1 ? "s" : ""}
      </span>
    );
  } else {
    const days = getDaysDiff(lead.created_at, new Date());
    return (
      <span className="text-slate-500 font-bold tracking-wide text-xs">
        {days} Day{days !== 1 ? "s" : ""}
      </span>
    );
  }
}

export function getStatusBadgeClass(status: string | null | undefined): string {
  return getLeadStatusBadgeClass(status);
}

export function formatStatus(status: string | null | undefined): string {
  return getLeadStatusLabel(status);
}

export default function LeadsTable({
  leads,
  unreadLeadIds = [],
  returnRoute,
  emptyTitle = "No leads found.",
  emptySubtitle,
  showCreateButton = false,
  createButtonHref = "/dashboard/leads/new",
  selectable = false,
  highlightUnassignedEmployee = false,
  selectedLeads = [],
  onToggleSelect,
  onSelectAll,
  isAllSelected = false,
  searchQuery: externalSearchQuery,
  onSearchChange,
  showSearch = true,
  responsiveToContainer = false,
  scrollVisibleRows,
  searchPlaceholder = "Search customer name...",
  currentPage: externalPage,
  totalPages: externalTotalPages,
  totalLeads: externalTotalLeads,
  pageSize = 30,
  onPageChange,
  isLoading = false,
  sortBy,
  sortOrder = "asc",
  onSortChange,
}: LeadsTableProps) {
  const router = useRouter();
  const [internalSearch, setInternalSearch] = useState("");
  const currentSearch = externalSearchQuery !== undefined ? externalSearchQuery : internalSearch;

  const handleSearchChange = (val: string) => {
    if (externalSearchQuery === undefined) {
      setInternalSearch(val);
    }
    onSearchChange?.(val);
  };

  const deferredSearch = useDeferredValue(currentSearch);
  const trimmedQuery = deferredSearch.trim().toLowerCase();

  const filteredLeads = useMemo(() => {
    // If search is handled externally (server-side pagination or custom parent search),
    // leads are already filtered across the entire database.
    if (onSearchChange !== undefined) {
      return leads;
    }
    if (!trimmedQuery) return leads;
    return leads.filter((lead) => {
      const name = (lead.customer_name || lead.clientName || "").trimStart();
      return name.toLowerCase().startsWith(trimmedQuery);
    });
  }, [leads, trimmedQuery, onSearchChange]);

  const [internalSortBy, setInternalSortBy] = useState<LeadSortColumn | null>(null);
  const [internalSortOrder, setInternalSortOrder] = useState<LeadSortOrder>("asc");

  const activeSortBy = onSortChange !== undefined ? (sortBy ?? null) : internalSortBy;
  const activeSortOrder = onSortChange !== undefined ? sortOrder : internalSortOrder;

  const isServerPaginated = onPageChange !== undefined;
  const [internalPage, setInternalPage] = useState(1);

  const handleSortClick = (column: LeadSortColumn) => {
    if (onSortChange !== undefined) {
      onSortChange(column);
      return;
    }
    let newOrder: LeadSortOrder = "asc";
    if (internalSortBy === column) {
      newOrder = internalSortOrder === "asc" ? "desc" : "asc";
    } else {
      newOrder = column === "followupDate" ? "desc" : "asc";
    }
    setInternalSortBy(column);
    setInternalSortOrder(newOrder);
    if (!isServerPaginated) {
      setInternalPage(1);
    }
  };

  const sortedLeads = useMemo(() => {
    // If sorting is handled externally (server-side pagination), leads are already sorted across the entire database.
    if (onSortChange !== undefined || !activeSortBy) {
      return filteredLeads;
    }
    return sortLeadsList(filteredLeads, activeSortBy, activeSortOrder);
  }, [filteredLeads, onSortChange, activeSortBy, activeSortOrder]);

  const unreadSet = useMemo(() => new Set(unreadLeadIds), [unreadLeadIds]);
  const selectedSet = useMemo(() => new Set(selectedLeads), [selectedLeads]);

  const processedLeads = useMemo(() => {
    return sortedLeads.map((lead) => ({
      lead,
      isUnread: unreadSet.has(lead.id),
      isSelected: selectedSet.has(lead.id),
      createdTimeFormatted: formatLeadCreatedTime(lead.created_at),
      lastActivityTime: getLastActivityTime(lead),
      dueDateDisplay: getDueDateDisplay(lead),
      statusBadgeClass: getStatusBadgeClass(lead.status),
      statusFormatted: formatStatus(lead.status),
      createdDateFormatted: formatLeadDate(lead.created_at),
    }));
  }, [sortedLeads, unreadSet, selectedSet]);

  const totalCount = isServerPaginated
    ? (externalTotalLeads !== undefined ? externalTotalLeads : leads.length)
    : processedLeads.length;

  const totalPagesCount = isServerPaginated
    ? (externalTotalPages || 1)
    : Math.max(1, Math.ceil(processedLeads.length / pageSize));

  const activePage = isServerPaginated
    ? (externalPage || 1)
    : Math.min(internalPage, totalPagesCount);

  const handlePageClick = (p: number) => {
    if (p < 1 || p > totalPagesCount || p === activePage) return;
    if (isServerPaginated) {
      onPageChange?.(p);
    } else {
      setInternalPage(p);
    }
  };

  // Reset internal page if search changes in client mode
  useEffect(() => {
    if (!isServerPaginated) {
      setInternalPage(1);
    }
  }, [trimmedQuery, isServerPaginated]);

  // If returnToLeadId is stored and client pagination is active, automatically open the page containing the lead
  useEffect(() => {
    if (isServerPaginated || processedLeads.length === 0 || typeof window === "undefined") return;
    const returnToId = sessionStorage.getItem("returnToLeadId");
    if (!returnToId) return;
    const leadIdx = processedLeads.findIndex((item) => item.lead.id === returnToId);
    if (leadIdx !== -1) {
      const targetPage = Math.floor(leadIdx / pageSize) + 1;
      if (targetPage !== internalPage) {
        setInternalPage(targetPage);
      }
    }
  }, [isServerPaginated, processedLeads, pageSize, internalPage]);

  const displayedSlice = useMemo(() => {
    if (isServerPaginated) {
      return processedLeads;
    }
    const start = (activePage - 1) * pageSize;
    return processedLeads.slice(start, start + pageSize);
  }, [isServerPaginated, processedLeads, activePage, pageSize]);

  const scrollRegionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const region = scrollRegionRef.current;
    if (!region || !scrollVisibleRows) return;

    const updateHeight = () => {
      const rows = Array.from(region.querySelectorAll<HTMLElement>("[data-lead-id]"))
        .filter(row => row.getClientRects().length > 0);
      const lastVisibleRow = rows[scrollVisibleRows - 1];
      region.style.maxHeight = rows.length > scrollVisibleRows && lastVisibleRow
        ? `${Math.ceil(lastVisibleRow.getBoundingClientRect().bottom - region.getBoundingClientRect().top + region.scrollTop)}px`
        : "";
    };

    const observer = new ResizeObserver(updateHeight);
    observer.observe(region);
    for (const view of region.children) observer.observe(view);
    updateHeight();
    return () => observer.disconnect();
  }, [displayedSlice, scrollVisibleRows]);

  const startItem = totalCount === 0 ? 0 : (activePage - 1) * pageSize + 1;
  const endItem = Math.min(activePage * pageSize, totalCount);
  const pageNumbers = useMemo(() => getPageNumbers(activePage, totalPagesCount), [activePage, totalPagesCount]);

  const [highlightedLeadId, setHighlightedLeadId] = useState<string | null>(null);
  const [filterNotification, setFilterNotification] = useState<string | null>(null);
  const hasRestoredRef = useRef(false);

  // Helper to accurately locate the visible DOM element across desktop table & mobile cards
  const findVisibleLeadElement = (leadId: string): HTMLElement | null => {
    if (typeof document === "undefined") return null;

    const desktopEl = document.getElementById(`lead-row-${leadId}`);
    const mobileEl = document.getElementById(`lead-card-${leadId}`);

    if (typeof window !== "undefined" && window.innerWidth >= 768 && desktopEl) {
      return desktopEl;
    }
    if (typeof window !== "undefined" && window.innerWidth < 768 && mobileEl) {
      return mobileEl;
    }

    if (desktopEl && (desktopEl.offsetParent !== null || window.getComputedStyle(desktopEl).display !== "none")) {
      return desktopEl;
    }
    if (mobileEl && (mobileEl.offsetParent !== null || window.getComputedStyle(mobileEl).display !== "none")) {
      return mobileEl;
    }

    const candidates = document.querySelectorAll(`[data-lead-id="${leadId}"]`);
    for (const c of candidates) {
      const el = c as HTMLElement;
      if (el.offsetParent !== null || window.getComputedStyle(el).display !== "none") {
        return el;
      }
    }

    return desktopEl || mobileEl || null;
  };

  const handleSaveScroll = (leadId: string, leadNumber?: string) => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("returnToLeadId", leadId);
      if (leadNumber) {
        sessionStorage.setItem("returnToLeadNumber", leadNumber);
      }
      sessionStorage.setItem("returnTimestamp", Date.now().toString());

      // Preserve both pathname and search parameters so filters, sorting, and pagination remain intact
      let targetUrl = window.location.pathname + window.location.search;
      if (returnRoute) {
        if (returnRoute.includes("?")) {
          targetUrl = returnRoute;
        } else if (window.location.search) {
          targetUrl = `${returnRoute}${window.location.search}`;
        } else {
          targetUrl = returnRoute;
        }
      }
      sessionStorage.setItem("returnRoute", targetUrl);
    }
  };

  const openLeadFromRow = (event: React.MouseEvent<HTMLElement>, leadId: string, leadNumber?: string) => {
    if (event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (event.target instanceof Element && event.target.closest("a, button, input, label, select, textarea")) return;
    const selection = window.getSelection();
    if (selection && !selection.isCollapsed && event.currentTarget.contains(selection.anchorNode)) return;

    handleSaveScroll(leadId, leadNumber);
    router.push(`/dashboard/leads/${leadId}`);
  };

  useEffect(() => {
    if (typeof window === "undefined" || leads.length === 0 || hasRestoredRef.current) return;

    const returnToId = sessionStorage.getItem("returnToLeadId");
    if (!returnToId) return;

    // Discard stale return requests older than 5 minutes
    const timestampStr = sessionStorage.getItem("returnTimestamp");
    if (timestampStr) {
      const timestamp = parseInt(timestampStr, 10);
      if (!isNaN(timestamp) && Date.now() - timestamp > 300000) {
        sessionStorage.removeItem("returnToLeadId");
        sessionStorage.removeItem("returnToLeadNumber");
        sessionStorage.removeItem("returnTimestamp");
        return;
      }
    }

    const foundLead = leads.find((l) => l.id === returnToId);
    if (foundLead) {
      hasRestoredRef.current = true;
      // Consume sessionStorage immediately to avoid repeated scrolls or loops
      sessionStorage.removeItem("returnToLeadId");
      sessionStorage.removeItem("returnToLeadNumber");
      sessionStorage.removeItem("returnTimestamp");
      setHighlightedLeadId(returnToId);

      // Async-aware retry to ensure DOM elements are fully mounted and layout has painted
      const attemptScroll = (retry = 0) => {
        const el = findVisibleLeadElement(returnToId);
        if (el) {
          // Centered vertical scroll into view
          el.scrollIntoView({ behavior: "smooth", block: "center" });

          // Verification check after smooth scroll animation (350ms) to ensure
          // Next.js router or browser popstate scroll reset didn't cancel the positioning
          if (retry === 0) {
            setTimeout(() => {
              const currentEl = findVisibleLeadElement(returnToId);
              if (currentEl) {
                const rect = currentEl.getBoundingClientRect();
                const isInCenterZone = rect.top >= 60 && rect.bottom <= window.innerHeight + 60;
                if (!isInCenterZone) {
                  currentEl.scrollIntoView({ behavior: "auto", block: "center" });
                }
              }
            }, 350);
          }
        } else if (retry < 10) {
          setTimeout(() => attemptScroll(retry + 1), 60 + retry * 25);
        }
      };

      // Slight initial timeout to allow layout to settle after React DOM paint
      const scrollTimer = setTimeout(() => {
        requestAnimationFrame(() => attemptScroll(0));
      }, 50);

      // Clear highlight subtly after 2.5 seconds
      const timer = setTimeout(() => {
        setHighlightedLeadId(null);
      }, 2500);

      return () => {
        clearTimeout(scrollTimer);
        clearTimeout(timer);
      };
    } else {
      // Lead no longer matches active filters (e.g. status changed from "New" to "Contacted")
      hasRestoredRef.current = true;
      const leadNum = sessionStorage.getItem("returnToLeadNumber") || "Lead";
      sessionStorage.removeItem("returnToLeadId");
      sessionStorage.removeItem("returnToLeadNumber");
      sessionStorage.removeItem("returnTimestamp");
      setFilterNotification(`${leadNum} was updated and is not visible under current filters.`);
      const timer = setTimeout(() => {
        setFilterNotification(null);
      }, 7000);
      return () => clearTimeout(timer);
    }
  }, [leads]);

  return (
    <>
      {/* Filter Mismatch Explanation Banner */}
      {filterNotification && (
        <div className="mb-4 flex items-center justify-between p-3.5 bg-amber-50/90 border border-amber-200/80 text-amber-900 rounded-xl text-xs font-medium shadow-sm transition-all animate-in fade-in duration-200">
          <div className="flex items-center gap-2.5">
            <div className="w-5 h-5 rounded-full bg-amber-100 flex items-center justify-center shrink-0 text-amber-700">
              <Info size={13} />
            </div>
            <span>{filterNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setFilterNotification(null)}
            className="text-amber-500 hover:text-amber-800 p-1 rounded-md hover:bg-amber-100/50 transition ml-2"
            title="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Customer Name Search Bar */}
      {showSearch && (
        <div className="mb-4">
          <div className="relative w-full sm:w-80 md:w-96">
            <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              <Search size={16} />
            </div>
            <input
              id="customer-name-search"
              type="text"
              autoComplete="off"
              spellCheck={false}
              placeholder={searchPlaceholder}
              value={currentSearch}
              onChange={(e) => handleSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape") handleSearchChange("");
              }}
              className="w-full pl-10 pr-9 py-2 bg-sky-50 hover:bg-sky-100/60 focus:bg-white border border-sky-200 rounded-xl text-sm font-medium text-slate-700 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all shadow-sm"
            />
            {currentSearch && (
              <button
                type="button"
                id="clear-customer-search"
                onClick={() => handleSearchChange("")}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 focus:outline-none transition cursor-pointer"
                title="Clear search"
                aria-label="Clear customer search"
              >
                <X size={15} />
              </button>
            )}
          </div>
        </div>
      )}

      <div
        ref={scrollRegionRef}
        role={scrollVisibleRows ? "region" : undefined}
        aria-label={scrollVisibleRows ? "Assigned lead results" : undefined}
        tabIndex={scrollVisibleRows && displayedSlice.length > scrollVisibleRows ? 0 : undefined}
        className={scrollVisibleRows ? "overflow-y-auto overscroll-contain focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-700" : undefined}
      >
        {/* Mobile Cards View */}
        <div className={`flex flex-col gap-4 ${responsiveToContainer ? "@min-[57rem]:hidden" : "md:hidden"}`}>
          {displayedSlice.length === 0 ? (
            <div className="border border-sky-100 bg-sky-50/70 rounded-2xl p-8 text-center text-slate-500 font-medium">
              {trimmedQuery ? (
                <div className="flex flex-col items-center justify-center py-2">
                  <div className="w-12 h-12 rounded-full bg-slate-200/60 flex items-center justify-center text-slate-400 mb-3">
                    <Search size={22} />
                  </div>
                  <p className="text-[15px] font-semibold text-[#081F3A] mb-1">
                    No matching customers found.
                  </p>
                  <p className="text-xs text-slate-400 mb-4 max-w-sm">
                    No customer names start with &ldquo;{currentSearch.trim()}&rdquo;. Check the spelling or clear your search query.
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSearchChange("")}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition"
                  >
                    <X size={13} /> Clear search
                  </button>
                </div>
              ) : (
                <>
                  <p className="text-[15px] font-semibold text-[#081F3A] mb-1">{emptyTitle}</p>
                  {emptySubtitle && <p className="text-xs text-slate-400 mb-4">{emptySubtitle}</p>}
                  {showCreateButton && (
                    <Link href={createButtonHref}>
                      <button className="crm-add-button crm-lead-create hover:bg-blue-700 shadow-sm">
                        <Plus size={18} /> New Lead
                      </button>
                    </Link>
                  )}
                </>
              )}
            </div>
          ) : (
            displayedSlice.map(
              ({
                lead,
                isUnread,
                isSelected,
                createdTimeFormatted,
                lastActivityTime,
                dueDateDisplay,
                statusBadgeClass,
                statusFormatted,
                createdDateFormatted,
              }) => {
                const isHighlighted = highlightedLeadId === lead.id;
                return (
                  <div
                    key={lead.id}
                    id={`lead-card-${lead.id}`}
                    data-lead-id={lead.id}
                    onClick={(event) => openLeadFromRow(event, lead.id, lead.lead_number)}
                    className={`cursor-pointer rounded-xl border p-4 flex flex-col gap-3 relative transition-all duration-700 ${isHighlighted
                        ? "bg-indigo-50 ring-2 ring-indigo-500 shadow-md border-indigo-400 font-semibold"
                        : isUnread
                          ? "border-indigo-200 bg-indigo-50/10"
                          : isSelected
                            ? "border-indigo-400 bg-indigo-50/20 ring-1 ring-indigo-300"
                            : "border-sky-200/80 bg-gradient-to-br from-sky-50 to-indigo-50/50"
                      }`}
                  >
                    {/* Header: Customer and Status */}
                    <div className="flex justify-between items-start gap-2">
                      <div className="flex items-center gap-2.5">
                        {selectable && (
                          <input
                            type="checkbox"
                            disabled={lead.employee_id !== null}
                            checked={isSelected}
                            onChange={() => onToggleSelect?.(lead.id)}
                            className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40 cursor-pointer w-4 h-4"
                          />
                        )}
                        <div className="font-bold text-[#081F3A] flex items-center gap-2 text-[16px]">
                          {lead.customer_name || lead.clientName || "Unnamed"}
                          {isUnread && (
                            <span
                              className="w-2.5 h-2.5 bg-indigo-500 rounded-full inline-block shadow-sm"
                              title="New unread activity"
                            ></span>
                          )}
                        </div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-md text-[10px] font-black tracking-wider uppercase border whitespace-nowrap shrink-0 ${statusBadgeClass}`}
                      >
                        {statusFormatted}
                      </span>
                    </div>

                    {/* Details Grid */}
                    <div className="grid grid-cols-2 gap-y-2 gap-x-4 text-xs mt-1 text-slate-600">
                      <div className="col-span-2 flex items-start gap-1.5">
                        <span className="font-semibold text-slate-400 uppercase text-[10px]">Date &amp; time:</span>
                        <span className="whitespace-nowrap font-medium text-slate-700">
                          {createdDateFormatted}
                          <span className="block font-medium tabular-nums text-slate-600" title="Creation time in IST">{createdTimeFormatted}</span>
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-400 uppercase text-[10px]">ID:</span>
                        <span className="font-semibold text-blue-600">{lead.lead_number}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-400 uppercase text-[10px]">Dest:</span>
                        {lead.destination && <LocationIcon size={12} />}
                        <span className="font-medium text-slate-700 truncate">{lead.destination || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2">
                        <span className="font-semibold text-slate-400 uppercase text-[10px]">Phone:</span>
                        {lead.phone && <PhoneIcon size={12} />}
                        <span className="whitespace-nowrap font-medium tabular-nums text-slate-700">{lead.phone || "—"}</span>
                      </div>
                      <div className="flex items-center gap-1.5 col-span-2">
                        <span className="font-semibold text-slate-400 uppercase text-[10px]">Assigned:</span>
                        <span className="font-medium text-slate-700">
                          {lead.team_leader?.name || "Unassigned"} / {lead.employee?.name || "Unassigned"}
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-400 uppercase text-[10px]">Due Date:</span>
                        <span className="font-medium">{dueDateDisplay}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <span className="font-semibold text-slate-400 uppercase text-[10px]">Follow-up:</span>
                        <span className="font-medium text-slate-700">{lastActivityTime}</span>
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="mt-2 flex items-center gap-2 border-t border-slate-100 pt-2">
                      <LeadActions id={lead.id} onNavigate={() => handleSaveScroll(lead.id, lead.lead_number)} />
                    </div>
                  </div>
                );
              }
            )
          )}
        </div>

        {/* Desktop Table View */}
        <div className={`hidden rounded-xl border border-indigo-200/70 shadow-sm ${responsiveToContainer ? "@min-[57rem]:block" : "md:block"}`}>
          <table className="w-full text-left text-sm [overflow-wrap:anywhere]">
            <thead className="[overflow-wrap:normal]">
              <tr className="border-b border-slate-100 text-slate-400">
                {selectable && (
                  <th className="w-10 pl-2 pb-3 text-left">
                    <input
                      type="checkbox"
                      title="Select all unassigned leads"
                      checked={isAllSelected}
                      onChange={onSelectAll}
                      className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer w-4 h-4"
                    />
                  </th>
                )}
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 pl-2">
                  Date &amp; time
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">
                  Lead ID
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">
                  Customer
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">
                  Destination
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">
                  Status
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">
                  Assigned
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">
                  <button
                    type="button"
                    onClick={() => handleSortClick("dueDate")}
                    className="inline-flex items-center gap-1.5 uppercase font-semibold text-[12px] md:text-[13px] tracking-[0.01em] text-slate-500 hover:text-slate-800 transition-colors group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                    title="Sort by Due Date"
                  >
                    <span>Due Date</span>
                    {activeSortBy === "dueDate" ? (
                      activeSortOrder === "asc" ? (
                        <ArrowUp size={13} className="text-blue-600 font-bold" />
                      ) : (
                        <ArrowDown size={13} className="text-blue-600 font-bold" />
                      )
                    ) : (
                      <ArrowUpDown size={13} className="text-slate-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                    )}
                  </button>
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3">
                  <button
                    type="button"
                    onClick={() => handleSortClick("followupDate")}
                    className="inline-flex items-center gap-1.5 uppercase font-semibold text-[12px] md:text-[13px] tracking-[0.01em] text-slate-500 hover:text-slate-800 transition-colors group cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2"
                    title="Sort by Follow-up Date"
                  >
                    <span>Follow-up Date</span>
                    {activeSortBy === "followupDate" ? (
                      activeSortOrder === "asc" ? (
                        <ArrowUp size={13} className="text-blue-600 font-bold" />
                      ) : (
                        <ArrowDown size={13} className="text-blue-600 font-bold" />
                      )
                    ) : (
                      <ArrowUpDown size={13} className="text-slate-400 opacity-60 group-hover:opacity-100 transition-opacity" />
                    )}
                  </button>
                </th>
                <th className="text-[12px] md:text-[13px] font-semibold tracking-[0.01em] uppercase leading-relaxed text-slate-500 pb-3 text-right pr-2">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {displayedSlice.length === 0 ? (
                <tr>
                  <td colSpan={selectable ? 10 : 9} className="py-12 text-center text-slate-500 font-medium">
                    {trimmedQuery ? (
                      <div className="flex flex-col items-center justify-center py-4">
                        <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center text-slate-400 mb-3">
                          <Search size={22} />
                        </div>
                        <p className="text-[15px] font-semibold text-[#081F3A] mb-1">
                          No matching customers found.
                        </p>
                        <p className="text-xs text-slate-400 mb-4 max-w-sm">
                          No customer names start with &ldquo;{currentSearch.trim()}&rdquo;. Check the spelling or clear your search query.
                        </p>
                        <button
                          type="button"
                          onClick={() => handleSearchChange("")}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 transition"
                        >
                          <X size={13} /> Clear search
                        </button>
                      </div>
                    ) : (
                      <>
                        <p className="text-[15px] font-semibold text-[#081F3A] mb-1">{emptyTitle}</p>
                        {emptySubtitle && <p className="text-xs text-slate-400 mb-4">{emptySubtitle}</p>}
                        {showCreateButton && (
                          <Link href={createButtonHref}>
                            <button className="crm-add-button crm-lead-create hover:bg-blue-700 shadow-sm">
                              <Plus size={18} /> New Lead
                            </button>
                          </Link>
                        )}
                      </>
                    )}
                  </td>
                </tr>
              ) : (
                displayedSlice.map(
                  ({
                    lead,
                    isUnread,
                    isSelected,
                    createdTimeFormatted,
                    lastActivityTime,
                    dueDateDisplay,
                    statusBadgeClass,
                    statusFormatted,
                    createdDateFormatted,
                  }) => {
                    const isHighlighted = highlightedLeadId === lead.id;
                    const isUnassignedEmployee = highlightUnassignedEmployee && !lead.employee_id;
                    return (
                      <tr
                        key={lead.id}
                        id={`lead-row-${lead.id}`}
                        data-lead-id={lead.id}
                        onClick={(event) => openLeadFromRow(event, lead.id, lead.lead_number)}
                        className={`cursor-pointer border-b border-indigo-100/70 last:border-0 transition-colors duration-200 ${isHighlighted
                            ? "bg-indigo-100/90 ring-2 ring-indigo-500 shadow-md font-semibold hover:bg-slate-50/50"
                            : isUnassignedEmployee
                              ? "bg-[#DBEAFE] hover:bg-[#BFDBFE]"
                              : isUnread
                                ? "bg-indigo-50/30 hover:bg-slate-50/50"
                                : isSelected
                                  ? "bg-indigo-50/40 hover:bg-slate-50/50"
                                  : "odd:bg-sky-50/70 even:bg-indigo-50/40 hover:bg-sky-100/80"
                          }`}
                      >
                        {selectable && (
                          <td className="py-3 pl-2">
                            <input
                              type="checkbox"
                              disabled={lead.employee_id !== null}
                              checked={isSelected}
                              onChange={() => onToggleSelect?.(lead.id)}
                              className="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:opacity-40 cursor-pointer w-4 h-4"
                            />
                          </td>
                        )}
                        <td className="whitespace-nowrap py-3 pl-2 text-xs font-medium tabular-nums text-slate-600">
                          {createdDateFormatted}
                          <span className="block font-medium tabular-nums text-slate-600" title="Creation time in IST">{createdTimeFormatted}</span>
                        </td>
                        <td className="py-3 text-slate-500 text-xs font-medium">
                          <Link
                            href={`/dashboard/leads/${lead.id}`}
                            onClick={() => handleSaveScroll(lead.id, lead.lead_number)}
                            className="whitespace-nowrap font-semibold text-blue-600 hover:text-blue-800 hover:underline"
                          >
                            {lead.lead_number}
                          </Link>
                        </td>
                        <td className="py-3 font-semibold text-[#081F3A]">
                          <div className="flex items-center gap-2">
                            <Link
                              href={`/dashboard/leads/${lead.id}`}
                              onClick={() => handleSaveScroll(lead.id, lead.lead_number)}
                              className="hover:text-blue-600 hover:underline transition"
                            >
                              {lead.customer_name || lead.clientName || "Unnamed"}
                            </Link>
                            {isUnread && (
                              <span
                                className="w-2 h-2 bg-indigo-500 rounded-full inline-block shadow-sm"
                                title="New unread activity"
                              ></span>
                            )}
                          </div>
                          <div className="mt-0.5 flex items-center gap-1 whitespace-nowrap text-[11px] font-medium tabular-nums text-slate-500">{lead.phone && <PhoneIcon size={12} />}{lead.phone || "—"}</div>
                        </td>
                        <td className="py-3 text-slate-600 font-medium">
                          {lead.destination ? (
                            <span className="flex items-start gap-1.5">
                              <LocationIcon size={12} />
                              <span>{lead.destination.charAt(0).toUpperCase() + lead.destination.slice(1)}</span>
                            </span>
                          ) : "—"}
                        </td>
                        <td className="py-3">
                          <span
                            className={`inline-flex items-center gap-1 whitespace-nowrap rounded-md border px-1.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClass}`}
                          >
                            <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-current opacity-45" />
                            {statusFormatted}
                          </span>
                        </td>
                        <td className="py-3 text-slate-500 text-xs font-medium">
                          {lead.team_leader?.name || "Unassigned"} / {lead.employee?.name || "Unassigned"}
                        </td>
                        <td className="py-3 text-sm">{dueDateDisplay}</td>
                        <td className="py-3 text-slate-500 text-xs font-medium">
                          {lastActivityTime}
                        </td>
                        <td className="py-3 text-right pr-2">
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            <LeadActions id={lead.id} onNavigate={() => handleSaveScroll(lead.id, lead.lead_number)} />
                          </div>
                        </td>
                      </tr>
                    );
                  }
                )
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Numbered Pagination System */}
      {totalCount > 0 && (
        <div className="mt-4 pt-4 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs sm:text-sm text-slate-600 select-none">
          {/* Summary Text: e.g. "Showing 1–30 of 1,700 leads" */}
          <div className="text-slate-500 font-medium order-2 sm:order-1 text-center sm:text-left">
            Showing{" "}
            <span className="font-bold text-[#081F3A]">
              {startItem.toLocaleString()}–{endItem.toLocaleString()}
            </span>{" "}
            of{" "}
            <span className="font-bold text-[#081F3A]">
              {totalCount.toLocaleString()}
            </span>{" "}
            leads
          </div>

          {/* Pagination Controls */}
          {totalPagesCount > 1 && (
            <div className="flex items-center gap-1 sm:gap-1.5 order-1 sm:order-2 flex-wrap justify-center">
              {/* Previous Button */}
              <button
                type="button"
                id="pagination-prev"
                onClick={() => handlePageClick(activePage - 1)}
                disabled={activePage <= 1 || isLoading}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white font-semibold transition text-xs shadow-xs"
                title="Go to previous page"
                aria-label="Previous page"
              >
                <ChevronLeft size={14} />
                <span className="hidden xs:inline">Previous</span>
              </button>

              {/* Page Numbers with Intelligent Ellipses */}
              {pageNumbers.map((p, idx) => {
                if (typeof p === "string") {
                  return (
                    <span
                      key={`ellipsis-${idx}`}
                      className="w-7 sm:w-8 h-7 sm:h-8 flex items-center justify-center text-slate-400 select-none text-xs sm:text-sm font-semibold"
                    >
                      ...
                    </span>
                  );
                }

                const isCurrent = p === activePage;
                return (
                  <button
                    key={p}
                    type="button"
                    onClick={() => handlePageClick(p)}
                    disabled={isLoading}
                    className={`w-7 sm:w-8 h-7 sm:h-8 flex items-center justify-center rounded-lg text-xs sm:text-sm font-bold transition ${isCurrent
                        ? "bg-[#081F3A] text-white shadow-sm ring-1 ring-[#081F3A]"
                        : "bg-white hover:bg-slate-50 text-slate-700 border border-slate-200"
                      }`}
                    aria-label={`Page ${p}`}
                    aria-current={isCurrent ? "page" : undefined}
                  >
                    {p}
                  </button>
                );
              })}

              {/* Next Button */}
              <button
                type="button"
                id="pagination-next"
                onClick={() => handlePageClick(activePage + 1)}
                disabled={activePage >= totalPagesCount || isLoading}
                className="inline-flex items-center gap-1 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-white font-semibold transition text-xs shadow-xs"
                title="Go to next page"
                aria-label="Next page"
              >
                <span className="hidden xs:inline">Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>
      )}
    </>
  );
}
