/**
 * Centralized Indian Date Formatting Utility (DD/MM/YYYY)
 * Uses Asia/Kolkata (IST) timezone by default while preserving backend/DB ISO storage.
 */

export function formatDateDDMMYYYY(
  dateInput: Date | string | null | undefined,
  fallback = "—"
): string {
  if (!dateInput) return fallback;

  if (typeof dateInput === "string") {
    const trimmed = dateInput.trim();
    if (!trimmed) return fallback;

    // Handle pure calendar date strings YYYY-MM-DD or YYYY/MM/DD without timezone shift
    const ymdMatch = trimmed.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})$/);
    if (ymdMatch) {
      const [, y, m, d] = ymdMatch;
      return `${d.padStart(2, "0")}/${m.padStart(2, "0")}/${y}`;
    }
  }

  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return typeof dateInput === "string" ? dateInput : fallback;

  return new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  }).format(d);
}

export function formatDateTimeDDMMYYYY(
  dateInput: Date | string | null | undefined,
  fallback = "—"
): string {
  if (!dateInput) return fallback;
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (isNaN(d.getTime())) return typeof dateInput === "string" ? dateInput : fallback;

  const datePart = formatDateDDMMYYYY(d, fallback);
  const timePart = new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);

  return `${datePart}, ${timePart}`;
}
