"use client";

import Image from "next/image";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Check, CheckCheck } from "lucide-react";

type Notification = {
  id: string;
  title: string;
  message: string;
  task_status: string | null;
  due_date: string | null;
  is_read: boolean;
  created_at: string;
  lead_id: string | null;
};

export default function NotificationBell() {
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error("Failed to fetch notifications", error);
    }
  };

  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000); // refresh every minute
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const markAsRead = async (id: string) => {
    try {
      await fetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, is_read: true } : n))
      );
    } catch (error) {
      console.error("Failed to mark as read", error);
    }
  };

  const markAllAsRead = async () => {
    try {
      await fetch("/api/notifications/read-all", { method: "PATCH" });
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
    } catch (error) {
      console.error("Failed to mark all as read", error);
    }
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={isOpen}
        suppressHydrationWarning
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2.5 rounded-full text-slate-500 hover:text-[#081F3A] hover:bg-slate-100 transition-all duration-200 focus:outline-none"
      >
        <Image src="/images/notification-icon.png" alt="" width={20} height={20} unoptimized />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white shadow-sm ring-2 ring-white">
            {unreadCount > 9 ? "9+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-3 w-80 sm:w-96 bg-white/95 backdrop-blur-xl rounded-2xl shadow-2xl border border-slate-200/60 overflow-hidden z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="p-4 border-b border-slate-100/50 flex justify-between items-center bg-white/50">
            <h3 className="font-bold text-[#081F3A]">Notifications</h3>
            {unreadCount > 0 && (
              <button
                onClick={markAllAsRead}
                className="text-[11px] font-bold text-slate-400 hover:text-[#D9AE32] uppercase tracking-wider flex items-center gap-1 transition-colors"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No new notifications
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => {
                    if (notif.lead_id) {
                      setIsOpen(false);
                      router.push(`/dashboard/leads/${notif.lead_id}`);
                    }
                  }}
                  className={`p-4 border-b border-slate-50/50 hover:bg-slate-50/80 transition-all ${
                    notif.lead_id ? "cursor-pointer" : ""
                  } ${
                    !notif.is_read ? "bg-blue-50/20" : ""
                  } group`}
                >
                  <div className="flex justify-between items-start mb-1.5">
                    <div className="flex items-start gap-2">
                      {!notif.is_read && <span className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 flex-shrink-0"></span>}
                      <h4 className={`text-sm ${!notif.is_read ? "font-bold text-[#081F3A]" : "font-semibold text-slate-600"}`}>
                        {notif.title}
                      </h4>
                    </div>
                    {!notif.is_read && (
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          markAsRead(notif.id);
                        }}
                        className="text-slate-400 hover:text-green-500 transition-colors"
                        title="Mark as read"
                      >
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                  <p className={`text-sm ${!notif.is_read ? 'text-slate-700' : 'text-slate-500'} whitespace-pre-line ${!notif.is_read ? 'ml-4' : ''}`}>{notif.message}</p>
                  <div className={`mt-3 flex justify-between items-center text-[10px] font-medium text-slate-400 uppercase tracking-wider ${!notif.is_read ? 'ml-4' : ''}`}>
                    <span>
                      {new Date(notif.created_at).toLocaleDateString(undefined, {
                        day: "2-digit",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    {notif.due_date && (
                      <span className="font-medium text-[#D9AE32]">
                        Due: {new Date(notif.due_date).toLocaleDateString()}
                      </span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
