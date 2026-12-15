import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { sanitizeLeadsForUser } from "@/app/lib/leadPrivacy";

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
      leadWhere.created_at = {
        gte: new Date(startDate),
        lte: new Date(new Date(endDate).setHours(23, 59, 59, 999))
      };
    }
    if (branchId) leadWhere.branch_id = branchId;
    if (teamLeaderId) leadWhere.team_leader_id = teamLeaderId;
    if (employeeId) {
      if (employeeId.startsWith("TL:")) {
        const tlId = employeeId.substring(3);
        if (session.role !== "TEAM_LEADER") {
          leadWhere.team_leader_id = tlId;
        }
        const effectiveTlId = session.role === "TEAM_LEADER" ? session.id : tlId;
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
    } else if (session.role === "MANAGER" && session.branch_id) {
      leadWhere.branch_id = session.branch_id;
    }

    const leads = await prisma.lead.findMany({
      where: leadWhere,
      orderBy: { created_at: 'desc' },
      include: {
        branch: { select: { branch_name: true } },
        team_leader: { select: { name: true } },
        employee: { select: { name: true } }
      }
    });

    // Mask sensitive data BEFORE sending to frontend
    const sanitizedLeads = sanitizeLeadsForUser(leads as any, session as any) as typeof leads;

    return NextResponse.json({ success: true, leads: sanitizedLeads });

  } catch (error) {
    console.error("Export Error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
