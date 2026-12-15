"use client";

import { useEffect, useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Bell, X } from "lucide-react";

type Notification = {
  id: string;
  title: string;
  message: string;
  lead_id: string | null;
  is_read: boolean;
  created_at: string;
};

export default function InAppNotificationListener() {
  const [activeToasts, setActiveToasts] = useState<Notification[]>([]);
  const router = useRouter();
  const initialized = useRef(false);

  useEffect(() => {
    let isMounted = true;

    const fetchNotifications = async () => {
      try {
        const res = await fetch("/api/notifications");
        if (!res.ok) return;
        const data = await res.json();
        if (!isMounted) return;

        const notifications: Notification[] = data.notifications || [];
        const storedSeen = JSON.parse(localStorage.getItem("toast_seen_ids") || "[]");
        const seenSet = new Set(storedSeen);

        let hasNew = false;
        const newToasts: Notification[] = [];

        for (const notif of notifications) {
          if (!notif.is_read && !seenSet.has(notif.id)) {
            seenSet.add(notif.id);
            if (initialized.current) {
              hasNew = true;
              newToasts.push(notif);
            }
          }
        }

        let seenArray = Array.from(seenSet);
        if (seenArray.length > 1000) {
          seenArray = seenArray.slice(seenArray.length - 1000);
        }
        localStorage.setItem("toast_seen_ids", JSON.stringify(seenArray));

        if (hasNew && newToasts.length > 0) {
          playSound();
          setActiveToasts((prev) => [...prev, ...newToasts]);
          
          newToasts.forEach((toast) => {
            setTimeout(() => {
              setActiveToasts((current) => current.filter((t) => t.id !== toast.id));
            }, 6000);
          });
        }

        if (!initialized.current) {
          initialized.current = true;
        }

      } catch (e) {
        console.error("Error polling notifications:", e);
      }
    };

    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, []);

  const playSound = () => {
    try {
      const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioContext();
      const osc = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      osc.type = "sine";
      osc.frequency.setValueAtTime(800, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(1200, ctx.currentTime + 0.1);
      
      gainNode.gain.setValueAtTime(0, ctx.currentTime);
      gainNode.gain.linearRampToValueAtTime(0.2, ctx.currentTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);
      
      osc.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      osc.start();
      osc.stop(ctx.currentTime + 0.3);
    } catch (e) {
      console.log("Audio play blocked or unsupported", e);
    }
  };

  if (activeToasts.length === 0) return null;

  return (
    <div className="fixed top-20 right-4 sm:right-6 z-[100] flex flex-col gap-3">
      {activeToasts.map((toast) => (
        <div key={toast.id} className="animate-in slide-in-from-right-8 fade-in duration-300">
          <div className="bg-white rounded-xl shadow-2xl border border-slate-200/60 p-4 flex gap-4 w-80 cursor-pointer hover:bg-slate-50 transition-colors" onClick={() => {
            if (toast.lead_id) {
              router.push(`/dashboard/leads/${toast.lead_id}`);
            }
            setActiveToasts((current) => current.filter((t) => t.id !== toast.id));
          }}>
            <div className="bg-blue-100 text-blue-600 rounded-full h-10 w-10 flex items-center justify-center shrink-0">
              <Bell size={20} />
            </div>
            <div className="flex-1 min-w-0">
              <h4 className="text-slate-900 font-bold text-sm truncate">{toast.title}</h4>
              <p className="text-slate-500 text-sm mt-0.5 line-clamp-3 leading-snug whitespace-pre-line">{toast.message}</p>
              {toast.lead_id && (
                <div className="mt-2 text-indigo-600 font-bold text-xs flex items-center gap-1">
                  View Lead &rarr;
                </div>
              )}
            </div>
            <button className="text-slate-400 hover:text-slate-600 self-start shrink-0" onClick={(e) => {
              e.stopPropagation();
              setActiveToasts((current) => current.filter((t) => t.id !== toast.id));
            }}>
              <X size={16} />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
