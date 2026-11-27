import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
import { CalendarClock, CalendarDays, ChevronDown, Clock3, Link2, ListChecks, Moon, Pencil, Search, Sun } from "lucide-react";
import { Fragment, useEffect, useState, type Dispatch, type SetStateAction, type ReactNode } from "react";
import api from "@/lib/api";
import { shiftService } from "@/services/shift.service";
import ShiftFormModal, { type ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import styles from "@/components/Management/Workspace.module.css";
import dialogStyles from "./SchedulesDialog.module.css";
import mobileStyles from "./SchedulesMobileCards.module.css";
import timelineStyles from "./SchedulesTimeline.module.css";
import filterStyles from "./SchedulesFilters.module.css";
import TablePagination from "@/components/TablePagination";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import { BsPersonCircle } from "react-icons/bs";

const modalStyles = { ...dialogStyles, ...mobileStyles, ...timelineStyles, ...filterStyles };

type IdName = { id: number; name: string };
type Shift = IdName & { start: string; end: string; is_active: boolean; code: string; crosses_midnight?: boolean; break_minutes?: number; break_start_time?: string | null; break_end_time?: string | null; work_minutes?: number; grace_in_minutes?: number; grace_out_minutes?: number; checkin_open_before_minutes?: number; checkin_open_after_minutes?: number; checkout_open_before_minutes?: number; checkout_open_after_minutes?: number; overtime_mode?: string; overtime_start_time?: string | null; overtime_end_time?: string | null; effective_from?: string; effective_to?: string | null; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type ScheduleItem = { is_current?: boolean; lifecycle_status?: string; id?: number; sequence_no: number; match_type: "DATE" | "WEEKDAY" | "CYCLE_DAY"; specific_date: string | null; cycle_week: number | null; weekday: number | null; type: string; shift_id: number | null; work_mode: string | null; reason?: string | null; created_at?: string; updated_at?: string };
type Schedule = IdName & { code: string; period_type: "DAY" | "WEEK" | "MONTH" | "YEAR"; period_count: number; design_type: "FIXED" | "CUSTOM"; period_start: string | null; period_end: string | null; repeat_enabled: boolean; repeat_type: string | null; repeat_interval: number; lifecycle_status: string; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string; items: ScheduleItem[] };
type Assignment = { id: number; scope: string; target_id: string; schedule_id: number; from: string; to: string | null; is_active: boolean; checkin_location_type?: string; checkin_location_id?: number | null; checkout_location_type?: string; checkout_location_id?: number | null; reason?: string | null; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type ScheduleOverride = { id: number; schedule_assign_id: number; work_date: string; scope: string; target_id: string; day_type: "WORK" | "OFF" | "HOLIDAY"; shift_id: number | null; work_mode: string | null; planned_start_time: string | null; planned_end_time: string | null; priority: number; reason: string; approval_status: string; is_active: boolean; requested_by: string; requested_at: string | null; approved_by: string | null; approved_at: string | null };
type HRLocation = { id: number; contract_code: string; name: string; latitude: number; longitude: number; radius_meter: number; grace_meter: number; location_detail: string | null; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type Employee = { employee_code: string; first_name: string; last_name: string };
type Dataset = { locations: HRLocation[]; employees: Employee[]; departments: IdName[]; divisions: IdName[]; shifts: Shift[]; schedules: Schedule[]; assignments: Assignment[]; overrides: ScheduleOverride[] };
type Day = { weekday: number; day_type: string; shift_id: string; work_mode: string };
type ScheduleForm = { schedule_code: string; schedule_name: string; period_type: string; period_count: string; design_type: string; period_start: string; period_end: string; repeat_enabled: boolean; repeat_interval: string };
type AssignmentForm = { target_scope: string; target_id: string; schedule_id: string; effective_from: string; effective_to: string; checkin_location_type: string; checkout_location_type: string; checkin_location_id: string; checkout_location_id: string; reason: string };
export type ItemForm = { schedule_id: string; match_type: ScheduleItem["match_type"]; specific_date: string; cycle_week: string; weekday: string; day_type: string; shift_id: string; work_mode: string; reason: string };
const emptyItemForm = (): ItemForm => ({ schedule_id: "", match_type: "DATE", specific_date: today(), cycle_week: "1", weekday: "1", day_type: "WORK", shift_id: "", work_mode: "ONSITE", reason: "" });
type OverrideForm = { schedule_assign_id: string; work_date: string; day_type: string; shift_id: string; work_mode: string; planned_start_time: string; planned_end_time: string; priority: string; reason: string; approval_status: string };
const emptyOverrideForm = (): OverrideForm => ({ schedule_assign_id: "", work_date: today(), day_type: "OFF", shift_id: "", work_mode: "ONSITE", planned_start_time: "", planned_end_time: "", priority: "0", reason: "", approval_status: "PENDING_APPROVAL" });
export type ScheduleSection = "shifts" | "schedules" | "schedule_items" | "assignments" | "overrides";
export type SchedulesProps = {
  teamMode?: boolean;
  pagination: ReactNode;
  sliceRows: <T,>(rows: T[]) => T[];
  section: ScheduleSection;
  data: Dataset;
  onGoShifts: () => void; // Retained for compatibility; shift editing is now inline.
  currentUserCode: string;
  scheduleForm: ScheduleForm;
  setScheduleForm: Dispatch<SetStateAction<ScheduleForm>>;
  days: Day[];
  setDays: Dispatch<SetStateAction<Day[]>>;
  busy: boolean;
  saveSchedule: () => Promise<void>;
  changeReason: string;
  setChangeReason: Dispatch<SetStateAction<string>>;
  setBusy: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
  error: string;
  reload: () => Promise<void>;
  assignment: AssignmentForm;
  setAssignment: Dispatch<SetStateAction<AssignmentForm>>;
  saveAssignment: () => Promise<void>;
};
const weekdays = ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
type MobileRow = Record<string, unknown>;
type MobileProps = { section: ScheduleSection; startIndex: number; rows: unknown[]; onEdit?: (row: MobileRow) => void; canEdit?: (row: MobileRow) => boolean };
const displayMobile = (value: unknown) => value == null || value === "" ? "—" : String(value);
const mobileSections = {
  shifts: { label: "กะงาน", icon: Clock3 }, schedules: { label: "ตารางงาน", icon: CalendarDays },
  schedule_items: { label: "รายการในตาราง", icon: ListChecks }, assignments: { label: "มอบหมายตาราง", icon: Link2 },
  overrides: { label: "ข้อยกเว้นรายวัน", icon: CalendarClock },
};
function mobileText(section: ScheduleSection, row: MobileRow) {
  switch (section) {
    case "shifts": return { title: displayMobile(row.name), subtitle: `กะ · ${displayMobile(row.start)} – ${displayMobile(row.end)}`, fields: [["รหัสกะ", row.code ?? null], ["ผ่อนผันเข้างาน", row.grace_in_minutes == null ? null : `${row.grace_in_minutes} นาที`]] };
    case "schedules": return { title: displayMobile(row.name), subtitle: `ตาราง · ${displayMobile(row.code)} · ${displayMobile(row.period_type)}`, fields: [["รหัสตาราง", row.code], ["รอบเวลา", row.period_type], ["วันเริ่ม", row.period_start], ["วันสิ้นสุด", row.period_end]] };
    case "schedule_items": return { title: displayMobile(row.schedule_name), subtitle: `รายการ · ${displayMobile(row.schedule_code)} · ${displayMobile(row.specific_date)}`, fields: [["รหัสรายการ", row.id], ["ตารางงาน", row.schedule_name], ["วันที่", row.specific_date], ["ประเภทวัน", row.type], ["รูปแบบงาน", row.work_mode]] };
    case "assignments": return { title: displayMobile(row.target_id), subtitle: `ผู้รับตาราง · ${displayMobile(row.scope)} · ${displayMobile(row.schedule_id)}`, fields: [["รหัสการมอบหมาย", row.id], ["ผู้รับตาราง", row.target_id], ["รหัสตาราง", row.schedule_id], ["เริ่มมีผล", row.from], ["สิ้นสุด", row.to]] };
    case "overrides": return { title: displayMobile(row.work_date), subtitle: `วันที่ · ${displayMobile(row.target_id)} · ${displayMobile(row.approval_status)}`, fields: [["รหัสข้อยกเว้น", row.id], ["วันที่", row.work_date], ["ผู้รับตาราง", row.target_id], ["ประเภทวัน", row.day_type], ["เหตุผล", row.reason]] };
  }
}
function mobileAuditDate(value: unknown): string {
  if (typeof value !== "string" || !value) return "—";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!match) return value;
  const [, year, month, day, time] = match;
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${Number(day)} ${months[Number(month) - 1]} ${String(Number(year) + 543).slice(-2)}${time ? ` · ${time}` : ""}`;
}
function clockMinute(value: unknown): number | null {
  if (typeof value !== "string") return null;
  const match = value.match(/^(\d{1,2}):(\d{2})/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour <= 23 && minute <= 59 ? hour * 60 + minute : null;
}
function clockSegments(from: number, to: number) {
  return [0, 1].flatMap(day => {
    const start = Math.max(from, day * 1440);
    const end = Math.min(to, (day + 1) * 1440);
    const visibleStart = start - day * 1440;
    const visibleEnd = Math.min(1439, end - day * 1440);
    return visibleEnd > visibleStart ? [{ start: visibleStart, end: visibleEnd }] : [];
  });
}
function savedBreak(row: MobileRow, shiftStart: number, shiftEnd: number, overnight: boolean) {
  const start = clockMinute(row.break_start_time);
  const end = clockMinute(row.break_end_time);
  if (start === null || end === null || Number(row.break_minutes) <= 0) return null;
  const absoluteStart = start + (start < shiftStart ? 1440 : 0);
  let absoluteEnd = end + (end < shiftStart ? 1440 : 0);
  if (absoluteEnd <= absoluteStart) absoluteEnd += 1440;
  if (absoluteStart < shiftStart || absoluteEnd > shiftEnd + (overnight ? 1440 : 0) ||
      absoluteEnd - absoluteStart !== Number(row.break_minutes)) return null;
  return { start: absoluteStart, end: absoluteEnd };
}
const clockTop = (minute: number) => {
  const fraction = minute / 1439;
  return `calc(${fraction * 100}% + ${15 - 30 * fraction}px)`;
};
const clockBottom = (minute: number) => {
  const fraction = (1439 - minute) / 1439;
  return `calc(${fraction * 100}% + ${15 - 30 * fraction}px)`;
};
const clockLabelOffset = (minute: number) => {
  const tick = [0, 360, 1080, 1439].find(value => Math.abs(value - minute) < 50);
  if (tick === undefined) return undefined;
  return `translateY(${tick === 1439 || minute < tick ? -16 : 16}px)`;
};
function shiftDuration(value: unknown): string {
  const minutes = Number(value);
  if (value == null || !Number.isFinite(minutes) || minutes < 0) return "—";
  const hours = Math.floor(minutes / 60);
  const remaining = Math.round(minutes % 60);
  return hours ? `${hours} ชม.${remaining ? ` ${remaining} นาที` : ""}` : `${remaining} นาที`;
}
// This private component shares the controller's section state and has no independent route.
// eslint-disable-next-line react-refresh/only-export-components
function ScheduleMobileItem({ section, startIndex, rows, onEdit, canEdit }: MobileProps) {
  const { label, icon: Icon } = mobileSections[section];
  const [frontShiftCallout, setFrontShiftCallout] = useState<{ row: string; kind: "work" | "rest" } | null>(null);
  if (!rows.length) return <p className={modalStyles.mobileEmpty}>ไม่พบรายการที่ตรงกับตัวกรอง</p>;
  return <ul className={modalStyles.mobileList} aria-label={`${label} แบบมือถือ`}>
    {rows.map((raw, index) => {
      const row = raw as MobileRow;
      const shiftCalloutRowKey = `${section}-${String(row.id ?? index)}-${index}`;
      const { title, subtitle, fields } = mobileText(section, row);
      const active = section === "schedule_items" ? row.schedule_active : row.is_active;
      const allowed = onEdit && (!canEdit || canEdit(row));
      const hasHistory = Boolean(row.created_at || row.updated_at || row.created_by || row.updated_by);
      const startMinute = clockMinute(row.start);
      const endMinute = clockMinute(row.end);
      const overnight = section === "shifts" && startMinute !== null && endMinute !== null &&
        (endMinute < startMinute || (row.crosses_midnight === true && endMinute === startMinute));
      const timedBreak = section === "shifts" && startMinute !== null && endMinute !== null
        ? savedBreak(row, startMinute, endMinute, overnight) : null;
      const shiftEnd = endMinute !== null ? endMinute + (overnight ? 1440 : 0) : 0;
      const workSegments = startMinute === null ? [] : timedBreak
        ? [...clockSegments(startMinute, timedBreak.start), ...clockSegments(timedBreak.end, shiftEnd)]
        : clockSegments(startMinute, shiftEnd);
      const restSegments = timedBreak ? clockSegments(timedBreak.start, timedBreak.end) : [];
      // Anchor each callout to its real timeline interval. Prefer the longest
      // visible work segment, but leave vertical room for the rest callout.
      const restCalloutMinute = timedBreak
        ? ((timedBreak.start + timedBreak.end) / 2) % 1440
        : startMinute !== null && endMinute !== null
          ? overnight
            ? endMinute >= 1439 - startMinute ? endMinute / 2 : (startMinute + 1439) / 2
            : (startMinute + endMinute) / 2
          : 720;
      const calloutMinute = restCalloutMinute;
      const hasRestCallout = Number(row.break_minutes) > 0;
      const minCalloutSeparation = 155; // minutes: roughly 60px on a 560px clock
      const validWorkSegments = workSegments.filter(segment => segment.end > segment.start);
      const workCandidates = validWorkSegments.flatMap(segment => {
        const middle = (segment.start + segment.end) / 2;
        const padding = Math.min(45, (segment.end - segment.start) / 4);
        const low = segment.start + padding;
        const high = segment.end - padding;
        const nearest = Math.max(low, Math.min(high, restCalloutMinute));
        return [middle, low, high,
          Math.max(low, Math.min(high, restCalloutMinute - minCalloutSeparation)),
          Math.max(low, Math.min(high, restCalloutMinute + minCalloutSeparation)),
          nearest];
      });
      const workCalloutMinute = workCandidates.length
        ? workCandidates.reduce((best, candidate) => {
          const score = (minute: number) => {
            const segment = validWorkSegments.find(s => minute >= s.start && minute <= s.end);
            const length = segment ? segment.end - segment.start : 0;
            const separation = Math.abs(minute - restCalloutMinute);
            const overlapPenalty = hasRestCallout ? Math.max(0, minCalloutSeparation - separation) * 20 : 0;
            const centerPenalty = segment ? Math.abs(minute - (segment.start + segment.end) / 2) * 0.1 : 0;
            return length - overlapPenalty - centerPenalty;
          };
          return score(candidate) > score(best) ? candidate : best;
        })
        : startMinute ?? 720;


      // Visual interval only; never changes saved break times.
      const visualRestDuration = !timedBreak && startMinute !== null
        ? Math.min(
            Math.max(0, Number(row.break_minutes) || 0),
            Math.max(0, shiftEnd - startMinute)
          )
        : 0;
      const visualRestStart = startMinute !== null
        ? startMinute + Math.floor(
            (shiftEnd - startMinute - visualRestDuration) / 2
          )
        : 0;
      const visualRestEnd = visualRestStart + visualRestDuration;
      return <li key={`${displayMobile(row.id)}-${index}`}>
        <details className={modalStyles.mobileItem} name={`schedule-${section}`}>
          <summary className={modalStyles.mobileSummary}>
            <span className={modalStyles.mobileIcon}><Icon size={20} aria-hidden="true" /></span>
            <span className={modalStyles.mobileIdentity}><strong>{startIndex + index + 1}. {title}</strong><small>{subtitle}</small></span>
            <span className={`${modalStyles.mobileState} ${active === false ? modalStyles.mobileInactive : ""}`}>{active === false ? "ปิดใช้งาน" : "ใช้งาน"}</span>
            <ChevronDown className={modalStyles.mobileChevron} size={17} aria-hidden="true" />
          </summary>
          <div className={modalStyles.mobileDetails}>
            <dl className={modalStyles.mobileFields}>{fields.map(([name, value], fieldIndex) => <Fragment key={String(name)}>
              {section === "shifts" && fieldIndex === 1 && <div className={modalStyles.mobileShiftRow}>
                <dt className={modalStyles.mobileShiftVisuallyHidden}>ช่วงเวลากะ</dt>
                <dd>
                  {startMinute !== null && endMinute !== null ? <div className={modalStyles.mobileClock} aria-label={`กะ ${title}: เข้างาน ${displayMobile(row.start)} ออกงาน ${displayMobile(row.end)}${overnight ? " วันถัดไป" : ""}${timedBreak ? ` พัก ${displayMobile(row.break_start_time)} ถึง ${displayMobile(row.break_end_time)}` : ""}`}>
                    <div className={modalStyles.mobileClockFace}>
                      <span className={`${modalStyles.mobileClockHalf} ${modalStyles.mobileClockNightNext}`} role="img" aria-label={overnight ? "กลางคืนวันถัดไป" : "กลางคืน"}><Moon size={13} aria-hidden="true" />{overnight && <small aria-hidden="true">วันถัดไป</small>}</span>
                      <span className={`${modalStyles.mobileClockHalf} ${modalStyles.mobileClockDay}`} role="img" aria-label="กลางวัน"><Sun size={13} aria-hidden="true" /></span>
                      <span className={`${modalStyles.mobileClockHalf} ${modalStyles.mobileClockNight}`} role="img" aria-label="กลางคืน"><Moon size={13} aria-hidden="true" /></span>
                      <span className={modalStyles.mobileClockAxis} aria-hidden="true" />
                      <span className={modalStyles.mobileClockZero}>00:00</span>
                      <span className={modalStyles.mobileClockMorning}>06:00</span>
                      <span className={modalStyles.mobileClockEvening}>18:00</span>
                      <span className={modalStyles.mobileClockEndOfDay}>23:59</span>
                      {workSegments.map((segment, index) => <span key={`work-${index}`} className={modalStyles.mobileClockActive} style={{ top: clockTop(segment.start), bottom: clockBottom(segment.end) }} aria-hidden="true" />)}
                      {restSegments.map((segment, index) => <span key={`rest-${index}`} className={`${modalStyles.mobileClockActive} ${modalStyles.mobileClockBreakSegment}`} style={{ top: clockTop(segment.start), bottom: clockBottom(segment.end) }} aria-hidden="true" />)}
                      <button type="button" className={`${modalStyles.mobileClockCallout} ${modalStyles.mobileClockWork}`} style={{ top: clockTop(workCalloutMinute), zIndex: frontShiftCallout?.row === shiftCalloutRowKey && frontShiftCallout.kind === "rest" ? 5 : 7 }} onClick={() => setFrontShiftCallout({ row: shiftCalloutRowKey, kind: "work" })} aria-label={`ทำงานรวม ${shiftDuration(row.work_minutes)}; คลิกเพื่อแสดงด้านหน้า`}><small>ทำงานรวม</small><strong>{shiftDuration(row.work_minutes)}</strong></button>
                      {Number(row.break_minutes) > 0 && <button type="button"
          className={`${modalStyles.mobileClockCallout} ${modalStyles.mobileClockRest}`}
          style={{ top: `clamp(48px, ${clockTop(calloutMinute)}, calc(100% - 48px))`, zIndex: frontShiftCallout?.row === shiftCalloutRowKey && frontShiftCallout.kind === "rest" ? 8 : 6 }}
          onClick={() => setFrontShiftCallout({ row: shiftCalloutRowKey, kind: "rest" })}
          aria-label={`พักรวม ${shiftDuration(row.break_minutes)}; คลิกเพื่อแสดงด้านหน้า`}>
          
<small>พักรวม</small><strong>{shiftDuration(row.break_minutes)}</strong>
        </button>}
                      
                      

                      
                      {!timedBreak && visualRestDuration > 0 && (
                        <>
                          {clockSegments(
                            visualRestStart,
                            visualRestEnd
                          ).map((segment, i) => (
                            <span
                              key={`visual-rest-line-${i}`}
                              className={modalStyles.mobileClockVisualRestTrack}
                              style={{
                                top: clockTop(segment.start),
                                bottom: clockBottom(segment.end)
                              }}
                              aria-hidden="true"
                            />
                          ))}
                          {[visualRestStart, visualRestEnd].map(
                            (minute, i) => (
                              <span
                                key={`visual-rest-marker-${i}`}
                                className={modalStyles.mobileClockVisualRestMarker}
                                style={{ top: clockTop(minute % 1440) }}
                                aria-hidden="true"
                              >
                                <svg
                                  className={modalStyles.mobileClockVisualRestArrow}
                                  viewBox="0 0 24 24"
                                >
                                  <path d="M3 12 11 4v5h10v6H11v5Z" />
                                </svg>
                              </span>
                            )
                          )}
                        </>
                      )}

                      {timedBreak && ([
                        { key: "break-start", minute: timedBreak.start % 1440, label: "เริ่มพัก", time: row.break_start_time },
                        { key: "break-end", minute: timedBreak.end % 1440, label: "สิ้นสุดพัก", time: row.break_end_time },
                      ]).map(event => <span key={event.key} className={`${modalStyles.mobileClockEvent} ${modalStyles.mobileClockBreakEvent}`} style={{ top: clockTop(event.minute) }}>
                        <span className={modalStyles.mobileClockEventText} style={{ transform: clockLabelOffset(event.minute) }}><small>{event.label}</small><strong>{displayMobile(event.time)}</strong></span>
                        <span className={modalStyles.mobileClockEventGuide} aria-hidden="true" />
                        <svg className={modalStyles.mobileClockEventArrow} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 11 4v5h10v6H11v5Z" /></svg>
                      </span>)}
                      <span className={`${modalStyles.mobileClockEvent} ${modalStyles.mobileClockCheckin}`} style={{ top: clockTop(startMinute) }}>
                        <span className={modalStyles.mobileClockEventText} style={{ transform: clockLabelOffset(startMinute) }}><small>เข้างาน</small><strong>{displayMobile(row.start)}</strong></span>
                        <span className={modalStyles.mobileClockEventGuide} aria-hidden="true" />
                        <svg className={modalStyles.mobileClockEventArrow} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 11 4v5h10v6H11v5Z" /></svg>
                      </span>
                      <span className={`${modalStyles.mobileClockEvent} ${modalStyles.mobileClockCheckout}`} style={{ top: clockTop(endMinute) }}>
                        <span className={modalStyles.mobileClockEventText} style={{ transform: clockLabelOffset(endMinute) }}><small>ออกงาน{overnight ? " · วันถัดไป" : ""}</small><strong>{displayMobile(row.end)}</strong></span>
                        <span className={modalStyles.mobileClockEventGuide} aria-hidden="true" />
                        <svg className={modalStyles.mobileClockEventArrow} viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12 11 4v5h10v6H11v5Z" /></svg>
                      </span>
                    </div>
                  </div> : <span>{displayMobile(row.start)} – {displayMobile(row.end)}</span>}
                </dd>
              </div>}
              <div><dt>{String(name)}</dt><dd>{displayMobile(value)}</dd></div>
            </Fragment>)}</dl>
            {hasHistory && <ol className={modalStyles.mobileHistory} aria-label="ประวัติรายการ">
              <li><span className={modalStyles.mobileHistoryEvent}><time dateTime={typeof row.created_at === "string" ? row.created_at : undefined}>{mobileAuditDate(row.created_at)}</time><span className={modalStyles.mobileCreated}>ผู้สร้าง</span></span><span className={modalStyles.mobilePerson}><BsPersonCircle size={17} aria-hidden="true" /><strong>{displayMobile(row.created_by)}</strong></span></li>
              <li><span className={modalStyles.mobileHistoryEvent}><time dateTime={typeof row.updated_at === "string" ? row.updated_at : undefined}>{mobileAuditDate(row.updated_at)}</time><span className={modalStyles.mobileUpdated}>ผู้แก้ไข</span></span><span className={modalStyles.mobilePerson}><BsPersonCircle size={17} aria-hidden="true" /><strong>{displayMobile(row.updated_by)}</strong></span></li>
            </ol>}
            {allowed && <div className={modalStyles.mobileActions}>
              <button type="button" onClick={() => onEdit?.(row)}><Pencil size={15} aria-hidden="true" />แก้ไข{label}</button>
            </div>}
          </div>
        </details>
      </li>;
    })}
  </ul>;
}
export function useSchedulesController(props: SchedulesProps) {
  const { askConfirm } = useAppDialogs(props.section);
  const { section, data, currentUserCode, scheduleForm, setScheduleForm, days, setDays, busy, saveSchedule,
    changeReason, setChangeReason, setBusy, setError, error, reload, assignment, setAssignment, saveAssignment, teamMode = false } = props;
  const scheduleApi = teamMode ? "/team-schedules" : "/attendance-schedules";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [view, setView] = useState<{ title: string; rows: [string, string][] } | null>(null);
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [itemForm, setItemForm] = useState<ItemForm>(emptyItemForm);
  const selectedItemSchedule = data.schedules.find(s => String(s.id) === itemForm.schedule_id);
  const [overrideForm, setOverrideForm] = useState<OverrideForm>(emptyOverrideForm);
  const [editingOverrideId, setEditingOverrideId] = useState<number | null>(null);
  useEffect(() => { setSearch(""); setStatusFilter("all"); setFromFilter(""); setToFilter(""); setPage(1); setView(null); setSelectedScheduleId(null); setSelectedAssignmentId(null); }, [section]);
  const matches = (active: boolean, text: string) =>
    (statusFilter === "all" || active === (statusFilter === "active")) &&
    text.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  const filteredShifts = data.shifts.filter(s => matches(s.is_active, `${s.id} ${s.code} ${s.name} ${s.start} ${s.end}`));
  const filteredSchedules = data.schedules.filter(s => matches(s.is_active, `${s.code} ${s.name} ${s.items.map(d => data.shifts.find(x => x.id === d.shift_id)?.name ?? "").join(" ")}`));
  // Derived from the same permission-checked /hr/workspace schedules; do not fetch raw DB data.
  const allScheduleItems = data.schedules.flatMap(schedule => schedule.items.map(item => ({
    ...item, schedule_id: schedule.id, schedule_code: schedule.code,
    schedule_name: schedule.name, schedule_active: schedule.is_active,
  })));
  const filteredItems = allScheduleItems.filter(item => matches(item.schedule_active,
    `${item.id ?? ""} ${item.schedule_code} ${item.schedule_name} ${item.specific_date ?? ""} ${item.weekday ? weekdays[item.weekday-1] : ""} ${item.type} ${item.work_mode ?? ""} ${item.reason ?? ""} ${data.shifts.find(shift=>shift.id===item.shift_id)?.name ?? ""}`));
  const filteredAssignments = data.assignments.filter(a => matches(a.is_active, `${a.id} ${a.scope} ${a.target_id} ${data.schedules.find(s => s.id === a.schedule_id)?.name ?? ""}`) &&
    (!fromFilter || !a.to || a.to >= fromFilter) && (!toFilter || a.from <= toFilter));
  const filteredOverrides = data.overrides.filter(o =>
    (statusFilter === "all" || o.approval_status === statusFilter) &&
    `${o.id} ${o.work_date} ${o.scope} ${o.target_id} ${o.reason} ${o.approval_status} ${data.assignments.find(a => a.id === o.schedule_assign_id)?.schedule_id ?? ""}`
      .toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));
  const editingOverride = data.overrides.find(o => o.id === editingOverrideId);
  const overrideDetailsChanged = !!editingOverride && (
    Number(overrideForm.schedule_assign_id) !== editingOverride.schedule_assign_id ||
    overrideForm.work_date !== editingOverride.work_date ||
    overrideForm.day_type !== editingOverride.day_type ||
    (overrideForm.day_type === "WORK" ? Number(overrideForm.shift_id) : null) !== editingOverride.shift_id ||
    (overrideForm.day_type === "WORK" ? overrideForm.work_mode : null) !== editingOverride.work_mode ||
    (overrideForm.day_type === "WORK" ? overrideForm.planned_start_time || null : null) !== editingOverride.planned_start_time ||
    (overrideForm.day_type === "WORK" ? overrideForm.planned_end_time || null : null) !== editingOverride.planned_end_time ||
    Number(overrideForm.priority) !== editingOverride.priority ||
    overrideForm.reason.trim() !== editingOverride.reason
  );
  const filteredRows = section === "shifts" ? filteredShifts : section === "schedules" ? filteredSchedules : section === "schedule_items" ? filteredItems : section === "assignments" ? filteredAssignments : filteredOverrides;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const sliceFiltered = <T,>(rows: T[]) => rows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const controls = (action: ReactNode) => <div className={`${modalStyles.tableFilters} ${section === "assignments" ? modalStyles.withDates : ""}`}>
    <label><span>สถานะ</span><select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}><option value="all">ทุกสถานะ</option>{section === "overrides" ? <><option value="DRAFT">ฉบับร่าง</option><option value="PENDING_APPROVAL">รออนุมัติ</option><option value="APPROVED">อนุมัติแล้ว</option><option value="REJECTED">ไม่อนุมัติ</option><option value="CANCELLED">ยกเลิก</option></> : <><option value="active">ใช้งาน</option><option value="inactive">ปิดใช้งาน</option></>}</select></label>
    {section === "assignments" && <><label><span>วันที่มีผล (จาก)</span><input type="date" value={fromFilter} onChange={e => { setFromFilter(e.target.value); setPage(1); }} /></label><label><span>วันที่มีผล (ถึง)</span><input type="date" min={fromFilter || undefined} value={toFilter} onChange={e => { setToFilter(e.target.value); setPage(1); }} /></label></>}
    <div className={modalStyles.searchGroup}>
      <label className={modalStyles.searchField}><span>ค้นหา</span><span className={modalStyles.searchBox}><input type="search" value={search} placeholder={section === "assignments" ? "รหัส พนักงาน หรือตาราง" : section === "overrides" ? "วันที่ พนักงาน หรือเหตุผล" : "รหัสหรือชื่อ"} onChange={e => { setSearch(e.target.value); setPage(1); }} /><span className={modalStyles.searchIcon} aria-hidden="true"><Search size={19} /></span></span></label>
      <div className={modalStyles.createAction}>{action}</div>
    </div>
  </div>;
  const shortDay = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
  const weekSummary = (s: Schedule) => s.items.filter(d=>d.type === "WORK")
    .map(d => `${d.specific_date ?? (d.cycle_week ? `${s.period_type === "MONTH" ? "ครั้งที่" : "W"}${d.cycle_week} ` : "") + (d.weekday ? shortDay[d.weekday - 1] : "")}: ${data.shifts.find(x=>x.id === d.shift_id)?.name ?? "ไม่ระบุกะ"}`)
    .join(" · ") || "ไม่มีวันทำงาน";
  const targetSummary = (a: Assignment) => {
    if (a.scope === "EMPLOYEE") {
      const e = data.employees.find(e=>e.employee_code === a.target_id);
      return `${e ? `${e.first_name} ${e.last_name} · ` : ""}${a.target_id}`;
    }
    const group = (a.scope === "DEPARTMENT" ? data.departments : a.scope === "DIVISION" ? data.divisions : []).find(x=>String(x.id)===String(a.target_id));
    return `${a.scope === "DEPARTMENT" ? "แผนก" : a.scope === "DIVISION" ? "ฝ่าย" : a.scope} · ${group?.name ?? a.target_id}`;
  };
  const shiftMode = (shift: Shift) => (shift.crosses_midnight ?? (shift.end < shift.start)) ? "ข้ามวัน" : "วันเดียว";
  const locName = (id?: number | null, kind?: string) => kind === "UNREGISTERED" ? "พื้นที่ไม่ลงทะเบียน" : kind === "REGISTERED" ? `${data.locations.find(l => l.id === id)?.name ?? "ไม่พบสถานที่"} (#${id ?? "—"})` : "ไม่ได้กำหนด";
  const approvalLabel = (value: string) => ({ PENDING_APPROVAL: "รออนุมัติ", APPROVED: "อนุมัติแล้ว", REJECTED: "ไม่อนุมัติ", CANCELLED: "ยกเลิก", DRAFT: "ฉบับร่าง" } as Record<string, string>)[value] ?? value;
  const when = (value?: string | null) => value ? value.replace("T", " ").slice(0, 19) : "—";
  const auditMetaCell = (person?: string | null, date?: string | null) => <span className={modalStyles.auditMetaCell}><strong>{person?.trim() || "—"}</strong><small>{when(date)}</small></span>;
  const auditMetaDetail = (kind: string, person?: string | null, date?: string | null) => info(kind, `${person?.trim() || "—"} · ${when(date)}`);

  const dayLabel = (d: ScheduleItem) => {
    if (d.type === "OFF") return `หยุดประจำสัปดาห์${d.reason ? ` · ${d.reason}` : ""}`;
    if (d.type === "HOLIDAY") return `วันหยุด${d.reason ? ` · ${d.reason}` : ""}`;
    const shift = data.shifts.find(x => x.id === d.shift_id);
    return `ทำงาน · ${shift?.name ?? "ไม่พบกะ"} (#${d.shift_id ?? "—"}) · ${shift ? `${shift.start}–${shift.end}` : "—"} · ${d.work_mode === "WFH" ? "ทำงานจากบ้าน" : d.work_mode === "ONSITE" ? "ที่ทำงาน" : d.work_mode ?? "—"}${d.reason ? ` · ${d.reason}` : ""}`;
  };
  const pages = <TablePagination total={filteredRows.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={n => {setPageSize(n); setPage(1);}} />;
  const show = (title: string, rows: [string, string][]) => { setDialog(null); setView({title, rows}); };
  const info = (label: string, value: unknown): [string, string] => [label, value === null || value === undefined || value === "" ? "—" : String(value)];
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftEditingId, setShiftEditingId] = useState<number | null>(null);
  const [shiftInitialValues, setShiftInitialValues] = useState<Partial<ShiftFormValues> | undefined>();
  const [shiftBusy, setShiftBusy] = useState(false);
  const openShiftCreate = () => {
    if (shiftBusy) return;
    setShiftEditingId(null);
    setShiftInitialValues(undefined);
    setShiftModalOpen(true);
  };
  const openShiftEdit = async (id: number) => {
    if (shiftBusy) return;
    setShiftBusy(true);
    setError("");
    try {
      const item = await shiftService.getShiftById(id);
      setShiftEditingId(id);
      setShiftInitialValues(item as Partial<ShiftFormValues>);
      setShiftModalOpen(true);
    } catch (error) {
      setError(error instanceof Error ? error.message : "ไม่สามารถโหลดรายละเอียดกะงานได้");
    } finally {
      setShiftBusy(false);
    }
  };
  const submitShift = async (values: ShiftFormValues) => {
    if (shiftBusy) return;
    if (!currentUserCode.trim()) {
      setError("ไม่พบรหัสพนักงานผู้ดำเนินการ กรุณาเข้าสู่ระบบใหม่");
      return;
    }
    setShiftBusy(true);
    setError("");
    try {
      const payload = {
        ...values,
        effective_to: values.effective_to || null,
        ...(shiftEditingId === null
          ? { created_by: currentUserCode.trim() }
          : { updated_by: currentUserCode.trim() }),
      };
      if (shiftEditingId === null) {
        if (teamMode) await api.post(`${scheduleApi}/shifts`, payload);
        else await shiftService.createShift(payload);
      } else {
        if (teamMode) await api.patch(`${scheduleApi}/shifts/${shiftEditingId}`, payload);
        else await shiftService.updateShift(shiftEditingId, payload);
      }
      await reload();
      setShiftModalOpen(false);
      setShiftEditingId(null);
      setShiftInitialValues(undefined);
    } catch (error) {
      setError(error instanceof Error ? error.message : "บันทึกกะงานไม่สำเร็จ");
    } finally {
      setShiftBusy(false);
    }
  };
  const [dialog, setDialog] = useState<null | "schedule" | "scheduleStatus" | "scheduleItem" | "assignment" | "assignmentEnd" | "override" | "location">(null);
  useEffect(() => { setChangeReason(""); }, [selectedScheduleId, selectedAssignmentId, setChangeReason]);
  const openItem = (item?: ScheduleItem & { schedule_id: number }) => {
    setEditingItemId(item?.id ?? null);
    setItemForm(item ? { schedule_id: String(item.schedule_id), match_type: item.match_type, specific_date: item.specific_date ?? today(), cycle_week: String(item.cycle_week ?? 1), weekday: String(item.weekday ?? 1), day_type: item.type, shift_id: String(item.shift_id ?? ""), work_mode: item.work_mode ?? "ONSITE", reason: item.reason ?? "" } : emptyItemForm());
    setError(""); setDialog("scheduleItem");
  };
  const saveItem = async () => {
    if (busy) return;
    setBusy(true); setError("");
    const payload = { match_type: itemForm.match_type, specific_date: itemForm.match_type === "DATE" ? itemForm.specific_date : null,
      cycle_week: itemForm.match_type === "CYCLE_DAY" ? Number(itemForm.cycle_week) : null,
      weekday: itemForm.match_type === "DATE" ? null : Number(itemForm.weekday), day_type: itemForm.day_type,
      shift_id: itemForm.day_type === "WORK" ? Number(itemForm.shift_id) : null,
      work_mode: itemForm.day_type === "WORK" ? itemForm.work_mode : null, reason: itemForm.reason.trim() || null };
    try {
      if (editingItemId !== null) await api.patch(`${scheduleApi}/items/${editingItemId}`, payload);
      else await api.post(`${scheduleApi}/${itemForm.schedule_id}/items`, payload);
      await reload(); setDialog(null);
    } catch (error) { setError(error instanceof Error ? error.message : "บันทึกรายการไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const retireItem = async (item: ScheduleItem) => {
    if (item.id == null || busy) return;
    if (!await askConfirm("นำรายการนี้ออกจากตารางงาน? การลงเวลาที่บันทึกแล้วจะไม่ถูกลบ", { title: "นำรายการออกจากตารางงาน", tone: "danger", confirmLabel: "นำรายการออก" })) return;
    setBusy(true); setError("");
    try { await api.delete(`${scheduleApi}/items/${item.id}`); await reload(); }
    catch (error) { setError(error instanceof Error ? error.message : "นำรายการออกไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const openOverride = (item?: ScheduleOverride) => {
    setEditingOverrideId(item?.id ?? null);
    setOverrideForm(item ? {
      schedule_assign_id: String(item.schedule_assign_id), work_date: item.work_date,
      day_type: item.day_type, shift_id: String(item.shift_id ?? ""), work_mode: item.work_mode ?? "ONSITE",
      planned_start_time: item.planned_start_time ?? "", planned_end_time: item.planned_end_time ?? "",
      priority: String(item.priority), reason: item.reason, approval_status: item.approval_status,
    } : emptyOverrideForm());
    setError(""); setDialog("override");
  };
  const changeOverrideDetails = (changes: Partial<OverrideForm>) => setOverrideForm(form => ({
    ...form, ...changes,
    approval_status: editingOverrideId !== null && form.approval_status !== "PENDING_APPROVAL" ? "PENDING_APPROVAL" : form.approval_status,
  }));
  const saveOverride = async () => {
    if (busy || !overrideForm.schedule_assign_id || overrideForm.reason.trim().length < 8) return;
    setBusy(true); setError("");
    try {
      const payload = {
        schedule_assign_id: Number(overrideForm.schedule_assign_id), work_date: overrideForm.work_date,
        day_type: overrideForm.day_type,
        shift_id: overrideForm.day_type === "WORK" ? Number(overrideForm.shift_id) : null,
        work_mode: overrideForm.day_type === "WORK" ? overrideForm.work_mode : null,
        planned_start_time: overrideForm.day_type === "WORK" ? overrideForm.planned_start_time || null : null,
        planned_end_time: overrideForm.day_type === "WORK" ? overrideForm.planned_end_time || null : null,
        priority: Number(overrideForm.priority),
        reason: overrideForm.reason.trim(),
      };
      if (editingOverrideId === null) await api.post(`${scheduleApi}/overrides`, payload);
      else await api.patch(`${scheduleApi}/overrides/${editingOverrideId}`, {...payload, approval_status: teamMode ? "PENDING_APPROVAL" : overrideForm.approval_status});
      await reload();
      setDialog(null);
      setEditingOverrideId(null);
      setOverrideForm(emptyOverrideForm());
    } catch (error) { setError(error instanceof Error ? error.message : "บันทึกข้อยกเว้นไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const deleteOverride = async (item: ScheduleOverride) => {
    if (busy) return;
    if (!await askConfirm(`ลบข้อยกเว้นวันที่ ${item.work_date} สำหรับ ${item.target_id}? ${item.approval_status === "APPROVED" ? "แผนทำงานของวันนั้นจะกลับไปใช้ตารางเดิม " : ""}รายการจะถูกเก็บไว้ในประวัติระบบ`, { title: "ลบข้อยกเว้นตารางงาน", tone: "danger", confirmLabel: "ลบข้อยกเว้น" })) return;
    setBusy(true); setError("");
    try {
      await api.delete(`${scheduleApi}/overrides/${item.id}`);
      await reload();
    } catch (error) { setError(error instanceof Error ? error.message : "ลบข้อยกเว้นไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  useEffect(() => { setDialog(null); }, [section]);
  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) { setDialog(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, busy]);
  const closeDialog = () => { if (!busy) { setDialog(null); setView(null); } };
  const modal = (title: string, content: ReactNode) => (
    <div className={modalStyles.backdrop} onMouseDown={closeDialog}>
      <section className={`${modalStyles.dialog} ${dialog === "scheduleStatus" || dialog === "assignmentEnd" ? modalStyles.statusDialog : modalStyles.editDialog}`} role="dialog" aria-modal="true" aria-label={title} onMouseDown={event => event.stopPropagation()}>
        <header className={modalStyles.header}>
          <div className={modalStyles.dialogHeading}><span className={modalStyles.dialogKind}>{dialog === "scheduleStatus" || dialog === "assignmentEnd" ? "เปลี่ยนสถานะ · ต้องระบุเหตุผล" : dialog === "schedule" || dialog === "assignment" ? "แบบฟอร์มสร้าง / แก้ไขข้อมูล" : "ข้อมูล"}</span><h2>{title}</h2></div>
          <button type="button" onClick={closeDialog} disabled={busy} aria-label="ปิดหน้าต่าง">×</button>
        </header>
        <div className={modalStyles.body}>{error && <p className={styles.error} role="alert">{error}</p>}{content}</div>
      </section>
    </div>
  );

  const mobileItems = section === "shifts" ? <ScheduleMobileItem section="shifts" startIndex={(safePage - 1) * pageSize} rows={sliceFiltered(filteredShifts)} onEdit={row => void openShiftEdit(Number(row.id))} canEdit={row => !teamMode || row.created_by === currentUserCode} />
    : section === "schedules" ? <ScheduleMobileItem section="schedules" startIndex={(safePage - 1) * pageSize} rows={sliceFiltered(filteredSchedules)} />
    : section === "schedule_items" ? <ScheduleMobileItem section="schedule_items" startIndex={(safePage - 1) * pageSize} rows={sliceFiltered(filteredItems)} onEdit={row => { const item = filteredItems.find(i => String(i.id) === String(row.id)); if (item) openItem(item); }} canEdit={row => !teamMode || data.schedules.find(s => s.id === Number(row.schedule_id))?.created_by === currentUserCode} />
    : section === "assignments" ? <ScheduleMobileItem section="assignments" startIndex={(safePage - 1) * pageSize} rows={sliceFiltered(filteredAssignments)} />
    : <ScheduleMobileItem section="overrides" startIndex={(safePage - 1) * pageSize} rows={sliceFiltered(filteredOverrides)} onEdit={row => { const item = filteredOverrides.find(o => String(o.id) === String(row.id)); if (item) openOverride(item); }} canEdit={row => !teamMode || (row.requested_by === currentUserCode && ["DRAFT", "PENDING_APPROVAL"].includes(String(row.approval_status)))} />;
  return {
    section, data, currentUserCode, scheduleForm, setScheduleForm, days, setDays, busy, saveSchedule, changeReason, setChangeReason, setBusy, setError, error, reload, assignment, setAssignment, saveAssignment, teamMode, scheduleApi, search, setSearch, statusFilter, setStatusFilter, fromFilter, setFromFilter, toFilter, setToFilter, page, setPage, pageSize, setPageSize, view, setView, selectedScheduleId, setSelectedScheduleId, selectedAssignmentId, setSelectedAssignmentId, editingItemId, setEditingItemId, itemForm, setItemForm, selectedItemSchedule, overrideForm, setOverrideForm, editingOverrideId, setEditingOverrideId, filteredShifts, filteredSchedules, allScheduleItems, filteredItems, filteredAssignments, filteredOverrides, editingOverride, overrideDetailsChanged, filteredRows, pageCount, safePage, sliceFiltered, controls, shortDay, weekSummary, targetSummary, shiftMode, locName, approvalLabel, when, auditMetaCell, auditMetaDetail, dayLabel, pages, show, info, shiftModalOpen, setShiftModalOpen, shiftEditingId, setShiftEditingId, shiftInitialValues, setShiftInitialValues, shiftBusy, setShiftBusy, openShiftCreate, openShiftEdit, submitShift, dialog, setDialog, openItem, saveItem, retireItem, openOverride, changeOverrideDetails, saveOverride, deleteOverride, closeDialog, modal, mobileItems, styles, modalStyles, RowActionsMenu, ShiftFormModal, api, weekdays, today
  };
}
