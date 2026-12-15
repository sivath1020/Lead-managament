"use client";

import Image from "next/image";
import { useState, useEffect } from "react";
import { CheckCircle2, Clock, AlertCircle, FileText } from "lucide-react";
import CollapsibleDashboardSection from "./CollapsibleDashboardSection";

type Notification = {
  id: string;
  title: string;
  message: string;
  event_type?: string;
  task_status: string | null;
  is_read: boolean;
  external_task_id: string;
  due_date: string | null;
  created_at: string;
  lead?: {
    lead_number: string;
    customer_name: string;
  };
};

export default function TaskWidget({ alwaysOpen = false, deferUntilOpen = false }: { alwaysOpen?: boolean; deferUntilOpen?: boolean }) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [isOpen, setIsOpen] = useState(false);

  const fetchTasks = async () => {
    try {
      const res = await fetch("/api/notifications");
      if (res.ok) {
        const data = await res.json();
        setNotifications(data.notifications || []);
      }
    } catch (error) {
      console.error("Failed to fetch tasks for widget", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (deferUntilOpen && !isOpen) return;
    fetchTasks();
    const interval = setInterval(fetchTasks, 30000); // Poll every 30 seconds
    return () => clearInterval(interval);
  }, [deferUntilOpen, isOpen]);

  if (loading && !deferUntilOpen) {
    return <div className="animate-pulse bg-slate-100 h-32 rounded-xl"></div>;
  }

  const assigned = notifications.filter(n => n.task_status === "ASSIGNED" || n.task_status === "PENDING" || n.task_status === "Pending" || (!n.task_status && !n.is_read)).length;
  const completed = notifications.filter(n => n.task_status === "COMPLETED" || n.task_status === "Completed").length;
  const overdue = notifications.filter(n => n.task_status === "OVERDUE" || n.task_status === "Overdue").length;
  const newTasks = notifications.filter(n => !n.is_read).length;

  return (
    <CollapsibleDashboardSection
      className="mb-6 mt-6 hover:shadow-md"
      alwaysOpen={alwaysOpen}
      onOpenChange={deferUntilOpen ? setIsOpen : undefined}
      title={
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <h3 className="flex items-center gap-3 text-[17px] font-semibold leading-snug text-[#081F3A] md:text-[20px]">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-100">
              <Image src="/images/notification-icon.png" alt="" width={18} height={18} unoptimized />
            </span>
            Notifications
          </h3>
          <div className="flex min-w-0 items-center gap-3 sm:gap-4">
            <div className="text-right">
              <p className="font-serif text-lg leading-tight font-bold text-blue-600 italic sm:text-2xl">Stay on Track!</p>
              <p className="mt-1 font-serif text-sm text-blue-600/85 sm:text-base">
                {loading ? "Task overview" : assigned === 0 ? "No pending tasks" : `${assigned} pending ${assigned === 1 ? "task" : "tasks"}`}
              </p>
            </div>
            <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-blue-100 sm:size-12">
              <Image src="/images/task-status-icon.png" alt="" width={27} height={27} unoptimized className="object-contain" />
            </span>
          </div>
        </div>
      }
    >
      <div className="mb-5 flex flex-wrap gap-2 sm:gap-3">
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 px-4 py-2 rounded-full shadow-sm">
          <span className="text-sm font-medium text-slate-500">Pending:</span>
          <span className="font-bold text-amber-500 bg-amber-100 px-2 rounded-full text-xs">{assigned}</span>
        </div>
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 px-4 py-2 rounded-full shadow-sm">
          <span className="text-sm font-medium text-slate-500">Completed:</span>
          <span className="font-bold text-green-500 bg-green-100 px-2 rounded-full text-xs">{completed}</span>
        </div>
        <div className="flex items-center gap-2 bg-slate-50 border border-slate-100 px-4 py-2 rounded-full shadow-sm">
          <span className="text-sm font-medium text-slate-500">Overdue:</span>
          <span className="font-bold text-red-500 bg-red-100 px-2 rounded-full text-xs">{overdue}</span>
        </div>
      </div>

      <div className="space-y-3 w-full">
        {loading ? <p role="status" className="px-4 py-5 text-sm text-slate-500">Fetching notifications…</p> : notifications.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 opacity-70">
            <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 mb-3"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
            <p className="text-sm text-slate-500 font-medium">No Task Pro notifications yet.</p>
          </div>
        ) : (
          notifications.slice(0, 5).map((notif) => {
            const timeString = new Date(notif.created_at).toLocaleDateString("en-US", {
              month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit"
            });
            const leadId = notif.lead?.lead_number || notif.title.split(": ")[1] || notif.external_task_id || "Unknown Lead";
            const customerName = notif.lead?.customer_name || "Customer";
            
            let icon = <span className="text-blue-500 text-lg">🔔</span>;
            let titleText = notif.title;
            let displayCustomer = false;

            if (notif.event_type === "LEAD_ASSIGNED") {
              icon = <span className="text-blue-500 text-lg">🔔</span>;
              titleText = "Lead Assigned";
              displayCustomer = true;
            } else if (notif.event_type === "LEAD_REMARK" || notif.event_type === "NEW_REMARK" || notif.title.includes("Remark")) {
              icon = <span className="text-indigo-500 text-lg">💬</span>;
              titleText = "New Remark on";
            } else if (notif.event_type === "TODAY_FOLLOW_UP" || notif.title.includes("Follow-up")) {
              icon = <span className="text-amber-500 text-lg">📅</span>;
              titleText = "Next Follow-up Due";
            }

            return (
              <div key={notif.id} className="flex items-center justify-between py-3.5 px-4 bg-white border border-slate-100 rounded-xl hover:shadow-sm transition-all group mb-2 last:mb-0">
                <div className="flex items-center gap-3 overflow-hidden text-[13.5px]">
                  <div className="flex-shrink-0 leading-none">{icon}</div>
                  <div className="flex items-center gap-2.5 whitespace-nowrap truncate font-medium">
                    <span className="font-semibold text-[#081F3A]">{titleText}</span>
                    <span className="text-slate-300 text-xs">•</span>
                    <span className="text-blue-600 font-bold tracking-wide">{leadId}</span>
                    {displayCustomer && (
                      <>
                        <span className="text-slate-300 text-xs">•</span>
                        <span className="text-slate-600">{customerName}</span>
                      </>
                    )}
                    {!notif.is_read && (
                      <span className="w-2 h-2 bg-blue-500 rounded-full ml-1 shadow-sm" title="New unread notification"></span>
                    )}
                  </div>
                </div>
                <div className="text-[11.5px] text-slate-400 font-semibold whitespace-nowrap ml-4 tabular-nums uppercase tracking-wide">
                  {timeString}
                </div>
              </div>
            );
          })
        )}
      </div>
    </CollapsibleDashboardSection>
  );
}

