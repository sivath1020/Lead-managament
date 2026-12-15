/**
 * Utility functions for Upcoming Tours date comparisons in Asia/Kolkata (IST) timezone.
 */

export function getTodayISTString(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return `${y}-${m}-${d}`;
}

export function normalizeDateToISTString(
  dateInput: string | Date | null | undefined
): string | null {
  if (!dateInput) return null;

  if (typeof dateInput === "string") {
    const trimmed = dateInput.trim();
    if (!trimmed) return null;

    // Standard format: YYYY-MM-DD or YYYY/MM/DD
    const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
    if (ymdMatch) {
      const year = ymdMatch[1];
      const month = ymdMatch[2].padStart(2, "0");
      const day = ymdMatch[3].padStart(2, "0");
      return `${year}-${month}-${day}`;
    }

    // Format: DD-MM-YYYY or DD/MM/YYYY
    const dmyMatch = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
    if (dmyMatch) {
      const day = dmyMatch[1].padStart(2, "0");
      const month = dmyMatch[2].padStart(2, "0");
      const year = dmyMatch[3];
      return `${year}-${month}-${day}`;
    }

    // Fallback: parse via Date
    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Asia/Kolkata",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(d);
      const y = parts.find((p) => p.type === "year")?.value;
      const m = parts.find((p) => p.type === "month")?.value;
      const dVal = parts.find((p) => p.type === "day")?.value;
      if (y && m && dVal) return `${y}-${m}-${dVal}`;
    }
    return null;
  }

  if (dateInput instanceof Date && !isNaN(dateInput.getTime())) {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: "Asia/Kolkata",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).formatToParts(dateInput);
    const y = parts.find((p) => p.type === "year")?.value;
    const m = parts.find((p) => p.type === "month")?.value;
    const dVal = parts.find((p) => p.type === "day")?.value;
    if (y && m && dVal) return `${y}-${m}-${dVal}`;
  }

  return null;
}

export function isUpcomingOrTodayTour(
  travelDate: string | Date | null | undefined,
  todayIST: string = getTodayISTString()
): boolean {
  const normalized = normalizeDateToISTString(travelDate);
  if (!normalized) return false;
  return normalized >= todayIST;
}

