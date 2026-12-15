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

    const unreadNotifications = await prisma.notification.findMany({
      where: {
        user_id: session.id,
        is_read: false,
        event_type: { in: ["LEAD_REMARK", "LEAD_ASSIGNED", "TODAY_FOLLOW_UP"] },
        lead_id: { not: null }
      },
      select: {
        lead_id: true,
        event_type: true,
        lead: { select: { status: true } }
      },
    });

    const unreadRemarkLeadIds = Array.from(new Set(
      unreadNotifications.filter(n => n.event_type === "LEAD_REMARK").map(n => n.lead_id)
    ));
    const unreadAssignedLeadIds = Array.from(new Set(
      unreadNotifications
        .filter(n => n.event_type === "LEAD_ASSIGNED" && n.lead?.status === "NOT_STARTED")
        .map(n => n.lead_id)
    ));

    const unreadFollowupLeadIds = Array.from(new Set(
      unreadNotifications.filter(n => n.event_type === "TODAY_FOLLOW_UP").map(n => n.lead_id)
    ));

    return NextResponse.json({ unreadRemarkLeadIds, unreadAssignedLeadIds, unreadFollowupLeadIds });
  } catch (error) {
    console.error("Error fetching unread remark lead IDs:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
