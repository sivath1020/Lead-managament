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
    if (!session || !session.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // --- Lazy Evaluation of Today's Follow-ups ---
    const nowInKolkata = new Date(new Date().toLocaleString("en-US", {timeZone: "Asia/Kolkata"}));
    const todayStr = nowInKolkata.toISOString().split('T')[0];
    const kolkataTimeStr = nowInKolkata.toLocaleTimeString('en-US', { hour12: false, hour: '2-digit', minute: '2-digit' });
    
    const todayStart = new Date(nowInKolkata); 
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date(nowInKolkata); 
    todayEnd.setHours(23, 59, 59, 999);

    const leadsToFollowUp = await prisma.lead.findMany({
      where: {
        OR: [
          { employee_id: session.id as string },
          { team_leader_id: session.id as string }
        ],
        next_followup_date: {
          gte: todayStart,
          lte: todayEnd,
        },
        status: { notIn: ["CONVERTED", "LOST"] }
      },
      select: {
        id: true,
        lead_number: true,
        next_followup_time: true,
      }
    });

    const overdueLeads = leadsToFollowUp.filter(lead => {
      if (!lead.next_followup_time) return true; // If no time specified, it's due today
      return kolkataTimeStr >= lead.next_followup_time;
    });

    if (overdueLeads.length > 0) {
      const newNotifications = overdueLeads.map(lead => ({
        user_id: session.id as string,
        employee_id: session.id as string,
        event_type: "TODAY_FOLLOW_UP",
        external_task_id: `FOLLOWUP_${lead.id}_${todayStr}_${lead.next_followup_time || '00:00'}`,
        lead_id: lead.id,
        title: "Next Follow-up Due",
        message: `Lead ${lead.lead_number}${lead.next_followup_time ? ` at ${lead.next_followup_time}` : ''}`,
        is_read: false
      }));

      await prisma.notification.createMany({
        data: newNotifications,
        skipDuplicates: true
      });
    }
    // ---------------------------------------------

    const notifications = await prisma.notification.findMany({
      where: {
        user_id: session.id,
      },
      include: {
        lead: {
          select: {
            lead_number: true,
            customer_name: true,
            status: true,
          }
        }
      },
      orderBy: {
        created_at: 'desc',
      },
      take: 50,
    });

    const filteredNotifications = notifications.filter(notif => {
      if (notif.event_type === "LEAD_ASSIGNED") {
        return notif.lead?.status === "NOT_STARTED";
      }
      return true;
    });

    return NextResponse.json({ notifications: filteredNotifications }, { status: 200 });
  } catch (error) {
    console.error("Error fetching notifications:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
