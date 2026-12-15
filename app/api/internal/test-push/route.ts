import { NextResponse } from "next/server";
import { prisma } from "@/app/lib/prisma";
import { sendPushNotification } from "@/app/lib/push";

export async function POST(request: Request) {
  try {
    const authHeader = request.headers.get("authorization");
    if (!authHeader || authHeader !== `Bearer ${process.env.FOLLOWUP_REMINDER_SECRET}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const { userId } = body;

    if (!userId) {
      return NextResponse.json({ error: "userId is required in JSON body" }, { status: 400 });
    }

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { push_subscriptions: true }
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (user.push_subscriptions.length === 0) {
      return NextResponse.json({ error: "User has no active push subscriptions" }, { status: 400 });
    }

    // Send a test push
    await sendPushNotification(user.id, {
      title: "Aspire CRM - Test Notification",
      body: "Push notifications are working successfully.",
      url: "/dashboard"
    });

    return NextResponse.json({ 
      success: true, 
      message: `Test push sent to ${user.push_subscriptions.length} subscription(s) for user ${user.name}` 
    });

  } catch (error) {
    console.error("Test push error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}
