import { bangkokToday, iso } from "@/utils/schedules/scheduleCalendar.utils";
import type { Shift } from "./EmployeeShiftWorkspace";

const dateFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
export function dateLabel(value: string) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  return match ? dateFormatter.format(new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))) : value || "—";
}
export const timeLabel = (value: string | null | undefined) => value?.match(/(?:T| )(\d{2}:\d{2})/)?.[1] ?? "—";
export const stampLabel = (value: string | null | undefined) => value ? `${dateLabel(value)} · ${timeLabel(value)}` : "—";
export function plannedLabel(shift: Shift) {
  if (!shift.planned_start_at && !shift.planned_end_at) return "—";
  const nextDay = shift.planned_start_at && shift.planned_end_at && shift.planned_end_at.slice(0, 10) > shift.planned_start_at.slice(0, 10);
  return `${timeLabel(shift.planned_start_at)} – ${timeLabel(shift.planned_end_at)}${nextDay ? " (+1 วันหรือมากกว่า)" : ""}`;
}
export const shiftTypeLabel = (value: string | null | undefined) => (({WORK:"ทำงาน", OFF:"หยุด", HOLIDAY:"วันหยุดนักขัตฤกษ์"} as Record<string,string>)[value ?? ""] ?? value ?? "—");
export const modeLabel = (value: string | null | undefined) => (({ONSITE:"ปฏิบัติงาน ณ สถานที่", WFH:"ทำงานจากที่บ้าน"} as Record<string,string>)[value ?? ""] ?? value ?? "—");
export function usageState(s: Shift) {
  if (s.status === "CANCELLED") return "CANCELLED";
  if (s.shift_type !== "WORK") return "nonwork";
  if (s.checkout_used_at && !s.checkin_used_at) return "invalid";
  if (s.checkout_used_at) return "out";
  if (s.checkin_used_at) return "in";
  return s.locked ? "linked" : "unused";
}
export function usageLabel(s: Shift): { label: string; tone: "active" | "muted" | "warning" } {
  switch (usageState(s)) {
    case "CANCELLED": return { label: "ยกเลิก", tone: "muted" };
    case "out": return { label: "ใช้แล้ว", tone: "active" };
    case "in": return { label: "ยังไม่ออกงาน", tone: "warning" };
    case "nonwork": return { label: "", tone: "muted" };
    case "invalid": return { label: "ข้อมูลผิดปกติ", tone: "warning" };
    case "linked": return { label: "ล็อกแล้ว", tone: "muted" };
    default: return { label: "ยังไม่ใช้", tone: "muted" };
  }
}
export const isPastShiftDate = (day: string) => day < iso(bangkokToday());
export const isDayOff = (type: string) => type === "OFF" || type === "HOLIDAY";
export const canAddShift = (rows: Shift[], employee: string, day: string) => !isPastShiftDate(day) && !rows.some(r => r.employee_code === employee && r.work_date === day && r.status === "ACTIVE" && isDayOff(r.shift_type));
export const canEditShift = (s: Shift) => !isPastShiftDate(s.work_date) && s.status === "ACTIVE" && !s.locked && !s.checkin_used_at && !s.checkout_used_at;
