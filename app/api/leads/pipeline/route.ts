import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

const PIPELINE_COLUMNS = [
  { id: "Not Started", statuses: ["Not Started", "NOT_STARTED", "New Lead", "NEW_LEAD", "Assigned", "ASSIGNED"] },
  { id: "Contacted", statuses: ["Contacted", "CONTACTED"] },
  { id: "Hold", statuses: ["Hold", "HOLD"] },
  { id: "Follow-up", statuses: ["Follow-up", "FOLLOW_UP"] },
  { id: "Cold", statuses: ["Cold", "COLD"] },
  { id: "Converted", statuses: ["Converted", "CONVERTED"] },
];

const pipelineLeadSelect = {
  id: true,
  lead_number: true,
  customer_name: true,
  phone: true,
  destination: true,
  created_at: true,
  status: true,
  team_leader_id: true,
  employee_id: true,
};

export async function GET(request: Request) {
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

    const andConditions: any[] = [];

    // Role-based visibility
    if (session.role === "EMPLOYEE" || session.role === "FREELANCE") {
      andConditions.push({ employee_id: session.id });
    } else if (session.role === "TEAM_LEADER") {
      andConditions.push({ team_leader_id: session.id });
    } else if (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || searchParams.get("q");
    const teamMember = searchParams.get("teamMember");
    const time = searchParams.get("time");
    const statusColumn = searchParams.get("statusColumn");
    const skipParam = searchParams.get("skip");
    const takeParam = searchParams.get("take");

    // Search query across all matching fields in database
    if (search && search.trim()) {
      const q = search.trim();
      andConditions.push({
        OR: [
          { customer_name: { contains: q } },
          { phone: { contains: q } },
          { destination: { contains: q } },
          { lead_number: { contains: q } },
        ]
      });
    }

    // Team member filter
    if (teamMember && teamMember !== "all") {
      andConditions.push({
        OR: [
          { team_leader_id: teamMember },
          { employee_id: teamMember }
        ]
      });
    }

    // Time filter
    if (time && time !== "all") {
      const now = new Date();
      if (time === "today") {
        const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
        const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        andConditions.push({ created_at: { gte: start, lte: end } });
      } else if (time === "this_week") {
        const start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
        andConditions.push({ created_at: { gte: start } });
      } else if (time === "this_month") {
        const start = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
        const end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        andConditions.push({ created_at: { gte: start, lte: end } });
      }
    }

    const baseWhere = andConditions.length > 0 ? { AND: andConditions } : {};

    // Single Column "Load More" Request
    if (statusColumn) {
      const targetCol = PIPELINE_COLUMNS.find(c => c.id === statusColumn);
      if (!targetCol) {
        return NextResponse.json({ error: "Invalid status column" }, { status: 400 });
      }

      const colWhere = {
        ...baseWhere,
        status: { in: targetCol.statuses }
      };

      const skip = Math.max(0, parseInt(skipParam || "0", 10) || 0);
      const take = Math.max(1, Math.min(50, parseInt(takeParam || "10", 10) || 10));

      const [total, leads] = await Promise.all([
        prisma.lead.count({ where: colWhere }),
        prisma.lead.findMany({
          where: colWhere,
          select: pipelineLeadSelect,
          orderBy: [
            { created_at: "desc" },
            { id: "desc" }
          ],
          skip,
          take,
        })
      ]);

      return NextResponse.json({
        columnId: targetCol.id,
        leads,
        total,
        hasMore: skip + leads.length < total
      });
    }

    // Initial Load / Filter Change (All 6 columns batch)
    const initialTake = Math.max(1, Math.min(50, parseInt(takeParam || "10", 10) || 10));
    const queries: any[] = [];
    for (const col of PIPELINE_COLUMNS) {
      const colWhere = {
        ...baseWhere,
        status: { in: col.statuses }
      };
      queries.push(prisma.lead.count({ where: colWhere }));
      queries.push(
        prisma.lead.findMany({
          where: colWhere,
          select: pipelineLeadSelect,
          orderBy: [
            { created_at: "desc" },
            { id: "desc" }
          ],
          skip: 0,
          take: initialTake,
        })
      );
    }

    const results = await prisma.$transaction(queries);

    const columns: Record<string, { leads: any[]; total: number; hasMore: boolean }> = {};
    const counts: Record<string, number> = {};

    for (let i = 0; i < PIPELINE_COLUMNS.length; i++) {
      const col = PIPELINE_COLUMNS[i];
      const total = results[i * 2] as number;
      const leads = results[i * 2 + 1] as any[];
      counts[col.id] = total;
      columns[col.id] = {
        leads,
        total,
        hasMore: leads.length < total
      };
    }

    return NextResponse.json({
      counts,
      columns
    });
  } catch (error) {
    console.error("Error in /api/leads/pipeline:", error);
    return NextResponse.json({ error: "Failed to load pipeline" }, { status: 500 });
  }
}

