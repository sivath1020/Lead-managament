"use client";

import { PhoneIcon, LocationIcon } from "@/app/components/ContactIcons";
import { useState, use, useEffect, useCallback, useRef } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { User, Calendar, CheckCircle, Clock, Plus, Trash2, ArrowLeft } from "lucide-react";
import { getLeadListRouteForRole } from "@/app/lib/navigation";
import { LEAD_STATUS_OPTIONS, getLeadStatusLabel } from "@/app/lib/leadStatus";
import { formatDateDDMMYYYY, formatDateTimeDDMMYYYY } from "@/app/lib/dateFormat";

export default function LeadDetailsPage({ params }: { params: Promise<{ id: string }> }) {
  const { success, error: toastError, warning } = useToast();
  const unwrappedParams = use(params);
  
  const [lead, setLead] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();

  const [newRemark, setNewRemark] = useState("");
  const [status, setStatus] = useState("");
  const hidesNextFollowup = (status || lead?.status)?.toUpperCase() === "CONVERTED";
  const [followupType, setFollowupType] = useState("CALL");
  const [plansSent, setPlansSent] = useState<boolean | null>(null);
  const [currentDate, setCurrentDate] = useState("");
  const [currentTime, setCurrentTime] = useState("");
  const [nextFollowupDate, setNextFollowupDate] = useState("");
  const [nextFollowupTime, setNextFollowupTime] = useState("");
  const hasRestoredDraftRef = useRef(false);
  const isSavingRef = useRef(false);

  const fetchLead = useCallback(() => {
    fetch(`/api/leads/${unwrappedParams.id}`)
      .then(async res => {
        if (res.status === 401) {
          router.push("/login");
          throw new Error("Unauthorized");
        }
        if (!res.ok) throw new Error("Not found");
        return res.json();
      })
      .then(data => {
        setLead(data.lead);
        if (typeof window !== "undefined") {
          sessionStorage.setItem("returnToLeadId", unwrappedParams.id);
          if (data.lead?.lead_number) {
            sessionStorage.setItem("returnToLeadNumber", data.lead.lead_number);
          }
          sessionStorage.setItem("returnTimestamp", Date.now().toString());
        }
        setStatus("");
        if (data.lead?.remarks?.some((r: any) => r.plans_sent === true)) {
          setPlansSent(true);
        } else {
          setPlansSent(null);
        }

        setLoading(false);
      })
      .catch(err => {
        console.error(err);
        setError(true);
        setLoading(false);
      });
  }, [unwrappedParams.id, router]);

  // Restore unsaved remark draft only for the matching authenticated user
  useEffect(() => {
    if (!lead || !currentUserId || hasRestoredDraftRef.current || typeof window === "undefined") {
      return;
    }

    hasRestoredDraftRef.current = true;
    try {
      const draftKey = `lead_remark_draft_${currentUserId}_${unwrappedParams.id}`;
      const draftStr = sessionStorage.getItem(draftKey);
      if (draftStr) {
        const draft = JSON.parse(draftStr);
        // Strict verification: user ID and lead ID must match the current active session
        if (draft.userId === currentUserId && draft.leadId === unwrappedParams.id) {
          if (draft.remark) setNewRemark(draft.remark);
          if (draft.status) setStatus(draft.status);
          if (draft.followupType) setFollowupType(draft.followupType);
          if (draft.nextFollowupDate) setNextFollowupDate(draft.nextFollowupDate);
          if (draft.nextFollowupTime) setNextFollowupTime(draft.nextFollowupTime);
          if (!lead?.remarks?.some((r: any) => r.plans_sent === true) && typeof draft.plansSent === "boolean") {
            setPlansSent(draft.plansSent);
          }
          warning("Restored your unsaved remark draft. Please review and click Save Remark.");
        }
      }
    } catch (draftErr) {
      console.error("Failed to restore remark draft:", draftErr);
    }
  }, [lead, currentUserId, unwrappedParams.id, warning]);

  useEffect(() => {
    fetchLead();
    fetch("/api/auth/me")
      .then(res => {
        if (res.status === 401) return null;
        return res.json().catch(() => null);
      })
      .then(data => {
        if (data) {
          setUserRole(data.role);
          setCurrentUserId(data.id);
        }
      })
      .catch(console.error);
  }, [fetchLead]);

  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      // Format time in Asia/Kolkata just for UI display if needed, but simple local time is fine for the input as long as we use server time for DB.
      // But the requirement says to reflect current local/business time.
      const formatterDate = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit' });
      const formatterTime = new Intl.DateTimeFormat('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
      
      const parts = formatterDate.formatToParts(now);
      const year = parts.find(p => p.type === 'year')?.value;
      const month = parts.find(p => p.type === 'month')?.value;
      const day = parts.find(p => p.type === 'day')?.value;
      
      setCurrentDate(`${year}-${month}-${day}`);
      setCurrentTime(formatterTime.format(now));
    };
    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, []);

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/leads/${lead.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to delete lead");
      if (typeof window !== "undefined") {
        sessionStorage.removeItem("returnToLeadId");
        sessionStorage.removeItem("returnToLeadNumber");
      }
      success("Lead deleted successfully");
      router.push("/dashboard/leads");
    } catch (err: any) {
      console.error(err);
      toastError(err.message);
      setIsDeleting(false);
      setShowDeleteModal(false);
    }
  };

  if (loading) return <div className="p-8 text-slate-500">Loading...</div>;

  if (error || !lead) {
    return (
      <div className="p-12 text-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Lead not found</h1>
        <p className="text-slate-500 mt-2">The lead you are looking for does not exist or has been removed.</p>
        <Link href="/dashboard" className="text-blue-600 hover:underline mt-4 inline-block">Return to Dashboard</Link>
      </div>
    );
  }

  const remarks = [...(lead.remarks || [])].sort((a: any, b: any) => 
    new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );

  const handleSaveRemark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSavingRef.current) return;
    isSavingRef.current = true;
    setIsSaving(true);
    
    try {
      const isRemarkOnly = userRole === "ADMIN" || userRole === "SUB_ADMIN" || userRole === "MANAGER" || 
        ((userRole === "TEAM_LEADER" || userRole === "LEADS_ALLOCATOR") && lead.employee_id !== currentUserId);

      if (!isRemarkOnly && !status) {
        warning("Please select a lead status.");
        isSavingRef.current = false;
        setIsSaving(false);
        return;
      }

      if (!hidesNextFollowup && nextFollowupDate && new Date(nextFollowupDate).setHours(0,0,0,0) < new Date(currentDate).setHours(0,0,0,0)) {
        throw new Error("Next Follow-up Date cannot be earlier than today.");
      }

      const payload = {
        remark: newRemark,
        status: status,
        followupType: followupType,
        plansSent: plansSent,
        nextFollowupDate: hidesNextFollowup ? undefined : nextFollowupDate,
        nextFollowupTime: hidesNextFollowup ? undefined : nextFollowupTime,
        isRemarkOnly: isRemarkOnly
      };

      const res = await fetch(`/api/leads/${lead.id}/remarks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      // Handle 401 Unauthorized / Session Expired explicitly
      if (res.status === 401 || res.redirected) {
        if (typeof window !== "undefined" && currentUserId) {
          try {
            const draftKey = `lead_remark_draft_${currentUserId}_${unwrappedParams.id}`;
            sessionStorage.setItem(draftKey, JSON.stringify({
              ...payload,
              userId: currentUserId,
              leadId: unwrappedParams.id,
              savedAt: Date.now()
            }));
          } catch (storageErr) {
            console.error("Failed to save draft to sessionStorage", storageErr);
          }
        }
        toastError("Session expired. Your remark draft has been saved. Please log in again.");
        setTimeout(() => {
          router.push("/login");
        }, 1200);
        return;
      }

      // Check Content-Type before parsing JSON to prevent syntax errors on HTML/text
      let data: any = null;
      const contentType = res.headers.get("content-type") || "";

      if (contentType.includes("application/json")) {
        try {
          data = await res.json();
        } catch (jsonErr) {
          console.error("Failed to parse JSON response:", jsonErr);
          data = null;
        }
      } else {
        try {
          const text = await res.text();
          if (text) {
            console.warn("Non-JSON response received:", text.substring(0, 200));
          }
        } catch (_) {}
      }

      if (!res.ok) {
        if (data?.error) {
          throw new Error(data.error);
        } else if (res.status === 403) {
          throw new Error("You do not have permission to add remarks to this lead.");
        } else if (res.status === 404) {
          throw new Error("Lead not found or has been removed.");
        } else if (res.status === 413) {
          throw new Error("Remark text is too long. Please shorten it and try again.");
        } else if (res.status >= 502 && res.status <= 504) {
          throw new Error("Server is temporarily unavailable. Please check your connection and try again.");
        } else if (res.status === 500) {
          throw new Error("Internal server error. Please try again later.");
        } else {
          throw new Error(`Failed to save remark (HTTP ${res.status}). Please try again.`);
        }
      }

      if (!data || !data.success) {
        throw new Error("Server returned an invalid response. Please refresh the page to verify if your remark was saved.");
      }

      // Successfully saved - clear preserved draft for this user
      if (typeof window !== "undefined") {
        if (currentUserId) {
          sessionStorage.removeItem(`lead_remark_draft_${currentUserId}_${unwrappedParams.id}`);
        }
        sessionStorage.removeItem(`lead_remark_draft_${unwrappedParams.id}`);
        sessionStorage.setItem("returnToLeadId", unwrappedParams.id);
        if (lead?.lead_number) {
          sessionStorage.setItem("returnToLeadNumber", lead.lead_number);
        }
        sessionStorage.setItem("returnTimestamp", Date.now().toString());
      }

      setNewRemark("");
      setPlansSent(null);
      setNextFollowupDate("");
      setNextFollowupTime("");
      setStatus("");

      success("Follow-up saved successfully!");
      fetchLead(); // Refresh UI
    } catch (err: any) {
      console.error("Error saving remark:", err);
      if (typeof window !== "undefined" && currentUserId) {
        try {
          const draftKey = `lead_remark_draft_${currentUserId}_${unwrappedParams.id}`;
          sessionStorage.setItem(draftKey, JSON.stringify({
            remark: newRemark,
            status,
            followupType,
            plansSent,
            nextFollowupDate,
            nextFollowupTime,
            userId: currentUserId,
            leadId: unwrappedParams.id,
            savedAt: Date.now()
          }));
        } catch (_) {}
      }
      if (err.name === "TypeError" && err.message?.includes("fetch")) {
        toastError("Network error: Unable to connect to server. Please check your internet connection.");
      } else {
        toastError(err.message || "Failed to save remark");
      }
    } finally {
      isSavingRef.current = false;
      setIsSaving(false);
    }
  };

  const handleBack = () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("returnToLeadId", unwrappedParams.id);
      if (lead?.lead_number) {
        sessionStorage.setItem("returnToLeadNumber", lead.lead_number);
      }
      sessionStorage.setItem("returnTimestamp", Date.now().toString());
      const returnRoute = sessionStorage.getItem("returnRoute");
      if (returnRoute) {
        router.push(returnRoute);
      } else if (window.history.length > 1) {
        router.back();
      } else {
        router.push(getLeadListRouteForRole(userRole));
      }
    }
  };

  const handleDeleteRemark = async (remarkId: string) => {
    if (!confirm("Are you sure you want to delete this follow-up history?")) return;
    
    try {
      const res = await fetch(`/api/leads/${lead.id}/remarks/${remarkId}`, {
        method: "DELETE",
      });
      
      if (res.status === 401 || res.redirected) {
        toastError("Session expired. Please log in again.");
        router.push("/login");
        return;
      }

      const contentType = res.headers.get("content-type") || "";
      const data = contentType.includes("application/json") ? await res.json().catch(() => null) : null;
      if (!res.ok) throw new Error(data?.error || `Failed to delete remark (HTTP ${res.status})`);
      
      success("Remark deleted successfully.");
      fetchLead(); // Refresh UI
    } catch (err: any) {
      console.error(err);
      toastError(err.message || "Failed to delete remark");
    }
  };

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      <div className="flex flex-col md:flex-row justify-between md:items-center gap-4">
        <div className="flex items-center gap-3.5">
          <button
            type="button"
            onClick={handleBack}
            className="crm-round-control inline-flex size-9 shrink-0 items-center justify-center border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700"
            title="Back to lead list" aria-label="Back to lead list"
          >
            <ArrowLeft size={16} aria-hidden="true" />
          </button>
          <div>
            <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">{lead.customer_name}</h1>
            <p className="text-sm text-slate-500">Lead ID: {lead.lead_number}</p>
          </div>
        </div>
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">

          {(userRole !== 'EMPLOYEE' && userRole !== 'FREELANCE') && (
            <Link href="/dashboard/leads/new" className="w-full sm:w-auto">
              <button className="crm-add-button crm-lead-create hover:bg-blue-700 w-full shadow-sm">
                <Plus size={18} /> New Lead
              </button>
            </Link>
          )}
          {(userRole === "ADMIN" || userRole === "SUB_ADMIN") && (
            <>
              <Link href={`/dashboard/leads/${lead.id}/edit`} className="w-full sm:w-auto">
                <button className="w-full bg-[#081F3A] text-white px-4 py-2 rounded-md hover:bg-[#0B2B52] text-sm font-medium">
                  Edit Lead
                </button>
              </Link>
              <button 
                onClick={() => setShowDeleteModal(true)}
                className="w-full sm:w-auto bg-red-50 text-red-600 border border-red-200 px-4 py-2 rounded-md hover:bg-red-100 text-sm font-medium transition"
              >
                Delete Lead
              </button>
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          {/* Customer Details */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4 border-b pb-2">Customer Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-y-4 gap-x-8">
              <div>
                <p className="text-xs text-slate-500 mb-1">Mobile Number</p>
                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <p className="font-medium text-[#081F3A] flex items-center gap-2"><PhoneIcon size={14} /> {lead.phone}</p>
                  {userRole !== 'SUB_ADMIN' && (
                    <div className="flex gap-2 mt-1 sm:mt-0">
                      <a href={`tel:${lead.phone}`} className="inline-flex items-center justify-center bg-blue-50 text-blue-600 hover:bg-blue-100 border border-blue-200 px-3 py-1 rounded text-xs font-bold transition">Call</a>
                      <a href={`https://wa.me/${lead.phone.replace(/[^0-9]/g, '')}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center justify-center bg-green-50 text-green-600 hover:bg-green-100 border border-green-200 px-3 py-1 rounded text-xs font-bold transition">WhatsApp</a>
                    </div>
                  )}
                </div>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Destination</p>
                <p className="font-medium text-[#081F3A] flex items-center gap-2">
                  <LocationIcon />
                  {lead.destination}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Destination Type</p>
                <p className="font-medium text-[#081F3A]">{lead.destination_type || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Travel Date</p>
                <p className="font-medium text-[#081F3A] flex items-center gap-2"><Calendar size={14}/> {formatDateDDMMYYYY(lead.travel_date, "-")}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Lead Source</p>
                <p className="font-medium text-[#081F3A]">{lead.lead_source || "N/A"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Departure City</p>
                <p className="font-medium text-[#081F3A]">{lead.departure_city || "-"}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Adults</p>
                <p className="font-medium text-[#081F3A]">{lead.adults || 0}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500 mb-1">Children</p>
                <p className="font-medium text-[#081F3A]">{lead.children || 0}</p>
              </div>
              {lead.children > 0 && Array.isArray(lead.child_ages) && lead.child_ages.length > 0 && (
                <div className="col-span-2 border-t border-slate-100 pt-3 mt-1">
                  <p className="text-xs text-slate-500 mb-1">Children Ages</p>
                  <p className="font-medium text-[#081F3A]">
                    {lead.child_ages.map((age: number) => `${age} years`).join(', ')}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Add Remark Form */}
          {((userRole === "ADMIN" || userRole === "SUB_ADMIN" || userRole === "MANAGER") ||
            (userRole === "EMPLOYEE" || userRole === "FREELANCE") ||
            (userRole === "TEAM_LEADER" || userRole === "LEADS_ALLOCATOR")
          ) && (
          <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 border-l-4 border-l-[#D9AE32]">
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4">Add Follow-up Remark</h3>
            <form onSubmit={handleSaveRemark} className="space-y-4">
              <div>
                <textarea 
                  className="w-full p-3 border border-slate-300 rounded-md focus:ring-2 focus:ring-[#D9AE32] focus:border-transparent" 
                  rows={3}
                  placeholder="E.g. Spoke with customer. They need Thailand package..."
                  value={newRemark}
                  onChange={e => setNewRemark(e.target.value)}
                  required
                />
              </div>

              {!(userRole === "ADMIN" || userRole === "SUB_ADMIN" || userRole === "MANAGER" || ((userRole === "TEAM_LEADER" || userRole === "LEADS_ALLOCATOR") && lead.employee_id !== currentUserId)) && (
                <div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Follow-up Type *</label>
                  <select required className="w-full p-2 border border-slate-300 rounded-md text-sm" value={followupType} onChange={e => setFollowupType(e.target.value)}>
                    <option value="CALL">Call</option>
                    <option value="WHATSAPP">WhatsApp</option>
                    <option value="CALL_AND_WHATSAPP">Call and WhatsApp</option>
                    <option value="EMAIL">Email</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Status Update *</label>
                  <select required className="w-full p-2 border border-slate-300 rounded-md text-sm" value={status} onChange={e => setStatus(e.target.value)}>
                    <option value="" disabled>Select Status</option>
                    {LEAD_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>{opt.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Follow-up Date</label>
                  <input type="date" value={currentDate} disabled className="w-full p-2 border border-slate-300 rounded-md text-sm bg-slate-100 text-slate-500 cursor-not-allowed" />
                </div>
                <div>
                  <label className="block text-xs text-slate-600 mb-1">Time</label>
                  <input type="time" value={currentTime} disabled className="w-full p-2 border border-slate-300 rounded-md text-sm bg-slate-100 text-slate-500 cursor-not-allowed" />
                </div>
              </div>

              {!hidesNextFollowup && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 md:w-1/2">
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Next Follow-up Date</label>
                    <input 
                      type="date" 
                      value={nextFollowupDate} 
                      onChange={e => setNextFollowupDate(e.target.value)} 
                      className="w-full p-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-[#D9AE32] focus:border-transparent" 
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-600 mb-1">Follow-up Time</label>
                    <input 
                      type="time" 
                      value={nextFollowupTime} 
                      onChange={e => setNextFollowupTime(e.target.value)} 
                      className="w-full p-2 border border-slate-300 rounded-md text-sm focus:ring-2 focus:ring-[#D9AE32] focus:border-transparent" 
                    />
                  </div>
                </div>
              )}

              <div className="mt-4">
                <label className="block text-[11px] md:text-[12px] font-bold text-slate-700 mb-2">Plans Sent *</label>
                <div className="flex gap-6">
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input 
                      type="radio" 
                      name="plansSent" 
                      checked={plansSent === true} 
                      onChange={() => setPlansSent(true)} 
                      required
                      className="w-4 h-4 text-[#D9AE32] border-slate-300 focus:ring-[#D9AE32]"
                    />
                    <span className="text-sm text-slate-700">Yes</span>
                  </label>
                  <label className={`flex items-center gap-2 ${lead?.remarks?.some((r: any) => r.plans_sent === true) ? 'cursor-not-allowed opacity-50' : 'cursor-pointer'}`}>
                    <input 
                      type="radio" 
                      name="plansSent" 
                      checked={plansSent === false} 
                      onChange={() => setPlansSent(false)} 
                      required={!lead?.remarks?.some((r: any) => r.plans_sent === true)}
                      disabled={lead?.remarks?.some((r: any) => r.plans_sent === true)}
                      className="w-4 h-4 text-[#D9AE32] border-slate-300 focus:ring-[#D9AE32] disabled:cursor-not-allowed"
                    />
                    <span className="text-sm text-slate-700">No</span>
                  </label>
                </div>
                {lead?.remarks?.some((r: any) => r.plans_sent === true) && (
                  <p className="text-xs text-slate-500 mt-1 italic">Plans have already been marked as sent for this lead. This cannot be changed.</p>
                )}
              </div>
              </div>
              )}

              <button type="submit" disabled={isSaving} className="w-full md:w-auto bg-[#D9AE32] text-white px-6 py-3 md:py-2 rounded-md font-medium hover:bg-[#b5952f] transition disabled:opacity-50 mt-6">
                {((userRole === "ADMIN" || userRole === "SUB_ADMIN" || userRole === "MANAGER") || ((userRole === "TEAM_LEADER" || userRole === "LEADS_ALLOCATOR") && lead.employee_id !== currentUserId))
                  ? (isSaving ? "Sending..." : "Send Remark") 
                  : (isSaving ? "SAVING..." : "SAVE REMARK")}
              </button>
            </form>
          </div>
          )}

          {/* Remarks History */}
          <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200">
            <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-6 flex items-center gap-2">
              <Clock size={18}/> Follow-up History
            </h3>
            <div className="space-y-6">
              {remarks.length === 0 ? (
                <p className="text-sm text-slate-500 italic">No remarks yet.</p>
              ) : remarks.map((remark: any) => {
                const formattedDate = new Intl.DateTimeFormat('en-IN', { 
                  timeZone: 'Asia/Kolkata', 
                  year: 'numeric', 
                  month: 'short', 
                  day: 'numeric', 
                  hour: '2-digit', 
                  minute: '2-digit',
                  hour12: true 
                }).format(new Date(remark.created_at));

                return (
                  <div key={remark.id} className="relative pl-6 border-l-2 border-slate-200 pb-2">
                    <div className="absolute -left-[9px] top-0 bg-white p-1">
                      <div className="w-3 h-3 bg-[#081F3A] rounded-full"></div>
                    </div>
                    <div className="flex items-center gap-2 mb-2">
                    <span className="font-semibold text-[#081F3A]">{remark.user?.name || "Unknown"}</span>
                    <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                      {remark.user?.role === 'ADMIN' ? 'Admin' : remark.user?.role === 'SUB_ADMIN' ? 'Sub Admin' : remark.user?.role === 'TEAM_LEADER' ? 'Team Leader / Leads Allocator' : 'Employee'}
                    </span>
                    <span className="text-xs text-slate-500 ml-auto flex items-center gap-1">
                      <Clock size={12}/> 
                      {new Date(remark.created_at).toLocaleString('en-GB', { 
                        day: '2-digit', month: 'short', year: 'numeric', 
                        hour: '2-digit', minute: '2-digit'
                      })}
                    </span>
                    {userRole === 'ADMIN' && (
                      <button
                        onClick={() => handleDeleteRemark(remark.id)}
                        className="ml-2 text-red-500 hover:text-red-700 flex items-center gap-1 text-xs font-medium bg-red-50 hover:bg-red-100 px-2 py-1 rounded transition"
                        title="Delete Remark"
                      >
                        <Trash2 size={12} /> Delete
                      </button>
                    )}
                  </div>
                  
                  {remark.next_followup_date && (
                    <div className="mb-3 flex items-center gap-1 text-[11px] md:text-[12px] font-bold text-indigo-700 bg-indigo-50 px-2 py-1 rounded inline-block">
                      <Calendar size={12} /> Next Follow-up: {new Date(remark.next_followup_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                      {remark.next_followup_time && ` at ${remark.next_followup_time}`}
                    </div>
                  )}

                  <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{remark.remark}</p>
                    {remark.followup_type && (
                      <p className="text-[11px] md:text-[12px] font-bold text-slate-500 mb-1">
                        Follow-up Type: <span className="text-slate-700">{remark.followup_type === 'WHATSAPP' ? 'WhatsApp' : remark.followup_type === 'CALL_AND_WHATSAPP' ? 'Call and WhatsApp' : remark.followup_type === 'EMAIL' ? 'Email' : 'Call'}</span>
                      </p>
                    )}
                    {remark.plans_sent !== null && (
                      <p className="text-[11px] md:text-[12px] font-bold text-slate-500 mb-1">
                        Plans Sent: <span className="text-slate-700">{remark.plans_sent ? 'Yes' : 'No'}</span>
                      </p>
                    )}
                    {remark.followup_status && (
                      <p className="text-[11px] md:text-[12px] font-bold text-slate-500">
                        Status: <span className="text-slate-700">{getLeadStatusLabel(remark.followup_status)}</span>
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* Sidebar Widgets */}
        <div className="min-w-0 space-y-6 lg:sticky lg:top-20 lg:self-start">
          <div className="bg-slate-50 p-6 rounded-lg border border-slate-200">
            <h3 className="font-semibold text-[#081F3A] mb-4 border-b pb-2">Assignment</h3>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Branch</span>
                <span className="font-medium">{lead.branch?.branch_name || "Unassigned"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Team Leader / Leads Allocator</span>
                <span className="font-medium">{lead.team_leader?.name || "Unassigned"}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Employee</span>
                <span className="font-medium text-[#081F3A]">{lead.employee?.name || "Unassigned"}</span>
              </div>
            </div>
          </div>
          
          <div className="bg-blue-50 p-6 rounded-lg border border-blue-100">
            <h3 className="font-semibold text-blue-800 mb-3 flex items-center gap-2">
              <User size={16}/> Creator
            </h3>
            <p className="text-sm text-blue-900">
              Created by: {lead.creator?.name || "Unknown"}
            </p>
            <p className="text-xs text-blue-700 mt-1">
              {formatDateTimeDDMMYYYY(lead.created_at)}
            </p>
          </div>
        </div>
      </div>

      {showDeleteModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white p-6 rounded-lg shadow-lg max-w-md w-full">
            <h2 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] mb-4">Delete Lead?</h2>
            <p className="text-slate-600 mb-6">
              Are you sure you want to permanently delete {lead.lead_number} – {lead.customer_name}? This action cannot be undone.
            </p>
            <div className="flex justify-end gap-3">
              <button 
                onClick={() => setShowDeleteModal(false)}
                disabled={isDeleting}
                className="px-4 py-2 border border-slate-300 rounded-md text-slate-700 hover:bg-slate-50 font-medium"
              >
                Cancel
              </button>
              <button 
                onClick={handleDelete}
                disabled={isDeleting}
                className="px-4 py-2 bg-red-600 text-white rounded-md hover:bg-red-700 font-medium disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Delete Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
