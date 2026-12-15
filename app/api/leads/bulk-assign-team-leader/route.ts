import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN")) {
      return NextResponse.json({ error: "Forbidden: Admins and Sub Admins only" }, { status: 403 });
    }

    const body = await request.json();
    const { lead_ids, branch_id, team_leader_id } = body;

    if (!Array.isArray(lead_ids) || lead_ids.length === 0 || !branch_id || !team_leader_id) {
      return NextResponse.json(
        { error: "lead_ids array, branch_id, and team_leader_id are required" },
        { status: 400 }
      );
    }

    // Validate branch and TL
    const branch = await prisma.branch.findUnique({ where: { id: branch_id } });
    if (!branch || !branch.active) {
      return NextResponse.json({ error: "Invalid or inactive branch" }, { status: 400 });
    }

    const teamLeader = await prisma.user.findUnique({ where: { id: team_leader_id, role: "TEAM_LEADER", branch_id } });
    if (!teamLeader || !teamLeader.active) {
      return NextResponse.json({ error: "Invalid Team Leader for selected branch" }, { status: 400 });
    }

    // Find all leads being updated to get their old values for logging
    const existingLeads = await prisma.lead.findMany({
      where: { id: { in: lead_ids } },
      include: { team_leader: true, employee: true }
    });

    if (existingLeads.length === 0) {
      return NextResponse.json({ error: "No valid leads found" }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      // Update leads
      await tx.lead.updateMany({
        where: { id: { in: lead_ids } },
        data: {
          branch_id,
          team_leader_id,
          employee_id: null, // Clear employee on admin bulk reassignment
        }
      });

      // Create activities
      const activities = existingLeads.flatMap(lead => {
        const changes = [];
        if (lead.team_leader_id !== team_leader_id) {
          changes.push({
            lead_id: lead.id,
            user_id: session.id as string,
            action: "TEAM_LEADER_CHANGED",
            old_value: lead.team_leader?.name || "Unassigned",
            new_value: teamLeader.name,
          });
        } else {
           changes.push({
            lead_id: lead.id,
            user_id: session.id as string,
            action: "TEAM_LEADER_ASSIGNED",
            old_value: lead.team_leader?.name || "Unassigned",
            new_value: teamLeader.name,
          });
        }
        if (lead.employee_id !== null) {
          changes.push({
            lead_id: lead.id,
            user_id: session.id as string,
            action: "EMPLOYEE_REMOVED",
            old_value: lead.employee?.name || "Unassigned",
            new_value: "Unassigned",
          });
        }
        return changes;
      });

      if (activities.length > 0) {
        await tx.leadActivity.createMany({ data: activities });
      }

      return { updatedCount: existingLeads.length };
    });

    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    console.error("Error in bulk assigning leads to team leader:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
