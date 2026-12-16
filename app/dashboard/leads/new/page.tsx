"use client";

import { useState, useEffect, Suspense } from "react";
import { useToast } from "@/app/components/ToastProvider";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import { cleanLeadPhoneInput, leadPhoneHint, leadPhonePattern, limitLeadPhoneInput } from "@/app/lib/leadPhoneInput";
import { ArrowLeft } from "lucide-react";
import { getLeadListRouteForRole } from "../../../lib/navigation";

function NewLeadForm() {
  const { success, error: toastError, warning } = useToast();
  const router = useRouter();
  const searchParams = useSearchParams();
  const metaLeadId = searchParams.get("metaLeadId");

  const [assignedMetaInfo, setAssignedMetaInfo] = useState<{
    campaignLabel: string;
    formId: string;
    lastThreeDigits: string;
    status: string;
  } | null>(null);
  
  // Basic Info
  const [customerName, setCustomerName] = useState("");
  const [phone, setPhone] = useState("");
  const [whatsapp, setWhatsapp] = useState("");
  const [email, setEmail] = useState("");
  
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
  
  // Assignment
  const [branchId, setBranchId] = useState("");
  const [teamLeaderId, setTeamLeaderId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  
  // Admin Remark
  const [adminRemark, setAdminRemark] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Dynamic Data
  const [branches, setBranches] = useState<any[]>([]);
  const [teamLeaders, setTeamLeaders] = useState<any[]>([]);
  const [employees, setEmployees] = useState<any[]>([]);
  const [allUsers, setAllUsers] = useState<any[]>([]);
  const [currentUser, setCurrentUser] = useState<any>(null);

  // Load Meta Lead info if metaLeadId is provided
  useEffect(() => {
    if (!metaLeadId) return;

    fetch(`/api/unassigned-leads/${metaLeadId}`)
      .then(res => res.json())
      .then(data => {
        if (data.error) {
          warning(data.error);
          return;
        }
        const lead = data.lead;
        if (!lead) return;

        if (lead.status === "ASSIGNED") {
          warning("Notice: This Meta lead has already been assigned.");
        }

        setAssignedMetaInfo({
          campaignLabel: lead.campaign_label || "Meta Ads",
          formId: lead.form_id || "—",
          lastThreeDigits: lead.last_three_digits || "—",
          status: lead.status
        });

        if (lead.customer_name) setCustomerName(lead.customer_name);
        if (lead.phone_number) setPhone(cleanLeadPhoneInput(lead.phone_number));
        if (lead.email) setEmail(lead.email);
        if (lead.destination) setDestination(lead.destination);
        setLeadSource("Meta Ads");

        if (Array.isArray(lead.raw_form_data)) {
          const findVal = (keywords: string[]) => {
            for (const kw of keywords) {
              const f = lead.raw_form_data.find((item: any) => 
                item.name?.toLowerCase().includes(kw) || item.label?.toLowerCase().includes(kw)
              );
              if (f && f.value) return String(f.value).trim();
            }
            return "";
          };

          const whatsappVal = findVal(["whatsapp"]);
          if (whatsappVal) setWhatsapp(cleanLeadPhoneInput(whatsappVal));

          const cityVal = findVal(["departure", "city"]);
          if (cityVal) setDepartureCity(cityVal);

          const adultsVal = findVal(["adult"]);
          if (adultsVal) {
            const num = parseInt(adultsVal.replace(/[^0-9]/g, ""), 10);
            if (!isNaN(num) && num > 0) setAdults(num.toString());
          }

          const childrenVal = findVal(["children", "child"]);
          if (childrenVal) {
            const num = parseInt(childrenVal.replace(/[^0-9]/g, ""), 10);
            if (!isNaN(num) && num >= 0) setChildren(num.toString());
          }
        }
      })
      .catch(console.error);
  }, [metaLeadId]);

  useEffect(() => {
    // Fetch Current User
    fetch("/api/auth/me")
      .then(res => res.json())
      .then(data => {
        if (data && data.role) {
          if (data.role === "EMPLOYEE" || data.role === "FREELANCE") {
            router.push("/dashboard");
            return;
          }
          setCurrentUser(data);
          if (data.role === "TEAM_LEADER" && data.branch_id) {
            setBranchId(data.branch_id);
            // setTeamLeaderId(data.id); // No longer automatically assign Team Leader
          }
        }
      })
      .catch(console.error);

    // Fetch Branches
    fetch("/api/branches")
      .then(res => res.json())
      .then(data => setBranches(Array.isArray(data) ? data : []))
      .catch(console.error);
  }, []);

  useEffect(() => {
    if (!branchId) {
      setTeamLeaders([]);
      setEmployees([]);
      setTeamLeaderId("");
      setEmployeeId("");
      return;
    }

    // Fetch Team Leaders for selected branch
    fetch(`/api/users?role=TEAM_LEADER&branch_id=${branchId}`)
      .then(res => res.json())
      .then(data => {
        const tls = Array.isArray(data) ? data : [];
        setTeamLeaders(tls);
        if (!tls.find(tl => tl.id === teamLeaderId)) {
          setTeamLeaderId("");
        }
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
        if (!emps.find(emp => emp.id === employeeId)) {
          setEmployeeId("");
        }
      })
      .catch(console.error);
  }, [branchId]);

  useEffect(() => {
    if (employeeId) {
      const validEmps = employees.filter(emp => !teamLeaderId || emp.team_leader_id === teamLeaderId);
      if (!validEmps.find(emp => emp.id === employeeId)) {
        setEmployeeId("");
      }
    }
  }, [teamLeaderId, employees]);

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
      branch_id: branchId || null,
      team_leader_id: teamLeaderId || null,
      employee_id: employeeId || null,
      admin_remark: adminRemark,
      meta_lead_id: metaLeadId || undefined,
    };
    
    try {
      const res = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to create lead");
      }

      success("Lead created successfully");
      router.push(`/dashboard/leads/${data.lead.id}`);
    } catch (error: any) {
      console.error(error);
      toastError(error.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 pb-12">
      {/* Back to Unassigned Leads Button */}
      {metaLeadId && (
        <div>
          <Link
            href="/dashboard/leads/unassigned"
            className="crm-round-control inline-flex items-center gap-2 px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs md:text-sm font-semibold transition-all shadow-xs hover:border-slate-400 group"
          >
            <ArrowLeft size={16} className="transition-transform group-hover:-translate-x-0.5 text-slate-500 group-hover:text-slate-800" />
            <span>Back to Unassigned Leads</span>
          </Link>
        </div>
      )}

      <div className="flex justify-between items-center">
        <h1 className="text-[26px] md:text-[30px] font-bold leading-tight tracking-[-0.02em] text-[#081F3A]">Create New Lead</h1>
      </div>

      {assignedMetaInfo && (
        <div className="bg-gradient-to-r from-blue-50/90 via-indigo-50/70 to-slate-50 border border-blue-200/80 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-[#081F3A] text-[#D9AE32] shadow-xs">
              Campaign: {assignedMetaInfo.campaignLabel}
            </span>
            <span className="text-xs text-slate-600">
              Meta Form ID: <strong className="font-mono text-slate-800 font-semibold">{assignedMetaInfo.formId}</strong>
              {assignedMetaInfo.lastThreeDigits && assignedMetaInfo.lastThreeDigits !== "—" && (
                <span className="ml-1.5 text-blue-700 font-semibold">(#{assignedMetaInfo.lastThreeDigits})</span>
              )}
            </span>
          </div>
          <div className="flex items-center gap-2">
            <span className={`text-xs font-semibold px-2.5 py-1 rounded-md ${
              assignedMetaInfo.status === "ASSIGNED" 
                ? "bg-amber-100 text-amber-800 border border-amber-200" 
                : "bg-blue-100 text-blue-800 border border-blue-200"
            }`}>
              {assignedMetaInfo.status === "ASSIGNED" ? "⚠️ Already Assigned" : "✨ Assigning Incoming Meta Lead"}
            </span>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        
        {/* Basic Information */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] border-b pb-2">Basic Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lead ID</label>
              <input type="text" disabled value="Auto-generated" className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-500" />
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Lead Received Date</label>
              <input type="date" disabled value={new Date().toISOString().split('T')[0]} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-slate-100 text-slate-500" />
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
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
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
          </div>
        </div>

        {/* Assignment & Remarks */}
        <div className="bg-white p-6 rounded-lg shadow-sm border border-slate-200 space-y-4">
          <h3 className="text-[17px] md:text-[20px] font-[650] leading-snug text-[#081F3A] border-b pb-2">Assignment & Instructions</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Branch *</label>
              <select required value={branchId} disabled={currentUser?.role === "TEAM_LEADER"} onChange={e => setBranchId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100">
                <option value="" disabled>Select Branch</option>
                {branches.map(b => (
                  <option key={b.id} value={b.id}>{b.branch_name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Team Leader / Leads Allocator</label>
              <select value={teamLeaderId} onChange={(e) => { setTeamLeaderId(e.target.value); setEmployeeId(""); }} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-[#D9AE32]">
                <option value="">Select Team Leader / Leads Allocator</option>
                {teamLeaders.map(tl => (
                  <option key={tl.id} value={tl.id}>{tl.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-slate-700 mb-1">Employee</label>
              <select value={employeeId} disabled={!branchId} onChange={e => setEmployeeId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100">
                <option value="ASSIGN_MYSELF" className="font-semibold text-indigo-700 font-medium">Assign Myself</option>
                <option value="">Leave Unassigned</option>
                {employees
                  .filter(emp => !teamLeaderId || emp.team_leader_id === teamLeaderId)
                  .map(emp => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Admin Remark / Lead Requirement</label>
            <textarea 
              rows={4} 
              value={adminRemark}
              onChange={e => setAdminRemark(e.target.value)}
              placeholder="E.g. Customer is looking for Thailand Bangkok + Pattaya package for 4 adults. Please contact before 5 PM." 
              className="w-full px-3 py-2 border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>
        </div>

        <div className="flex flex-col sm:flex-row justify-end gap-3 pt-4 border-t border-slate-200">
          <button type="button" onClick={() => router.push(getLeadListRouteForRole(currentUser?.role))} className="w-full sm:w-auto px-6 py-3 sm:py-2 border border-slate-300 rounded-md text-slate-700 font-medium hover:bg-slate-50 transition text-center">
            Cancel
          </button>
          <button type="submit" disabled={isSubmitting} className="crm-add-button crm-lead-create w-full hover:bg-blue-700 disabled:opacity-50 sm:w-auto">
            {isSubmitting ? "Creating..." : assignedMetaInfo ? "Assign & Create Lead" : "Create Lead"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default function NewLeadPage() {
  return (
    <Suspense fallback={<div className="max-w-4xl mx-auto p-12 text-center text-slate-500">Loading lead assignment form...</div>}>
      <NewLeadForm />
    </Suspense>
  );
}
