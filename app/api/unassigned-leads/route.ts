import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { decrypt } from "@/app/lib/auth";
import { getAllUnassignedLeads } from "@/app/lib/unassignedLeadsStore";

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

    // Accessible ONLY to Admin and Sub Admin
    if (session.role !== "ADMIN" && session.role !== "SUB_ADMIN") {
      return NextResponse.json(
        { error: "Forbidden: Admins and Sub Admins only" },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const campaign = searchParams.get("campaign") || undefined;
    const search = searchParams.get("search") || undefined;

    const leads = await getAllUnassignedLeads({ campaign, search });

    return NextResponse.json({ success: true, leads });
  } catch (error: any) {
    console.error("Error in GET /api/unassigned-leads:", error);
    return NextResponse.json(
      { error: error.message || "Internal server error" },
      { status: 500 }
    );
  }
}
