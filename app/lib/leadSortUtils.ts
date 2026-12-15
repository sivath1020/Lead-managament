export type LeadSortColumn = "dueDate" | "followupDate";
export type LeadSortOrder = "asc" | "desc";

function getDaysDiff(start: Date | string, end: Date | string): number {
  const startDate = new Date(start);
  const endDate = new Date(end);
  startDate.setHours(0, 0, 0, 0);
  endDate.setHours(0, 0, 0, 0);
  return Math.floor((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24));
}

export function getLeadDueDays(lead: {
  created_at?: Date | string | null;
  status?: string | null;
  updated_at?: Date | string | null;
  activities?: any[];
}): number {
  if (!lead || !lead.created_at) return 0;
  const isConverted = lead.status === "CONVERTED" || lead.status === "Converted";
  const isLost = lead.status === "LOST" || lead.status === "Lost";

  if (isConverted) {
    let convertDate: any = lead.updated_at;
    if (lead.activities && Array.isArray(lead.activities)) {
      const convertedActivity = lead.activities.find(
        (a: any) =>
          a.action === "STATUS_CHANGED" &&
          (a.new_value === "CONVERTED" || a.new_value === "Converted")
      );
      if (convertedActivity) {
        convertDate = convertedActivity.created_at;
      }
    }
    return getDaysDiff(lead.created_at, convertDate || lead.created_at);
  } else if (isLost) {
    let lostDate: any = lead.updated_at;
    if (lead.activities && Array.isArray(lead.activities)) {
      const lostActivity = lead.activities.find(
        (a: any) =>
          a.action === "STATUS_CHANGED" &&
          (a.new_value === "LOST" || a.new_value === "Lost")
      );
      if (lostActivity) {
        lostDate = lostActivity.created_at;
      }
    }
    return getDaysDiff(lead.created_at, lostDate || lead.created_at);
  } else {
    return getDaysDiff(lead.created_at, new Date());
  }
}

export function getLeadFollowupTimestamp(lead: {
  remarks?: any[];
  activities?: any[];
}): number | null {
  if (!lead) return null;
  const timestamps: number[] = [];

  if (Array.isArray(lead.remarks)) {
    lead.remarks.forEach((r: any) => {
      if (r && r.created_at) {
        const t = new Date(r.created_at).getTime();
        if (!isNaN(t)) timestamps.push(t);
      }
    });
  }

  if (Array.isArray(lead.activities)) {
    lead.activities.forEach((a: any) => {
      if (
        a &&
        ["STATUS_CHANGED", "REMARK_ADDED", "FOLLOWUP_UPDATED"].includes(a.action) &&
        a.created_at
      ) {
        const t = new Date(a.created_at).getTime();
        if (!isNaN(t)) timestamps.push(t);
      }
    });
  }

  if (timestamps.length === 0) return null;
  return Math.max(...timestamps);
}

function compareStableFallback(
  a: { id: string; created_at?: Date | string | null },
  b: { id: string; created_at?: Date | string | null }
): number {
  const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
  const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
  if (timeB !== timeA) return timeB - timeA;
  return String(b.id).localeCompare(String(a.id));
}

export function sortLeadsList<
  T extends {
    id: string;
    created_at?: Date | string | null;
    status?: string | null;
    updated_at?: Date | string | null;
    remarks?: any[];
    activities?: any[];
  }
>(leads: T[], sortBy: LeadSortColumn, sortOrder: LeadSortOrder): T[] {
  const sorted = [...leads];

  if (sortBy === "dueDate") {
    sorted.sort((a, b) => {
      const daysA = getLeadDueDays(a);
      const daysB = getLeadDueDays(b);
      const diff = sortOrder === "asc" ? daysA - daysB : daysB - daysA;
      if (diff !== 0) return diff;
      return compareStableFallback(a, b);
    });
  } else {
    sorted.sort((a, b) => {
      const tA = getLeadFollowupTimestamp(a);
      const tB = getLeadFollowupTimestamp(b);
      // Keep "Not updated" (null) last in both ascending and descending directions
      if (tA === null && tB !== null) return 1;
      if (tA !== null && tB === null) return -1;
      if (tA === null && tB === null) {
        return compareStableFallback(a, b);
      }
      const numA = tA as number;
      const numB = tB as number;
      const diff = sortOrder === "asc" ? numA - numB : numB - numA;
      if (diff !== 0) return diff;
      return compareStableFallback(a, b);
    });
  }

  return sorted;
}

