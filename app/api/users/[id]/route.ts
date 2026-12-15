import { isTenDigitPhone } from "@/app/lib/phone";
import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import bcrypt from "bcryptjs";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const session = await decrypt(sessionCookie);
    if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

    const user = await prisma.user.findUnique({
      where: { id },
      select: {
        id: true,
        employee_id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        branch_id: true,
        team_leader_id: true,
        active: true,
        branch: { select: { branch_name: true } },
        team_leader: { select: { name: true } },
        employees: {
          select: {
            id: true,
            employee_id: true,
            name: true,
            phone: true,
            active: true
          }
        },
        _count: {
          select: {
            assigned_leads: true,
            managed_leads: true,
            created_leads: true
          }
        }
      }
    });

    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });

    // Restrict TEAM_LEADER and EMPLOYEE access
    if ((session.role === "EMPLOYEE" || session.role === "FREELANCE") && session.id !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }
    if (session.role === "TEAM_LEADER" && session.id !== user.id && user.branch_id !== session.branch_id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    return NextResponse.json(user);
  } catch (error) {
    console.error("Error fetching user:", error);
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
    const { name, email, phone, role, password, branch_id, team_leader_id, active } = body;

    const existingUser = await prisma.user.findUnique({ where: { id } });
    if (!existingUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

    // Protect ADMIN
    if (existingUser.role === "ADMIN") {
      if (role && role !== "ADMIN") return NextResponse.json({ error: "Cannot change role of ADMIN" }, { status: 403 });
      if (active === false) return NextResponse.json({ error: "Cannot deactivate ADMIN" }, { status: 403 });
    }

    if ((session.role === "SUB_ADMIN" || session.role === "MANAGER") && (existingUser.role === "ADMIN" || existingUser.role === "SUB_ADMIN" || existingUser.role === "MANAGER")) {
      return NextResponse.json({ error: "Sub Admins and Managers cannot edit Admin, Sub Admin, or Manager accounts" }, { status: 403 });
    }
    
    if ((session.role === "SUB_ADMIN" || session.role === "MANAGER") && role === "SUB_ADMIN") {
      return NextResponse.json({ error: "Cannot elevate roles to Sub Admin" }, { status: 403 });
    }
    if ((session.role === "SUB_ADMIN" || session.role === "MANAGER") && role === "MANAGER") {
      return NextResponse.json({ error: "Cannot elevate roles to Manager" }, { status: 403 });
    }

    const dataToUpdate: any = {};
    if (name) dataToUpdate.name = name;

    if (email !== undefined) {
      const normalizedEmail = email?.trim() || null;
      if (normalizedEmail && normalizedEmail !== existingUser.email) {
        const existingEmailUser = await prisma.user.findUnique({ where: { email: normalizedEmail } });
        if (existingEmailUser) {
          return NextResponse.json({ error: "Email already exists" }, { status: 409 });
        }
      }
      dataToUpdate.email = normalizedEmail;
    }
    if (phone !== existingUser.phone && phone != null && phone !== "" && !isTenDigitPhone(phone)) {
      return NextResponse.json({ error: "Phone number must contain exactly 10 digits" }, { status: 400 });
    }
    if (phone) dataToUpdate.phone = phone;
    if (role && existingUser.role !== "ADMIN") dataToUpdate.role = role;
    if (branch_id !== undefined) dataToUpdate.branch_id = branch_id || null;
    if (team_leader_id !== undefined) dataToUpdate.team_leader_id = team_leader_id || null;
    if (active !== undefined && existingUser.role !== "ADMIN") dataToUpdate.active = active;

    if (password && password.trim() !== "") {
      dataToUpdate.password_hash = await bcrypt.hash(password, 10);
    }

    // Role-specific nullifications
    if (dataToUpdate.role === "TEAM_LEADER" || (team_leader_id !== undefined && existingUser.role === "TEAM_LEADER")) {
       dataToUpdate.team_leader_id = null;
    }

    const updatedUser = await prisma.user.update({
      where: { id },
      data: dataToUpdate,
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

    return NextResponse.json(updatedUser);
  } catch (error) {
    console.error("Error updating user:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await context.params;
    const cookieStore = await cookies();
    const sessionCookie = cookieStore.get("session")?.value;
    if (!sessionCookie) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    const session = await decrypt(sessionCookie);
    if (!session || (session.role !== "ADMIN" && session.role !== "SUB_ADMIN" && session.role !== "MANAGER")) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

    const existingUser = await prisma.user.findUnique({ where: { id } });
    if (!existingUser) return NextResponse.json({ error: "User not found" }, { status: 404 });

    // Protect ADMIN
    if (existingUser.role === "ADMIN") {
      return NextResponse.json({ error: "Cannot delete ADMIN" }, { status: 403 });
    }

    if ((session.role === "SUB_ADMIN" || session.role === "MANAGER") && (existingUser.role === "ADMIN" || existingUser.role === "SUB_ADMIN" || existingUser.role === "MANAGER")) {
      return NextResponse.json({ error: "Sub Admins and Managers cannot delete Admin, Sub Admin, or Manager accounts" }, { status: 403 });
    }

    await prisma.user.delete({ where: { id } });

    return NextResponse.json({ success: true, message: "User deleted successfully" });
  } catch (error: any) {
    console.error("Error deleting user:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
