import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";

export async function POST(req: Request) {
  try {
    const authHeader = req.headers.get("x-task-sync-secret");
    if (!authHeader || authHeader !== process.env.TASK_SYNC_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const { employee_id, event, task_id, task_title, task_description, assigned_by, status, due_date, lead_id } = body;

    if (!employee_id || !event || !task_id || !task_title) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    let actualLeadId = null;
    let actualLeadNumber = null;
    if (lead_id) {
      const lead = await prisma.lead.findFirst({
        where: {
          OR: [
            { id: lead_id },
            { lead_number: lead_id }
          ]
        }
      });
      if (lead) {
        actualLeadId = lead.id;
        actualLeadNumber = lead.lead_number;
      }
    }

    const user = await prisma.user.findUnique({
      where: { employee_id },
    });

    if (!user) {
      console.warn(`Webhook received for unknown employee_id: ${employee_id}`);
      return NextResponse.json({ message: "User not found, ignoring notification" }, { status: 200 });
    }

    let messageLines = [];
    messageLines.push(`New task assigned: ${task_title}`);
    if (actualLeadNumber) {
      messageLines.push(`Lead: ${actualLeadNumber}`);
    } else if (lead_id) {
      messageLines.push(`Lead: ${lead_id}`);
    }
    if (assigned_by) {
      messageLines.push(`Assigned by: ${assigned_by}`);
    }
    if (due_date) {
      const dateStr = new Date(due_date).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      messageLines.push(`Due: ${dateStr}`);
    }
    if (task_description) {
      messageLines.push(`\n${task_description}`);
    }

    // Attempt to create notification, ignoring duplicates
    try {
      const notification = await prisma.notification.create({
        data: {
          user_id: user.id,
          employee_id,
          event_type: event,
          external_task_id: task_id,
          title: task_title,
          message: messageLines.join("\n"),
          task_status: status,
          due_date: due_date ? new Date(due_date) : null,
          lead_id: actualLeadId,
        },
      });
      return NextResponse.json({ success: true, notification }, { status: 201 });
    } catch (dbError: any) {
      if (dbError.code === 'P2002') {
        // Unique constraint violation (duplicate webhook)
        return NextResponse.json({ message: "Duplicate notification ignored" }, { status: 200 });
      }
      throw dbError;
    }
  } catch (error: any) {
    console.error("Error processing task-pro webhook:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
