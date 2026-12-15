"use client";

import { useEffect, useState } from "react";

function getApplicationServerKey() {
  const key = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  if (!key || !/^[A-Za-z0-9_-]{87}$/.test(key)) return null;

  const base64 = key.replace(/-/g, "+").replace(/_/g, "/") + "=";
  const bytes = Uint8Array.from(atob(base64), (character) => character.charCodeAt(0));
  return bytes.length === 65 && bytes[0] === 4 ? bytes : null;
}

export default function NotificationPrompt() {
  const [showPrompt, setShowPrompt] = useState(false);
  const [isSubscribed, setIsSubscribed] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    if (!("serviceWorker" in navigator) || !("PushManager" in window) || !getApplicationServerKey()) {
      return;
    }

    if (Notification.permission === "granted") {
      checkSubscription(false);
    } else if (Notification.permission === "default") {
      setShowPrompt(true);
    }
  }, []);

  const saveSubscriptionToServer = async (subscription: PushSubscription) => {
    const subscriptionData =
      subscription.toJSON ? subscription.toJSON() : subscription;

    const response = await fetch("/api/push/subscribe", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(subscriptionData),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Push subscription sync failed: ${response.status} ${errorText}`);
    }

    setIsSubscribed(true);
    setShowPrompt(false);
  };

  const checkSubscription = async (isExplicit = false) => {
    const applicationServerKey = getApplicationServerKey();
    if (!applicationServerKey) return;

    try {
      await navigator.serviceWorker.register("/sw.js");
      const readyRegistration = await navigator.serviceWorker.ready;
      
      let subscription = await readyRegistration.pushManager.getSubscription();
      
      if (!subscription) {
        subscription = await readyRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey,
        });
      }

      if (subscription) {
        await saveSubscriptionToServer(subscription);
      }
    } catch (error) {
      console.error("Error checking subscription:", error);
      setShowPrompt(true);
      if (isExplicit) {
        const message =
          error instanceof Error ? error.message : String(error);

        setErrorMsg(`Push Error: ${message}`);
      }
    }
  };

  const subscribeUser = async () => {
    if (isSubscribing) return;
    setIsSubscribing(true);
    setErrorMsg("");

    try {
      if (Notification.permission !== "granted") {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setShowPrompt(false);
          setIsSubscribing(false);
          return;
        }
      }

      await checkSubscription(true);
    } catch (error) {
      console.error("Failed to subscribe user:", error);
      setErrorMsg("Unable to enable notifications. Please check browser notification permissions and try again.");
    } finally {
      setIsSubscribing(false);
    }
  };

  if (!showPrompt || isSubscribed) {
    return null;
  }

  return (
    <div className="bg-blue-50 border border-blue-200 text-blue-800 p-4 rounded-lg mb-6 shadow-sm">
      <div className="flex justify-between items-center">
        <div>
          <h4 className="font-semibold">Enable Lead Notifications</h4>
          <p className="text-sm">Get notified instantly when a new lead is assigned to you.</p>
        </div>
        <button
          onClick={subscribeUser}
          disabled={isSubscribing}
          className={`${
            isSubscribing ? "bg-blue-400 cursor-not-allowed" : "bg-blue-600 hover:bg-blue-700"
          } text-white font-medium py-2 px-4 rounded transition-colors`}
        >
          {isSubscribing ? "Enabling..." : "Enable Notifications"}
        </button>
      </div>
      {errorMsg && (
        <div className="mt-3 text-sm text-red-600 font-medium">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
