const missing = "--:--";

function clockMinutes(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(value);
  if (!match || Number(match[1]) > 23) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function shiftDuration(minutes: unknown): string {
  if (typeof minutes !== "number" || !Number.isFinite(minutes) || minutes < 0 || !Number.isInteger(minutes)) return missing;
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function shiftClockRange(start: unknown, end: unknown): string {
  return `${shiftDuration(clockMinutes(start))} | ${shiftDuration(clockMinutes(end))}`;
}

type Overtime = { overtime_mode?: string | null; overtime_start_time?: string | null; overtime_end_time?: string | null };

export function shiftOvertimeDuration(shift: Overtime): string {
  if (shift.overtime_mode === "NONE") return "00:00";
  if (shift.overtime_mode === "ADDITIONAL") return "ตามจริง";
  if (shift.overtime_mode !== "FIXED") return missing;
  const start = clockMinutes(shift.overtime_start_time);
  const end = clockMinutes(shift.overtime_end_time);
  if (start === null || end === null || start === end) return missing;
  return shiftDuration((end - start + 1440) % 1440);
}

export function shiftRestOvertime(shift: Overtime & { break_minutes?: number | null }): string {
  return `${shiftDuration(shift.break_minutes)} | ${shiftOvertimeDuration(shift)}`;
}

export function shiftOvertimeHint(shift: Overtime): string {
  if (shift.overtime_mode === "FIXED") return `OT: ${shiftClockRange(shift.overtime_start_time, shift.overtime_end_time)} (ระยะเวลาตามกฎกะ)`;
  if (shift.overtime_mode === "ADDITIONAL") return "OT ตามเวลาออกงานจริง";
  if (shift.overtime_mode === "NONE") return "ไม่มี OT ตามกะ";
  return "ไม่ได้ระบุรูปแบบ OT";
}

// Display configured durations without confusing them with clock times.
export function shiftDurationLabel(minutes: unknown): string {
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || minutes < 0) return missing;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours} ชม.${remainder ? ` ${remainder} นาที` : ""}` : `${remainder} นาที`;
}

export function shiftWorkRange(shift: { start?: unknown; end?: unknown; work_minutes?: unknown; shift_type?: unknown }): string {
  if (shift.shift_type === "OFF" || shift.shift_type === "HOLIDAY") return "—";
  return `${shiftClockRange(shift.start, shift.end)} (${shiftDurationLabel(shift.work_minutes)})`;
}

export function shiftBreakRange(shift: { break_start_time?: unknown; break_end_time?: unknown; break_minutes?: unknown }): string {
  if (shift.break_minutes === 0) return "--:-- | --:-- (ไม่มี)";
  const duration = typeof shift.break_minutes === "number" && Number.isInteger(shift.break_minutes) && shift.break_minutes >= 0
    ? `${shift.break_minutes} นาที` : missing;
  return `${shiftClockRange(shift.break_start_time, shift.break_end_time)} (${duration})`;
}

export function shiftOvertimeRange(shift: Overtime): string {
  if (shift.overtime_mode === "NONE") return "--:-- | --:-- (ไม่มี)";
  if (shift.overtime_mode === "ADDITIONAL") return "--:-- | --:-- (ตามจริง)";
  if (shift.overtime_mode !== "FIXED") return "--:-- | --:-- (--:--)";
  const start = clockMinutes(shift.overtime_start_time);
  const end = clockMinutes(shift.overtime_end_time);
  const duration = start === null || end === null || start === end ? missing : shiftDurationLabel((end - start + 1440) % 1440);
  return `${shiftClockRange(shift.overtime_start_time, shift.overtime_end_time)} (${duration})`;
}

// Display-only classification, using the same overnight semantics as ShiftDaySpan.
// Daytime is a shift starting from 06:00 (inclusive) to 18:00 (exclusive).
export function shiftTypeLabel(shift: {
  start?: unknown;
  end?: unknown;
  crosses_midnight?: boolean | null;
  shift_type?: unknown;
}): string {
  if (shift.shift_type === "OFF") return "วันหยุด";
  if (shift.shift_type === "HOLIDAY") return "นักขัตฤกษ์";
  const start = clockMinutes(shift.start);
  const end = clockMinutes(shift.end);
  if (start === null || end === null) return "--";
  const overnight = shift.crosses_midnight ?? (end < start);
  const duration = end + (overnight ? 1440 : 0) - start;
  if (duration <= 0 || duration > 1440) return "--";
  const type = start >= 360 && start < 1080 ? "กลางวัน" : "กลางคืน";
  return overnight ? `${type} (ข้ามวัน)` : type;
}
