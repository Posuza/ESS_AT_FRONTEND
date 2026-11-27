import { validDate, type Schedule } from "@/utils/schedules/scheduleCalendar.utils";
import { patternTime, patternDayHalves, type PatternShift } from "@/utils/schedules/schedulePatternTime";
import styles from "./ScheduleDayPatterns.module.css";

export const currentPatterns = (schedule: Schedule) => schedule.items.filter(item => item.is_current !== false && item.lifecycle_status !== "RETIRED");
export function designLabel(s: Schedule) {
  if (s.period_type === "YEAR") return "Yearly";
  if (s.design_type === "CUSTOM") return "Custom";
  return {DAY:"Daily", WEEK:"Weekly", MONTH:"Monthly"}[s.period_type];
}
const names = ["วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์", "วันอาทิตย์"];
const initials = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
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
export function SchedulePatternSummary({schedule, shifts = []}: {schedule: Schedule; shifts?: readonly PatternShift[]}) {
  const items = currentPatterns(schedule);
  const working = items.filter(item => item.type === "WORK").length;
  const simple = schedule.period_type === "WEEK" && schedule.period_count === 1 && items.every(item => item.match_type === "WEEKDAY" && item.weekday && item.weekday >= 1 && item.weekday <= 7) && new Set(items.map(i=>i.weekday)).size === items.length;
  if (!simple) return <span className={styles.summaryText}>{working} working / {items.length} rules{schedule.period_type === "WEEK" && schedule.period_count > 1 ? ` · ${schedule.period_count}-week cycle` : ""}</span>;
  const shiftMap = new Map(shifts.map(shift => [shift.id, shift]));
  const days = names.map((day, i) => {
    const item = items.find(item => item.weekday === i + 1);
    const kind = item?.type || "UNKNOWN";
    const shift = item?.shift_id == null ? undefined : shiftMap.get(item.shift_id);
    const time = kind === "WORK" && item ? patternTime(item, shift) : null;
    const label = `${day}: ${kind === "WORK" ? "ทำงาน" : kind === "OFF" ? "วันหยุด" : kind === "HOLIDAY" ? "วันหยุดนักขัตฤกษ์" : "ไม่ระบุ"}${kind === "WORK" ? ` · ${shift?.name ? `${shift.name} · ` : ""}${time ? time.label : "ไม่ระบุเวลา"}` : ""}`;
    return { day, initial: initials[i], kind, label, time };
  });
  const wrapWeek = schedule.repeat_enabled && schedule.repeat_interval === 1;
  const halves = patternDayHalves(days.map(d => d.time), wrapWeek);
  const display = days.map((day, i) => {
    const {morning, afternoon, carry} = halves[i];
    const fill = morning && afternoon ? "full" : morning ? "morning" : afternoon ? "afternoon" : "none";
    const previous = days[(i + days.length - 1) % days.length];
    const label = carry ? `${day.label} · มีกะต่อเนื่องจาก${previous.day} (${previous.time?.label})` : day.label;
    return {...day, fill, label};
  });
  return <div className={styles.weekSummary} role="group" aria-label={display.map(d => d.label).join(", ")} translate="no">
    {display.map(({day, initial, kind, label, fill}) => <div key={day} className={styles.weekDay} title={label} role="img" aria-label={label}>
      <span className={styles.weekBadge} data-kind={kind} data-fill={fill}>
        {initial}
      </span>
    </div>)}
  </div>;
}
