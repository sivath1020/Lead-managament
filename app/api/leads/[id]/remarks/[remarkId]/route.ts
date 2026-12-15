import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string; remarkId: string }> }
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
    } catch (e) {
      console.error("Error fetching user", e);
    }

    if (!dbUser) {
      return NextResponse.json({ error: "Invalid session" }, { status: 401 });
    }

    // STRICT ADMIN-ONLY CHECK
    if (dbUser.role !== "ADMIN") {
      return NextResponse.json({ error: "Forbidden: ADMIN role required" }, { status: 403 });
    }

    const { id: lead_id, remarkId } = await params;
    
    // Check if the lead exists
    const lead = await prisma.lead.findUnique({ where: { id: lead_id } });
    if (!lead) {
      return NextResponse.json({ error: "Lead not found" }, { status: 404 });
    }

    // Check if the remark exists and belongs to the lead
    const remark = await prisma.leadRemark.findUnique({ 
      where: { id: remarkId }
    });

    if (!remark) {
      return NextResponse.json({ error: "Remark not found" }, { status: 404 });
    }

    if (remark.lead_id !== lead_id) {
      return NextResponse.json({ error: "Remark does not belong to this lead" }, { status: 400 });
    }

    // Delete the single remark
    await prisma.leadRemark.delete({
      where: { id: remarkId }
    });

    return NextResponse.json({ success: true, message: "Remark deleted successfully" });
  } catch (error) {
    console.error("Error deleting remark:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
