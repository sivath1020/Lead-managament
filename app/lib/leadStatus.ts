export interface LeadStatusOption {
  value: string;
  label: string;
}

/**
 * Centralized Lead Status options in exact A–Z alphabetical order.
 * Internal DB values follow existing UPPER_SNAKE_CASE conventions.
 */
export const LEAD_STATUS_OPTIONS: readonly LeadStatusOption[] = [
  { value: "ASSIGNED", label: "Assigned" },
  { value: "COLD", label: "Cold" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "CONVERTED", label: "Converted" },
  { value: "FOLLOW_UP", label: "Follow-up" },
  { value: "HOLD", label: "Hold" },
  { value: "HOT", label: "Hot" },
  { value: "LOST", label: "Lost" },
  { value: "NOT_RESPONDED", label: "Not Responded" },
  { value: "NOT_STARTED", label: "Not Started" },
] as const;

export const LEAD_STATUS_LABELS: Record<string, string> = {
  ASSIGNED: "Assigned",
  Assigned: "Assigned",
  COLD: "Cold",
  Cold: "Cold",
  CONTACTED: "Contacted",
  Contacted: "Contacted",
  CONVERTED: "Converted",
  Converted: "Converted",
  FOLLOW_UP: "Follow-up",
  "Follow-up": "Follow-up",
  HOLD: "Hold",
  Hold: "Hold",
  HOT: "Hot",
  Hot: "Hot",
  LOST: "Lost",
  Lost: "Lost",
  NOT_RESPONDED: "Not Responded",
  "Not Responded": "Not Responded",
  NOT_STARTED: "Not Started",
  "Not Started": "Not Started",
  NEW_LEAD: "New Lead",
  "New Lead": "New Lead",
};

const VALID_LEAD_STATUS_SET = new Set<string>(Object.keys(LEAD_STATUS_LABELS));

export function isValidLeadStatus(status: string | null | undefined): boolean {
  if (!status || typeof status !== "string") return false;
  return VALID_LEAD_STATUS_SET.has(status.trim());
}

export function getLeadStatusOptions(options?: { excludeLost?: boolean }): LeadStatusOption[] {
  if (options?.excludeLost) {
    return LEAD_STATUS_OPTIONS.filter((opt) => opt.value !== "LOST");
  }
  return [...LEAD_STATUS_OPTIONS];
}

export function getLeadStatusLabel(status: string | null | undefined): string {
  const s = status || "";
  if (!s) return "Unknown";
  return LEAD_STATUS_LABELS[s] || s;
}

export function getLeadStatusBadgeClass(status: string | null | undefined): string {
  const s = status || "";
  if (s === "Assigned" || s === "ASSIGNED") return "bg-indigo-50 text-indigo-600 border-indigo-100";
  if (s === "New Lead" || s === "NEW_LEAD") return "bg-blue-50 text-blue-600 border-blue-100";
  if (s === "Contacted" || s === "CONTACTED") return "bg-slate-100 text-slate-600 border-slate-200";
  if (s === "Follow-up" || s === "FOLLOW_UP") return "bg-orange-50 text-orange-600 border-orange-100";
  if (s === "Hot" || s === "HOT") return "bg-rose-50 text-rose-600 border-rose-100";
  if (s === "Cold" || s === "COLD") return "bg-slate-100 text-slate-700 border-slate-300";
  if (s === "Converted" || s === "CONVERTED") return "bg-emerald-50 text-emerald-600 border-emerald-100";
  if (s === "Lost" || s === "LOST") return "bg-red-50 text-red-600 border-red-100";
  if (s === "Not Started" || s === "NOT_STARTED") return "bg-slate-100 text-slate-600 border-slate-200";
  return "bg-slate-100 text-slate-600 border-slate-200";
}
