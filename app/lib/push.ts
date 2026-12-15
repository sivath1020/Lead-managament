import webpush from "web-push";
import { prisma } from "@/app/lib/prisma";

try {
  if (process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) {
    webpush.setVapidDetails(
      process.env.VAPID_SUBJECT || "mailto:admin@crmaspire.in",
      process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY,
      process.env.VAPID_PRIVATE_KEY
    );
  } else {
    console.warn("Web Push VAPID keys are missing. Push notifications will be disabled.");
  }
} catch (error) {
  console.error("Failed to configure web-push VAPID details:", error);
}

export async function sendPushNotification(userId: string, payload: { title: string; body: string; url: string }) {
  try {
    const subscriptions = await prisma.pushSubscription.findMany({
      where: { user_id: userId },
    });

    if (!subscriptions.length) return;

    const payloadString = JSON.stringify(payload);

    await Promise.all(
      subscriptions.map(async (sub: any) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint,
              keys: {
                p256dh: sub.p256dh,
                auth: sub.auth,
              },
            },
            payloadString
          );
        } catch (error: any) {
          if (error.statusCode === 404 || error.statusCode === 410) {
            // Subscription has expired or is no longer valid
            await prisma.pushSubscription.delete({
              where: { endpoint: sub.endpoint },
            }).catch(console.error);
          } else {
            console.error("Error sending push notification to endpoint:", sub.endpoint, error);
          }
        }
      })
    );
  } catch (error) {
    console.error("Error in sendPushNotification:", error);
  }
}
