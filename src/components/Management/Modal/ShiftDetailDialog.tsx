import { displayAttendanceCode } from "@/utils/attendanceCode";
import PunchWindowTimeline, { templatePunchWindows, punchWindowDays, PunchWindowLegend, punchLegendEntries } from "../Schedules/PunchWindowTimeline";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Clock3, X, Info } from "lucide-react";
import StatusBadge from "../StatusBadge";
import { shiftWorkRange, shiftBreakRange, shiftOvertimeRange, shiftOvertimeDuration, shiftDurationLabel } from "../shiftTableFormat";
import ScheduleAuditHistory from "@/components/Management/Schedules/ScheduleAuditHistory";
import { buildShiftTimeline, type TimelineInput } from "./shiftDetailTimeline";
import shell from "./WorkPlaceLocationDetailModal.module.css";
import styles from "./ShiftDetailDialog.module.css";

export type ShiftDetailRecord = TimelineInput & {
  // ESS_TEMPLATE_LOCATIONS_V1
  checkin_location_type?: string | null;
  checkin_location_id?: number | null;
  checkin_group_code?: string | null;
  checkout_location_type?: string | null;
  checkout_location_id?: number | null;
  checkout_group_code?: string | null;

  id: string; code: string; name: string; is_active: boolean;
  work_minutes?: number; grace_in_minutes?: number; grace_out_minutes?: number;
  checkin_open_before_minutes?: number; checkin_open_after_minutes?: number;
  checkout_open_before_minutes?: number; checkout_open_after_minutes?: number;
  effective_from?: string; effective_to?: string | null;
  created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string;
};
function Field({ label, children }: { label: ReactNode; children: ReactNode }) {
  return <div className={styles.field}><dt>{label}</dt><dd>{children ?? "—"}</dd></div>;
}
function minutes(value?: number | null) { return value == null ? "—" : `${value} นาที`; }
function Timeline({ shift }: { shift: ShiftDetailRecord }) {
  const isRest = shift.shift_type === "OFF" || shift.shift_type === "HOLIDAY";
  const t = buildShiftTimeline(shift);
  const work = t.segments.find(s=>s.kind==="work");
  const windows = isRest ? null : templatePunchWindows(work?.from??null,work?.to??null,shift);
  const days = punchWindowDays(Array.from({length:t.dayCount},(_,i)=>i),windows);
  const breakDuration = shift.break_minutes === 0 ? "0 นาที"
    : typeof shift.break_minutes === "number" && Number.isInteger(shift.break_minutes) && shift.break_minutes > 0
      ? `${shift.break_minutes} นาที` : "--:--";
  const otClockDuration = shiftOvertimeDuration(shift);
  const otMatch = /^(\d+):([0-5]\d)$/.exec(otClockDuration);
  const otDuration = shift.overtime_mode === "NONE" ? "0 นาที"
    : shift.overtime_mode === "ADDITIONAL" ? "ตามจริง"
      : otMatch ? shiftDurationLabel(Number(otMatch[1]) * 60 + Number(otMatch[2])) : "--:--";
  return <div className={styles.timeline}>
    {t.gross === null ? <p className={styles.note}>ไม่สามารถแสดงช่วงเวลากะได้ กรุณาตรวจสอบเวลาเริ่มและสิ้นสุดกะ</p> : days.map(day => <div className={styles.day} key={day}>
      <strong>{day===-1?"วันก่อนหน้า":day<0?`${day} วัน`:`วัน${day+1}`}</strong>
      <div className={styles.track} role="img" aria-label={`วัน${day + 1} ช่วงเวลากะ พัก และ OT`}>
        {t.segments.map((s, index) => {
          const left = Math.max(s.from, day * 1440), right = Math.min(s.to, (day + 1) * 1440);
          return right > left ? <span key={index} className={`${styles.segment} ${styles[s.kind]}`} style={{ left: `${(left - day * 1440) / 14.4}%`, width: `${(right - left) / 14.4}%`, background: isRest ? (shift.shift_type === "HOLIDAY" ? "#b7791f" : "#8795a1") : undefined }} /> : null;
        })}
      </div>
      <PunchWindowTimeline windows={windows} day={day}/>
      <div className={styles.axis}>{["00:00", "06:00", "12:00", "18:00", "24:00"].map(x => <span key={x}>{x}</span>)}</div>
    </div>)}
    <div className={styles.legend}>
      {!isRest && <span><i className={styles.work} aria-hidden="true" /><span>{shiftDurationLabel(shift.work_minutes)} - เวลาทำงาน</span></span>}
      <span><i className={styles.rest} aria-hidden="true" style={isRest ? {background:shift.shift_type === "HOLIDAY" ? "#b7791f" : "#8795a1"} : undefined} /><span>{breakDuration} - เวลาพัก</span></span>
      {!isRest && <span><i className={styles.ot} aria-hidden="true" /><span>{otDuration} - OT</span></span>}
      {!isRest && <PunchWindowLegend windows={punchLegendEntries(windows)}/>}
    </div>
    {shift.overtime_mode === "ADDITIONAL" && <p className={styles.note}><Info size={14} />OT ตามเวลาออกงานจริง ไม่แสดงช่วงเวลาล่วงหน้าบนแถบเวลา</p>}
    {shift.overtime_mode === "FIXED" && !t.otPlaced && <p className={styles.note}><Info size={14} />ไม่สามารถแสดงช่วง OT ที่กำหนดได้</p>}
  </div>;
}
export default function ShiftDetailDialog({ shift, onClose, templateMode = false }: { shift: ShiftDetailRecord; onClose: () => void; templateMode?: boolean }) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const closeHandler = useRef(onClose);
  useEffect(() => { closeHandler.current = onClose; }, [onClose]);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function key(event: KeyboardEvent) {
      if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeHandler.current(); }
      if (event.key === "Tab") { event.preventDefault(); closeRef.current?.focus(); }
    }
    document.addEventListener("keydown", key);
    return () => { document.body.style.overflow = overflow; document.removeEventListener("keydown", key); if (previous instanceof HTMLElement && previous.isConnected) previous.focus(); };
  }, []);
  const isRest = shift.shift_type === "OFF" || shift.shift_type === "HOLIDAY";
  const t = buildShiftTimeline(shift);
  const otModeLabel = shift.overtime_mode === "FIXED" ? "ช่วงเวลาคงที่"
    : shift.overtime_mode === "ADDITIONAL" ? "ตามจริง"
    : shift.overtime_mode === "NONE" ? "0 นาที" : "—";
  const auditRows: [string, string][] = [
    ["สร้างโดย / เมื่อ", `${shift.created_by || "—"} · ${shift.created_at || "—"}`],
    ["แก้ไขโดย / เมื่อ", `${shift.updated_by || "—"} · ${shift.updated_at || "—"}`],
  ];
  return createPortal(<div className={shell.backdrop} onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
    <section className={`${shell.dialog} ${styles.dialog}`} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className={shell.header}>
        <span className={shell.headingIcon}><Clock3 size={23} aria-hidden="true" /></span>
        <div className={shell.headingText}><h2 id={titleId}>{templateMode ? "รายละเอียดแม่แบบกะ" : "รายละเอียดกะงาน"}</h2></div>
        <button ref={closeRef} className={shell.close} type="button" onClick={onClose} aria-label="ปิดรายละเอียด"><X size={19} /></button>
      </header>
      <div className={styles.content}>
        <section className={`${styles.section} ${styles.identitySection}`}>
          <div className={styles.identity}><div><p>{shift.code ? `#${displayAttendanceCode(shift.code.replace(/^#+/, ""))}` : "—"}</p><h3>{shift.name || "—"}</h3></div><span className={styles.identityStatus}><StatusBadge value={shift.is_active} /></span></div>
        </section>
        <section className={styles.section}>
          <h3>{isRest ? (shift.shift_type === "OFF" ? "วันหยุด" : "นักขัตฤกษ์") : "เวลาทำงาน"} ({t.overnight ? "ข้ามวัน" : "วันเดียว"})</h3>
          <Timeline shift={shift} />
          <dl className={styles.timeGrid}>
            {!isRest && <Field label="เวลาเข้า | เวลาออก">{shiftWorkRange(shift)}</Field>}
            <Field label="เวลาพัก">{shiftBreakRange(shift)}</Field>
            {!isRest && <Field label={<span className={styles.inlineLabel}>ช่วงเวลา OT <StatusBadge value={shift.overtime_mode} label={otModeLabel} tone={shift.overtime_mode === "FIXED" || shift.overtime_mode === "ADDITIONAL" ? "active" : "muted"} /></span>}>{shiftOvertimeRange(shift)}</Field>}
          </dl>
        </section>
        {!isRest && <section className={styles.section}>
          <h3>กฎการลงเวลา</h3>
          {templateMode&&<dl className={styles.responsiveGrid}>{(["checkin","checkout"] as const).map(k=><Field key={k} label={k==="checkin"?"สถานที่เข้างาน":"สถานที่ออกงาน"}>{shift[`${k}_location_type`]==="GROUP_ASSIGNMENT"?`ตามกลุ่มผู้ใช้ · ${shift[`${k}_group_code`]??"—"}`:shift[`${k}_location_type`]==="SPECIFIED"?`ระบุสถานที่ · #${shift[`${k}_location_id`]??"—"}`:"ไม่ระบุสถานที่"}</Field>)}</dl>}

          <dl className={styles.responsiveGrid}>
            <Field label="ผ่อนผันเข้า">{minutes(shift.grace_in_minutes)}</Field>
            <Field label="เปิดเช็กอินก่อนเริ่ม">{minutes(shift.checkin_open_before_minutes)}</Field>
            <Field label="เปิดเช็กอินหลังเริ่ม">{minutes(shift.checkin_open_after_minutes)}</Field>
            <Field label="ผ่อนผันออก">{minutes(shift.grace_out_minutes)}</Field>
            <Field label="เปิดเช็กเอาต์ก่อนสิ้นสุด">{minutes(shift.checkout_open_before_minutes)}</Field>
            <Field label="เปิดเช็กเอาต์หลังสิ้นสุด">{minutes(shift.checkout_open_after_minutes)}</Field>
          </dl>
        </section>
        }
        <section className={styles.section}><h3>ประวัติรายการ</h3><ScheduleAuditHistory rows={auditRows} /></section>
      </div>
    </section>
  </div>, document.body);
}
