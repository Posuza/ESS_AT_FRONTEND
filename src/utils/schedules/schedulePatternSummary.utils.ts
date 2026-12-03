import { validDate, type Schedule } from "@/utils/schedules/scheduleCalendar.utils";

export const currentPatterns = (schedule: Schedule) => schedule.items.filter(item => item.is_current !== false && item.lifecycle_status !== "RETIRED");
export function designLabel(s: Schedule) {
  if (s.period_type === "YEAR") return "Yearly";
  if (s.design_type === "CUSTOM") return "Custom";
  return {DAY:"Daily", WEEK:"Weekly", MONTH:"Monthly"}[s.period_type];
}

const dateFormatter = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
export function effectiveDate(value: string | null, fallback: string) {
  if (!value) return fallback;
  const parsed = validDate(value);
  return parsed ? dateFormatter.format(parsed) : "Invalid date";
}
export function effectiveFrom(schedule: Schedule) {
  return effectiveDate(schedule.period_start, "--:--:--");
}
export function effectiveUntil(schedule: Schedule) {
  return effectiveDate(schedule.period_end, "--:--:--");
}
