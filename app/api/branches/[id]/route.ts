import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const branch = await prisma.branch.findUnique({
      where: { id },
      include: {
        users: {
          select: {
            id: true,
            employee_id: true,
            name: true,
            role: true,
            phone: true,
            active: true,
            team_leader: { select: { name: true } },
            _count: { select: { employees: true } }
          }
        },
        _count: { select: { leads: true } }
      }
    });

    if (!branch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });

    return NextResponse.json(branch);
  } catch (error) {
    console.error("Error fetching branch:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function PUT(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await request.json();
    const { branch_name, active } = body;

    const existingBranch = await prisma.branch.findUnique({ where: { id } });
    if (!existingBranch) return NextResponse.json({ error: "Branch not found" }, { status: 404 });

    if (branch_name && branch_name !== existingBranch.branch_name) {
      const nameCheck = await prisma.branch.findUnique({ where: { branch_name } });
      if (nameCheck) return NextResponse.json({ error: "Branch name already exists" }, { status: 400 });
    }

    const updatedBranch = await prisma.branch.update({
      where: { id },
      data: {
        branch_name: branch_name || existingBranch.branch_name,
        active: active !== undefined ? active : existingBranch.active
      }
    });

    return NextResponse.json(updatedBranch);
  } catch (error) {
    console.error("Error updating branch:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
