import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { markLeadAsViewed } from "@/app/lib/unassignedLeadsStore";

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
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

    if (session.role !== "ADMIN" && session.role !== "SUB_ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Admins and Sub Admins only" },
        { status: 403 }
      );
    }

    const { id } = await params;
    await markLeadAsViewed(id);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("Error in PATCH /api/unassigned-leads/[id]/view:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
