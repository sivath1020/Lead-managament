import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { sendPushNotification } from "@/app/lib/push";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER" && session.role !== "TEAM_LEADER")) {
      return NextResponse.json({ error: "Forbidden: Not Authorized" }, { status: 403 });
    }

    const user = await prisma.user.findUnique({ where: { id: session.id as string } });
    if (!user) {
      return NextResponse.json({ error: "Invalid User" }, { status: 400 });
    }

    const body = await request.json();
    const { lead_ids, employee_id } = body;

    if (!Array.isArray(lead_ids) || lead_ids.length === 0 || !employee_id) {
      return NextResponse.json(
        { error: "lead_ids array and employee_id are required" },
        { status: 400 }
      );
    }

    const targetEmployeeId = employee_id === "ASSIGN_MYSELF" ? user.id : employee_id;
    const isSelfAssign = session.role === "TEAM_LEADER" && targetEmployeeId === user.id;

    let targetUser: any = null;
    if (isSelfAssign) {
      if (!user.active) {
        return NextResponse.json({ error: "Invalid User" }, { status: 400 });
      }
      targetUser = user;
    } else {
      const employee = await prisma.user.findUnique({ where: { id: targetEmployeeId, role: { in: ["EMPLOYEE", "FREELANCE"] } } });
      if (!employee || !employee.active) {
        return NextResponse.json({ error: "Invalid Employee" }, { status: 400 });
      }

      if (session.role === "TEAM_LEADER" && employee.branch_id !== user.branch_id) {
        return NextResponse.json({ error: "Invalid Employee for your branch" }, { status: 400 });
      }
      if (session.role === "TEAM_LEADER" && employee.team_leader_id !== user.id) {
        return NextResponse.json({ error: "Invalid Employee for your team" }, { status: 403 });
      }
      targetUser = employee;
    }

    // Verify all leads belong to this TL
    const existingLeads = await prisma.lead.findMany({
      where: { id: { in: lead_ids } },
      include: { employee: true }
    });

    if (existingLeads.length === 0) {
      return NextResponse.json({ error: "No valid leads found" }, { status: 400 });
    }

    if (session.role === "TEAM_LEADER") {
      const invalidLeads = existingLeads.filter(l => l.team_leader_id !== session.id);
      if (invalidLeads.length > 0) {
        return NextResponse.json({ error: "Forbidden: Some leads do not belong to you" }, { status: 403 });
      }
    }

    const result = await prisma.$transaction(async (tx) => {
      // Update leads
      await tx.lead.updateMany({
        where: { id: { in: lead_ids } },
        data: {
          employee_id: targetEmployeeId
        }
      });

      // Create activities
      const activities = existingLeads.map(lead => ({
        lead_id: lead.id,
        user_id: session.id as string,
        action: lead.employee_id === null ? "EMPLOYEE_ASSIGNED" : "EMPLOYEE_REASSIGNED",
        old_value: lead.employee?.name || "Unassigned",
        new_value: targetUser.name,
      }));

      await tx.leadActivity.createMany({ data: activities });

      // Create notifications for the employee
      for (const lead of existingLeads) {
        await tx.notification.upsert({
          where: {
            external_task_id_event_type: {
              external_task_id: lead.id,
              event_type: "LEAD_ASSIGNED"
            }
          },
          update: {
            user_id: targetEmployeeId,
            employee_id: targetEmployeeId,
            title: "New Lead Assigned",
            message: `You have been assigned a new lead: ${lead.customer_name}`,
            is_read: false
          },
          create: {
            user_id: targetEmployeeId,
            employee_id: targetEmployeeId,
            event_type: "LEAD_ASSIGNED",
            external_task_id: lead.id,
            title: "New Lead Assigned",
            message: `You have been assigned a new lead: ${lead.customer_name}`,
            lead_id: lead.id,
            is_read: false
          }
        });

        sendPushNotification(targetEmployeeId, {
          title: "Aspire CRM - New Lead",
          body: `${lead.lead_number} - ${lead.destination || "Unknown Destination"} has been assigned to you.`,
          url: `/dashboard/leads/${lead.id}`,
        }).catch(console.error);
      }

      return { updatedCount: existingLeads.length };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Error in bulk assigning leads to employee:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
