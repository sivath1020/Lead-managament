"use client";

import { useState, useEffect, use } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { cleanLeadPhoneInput, leadPhoneHint, leadPhonePattern, limitLeadPhoneInput } from "@/app/lib/leadPhoneInput";
import { ArrowLeft } from "lucide-react";
import { getLeadListRouteForRole } from "../../../../lib/navigation";
import { LEAD_STATUS_OPTIONS, getLeadStatusLabel } from "../../../../lib/leadStatus";
import { formatDateDDMMYYYY } from "../../../../lib/dateFormat";

export default function EditLeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { success, error: toastError, warning } = useToast();
  const resolvedParams = use(params);
  const router = useRouter();

  // Basic Info
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");

  // Travel Info
  const [destination, setDestination] = useState("");
  const [destinationType, setDestinationType] = useState("");
  const [departureCity, setDepartureCity] = useState("");
  const [customerLocation, setCustomerLocation] = useState("");
  const [travelDate, setTravelDate] = useState("");
  const [adults, setAdults] = useState("2");
  const [children, setChildren] = useState("0");
  const [childAges, setChildAges] = useState<string[]>([]);

  // Dropdowns
  const [groupType, setGroupType] = useState("");
  const [leadSource, setLeadSource] = useState("");
  const [priority, setPriority] = useState("");
  const [status, setStatus] = useState("NOT_STARTED");

  // Assignment
  const [branchId, setBranchId] = useState("");
  const [teamLeaderId, setTeamLeaderId] = useState("");
  const [employeeId, setEmployeeId] = useState("");

  // Admin Remark
  const [adminRemark, setAdminRemark] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  // Dynamic Data
  const [branches, setBranches] = useState<any[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);

  const [leadNumber, setLeadNumber] = useState("");
  const [createdDate, setCreatedDate] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([
      fetch(`/api/leads/${resolvedParams.id}`).then(res => res.json()),
      fetch("/api/branches").then(res => res.json()),
      fetch("/api/users").then(res => res.json()),
      fetch("/api/auth/me").then(res => res.json())
    ])
      .then(([leadData, branchesData, usersData, meData]) => {
        if (leadData.error) throw new Error(leadData.error);

        setCurrentUser(meData);

        const lead = leadData.lead;
        setLeadNumber(lead.lead_number);
        setCreatedDate(lead.created_at);
        setCustomerName(lead.customer_name || "");
        setPhone(cleanLeadPhoneInput(lead.phone || ""));
        setWhatsapp(cleanLeadPhoneInput(lead.whatsapp || ""));
        setEmail(lead.email || "");
        setDestination(lead.destination || "");
        setDestinationType(lead.destination_type || "");
        setDepartureCity(lead.departure_city || "");
        setCustomerLocation(lead.customer_location || "");
        setTravelDate(lead.travel_date || "");
        setAdults(lead.adults?.toString() || "1");
        setChildren(lead.children?.toString() || "0");
        setChildAges(lead.child_ages ? lead.child_ages.map((a: number) => a.toString()) : []);
        setGroupType(lead.group_type || "");
        setLeadSource(lead.lead_source || "");
        setPriority(lead.priority || "");
        setStatus(lead.status || "NOT_STARTED");
        setBranchId(lead.branch_id || "");
        setTeamLeaderId(lead.team_leader_id || "");
        setEmployeeId(lead.employee_id || "");

        if (Array.isArray(branchesData)) setBranches(branchesData);
        if (Array.isArray(usersData)) setAllUsers(usersData);

        if (typeof window !== "undefined") {
          sessionStorage.setItem("returnToLeadId", resolvedParams.id);
          if (lead.lead_number) {
            sessionStorage.setItem("returnToLeadNumber", lead.lead_number);
          }
          sessionStorage.setItem("returnTimestamp", Date.now().toString());
        }

        setIsLoading(false);
      })
      .catch(err => {
        console.error(err);
        setError(err.message);
        setIsLoading(false);
      });
  }, [resolvedParams.id]);

  useEffect(() => {
    if (!branchId) {
      setTeamLeaders([]);
      setEmployees([]);
      return;
    }

    // Fetch Team Leaders for selected branch
    fetch(`/api/users?role=TEAM_LEADER&branch_id=${branchId}`)
      .then(res => res.json())
      .then(data => {
        const tls = Array.isArray(data) ? data : [];
        setTeamLeaders(tls);
      })
      .catch(console.error);

    // Fetch Employees for selected branch
    let url = `/api/users?role=EMPLOYEE,FREELANCE&branch_id=${branchId}`;
    if (currentUser?.role === "TEAM_LEADER") {
      url += `&team_leader_id=${currentUser.id}`;
    }

    fetch(url)
      .then(res => res.json())
      .then(data => {
        const emps = Array.isArray(data) ? data : [];
        setEmployees(emps);
      })
      .catch(console.error);
  }, [branchId, currentUser]);

  useEffect(() => {
    const numChildren = parseInt(children, 10) || 0;
    if (numChildren < 0) {
      setChildAges([]);
      return;
    }

    setChildAges(prev => {
      if (prev.length === numChildren) return prev;
      if (prev.length > numChildren) return prev.slice(0, numChildren);
      return [...prev, ...Array(numChildren - prev.length).fill("")];
    });
  }, [children]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Validate Child Ages
    const numChildren = parseInt(children, 10);
    if (!isNaN(numChildren) && numChildren > 0) {
      for (let i = 0; i < numChildren; i++) {
        if (!childAges[i] || childAges[i].trim() === "") {
          warning(`Please enter the age of Child ${i + 1}.`);
          return;
        }
        const ageNum = parseFloat(childAges[i]);
        if (isNaN(ageNum) || ageNum < 0.5 || ageNum > 100) {
          warning(`Please enter a valid age between 0.5 and 100 for Child ${i + 1}.`);
          return;
        }
        if (ageNum > 4.5 && !Number.isInteger(ageNum)) {
          warning(`Age above 4.5 must be a whole number for Child ${i + 1}.`);
          return;
        }
      }
    }

    setIsSubmitting(true);

    // Removed destination and departure city client-side validations here

    const payload = {
      client_name: customerName,
      contact_number: phone,
      whatsapp_number: whatsapp,
      email: email,
      destination: destination,
      destination_type: destinationType,
      departure_city: departureCity,
      customer_location: customerLocation,
      expected_travel_date: travelDate,
      adults: parseInt(adults, 10) || 1,
      children: parseInt(children, 10) || 0,
      child_ages: childAges.map(age => parseFloat(age) || 0),
      group_type: groupType || null,
      lead_source: leadSource || null,
      priority: priority || null,
      status: status,
      branch_id: branchId,
      team_leader_id: teamLeaderId,
      employee_id: employeeId,
      admin_remark: adminRemark,
    };

    try {
      const res = await fetch(`/api/leads/${resolvedParams.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to update lead");
      }

      success("Lead updated successfully");
      if (typeof window !== "undefined") {
        sessionStorage.setItem("returnToLeadId", resolvedParams.id);
        if (leadNumber) {
          sessionStorage.setItem("returnToLeadNumber", leadNumber);
        }
        sessionStorage.setItem("returnTimestamp", Date.now().toString());
        const returnRoute = sessionStorage.getItem("returnRoute");
        if (returnRoute) {
          router.push(returnRoute);
        } else {
          router.push(getLeadListRouteForRole(currentUser?.role));
        }
      } else {
        router.push(getLeadListRouteForRole(currentUser?.role));
      }
    } catch (error: any) {
      console.error(error);
      toastError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleBack = () => {
    if (typeof window !== "undefined") {
      sessionStorage.setItem("returnToLeadId", resolvedParams.id);
      if (leadNumber) {
        sessionStorage.setItem("returnToLeadNumber", leadNumber);
      }
      sessionStorage.setItem("returnTimestamp", Date.now().toString());
      const returnRoute = sessionStorage.getItem("returnRoute");
      if (returnRoute) {
        router.push(returnRoute);
      } else if (window.history.length > 1) {
        router.back();
      } else {
        router.push(getLeadListRouteForRole(currentUser?.role));
      }
    }
  };

  if (isLoading) return <div className="p-8 text-slate-500">Loading...</div>;
  if (error && !leadNumber) return <div className="p-8 text-red-600">{error}</div>;

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      <div className="flex items-center gap-3.5">
        <button
          type="button"
          onClick={handleBack}
          className="crm-round-control inline-flex size-9 shrink-0 items-center justify-center border border-slate-200 bg-white text-slate-700 shadow-sm transition hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-blue-700"
          title="Back to lead list" aria-label="Back to lead list"
        >
          <ArrowLeft size={16} aria-hidden="true" />
        </button>
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">
          Edit Lead: {leadNumber}
        </h1>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">

        {/* Basic Information */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] border-b pb-2">Basic Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lead ID</label>
              <input type="text" disabled value={leadNumber} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lead Received Date</label>
              <input type="text" disabled value={formatDateDDMMYYYY(createdDate)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Client Name *</label>
              <input type="text" required value={customerName} onChange={e => setCustomerName(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Contact Number *</label>
              <input type="tel" required value={phone} inputMode="tel" pattern={leadPhonePattern} title={leadPhoneHint} onChange={e => setPhone(limitLeadPhoneInput(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">WhatsApp Number</label>
              <input type="tel" value={whatsapp} inputMode="tel" pattern={leadPhonePattern} title={leadPhoneHint} onChange={e => setWhatsapp(limitLeadPhoneInput(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
        </div>

        {/* Travel Information */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] border-b pb-2">Travel Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2 grid grid-cols-1 md:grid-cols-[2fr_1.5fr_1.5fr] gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Destination</label>
                <input type="text" value={destination} onChange={e => setDestination(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Destination Type</label>
                <select name="destination_type" value={destinationType} onChange={e => setDestinationType(e.target.value)} className={`w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${!destinationType ? 'text-slate-400' : 'text-slate-900'}`}>
                  <option value="" className="text-slate-400">Select Type</option>
                  <option value="Domestic South" className="text-slate-900">Domestic South</option>
                  <option value="Domestic North" className="text-slate-900">Domestic North</option>
                  <option value="International" className="text-slate-900">International</option>
                  <option value="Asian Country" className="text-slate-900">Asian Country</option>
                  <option value="European Country" className="text-slate-900">European Country</option>
                  <option value="North East" className="text-slate-900">North East</option>
                  <option value="Pilgrim" className="text-slate-900">Pilgrim</option>
                  {destinationType === "Rare" && (
                    <option value="Rare" disabled>Rare (previously saved)</option>
                  )}
                  <option value="Others" className="text-slate-900">Others</option>
                  <option value="Group" className="text-slate-900">Group</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Expected Travel Date</label>
                <input type="date" value={travelDate} onChange={e => setTravelDate(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Departure City</label>
              <input type="text" value={departureCity} onChange={e => setDepartureCity(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Customer Location</label>
              <input type="text" value={customerLocation} onChange={e => setCustomerLocation(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Adults</label>
              <input type="number" min="1" value={adults} onChange={e => setAdults(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Children</label>
              <input type="number" min="0" value={children} onChange={e => setChildren(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>

          {childAges.length > 0 && (
            <div className="mt-6 pt-4 border-t border-slate-100">
              <h4 className="text-sm font-[600] text-slate-800 mb-3">Children Ages</h4>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {childAges.map((age, index) => (
                  <div key={index}>
                    <label className="block text-sm font-medium text-slate-700 mb-1">Child {index + 1} Age</label>
                    <input
                      type="number"
                      min="0.5"
                      max="100"
                      step="any"
                      value={age}
                      onChange={e => {
                        const newAges = [...childAges];
                        newAges[index] = e.target.value;
                        setChildAges(newAges);
                      }}
                      className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Enter age (0.5 to 100)"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Lead Details */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] border-b pb-2">Lead Qualification</h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Group Type</label>
              <select value={groupType || ""} onChange={e => setGroupType(e.target.value)} className={`w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${!groupType ? 'text-slate-400' : 'text-slate-900'}`}>
                <option value="" className="text-slate-400">Select Group Type</option>
                <option value="Family" className="text-slate-900">Family</option>
                <option value="Couple" className="text-slate-900">Couple</option>
                <option value="Honeymoon" className="text-slate-900">Honeymoon</option>
                <option value="Friends" className="text-slate-900">Friends</option>
                <option value="Solo" className="text-slate-900">Solo</option>
                <option value="Group Departure" className="text-slate-900">Group Departure</option>
                <option value="Others" className="text-slate-900">Others</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lead Source</label>
              <select value={leadSource || ""} onChange={e => setLeadSource(e.target.value)} className={`w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${!leadSource ? 'text-slate-400' : 'text-slate-900'}`}>
                <option value="" className="text-slate-400">Select Lead Source</option>
                <option value="Meta Ads" className="text-slate-900">Meta Ads</option>
                <option value="Social Media" className="text-slate-900">Social Media</option>
                <option value="Website" className="text-slate-900">Website</option>
                <option value="WhatsApp" className="text-slate-900">WhatsApp</option>
                <option value="Walk-in" className="text-slate-900">Walk-in</option>
                <option value="Referral" className="text-slate-900">Referral</option>
                <option value="Calls" className="text-slate-900">Calls</option>
                <option value="Existing" className="text-slate-900">Existing</option>
                <option value="Own" className="text-slate-900">Own</option>
                <option value="Other" className="text-slate-900">Other</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lead Priority</label>
              <select value={priority || ""} onChange={e => setPriority(e.target.value)} className={`w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 ${!priority ? 'text-slate-400' : 'text-slate-900'}`}>
                <option value="" className="text-slate-400">Select Lead Priority</option>
                <option value="HIGH" className="text-slate-900">High</option>
                <option value="MEDIUM" className="text-slate-900">Medium</option>
                <option value="LOW" className="text-slate-900">Low</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Status</label>
              <select value={status} onChange={e => setStatus(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500">
                {status && !LEAD_STATUS_OPTIONS.some((opt) => opt.value === status) && (
                  <option value={status}>{getLeadStatusLabel(status)}</option>
                )}
                {LEAD_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Assignment & Remarks */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] border-b pb-2">Assignment & Instructions</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Branch *</label>
              {(currentUser?.role === "EMPLOYEE" || currentUser?.role === "FREELANCE") ? (
                <input type="text" disabled value={branches.find(b => b.id === branchId)?.branch_name || "Unassigned"} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-500 cursor-not-allowed" />
              ) : (
                <select required value={branchId} disabled={currentUser?.role === "TEAM_LEADER"} onChange={e => {
                  setBranchId(e.target.value);
                  setTeamLeaderId("");
                  setEmployeeId("");
                }} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100">
                  <option value="" disabled>Select Branch</option>
                  {branches.map(b => (
                    <option key={b.id} value={b.id}>{b.branch_name}</option>
                  ))}
                </select>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Team Leader / Leads Allocator</label>
              {(currentUser?.role === "EMPLOYEE" || currentUser?.role === "FREELANCE") ? (
                <input type="text" disabled value={allUsers.find(u => u.id === teamLeaderId)?.name || "Unassigned"} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-500 cursor-not-allowed" />
              ) : (
                <>
                  <select value={teamLeaderId} disabled={!branchId} onChange={e => {
                    setTeamLeaderId(e.target.value);
                    setEmployeeId("");
                  }} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100">
                    <option value="">Select Team Leader / Leads Allocator</option>
                    {teamLeaders.map(tl => (
                      <option key={tl.id} value={tl.id}>{tl.name}</option>
                    ))}
                    {teamLeaderId && !teamLeaders.find(tl => tl.id === teamLeaderId) && allUsers.find(u => u.id === teamLeaderId) && (
                      <option key={teamLeaderId} value={teamLeaderId}>{allUsers.find(u => u.id === teamLeaderId)?.name}</option>
                    )}
                  </select>

                </>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Employee</label>
              {(currentUser?.role === "EMPLOYEE" || currentUser?.role === "FREELANCE") ? (
                <input type="text" disabled value={allUsers.find(u => u.id === employeeId)?.name || "Unassigned"} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-500 cursor-not-allowed" />
              ) : (
                <select value={employeeId} disabled={!branchId} onChange={e => setEmployeeId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100">
                  <option value="ASSIGN_MYSELF" className="font-semibold text-indigo-700 font-medium">Assign Myself</option>
                  <option value="">Leave Unassigned</option>
                  {employees
                    .filter(emp => !teamLeaderId || emp.team_leader_id === teamLeaderId)
                    .map(emp => (
                      <option key={emp.id} value={emp.id}>{emp.name}</option>
                    ))}
                  {employeeId && employeeId !== "ASSIGN_MYSELF" && !employees.filter(emp => !teamLeaderId || emp.team_leader_id === teamLeaderId).find(emp => emp.id === employeeId) && allUsers.find(u => u.id === employeeId) && (
                    <option key={employeeId} value={employeeId}>{allUsers.find(u => u.id === employeeId)?.name}</option>
                  )}
                </select>
              )}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Add Remark</label>
            <textarea
              rows={3}
              value={adminRemark}
              onChange={e => setAdminRemark(e.target.value)}
              placeholder="E.g. Reassigned due to shift change."
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-slate-200">
          <button
            type="button"
            onClick={handleBack}
            className="w-full sm:w-auto px-6 py-3 sm:py-2 border border-slate-300 rounded-md text-slate-700 font-medium hover:bg-slate-50 transition text-center"
          >
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="w-full sm:w-auto px-6 py-3 sm:py-2 bg-[#081F3A] text-white rounded-md font-medium hover:bg-[#0B2B52] transition shadow-sm disabled:opacity-50 text-center">
            {isSubmitting ? "Saving..." : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}
