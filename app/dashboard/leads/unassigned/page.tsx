"use client";

import { PhoneIcon } from "@/app/components/ContactIcons";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { 
  Inbox, 
  Search, 
  Eye, 
  UserCheck, 
  X, 
  Mail, 
  Calendar, 
  Clock, 
  CheckCircle2, 
  AlertCircle, 
  ExternalLink, 
  Sparkles, 
  Copy, 
  Check, 
  RefreshCw,
  MapPin,
  HelpCircle
} from "lucide-react";
import { useToast } from "@/app/components/ToastProvider";
import { formatDateTimeDDMMYYYY } from "@/app/lib/dateFormat";

interface MetaFormField {
  name: string;
  label: string;
  value: any;
}

interface UnassignedLead {
  id: string;
  meta_lead_id: string;
  form_id: string;
  customer_name: string;
  phone_number: string;
  email: string | null;
  destination: string | null;
  status: "NEW" | "VIEWED" | "ASSIGNED";
  raw_form_data: MetaFormField[];
  received_at: string;
  created_at: string;
  campaign_label: "Malaysia" | "Vietnam" | "Honeymoon" | "Unmapped Form";
  is_mapped: boolean;
  last_three_digits: string;
}

export default function UnassignedLeadsPage() {
  const router = useRouter();
  const { success, warning, error: toastError } = useToast();

  const [currentUser, setCurrentUser] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [leads, setLeads] = useState<UnassignedLead[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const [activeTab, setActiveTab] = useState<"All" | "Malaysia" | "Vietnam" | "Honeymoon">("All");
  const [searchQuery, setSearchQuery] = useState("");

  // Drawer state
  const [selectedLead, setSelectedLead] = useState<UnassignedLead | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  // 1. Verify User Role (ADMIN and SUB_ADMIN only)
  useEffect(() => {
    fetch("/api/auth/me")
      .then((res) => res.json())
      .then((data) => {
        if (!data || !data.role) {
          router.push("/dashboard");
          return;
        }
        if (data.role !== "ADMIN" && data.role !== "SUB_ADMIN") {
          router.push("/dashboard");
          return;
        }
        setCurrentUser(data);
        setAuthChecking(false);
      })
      .catch((err) => {
        console.error("Auth check failed:", err);
        router.push("/dashboard");
      });
  }, [router]);

  // 2. Fetch Unassigned Leads
  const fetchLeads = async (showRefreshIndicator = false) => {
    if (showRefreshIndicator) setIsRefreshing(true);
    else setIsLoading(true);

    try {
      const res = await fetch("/api/unassigned-leads");
      const data = await res.json();
      if (res.ok && Array.isArray(data.leads)) {
        setLeads(data.leads);
      } else {
        toastError(data.error || "Failed to load unassigned leads");
      }
    } catch (err: any) {
      console.error(err);
      toastError(err.message || "Network error loading leads");
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  useEffect(() => {
    if (!authChecking) {
      fetchLeads();
    }
  }, [authChecking]);

  // Filtered Leads
  const filteredLeads = useMemo(() => {
    let result = leads;

    if (activeTab !== "All") {
      result = result.filter((l) => l.campaign_label === activeTab);
    }

    if (searchQuery.trim()) {
      const query = searchQuery.trim().toLowerCase();
      result = result.filter(
        (l) =>
          l.customer_name.toLowerCase().includes(query) ||
          l.phone_number.toLowerCase().includes(query) ||
          (l.email && l.email.toLowerCase().includes(query)) ||
          l.form_id.toLowerCase().includes(query) ||
          l.campaign_label.toLowerCase().includes(query)
      );
    }

    return result;
  }, [leads, activeTab, searchQuery]);

  // Tab counts
  const counts = useMemo(() => {
    return {
      All: leads.length,
      Malaysia: leads.filter((l) => l.campaign_label === "Malaysia").length,
      Vietnam: leads.filter((l) => l.campaign_label === "Vietnam").length,
      Honeymoon: leads.filter((l) => l.campaign_label === "Honeymoon").length,
    };
  }, [leads]);

  // Format Dates in Asia/Kolkata (IST) as DD/MM/YYYY
  const formatISTDate = (isoString: string) => {
    return formatDateTimeDDMMYYYY(isoString, isoString);
  };

  const getRelativeTime = (isoString: string) => {
    try {
      const diffMs = Date.now() - new Date(isoString).getTime();
      const diffMins = Math.floor(diffMs / (60 * 1000));
      if (diffMins < 1) return "Just now";
      if (diffMins < 60) return `${diffMins}m ago`;
      const diffHours = Math.floor(diffMins / 60);
      if (diffHours < 24) return `${diffHours}h ago`;
      const diffDays = Math.floor(diffHours / 24);
      return `${diffDays}d ago`;
    } catch (e) {
      return "";
    }
  };

  // Open Details Drawer and mark as viewed
  const handleOpenDetails = async (lead: UnassignedLead) => {
    setSelectedLead(lead);
    setIsDrawerOpen(true);

    if (lead.status === "NEW") {
      try {
        await fetch(`/api/unassigned-leads/${lead.id}/view`, { method: "PATCH" });
        setLeads((prev) =>
          prev.map((l) => (l.id === lead.id ? { ...l, status: "VIEWED" } : l))
        );
        setSelectedLead((prev) => (prev ? { ...prev, status: "VIEWED" } : null));
      } catch (err) {
        console.error("Failed to mark as viewed", err);
      }
    }
  };

  // Navigate to existing Lead Assignment page
  const handleAssign = (leadId: string) => {
    router.push(`/dashboard/leads/new?metaLeadId=${leadId}`);
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(true);
    setTimeout(() => setCopiedId(false), 2000);
  };

  const getCampaignBadge = (label: string, lastThree: string) => {
    switch (label) {
      case "Malaysia":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
            <span>🇲🇾 Malaysia</span>
            <span className="text-[11px] text-emerald-600 font-mono font-normal">#{lastThree}</span>
          </span>
        );
      case "Vietnam":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-red-50 text-red-700 border border-red-200">
            <span>🇻🇳 Vietnam</span>
            <span className="text-[11px] text-red-600 font-mono font-normal">#{lastThree}</span>
          </span>
        );
      case "Honeymoon":
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
            <span>💍 Honeymoon</span>
            <span className="text-[11px] text-purple-600 font-mono font-normal">#{lastThree}</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200">
            <span>⚠️ Unmapped Form</span>
            <span className="text-[11px] text-amber-600 font-mono font-normal">#{lastThree}</span>
          </span>
        );
    }
  };

  if (authChecking) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-[#081F3A] border-t-[#D9AE32] rounded-full animate-spin" />
          <p className="text-sm font-medium text-slate-500">Checking permissions...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-12 animate-fade-in max-w-7xl mx-auto">
      {/* Top Banner / Header */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#081F3A] text-[#D9AE32] flex items-center justify-center shadow-xs">
              <Inbox size={22} />
            </div>
            <div>
              <h1 className="text-[24px] md:text-[28px] font-bold text-[#081F3A] leading-tight">
                Unassigned Leads
              </h1>
              <p className="text-xs md:text-sm text-slate-500">
                Meta Facebook & Instagram Lead Ads Inbox — Review and assign incoming ad enquiries
              </p>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3 self-start md:self-auto">
          <button
            onClick={() => fetchLeads(true)}
            disabled={isRefreshing}
            className="flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200/80 rounded-lg transition disabled:opacity-50"
            title="Refresh Leads"
          >
            <RefreshCw size={14} className={isRefreshing ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Tabs & Search Controls */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 p-4 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Filter Pills */}
          <div className="flex flex-wrap items-center gap-2">
            {(["All", "Malaysia", "Vietnam", "Honeymoon"] as const).map((tab) => {
              const isActive = activeTab === tab;
              const count = counts[tab];
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-all ${
                    isActive
                      ? "bg-[#081F3A] text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200/80 hover:text-slate-900"
                  }`}
                >
                  <span>{tab}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                      isActive ? "bg-[#D9AE32] text-[#081F3A]" : "bg-slate-200 text-slate-600"
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-80">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Search by name, phone, or form ID..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-8 py-2 text-xs md:text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#081F3A] bg-slate-50/50"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table Section */}
      <div className="bg-white rounded-xl shadow-xs border border-slate-200/80 overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-8 h-8 border-3 border-[#081F3A] border-t-[#D9AE32] rounded-full animate-spin mx-auto" />
            <p className="text-sm text-slate-500 font-medium">Loading incoming Meta leads...</p>
          </div>
        ) : filteredLeads.length === 0 ? (
          <div className="p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-slate-100 text-slate-400 flex items-center justify-center mx-auto">
              <Inbox size={24} />
            </div>
            <h3 className="text-base font-bold text-slate-700">No Unassigned Leads</h3>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              {searchQuery || activeTab !== "All"
                ? "No leads match your current filter or search criteria."
                : "All incoming Meta Lead Ads enquiries have been assigned to branches and team members."}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#081F3A] text-white text-[11px] uppercase tracking-wider font-semibold">
                  <th className="py-3 px-4">Customer Name</th>
                  <th className="py-3 px-4">Mobile Number</th>
                  <th className="py-3 px-4">Campaign Label</th>
                  <th className="py-3 px-4">Received Date / Time</th>
                  <th className="py-3 px-4 text-center">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs md:text-sm">
                {filteredLeads.map((lead) => {
                  const isNew = lead.status === "NEW";
                  return (
                    <tr
                      key={lead.id}
                      onClick={() => handleOpenDetails(lead)}
                      className={`hover:bg-blue-50/40 cursor-pointer transition-colors ${
                        isNew ? "bg-emerald-50/20 font-medium" : ""
                      }`}
                    >
                      {/* Customer Name */}
                      <td className="py-3.5 px-4">
                        <div className="font-semibold text-slate-900 flex items-center gap-2">
                          {lead.customer_name}
                          {isNew && (
                            <span className="inline-block w-2 h-2 rounded-full bg-emerald-500 animate-pulse" title="New unread lead" />
                          )}
                        </div>
                        {lead.email && (
                          <div className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                            <Mail size={11} /> {lead.email}
                          </div>
                        )}
                      </td>

                      {/* Mobile Number */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-1.5 text-slate-700 font-medium">
                          <PhoneIcon size={13} />
                          <span>{lead.phone_number}</span>
                        </div>
                      </td>

                      {/* Campaign Label */}
                      <td className="py-3.5 px-4">
                        {getCampaignBadge(lead.campaign_label, lead.last_three_digits)}
                      </td>

                      {/* Received Date / Time */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="flex items-center gap-1.5 text-xs text-slate-700">
                          <Calendar size={13} className="text-slate-400" />
                          <span>{formatISTDate(lead.received_at)}</span>
                        </div>
                        <div className="text-[11px] text-slate-400 mt-0.5">
                          {getRelativeTime(lead.received_at)}
                        </div>
                      </td>

                      {/* Status */}
                      <td className="py-3.5 px-4 text-center">
                        {isNew ? (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">
                            New
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-medium bg-slate-100 text-slate-600 border border-slate-200">
                            Viewed
                          </span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="py-3.5 px-4 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleOpenDetails(lead)}
                            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition shadow-2xs"
                            title="View Full Lead Details"
                          >
                            <Eye size={13} />
                            <span>Details</span>
                          </button>
                          <button
                            onClick={() => handleAssign(lead.id)}
                            className="flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#081F3A] hover:bg-[#0B2B52] rounded-lg transition shadow-xs"
                            title="Assign to Branch and Employee"
                          >
                            <UserCheck size={13} />
                            <span>Assign</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Slide-over Drawer for Full Lead Details */}
      {isDrawerOpen && selectedLead && (
        <div className="fixed inset-0 z-50 overflow-hidden flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs transition-opacity animate-fade-in"
            onClick={() => setIsDrawerOpen(false)}
          />

          {/* Drawer Panel */}
          <div className="relative w-full max-w-xl bg-white h-full shadow-2xl flex flex-col z-10 animate-slide-in-right overflow-hidden">
            {/* Drawer Header */}
            <div className="bg-[#081F3A] text-white p-5 flex items-center justify-between shrink-0">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-bold text-white">{selectedLead.customer_name}</h2>
                  {selectedLead.status === "NEW" ? (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-400 text-emerald-950">
                      NEW
                    </span>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-medium bg-slate-700 text-slate-300">
                      VIEWED
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-300">Meta Instant Form Full Submission</p>
              </div>
              <button
                onClick={() => setIsDrawerOpen(false)}
                className="text-slate-400 hover:text-white p-1 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* Drawer Body */}
            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {/* Campaign & Meta Metadata Card */}
              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b border-slate-200/80 pb-2.5">
                  <span className="text-xs font-semibold text-slate-600 uppercase tracking-wide">
                    Campaign Identification
                  </span>
                  <div>{getCampaignBadge(selectedLead.campaign_label, selectedLead.last_three_digits)}</div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <label className="text-slate-500 block mb-0.5 font-medium">Meta Lead Form ID</label>
                    <div className="flex items-center gap-1.5 font-mono text-slate-800 bg-white border border-slate-200 px-2 py-1 rounded-md">
                      <span className="font-semibold">{selectedLead.form_id}</span>
                      <button
                        onClick={() => copyToClipboard(selectedLead.form_id)}
                        className="text-slate-400 hover:text-slate-700 ml-auto"
                        title="Copy Form ID"
                      >
                        {copiedId ? <Check size={12} className="text-emerald-600" /> : <Copy size={12} />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-500 block mb-0.5 font-medium">Form ID Last 3 Digits</label>
                    <div className="font-mono font-bold text-blue-900 bg-blue-50/70 border border-blue-200 px-2 py-1 rounded-md">
                      #{selectedLead.last_three_digits}
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-500 block mb-0.5 font-medium">Meta Leadgen ID</label>
                    <div className="font-mono text-slate-700 bg-white border border-slate-200 px-2 py-1 rounded-md">
                      {selectedLead.meta_lead_id}
                    </div>
                  </div>

                  <div>
                    <label className="text-slate-500 block mb-0.5 font-medium">Received Date & Time (IST)</label>
                    <div className="text-slate-700 bg-white border border-slate-200 px-2 py-1 rounded-md">
                      {formatISTDate(selectedLead.received_at)}
                    </div>
                  </div>
                </div>
              </div>

              {/* Contact Information Card */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wide border-b pb-2">
                  Contact Information
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div>
                    <span className="text-slate-500 block">Full Name:</span>
                    <span className="font-semibold text-slate-900 text-sm">{selectedLead.customer_name}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Phone Number:</span>
                    <span className="font-semibold text-slate-900 text-sm">{selectedLead.phone_number}</span>
                  </div>
                  {selectedLead.email && (
                    <div>
                      <span className="text-slate-500 block">Email Address:</span>
                      <span className="font-medium text-slate-800">{selectedLead.email}</span>
                    </div>
                  )}
                  {selectedLead.destination && (
                    <div>
                      <span className="text-slate-500 block">Destination:</span>
                      <span className="font-medium text-slate-800">{selectedLead.destination}</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Full Meta Instant Form Questions & Answers */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between border-b pb-2">
                  <h3 className="text-xs font-semibold text-slate-700 uppercase tracking-wide">
                    Meta Instant Form Responses
                  </h3>
                  <span className="text-[11px] text-slate-400 font-medium">
                    {selectedLead.raw_form_data.length} Fields Submitted
                  </span>
                </div>

                <div className="space-y-3 pt-1">
                  {selectedLead.raw_form_data.map((field, idx) => (
                    <div
                      key={idx}
                      className="p-3 bg-slate-50/70 border border-slate-100 rounded-lg text-xs space-y-1 hover:bg-slate-100/50 transition"
                    >
                      <div className="text-[11px] font-semibold text-slate-500 uppercase tracking-wide">
                        {field.label || field.name}
                      </div>
                      <div className="text-slate-900 font-medium text-sm whitespace-pre-wrap">
                        {Array.isArray(field.value) ? field.value.join(", ") : String(field.value ?? "—")}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Drawer Footer */}
            <div className="bg-slate-50 border-t border-slate-200 p-4 flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setIsDrawerOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleAssign(selectedLead.id)}
                className="flex items-center gap-2 px-5 py-2 text-xs font-semibold text-white bg-[#081F3A] hover:bg-[#0B2B52] rounded-lg transition shadow-xs"
              >
                <UserCheck size={14} />
                <span>Assign Lead Now</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
