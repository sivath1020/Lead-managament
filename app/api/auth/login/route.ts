import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import bcrypt from "bcryptjs";
import { encrypt } from "@/app/lib/auth";

export async function POST(request: Request) {
  console.log("=== API ROUTE HIT ===");
  try {
    const body = await request.json();
    const { employee_id, password } = body;

    if (!employee_id || !password) {
      return NextResponse.json(
        { error: "Employee ID and password are required" },
        { status: 400 }
      );
    }

    const user = await prisma.user.findUnique({
      where: { employee_id },
    });

    if (!user) {
      return NextResponse.json(
        { error: "Invalid Employee ID or password" },
        { status: 401 }
      );
    }

    const passwordMatch = await bcrypt.compare(password, user.password_hash);
    if (!passwordMatch) {
      return NextResponse.json(
        { error: "Invalid Employee ID or password" },
        { status: 401 }
      );
    }

    if (!user.active) {
      return NextResponse.json(
        { error: "Account inactive" },
        { status: 401 }
      );
    }

    // Create session
    const session = await encrypt({
      id: user.id,
      name: user.name,
      employee_id: user.employee_id,
      role: user.role,
      branch_id: user.branch_id,
      team_leader_id: user.team_leader_id,
    });

    const response = NextResponse.json(
      { success: true, role: user.role, name: user.name },
      { status: 200 }
    );

    // Set HttpOnly cookie
    response.cookies.set("session", session, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60, // 7 days
      path: "/",
    });

    return response;
  } catch (error) {
    console.error("Login Error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}
