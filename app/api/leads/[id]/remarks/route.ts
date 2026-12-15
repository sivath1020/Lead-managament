import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { isValidLeadStatus } from "@/app/lib/leadStatus";

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const session = await decrypt(sessionCookie);
    if (!session) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Verify session maps to real user
    let dbUser;
    try {
      dbUser = await prisma.user.findUnique({ where: { id: session.id } });
    } catch (e) { }

    if (!dbUser) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    }

    const { id: lead_id } = await params;
    
    // Check lead exists and access control
    const lead = await prisma.lead.findUnique({ where: { id: lead_id } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Access control validation
    if ((dbUser.role === "EMPLOYEE" || dbUser.role === "FREELANCE") && lead.employee_id !== dbUser.id) {
      return NextResponse.json({ error: "Forbidden: Not assigned to this lead" }, { status: 403 });
    }
    if ((dbUser.role === "TEAM_LEADER" || dbUser.role === "LEADS_ALLOCATOR") && lead.employee_id !== dbUser.id && lead.team_leader_id !== dbUser.id) {
      return NextResponse.json({ error: "Forbidden: Lead not personally assigned to you or your team" }, { status: 403 });
    }

    const body = await request.json();
    const { remark, status, followupType, plansSent, nextFollowupDate, nextFollowupTime, isRemarkOnly } = body;

    if (!remark) {
      return NextResponse.json({ error: "Remark text is required" }, { status: 400 });
    }

    const isAdmin = dbUser.role === "ADMIN" || dbUser.role === "SUB_ADMIN" || dbUser.role === "MANAGER" || 
      ((dbUser.role === "TEAM_LEADER" || dbUser.role === "LEADS_ALLOCATOR") && lead.employee_id !== dbUser.id && lead.team_leader_id === dbUser.id);

    if (!isAdmin) {
      if (!status || !isValidLeadStatus(status)) {
        return NextResponse.json({ error: "Valid Lead Status is required" }, { status: 400 });
      }

      if (!followupType || (followupType !== "CALL" && followupType !== "WHATSAPP" && followupType !== "CALL_AND_WHATSAPP" && followupType !== "EMAIL")) {
        return NextResponse.json({ error: "Valid Follow-up Type is required" }, { status: 400 });
      }

      if (typeof plansSent !== "boolean") {
        return NextResponse.json({ error: "Plans Sent must be selected" }, { status: 400 });
      }
    }

    // Determine the permanent plans_sent state
    const existingRemarkWithPlansSent = await prisma.leadRemark.findFirst({
      where: {
        lead_id: lead_id,
        plans_sent: true,
      },
    });

    const hasHistoricallySentPlans = !!existingRemarkWithPlansSent;
    
    let finalPlansSent: boolean | null = isAdmin ? null : plansSent;
    if (hasHistoricallySentPlans) {
      finalPlansSent = true;
    } else if (!isAdmin && plansSent === true) {
      finalPlansSent = true;
    } else if (!isAdmin && plansSent === false) {
      finalPlansSent = false;
    }

    const newStatus = isAdmin ? lead.status : (status || lead.status);
    const isConverted = newStatus.toUpperCase() === "CONVERTED";

    // Execute in transaction
    const result = await prisma.$transaction(async (tx) => {
      // 1. Create the remark
      const leadRemark = await tx.leadRemark.create({
        data: {
          lead_id,
          remark,
          created_by: dbUser.id,
          followup_type: isAdmin ? null : followupType,
          plans_sent: finalPlansSent,
          followup_status: isAdmin ? null : (status || lead.status),
          next_followup_date: isConverted ? null : nextFollowupDate || null,
          next_followup_time: isConverted ? null : nextFollowupTime || null,
        },
      });

      // 2. Update the lead status and followup date/time
      const updateData: any = {
        status: newStatus,
      };

      if (isConverted) {
        updateData.next_followup_date = null;
        updateData.next_followup_time = null;
      } else {
        if (nextFollowupDate) updateData.next_followup_date = new Date(nextFollowupDate);
        if (nextFollowupTime !== undefined) updateData.next_followup_time = nextFollowupTime || null;
      }

      const updatedLead = await tx.lead.update({
        where: { id: lead_id },
        data: updateData
      });

      // 3. Log activity
      const activity = await tx.leadActivity.create({
        data: {
          lead_id,
          user_id: dbUser.id,
          action: "REMARK_ADDED",
          new_value: isAdmin 
            ? `Added remark: ${remark.substring(0, 50)}${remark.length > 50 ? '...' : ''}`
            : `Added remark: ${remark.substring(0, 50)}${remark.length > 50 ? '...' : ''} | Status: ${newStatus}`,
        }
      });

      // 4. Create Notification
      let recipientId: string | null = null;
      if (lead.employee_id && dbUser.id !== lead.employee_id) {
        recipientId = lead.employee_id;
      } else if (dbUser.id === lead.employee_id && lead.team_leader_id) {
        recipientId = lead.team_leader_id;
      } else if (!lead.employee_id && lead.team_leader_id && dbUser.id !== lead.team_leader_id) {
        recipientId = lead.team_leader_id;
      }

      if (recipientId) {
        await tx.notification.create({
          data: {
            user_id: recipientId,
            employee_id: recipientId,
            event_type: "LEAD_REMARK",
            external_task_id: leadRemark.id,
            lead_id: lead.id,
            title: `New remark on Lead ${lead.lead_number}`,
            message: `Added by ${dbUser.role === 'ADMIN' ? 'Admin' : dbUser.role === 'SUB_ADMIN' ? 'Sub Admin' : dbUser.role === 'MANAGER' ? 'Manager' : dbUser.role === 'TEAM_LEADER' ? 'Team Leader' : dbUser.role === 'FREELANCE' ? 'Freelance' : 'Employee'}`
          }
        });
      }

      return { leadRemark, updatedLead, activity };
    });

    return NextResponse.json({ success: true, ...result }, { status: 201 });
  } catch (error) {
    console.error("Error saving remark:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
