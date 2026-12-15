import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { sendPushNotification } from "@/app/lib/push";

function formatAMPM(timeStr: string) {
  const [h, m] = timeStr.split(':').map(Number);
  const ampm = h >= 12 ? 'PM' : 'AM';
  const hours12 = h % 12 || 12;
  return `${hours12}:${String(m).padStart(2, '0')} ${ampm}`;
}

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.FOLLOWUP_REMINDER_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Determine current date and time in Asia/Kolkata
    const nowIST = new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Kolkata" }));
    const istDateString = nowIST.getFullYear() + "-" + String(nowIST.getMonth() + 1).padStart(2, "0") + "-" + String(nowIST.getDate()).padStart(2, "0");
    const todayDateUTC = new Date(istDateString + "T00:00:00.000Z");

    const currentHour = nowIST.getHours();
    const currentMinute = nowIST.getMinutes();
    const currentTimeStr = `${String(currentHour).padStart(2, "0")}:${String(currentMinute).padStart(2, "0")}`;

    // Get leads that might be due for follow-up
    // Fetch up to tomorrowDateUTC to perfectly handle 10-minute reminders crossing midnight boundaries
    const tomorrowDateUTC = new Date(todayDateUTC.getTime() + 24 * 60 * 60 * 1000);
    const leads = await prisma.lead.findMany({
      where: {
        // Exclude leads that don't need active follow-ups.
        status: { notIn: ["CONVERTED", "LOST", "CANCELLED"] },
        next_followup_date: { lte: tomorrowDateUTC },
        next_followup_time: { not: null }
      }
    });

    const dueLeads = leads.filter(lead => {
      if (!lead.next_followup_date || !lead.next_followup_time) return false;
      
      // If the date is earlier than today, it's overdue
      if (lead.next_followup_date < todayDateUTC) return true;
      
      // If it's today, we check if the time is <= current time
      if (lead.next_followup_date.getTime() === todayDateUTC.getTime()) {
        return lead.next_followup_time <= currentTimeStr;
      }
      return false;
    });

    const tenMinReminderLeads = leads.filter(lead => {
      if (!lead.next_followup_date || !lead.next_followup_time) return false;

      const [hours, minutes] = lead.next_followup_time.split(':').map(Number);
      
      // lead.next_followup_date is stored as midnight UTC corresponding to the IST date.
      const scheduledYear = lead.next_followup_date.getUTCFullYear();
      const scheduledMonth = lead.next_followup_date.getUTCMonth();
      const scheduledDate = lead.next_followup_date.getUTCDate();

      // Reconstruct scheduled time in absolute UTC milliseconds
      // IST is UTC +05:30. To get the UTC time of the scheduled IST time, subtract 5h 30m.
      const scheduledTimeMs = Date.UTC(scheduledYear, scheduledMonth, scheduledDate, hours - 5, minutes - 30, 0, 0);
      
      const reminderTimeMs = scheduledTimeMs - 10 * 60 * 1000;
      const currentMs = Date.now();

      // Eligibility window: from exactly 10 minutes before, up to the scheduled time.
      // This protects against stale reminders if cron is delayed, and perfectly handles midnight/hour boundaries.
      if (currentMs >= reminderTimeMs && currentMs < scheduledTimeMs) {
        return true;
      }
      return false;
    });

    let processedCount = 0;
    let tenMinProcessedCount = 0;

    // Process 10-Minute Reminders
    for (const lead of tenMinReminderLeads) {
      let recipientId: string | null = null;
      if (lead.employee_id) {
        recipientId = lead.employee_id;
      } else if (lead.team_leader_id) {
        recipientId = lead.team_leader_id;
      }

      if (!recipientId) continue;

      const externalTaskId = `FOLLOWUP_10MIN_${lead.id}_${lead.next_followup_date?.toISOString()}_${lead.next_followup_time}`;

      try {
        await prisma.notification.create({
          data: {
            user_id: recipientId,
            employee_id: recipientId,
            event_type: "10_MIN_REMINDER",
            external_task_id: externalTaskId,
            lead_id: lead.id,
            title: "Follow-up in 10 Minutes",
            message: `Follow-up in 10 minutes for ${lead.customer_name}`,
          }
        });

        await sendPushNotification(recipientId, {
          title: "Follow-up in 10 Minutes",
          body: `${lead.lead_number} - ${lead.customer_name}\nFollow-up at ${formatAMPM(lead.next_followup_time!)}`,
          url: `/dashboard/leads/${lead.id}`
        });

        tenMinProcessedCount++;
      } catch (e: any) {
        if (e.code === "P2002") continue;
        console.error(`Error processing 10-min reminder for lead ${lead.id}:`, e);
      }
    }

    // Process Overdue / At-Time Reminders (EXISTING LOGIC)
    for (const lead of dueLeads) {
      let recipientId: string | null = null;
      if (lead.employee_id) {
        recipientId = lead.employee_id; // Covers EMPLOYEE and FREELANCE
      } else if (lead.team_leader_id) {
        recipientId = lead.team_leader_id; // Covers TEAM_LEADER
      }

      if (!recipientId) continue;

      const externalTaskId = `FOLLOWUP_${lead.id}_${lead.next_followup_date?.toISOString()}_${lead.next_followup_time}`;

      try {
        await prisma.notification.create({
          data: {
            user_id: recipientId,
            employee_id: recipientId,
            event_type: "TODAY_FOLLOW_UP", // Using this existing type for UI compatibility
            external_task_id: externalTaskId,
            lead_id: lead.id,
            title: "Follow-up Reminder",
            message: `Follow-up due now for ${lead.customer_name}`,
          }
        });

        // If creation succeeds (no P2002 duplicate error), we send the web push
        await sendPushNotification(recipientId, {
          title: "Aspire CRM - Follow-up Reminder",
          body: `${lead.lead_number} - ${lead.customer_name} - ${lead.destination || 'Unknown'}\nFollow-up is due now.`,
          url: `/dashboard/leads/${lead.id}`
        });

        processedCount++;
      } catch (e: any) {
        // P2002 means we already created this specific reminder. Idempotency is working!
        if (e.code === "P2002") continue;
        console.error(`Error processing reminder for lead ${lead.id}:`, e);
      }
    }

    return NextResponse.json({ 
      success: true, 
      processedCount, 
      totalDue: dueLeads.length,
      tenMinProcessedCount,
      totalTenMinDue: tenMinReminderLeads.length
    });

  } catch (error) {
    console.error("Follow-up reminder error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
