import { isTenDigitPhone } from "@/app/lib/phone";
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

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

    const { searchParams } = new URL(request.url);
    const role = searchParams.get("role");
    const branch_id = searchParams.get("branch_id");
    let team_leader_id = searchParams.get("team_leader_id");

    if (session.role === "EMPLOYEE" || session.role === "FREELANCE") {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const canManageUsers = ["ADMIN", "SUB_ADMIN", "MANAGER"].includes(session.role);
    const includeInactive = canManageUsers && searchParams.get("includeInactive") === "true";
    const where: any = includeInactive ? {} : { active: true };
    if (role) {
      if (role.includes(",")) {
        where.role = { in: role.split(",") };
      } else {
        where.role = role;
      }
    }
    if (branch_id) where.branch_id = branch_id;
    if (team_leader_id) where.team_leader_id = team_leader_id;

    if (session.role === "TEAM_LEADER") {
      // Force Team Leaders to only see users in their own branch
      where.branch_id = session.branch_id;
      // Rithanya's employee roster is scoped to her direct reports.
      if (session.employee_id === "vaspireuser07") {
        where.team_leader_id = session.id;
      }
      // If role is not explicitly requested, default to EMPLOYEE
      if (!role) {
        where.role = { in: ["EMPLOYEE", "FREELANCE"] };
      } else if (role === "ADMIN") {
        return NextResponse.json({ error: "Forbidden" }, { status: 403 });
      }
    }

    const users = await prisma.user.findMany({
      where,
      select: {
        id: true,
        employee_id: true,
        name: true,
        role: true,
        branch_id: true,
        team_leader_id: true,
        active: true,
        phone: true,
        branch: { select: { branch_name: true } },
        team_leader: { select: { name: true } }
      },
      orderBy: { name: "asc" },
    });

    return NextResponse.json(users);
  } catch (error) {
    console.error("Error fetching users:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}

import bcrypt from "bcryptjs";

export async function POST(request: Request) {
  try {
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER")) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await request.json();
    const { employee_id, name, email, phone, role, password, branch_id, team_leader_id, active } = body;

    if (phone != null && phone !== "" && !isTenDigitPhone(phone)) {
      return NextResponse.json({ error: "Phone number must contain exactly 10 digits" }, { status: 400 });
    }
    if (!employee_id || !name || !role || !password) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    if (role === "ADMIN") {
      return NextResponse.json({ error: "Cannot create additional ADMIN accounts" }, { status: 403 });
    }
    if ((session.role === "SUB_ADMIN" || session.role === "MANAGER") && role === "SUB_ADMIN") {
      return NextResponse.json({ error: "Cannot create Sub Admins" }, { status: 403 });
    }
    if ((session.role === "SUB_ADMIN" || session.role === "MANAGER") && role === "MANAGER") {
      return NextResponse.json({ error: "Cannot create Managers" }, { status: 403 });
    }

    const normalizedEmail = email?.trim() || null;

    if (normalizedEmail) {
      const existingEmail = await prisma.user.findUnique({ where: { email: normalizedEmail } });
      if (existingEmail) {
        return NextResponse.json({ error: "Email already exists" }, { status: 409 });
      }
    }

    const existingEmp = await prisma.user.findUnique({ where: { employee_id } });
    if (existingEmp) {
      return NextResponse.json({ error: "Employee ID already exists" }, { status: 409 });
    }

    const password_hash = await bcrypt.hash(password, 10);

    const newUser = await prisma.user.create({
      data: {
        employee_id,
        name,
        email: normalizedEmail,
        phone: phone || "",
        role,
        password_hash,
        branch_id: branch_id || null,
        team_leader_id: (role === "EMPLOYEE" || role === "FREELANCE") ? (team_leader_id || null) : null,
        active: active !== undefined ? active : true,
      },
      select: {
        id: true,
        employee_id: true,
        name: true,
        role: true,
        branch_id: true,
        team_leader_id: true,
        active: true,
      }
    });

    return NextResponse.json(newUser, { status: 201 });
  } catch (error) {
    console.error("Error creating user:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
