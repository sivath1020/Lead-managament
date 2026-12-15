import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

export async function GET(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER" && session.role !== "TEAM_LEADER" && session.role !== "EMPLOYEE" && session.role !== "FREELANCE")) {
      return NextResponse.json({ error: "Forbidden: Unauthorized access" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const branchId = searchParams.get("branchId");
    const teamLeaderId = searchParams.get("teamLeaderId");
    const employeeId = searchParams.get("employeeId");
    const statusParam = searchParams.get("status");
    const leadSource = searchParams.get("leadSource");
    const destination = searchParams.get("destination");

    // Base Lead Filter
    const leadWhere: any = {};
    if (startDate && endDate) {
      // Using created_at for lead date filtering
      leadWhere.created_at = {
        gte: new Date(startDate),
        lte: new Date(new Date(endDate).setHours(23, 59, 59, 999))
      };
    }
    let isTlEmployeeFilter = false;
    let selectedTlId: string | null = null;
    if (branchId) leadWhere.branch_id = branchId;
    if (teamLeaderId) leadWhere.team_leader_id = teamLeaderId;
    if (employeeId) {
      if (employeeId.startsWith("TL:")) {
        isTlEmployeeFilter = true;
        selectedTlId = employeeId.substring(3);
        if (session.role !== "TEAM_LEADER") {
          leadWhere.team_leader_id = selectedTlId;
        }
        const effectiveTlId = session.role === "TEAM_LEADER" ? session.id : selectedTlId;
        leadWhere.OR = [
          { employee_id: null },
          { employee_id: effectiveTlId }
        ];
      } else {
        const rawEmpId = employeeId.startsWith("EMP:") ? employeeId.substring(4) : employeeId;
        leadWhere.employee_id = rawEmpId;
      }
    }
    if (statusParam) leadWhere.status = statusParam;
    if (leadSource) leadWhere.lead_source = leadSource;
    if (destination) leadWhere.destination = destination;

    // Role-based scoping overrides to ensure data security
    if (session.role === "EMPLOYEE" || session.role === "FREELANCE") {
      leadWhere.employee_id = session.id;
    } else if (session.role === "TEAM_LEADER") {
      if (!session.branch_id) {
        return NextResponse.json({ error: "No branch assigned. Report access denied." }, { status: 403 });
      }
      // Forcibly override to the authenticated user's branch
      leadWhere.branch_id = session.branch_id;
      // Retain existing permission model restricting to their own team
      leadWhere.team_leader_id = session.id;
    }

    // Fetch leads and their activities/remarks
    const leads = await prisma.lead.findMany({
      where: leadWhere,
      select: {
        id: true,
        status: true,
        lead_source: true,
        destination: true,
        created_at: true,
        updated_at: true,
        branch_id: true,
        team_leader_id: true,
        employee_id: true,
        branch: { select: { branch_name: true } },
        team_leader: { select: { name: true } },
        employee: { select: { name: true } },
        remarks: {
          select: {
            id: true,
            followup_type: true,
            plans_sent: true,
            created_at: true,
            created_by: true,
          }
        }
      }
    });

    // We can also filter the remarks by date separately if we want to accurately reflect "follow-ups in this date range",
    // but typically if a lead matches the date range, we count its follow-ups, or we filter remarks globally.
    // The requirement says: "For follow-up activity: use LeadRemark/follow-up created timestamp."
    // We will filter the remarks array in memory based on the date range, or we can fetch remarks matching the date range separately.
    // Given the request asks to show Employee Performance based on existing assignments, we'll process the data we fetched.

    let filteredRemarksDateRange: { gte?: Date, lte?: Date } | null = null;
    if (startDate && endDate) {
      filteredRemarksDateRange = {
        gte: new Date(startDate),
        lte: new Date(new Date(endDate).setHours(23, 59, 59, 999))
      };
    }

    const summary = {
      total: leads.length,
      assigned: 0,
      newLead: 0,
      contacted: 0,
      notResponded: 0,
      hold: 0,
      followUp: 0,
      converted: 0,
      lost: 0,
      cold: 0,
      hot: 0,
      activeLeads: 0,
      totalFollowups: 0,
      conversionRate: "0.0",
      lostRate: "0.0"
    };

    const empMap: Record<string, any> = {};
    const tlMap: Record<string, any> = {};
    const branchMap: Record<string, any> = {};

    leads.forEach(l => {
      const st = (l.status || "").toUpperCase();
      let isConverted = false;
      let isLost = false;

      if (st === "ASSIGNED") summary.assigned++;
      else if (st === "NOT STARTED" || st === "NOT_STARTED" || st === "NEW LEAD" || st === "NEW_LEAD") summary.newLead++;
      else if (st === "CONTACTED") summary.contacted++;
      else if (st === "NOT RESPONDED" || st === "NOT_RESPONDED") summary.notResponded++;
      else if (st === "HOLD") summary.hold++;
      else if (st === "FOLLOW-UP" || st === "FOLLOW_UP") summary.followUp++;
      else if (st === "HOT") { summary.hot++; }
      else if (st === "COLD") { summary.cold++; }
      else if (st === "CONVERTED") { summary.converted++; isConverted = true; }
      else if (st === "LOST") { summary.lost++; isLost = true; }
      
      if (!isConverted && !isLost && st !== "COLD") summary.activeLeads++;

      // Remarks Processing
      let leadRemarks = l.remarks;
      if (filteredRemarksDateRange) {
        leadRemarks = leadRemarks.filter(r => r.created_at >= filteredRemarksDateRange!.gte! && r.created_at <= filteredRemarksDateRange!.lte!);
      }
      summary.totalFollowups += leadRemarks.length;

      let leadCalls = 0;
      let leadWhatsApp = 0;
      let leadPlansSentYes = 0;
      let leadPlansSentNo = 0;

      leadRemarks.forEach(r => {
        if (r.followup_type === "CALL") leadCalls++;
        else if (r.followup_type === "WHATSAPP") leadWhatsApp++;
        else if (r.followup_type === "CALL_AND_WHATSAPP") { leadCalls++; leadWhatsApp++; }
        if (r.plans_sent === true) leadPlansSentYes++;
        else if (r.plans_sent === false) leadPlansSentNo++;
      });

      // Employee Aggregation
      const effectiveEmpId = l.employee_id || (isTlEmployeeFilter && selectedTlId ? selectedTlId : null);
      if (effectiveEmpId) {
        if (!empMap[effectiveEmpId]) {
          empMap[effectiveEmpId] = {
            id: effectiveEmpId,
            name: l.employee?.name || (isTlEmployeeFilter && selectedTlId ? `${l.team_leader?.name || "Team Leader"} (Team Leader)` : "Unknown"),
            branch: l.branch?.branch_name || "Unknown",
            teamLeader: l.team_leader?.name || "Unknown",
            totalAssigned: 0, assigned: 0, new: 0, contacted: 0, notResponded: 0, hold: 0, followUp: 0, hot: 0, converted: 0, lost: 0, cold: 0,
            followups: 0, calls: 0, whatsapp: 0, plansSentYes: 0, plansSentNo: 0
          };
        }
        const e = empMap[effectiveEmpId];
        e.totalAssigned++;
        if (st === "ASSIGNED") e.assigned++;
        else if (st === "NOT STARTED" || st === "NOT_STARTED" || st === "NEW LEAD" || st === "NEW_LEAD") e.new++;
        else if (st === "CONTACTED") e.contacted++;
        else if (st === "NOT RESPONDED" || st === "NOT_RESPONDED") e.notResponded++;
        else if (st === "HOLD") e.hold++;
        else if (st === "FOLLOW-UP" || st === "FOLLOW_UP") e.followUp++;
        else if (st === "HOT") e.hot++;
        else if (st === "COLD") e.cold++;
        else if (isConverted) e.converted++;
        else if (isLost) e.lost++;
        
        e.followups += leadRemarks.length;
        e.calls += leadCalls;
        e.whatsapp += leadWhatsApp;
        e.plansSentYes += leadPlansSentYes;
        e.plansSentNo += leadPlansSentNo;
      }

      // Team Leader Aggregation
      if (l.team_leader_id) {
        if (!tlMap[l.team_leader_id]) {
          tlMap[l.team_leader_id] = {
            id: l.team_leader_id,
            name: l.team_leader?.name || "Unknown",
            branch: l.branch?.branch_name || "Unknown",
            employeesSet: new Set(),
            totalLeads: 0, assigned: 0, new: 0, contacted: 0, notResponded: 0, hold: 0, followUp: 0, hot: 0, converted: 0, lost: 0, cold: 0,
            followups: 0
          };
        }
        const t = tlMap[l.team_leader_id];
        if (l.employee_id) t.employeesSet.add(l.employee_id);
        t.totalLeads++;
        if (st === "ASSIGNED") t.assigned++;
        else if (st === "NOT STARTED" || st === "NOT_STARTED" || st === "NEW LEAD" || st === "NEW_LEAD") t.new++;
        else if (st === "CONTACTED") t.contacted++;
        else if (st === "NOT RESPONDED" || st === "NOT_RESPONDED") t.notResponded++;
        else if (st === "HOLD") t.hold++;
        else if (st === "FOLLOW-UP" || st === "FOLLOW_UP") t.followUp++;
        else if (st === "HOT") t.hot++;
        else if (st === "COLD") t.cold++;
        else if (isConverted) t.converted++;
        else if (isLost) t.lost++;
        
        t.followups += leadRemarks.length;
      }

      // Branch Aggregation
      if (l.branch_id) {
        if (!branchMap[l.branch_id]) {
          branchMap[l.branch_id] = {
            id: l.branch_id,
            name: l.branch?.branch_name || "Unknown",
            tlsSet: new Set(),
            employeesSet: new Set(),
            totalLeads: 0, assigned: 0, new: 0, contacted: 0, notResponded: 0, hold: 0, followUp: 0, hot: 0, converted: 0, lost: 0, cold: 0,
            followups: 0
          };
        }
        const b = branchMap[l.branch_id];
        if (l.team_leader_id) b.tlsSet.add(l.team_leader_id);
        if (l.employee_id) b.employeesSet.add(l.employee_id);
        b.totalLeads++;
        if (st === "ASSIGNED") b.assigned++;
        else if (st === "NOT STARTED" || st === "NOT_STARTED" || st === "NEW LEAD" || st === "NEW_LEAD") b.new++;
        else if (st === "CONTACTED") b.contacted++;
        else if (st === "NOT RESPONDED" || st === "NOT_RESPONDED") b.notResponded++;
        else if (st === "HOLD") b.hold++;
        else if (st === "FOLLOW-UP" || st === "FOLLOW_UP") b.followUp++;
        else if (st === "HOT") b.hot++;
        else if (st === "COLD") b.cold++;
        else if (isConverted) b.converted++;
        else if (isLost) b.lost++;
        
        b.followups += leadRemarks.length;
      }
    });

    if (summary.total > 0) {
      summary.conversionRate = ((summary.converted / summary.total) * 100).toFixed(2);
      summary.lostRate = ((summary.lost / summary.total) * 100).toFixed(2);
    }

    const employeePerformance = Object.values(empMap).map(e => ({
      ...e,
      conversionRate: e.totalAssigned > 0 ? ((e.converted / e.totalAssigned) * 100).toFixed(2) : "0.00",
      lostRate: e.totalAssigned > 0 ? ((e.lost / e.totalAssigned) * 100).toFixed(2) : "0.00"
    })).sort((a, b) => b.totalAssigned - a.totalAssigned);

    const teamLeaderPerformance = Object.values(tlMap).map(t => {
      const numEmployees = t.employeesSet.size;
      const { employeesSet, ...rest } = t;
      return {
        ...rest,
        numEmployees,
        conversionRate: t.totalLeads > 0 ? ((t.converted / t.totalLeads) * 100).toFixed(2) : "0.00",
        lostRate: t.totalLeads > 0 ? ((t.lost / t.totalLeads) * 100).toFixed(2) : "0.00"
      };
    }).sort((a, b) => b.totalLeads - a.totalLeads);

    const branchPerformance = Object.values(branchMap).map(b => {
      const numTls = b.tlsSet.size;
      const numEmployees = b.employeesSet.size;
      const { tlsSet, employeesSet, ...rest } = b;
      return {
        ...rest,
        numTls,
        numEmployees,
        conversionRate: b.totalLeads > 0 ? ((b.converted / b.totalLeads) * 100).toFixed(2) : "0.00",
        lostRate: b.totalLeads > 0 ? ((b.lost / b.totalLeads) * 100).toFixed(2) : "0.00"
      };
    }).sort((a, b) => b.totalLeads - a.totalLeads);

    // Chart Data
    const monthlyTrendMap: Record<string, { total: number, converted: number, lost: number, cold: number }> = {};
    const now = new Date();
    for (let i = 11; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      monthlyTrendMap[key] = { total: 0, converted: 0, lost: 0, cold: 0 };
    }

    leads.forEach(l => {
      const d = new Date(l.created_at);
      const key = d.toLocaleString('default', { month: 'short', year: '2-digit' });
      if (monthlyTrendMap[key]) {
        monthlyTrendMap[key].total++;
        const st = (l.status || "").toUpperCase();
        if (st === "CONVERTED") monthlyTrendMap[key].converted++;
        if (st === "LOST") monthlyTrendMap[key].lost++;
        if (st === "COLD") monthlyTrendMap[key].cold++;
      }
    });

    const monthlyTrend = Object.keys(monthlyTrendMap).map(k => ({
      month: k,
      total: monthlyTrendMap[k].total,
      converted: monthlyTrendMap[k].converted,
      lost: monthlyTrendMap[k].lost,
      cold: monthlyTrendMap[k].cold
    }));

    const sourceMap: Record<string, { total: number, converted: number }> = {};
    leads.forEach(l => {
      const src = l.lead_source || "Other";
      if (!sourceMap[src]) sourceMap[src] = { total: 0, converted: 0 };
      sourceMap[src].total++;
      if ((l.status || "").toUpperCase() === "CONVERTED") sourceMap[src].converted++;
    });
    const leadSourcePerformance = Object.keys(sourceMap)
      .map(k => ({ source: k, ...sourceMap[k] }))
      .sort((a, b) => b.total - a.total);

    return NextResponse.json({
      summary,
      employeePerformance,
      teamLeaderPerformance,
      branchPerformance,
      charts: {
        monthlyTrend,
        leadSourcePerformance
      }
    });
  } catch (error) {
    console.error("Error generating report data:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
