import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

export async function GET() {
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

    const branches = await prisma.branch.findMany({
      where: { active: true },
      orderBy: { branch_name: "asc" },
      include: {
        users: {
          select: { role: true }
        }
      }
    });

    return NextResponse.json(branches);
  } catch (error) {
    console.error("Error fetching branches:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const body = await request.json();
    const { branch_name, active } = body;

    if (!branch_name) {
      return NextResponse.json({ error: "Branch name is required" }, { status: 400 });
    }

    const existingBranch = await prisma.branch.findUnique({
      where: { branch_name }
    });

    if (existingBranch) {
      return NextResponse.json({ error: "Branch name already exists" }, { status: 400 });
    }

    const newBranch = await prisma.branch.create({
      data: {
        branch_name,
        active: active !== undefined ? active : true,
      }
    });

    return NextResponse.json(newBranch, { status: 201 });
  } catch (error) {
    console.error("Error creating branch:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
