import { displayAttendanceCode } from "@/utils/attendanceCode";
import DismissibleNotice from "@/components/Management/DismissibleNotice";
import SuccessModal from "@/components/Modal/SuccessModal";
import ShiftDetailDialog, { type ShiftDetailRecord } from "@/components/Management/Modal/ShiftDetailDialog";
import { useState } from "react";
import ConfirmActionDialog from "@/components/Management/Modal/ConfirmActionDialog";
import { shiftWorkRange, shiftBreakRange, shiftOvertimeRange, shiftOvertimeHint, shiftTypeLabel } from "@/components/Management/shiftTableFormat";
import ShiftDaySpan from "@/components/Management/ShiftDaySpan";
import StatusBadge from "@/components/Management/StatusBadge";
import ScheduleDetailModal from "@/components/Management/Schedules/ScheduleDetailModal";
import type { SchedulesProps } from "../SchedulesController";
import { useSchedulesController } from "../SchedulesController";

import SingleShift from "./SingleShift";
import pageStyles from "./ShiftPage.module.css";
import detailStyles from "./SingleShift.module.css";
import { Fragment } from "react";
import { Plus, ChevronDown, Clock3, Pencil, CalendarOff, CalendarHeart } from "lucide-react";
import { BsPersonCircle } from "react-icons/bs";


/* Shift-only mobile card and timeline UI live in this page. */
type MobileRow = Record<string, unknown>;
type MobileProps = { startIndex: number; rows: unknown[]; onEdit?: (row: MobileRow) => void; canEdit?: (row: MobileRow) => boolean; templateMode?: boolean; onStatus?: (row: MobileRow) => void; canStatus?: (row: MobileRow) => boolean; onView?: (row: MobileRow) => void; onDelete?: (row: MobileRow) => void };
const displayMobile = (value: unknown) => value == null || value === "" ? "—" : String(value);
function mobileText(row: MobileRow) {
  return {
    title: displayMobile(row.name),
    subtitle: row.code == null || String(row.code).trim() === "" ? "—" : `#${displayAttendanceCode(String(row.code).trim().replace(/^#+/, ""))}`,
    fields: [
      ["รหัสกะ", typeof row.code === "string" || typeof row.code === "number" ? displayAttendanceCode(row.code) : null],
      ["ประเภทกะ", shiftTypeLabel({start:row.start,end:row.end,shift_type:row.shift_type,crosses_midnight:typeof row.crosses_midnight === "boolean" ? row.crosses_midnight : undefined})],
      [row.shift_type === "OFF" || row.shift_type === "HOLIDAY" ? "เวลาหยุดพัก" : "ผ่อนผันเข้างาน", row.shift_type === "OFF" || row.shift_type === "HOLIDAY" ? `${row.break_minutes} นาที` : row.grace_in_minutes == null ? null : `${row.grace_in_minutes} นาที`],
    ] as [string, unknown][],
  };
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
function durationLabel(minutes: number) {
  const h = Math.floor(minutes / 60), m = minutes % 60;
  return h ? `${h}hr${m ? ` ${m}min` : ""}` : `${m}min`;
}

function ShiftTimeline({ row }: { row: MobileRow }) {
  const start = clockMinute(row.start);
  const endClock = clockMinute(row.end);
  if (start === null || endClock === null) return <span>{displayMobile(row.start)} – {displayMobile(row.end)}</span>;
  const overnight = row.crosses_midnight === true || (row.crosses_midnight == null && endClock < start);
  const end = endClock + (overnight ? 1440 : 0);
  const gross = end - start;
  if (gross <= 0 || gross > 1440) return <span>ช่วงเวลากะไม่ถูกต้อง</span>;
  const isRest = row.shift_type === "OFF" || row.shift_type === "HOLIDAY";
  const rest = Math.min(gross, Math.max(0, Math.floor(Number(row.break_minutes) || 0)));
  const segments: { from: number; to: number; kind: "work" | "rest" | "ot" }[] = [{ from: start, to: end, kind: isRest ? "rest" : "work" }];
  const bs = clockMinute(row.break_start_time), be = clockMinute(row.break_end_time);
  let estimated = false;
  if (rest > 0 && !isRest) {
    const from = bs === null ? null : bs + (bs < start ? 1440 : 0);
    const to = be === null || from === null ? null : be + (be < from ? 1440 : 0);
    if (from !== null && to !== null && from >= start && to <= end && to - from === rest) {
      segments.push({ from, to, kind: "rest" });
    } else {
      estimated = true;
      const middle = start + Math.floor((gross - rest) / 2);
      segments.push({ from: middle, to: middle + rest, kind: "rest" });
    }
  }
  let ot: number | null = row.overtime_mode === "ADDITIONAL" || row.overtime_mode === "FIXED" ? null : 0;
  if (row.overtime_mode === "FIXED") {
    const os = clockMinute(row.overtime_start_time), oe = clockMinute(row.overtime_end_time);
    if (os !== null && oe !== null) {
      const from = os + (overnight && os < start ? 1440 : 0);
      const to = oe + (oe < os ? 1440 : 0) + (from >= 1440 ? 1440 : 0);
      if (to > from && to <= 2880) {
        ot = to - from;
        segments.push({ from, to, kind: "ot" });
      }
    }
  }
  const days = segments.some(s => s.to > 1440) ? [0, 1] : [0];
  const clock = (h: number) => `${String(h).padStart(2, "0")}:00`;
  return <div className={pageStyles.horizontalTimeline} aria-label={`กะ ${displayMobile(row.start)} – ${displayMobile(row.end)}`}>
    {days.map(day => <div className={pageStyles.timelineDay} key={day}>
      <strong>{day === 0 ? "วันนี้" : "วันถัดไป"}</strong>
      <div className={pageStyles.timelineTrack}>
        {segments.map((segment, i) => {
          const left = Math.max(segment.from, day * 1440);
          const right = Math.min(segment.to, (day + 1) * 1440);
          if (right <= left) return null;
          return <span key={i} className={`${pageStyles.timelineSegment} ${pageStyles[segment.kind]}`} style={{ left: `${(left - day * 1440) / 14.4}%`, width: `${(right - left) / 14.4}%`, background: isRest ? (row.shift_type === "HOLIDAY" ? "#b7791f" : "#8795a1") : undefined }} title={segment.kind === "rest" && estimated ? "เวลาพักโดยประมาณ" : segment.kind} />;
        })}
      </div>
      <div className={pageStyles.timelineAxis}>{[0, 6, 12, 18, 24].map(h => <span key={h}>{clock(h)}{day === 1 && <small>({clock(h + 24)})</small>}</span>)}</div>
    </div>)}
    <div className={pageStyles.timelineLegend}>
      {!isRest && <span><i className={pageStyles.work} />{durationLabel(gross - rest)} - เวลาทำงาน</span>}
      <span title={estimated ? "ตำแหน่งเวลาพักโดยประมาณ" : undefined}><i className={pageStyles.rest} />{rest}min - เวลาพัก{estimated ? "*" : ""}</span>
      {!isRest && <span><i className={pageStyles.ot} />{ot === null ? (row.overtime_mode === "ADDITIONAL" ? "Auto" : "—") : durationLabel(ot)} - OT</span>}
      {estimated && <small className={pageStyles.estimatedNote}>* ตำแหน่งเวลาพักโดยประมาณ</small>}
    </div>
  </div>;
}
// This private component shares the controller's section state and has no independent route.
// eslint-disable-next-line react-refresh/only-export-components
function ShiftSmItem({ startIndex, rows, onEdit, canEdit, onStatus, canStatus, onView, onDelete, templateMode = false }: MobileProps) {
  if (!rows.length) return <p className={pageStyles.mobileEmpty}>ไม่พบรายการที่ตรงกับตัวกรอง</p>;
  return <ul className={pageStyles.mobileList} aria-label={templateMode ? "แม่แบบกะ แบบมือถือ" : "กะงาน แบบมือถือ"}>
    {rows.map((raw, index) => {
      const row = raw as MobileRow;
      const { title, subtitle, fields } = mobileText(row);
      if (templateMode) fields[0][0] = "รหัสแม่แบบ";
      const active = row.is_active;
      const allowed = onEdit && (!canEdit || canEdit(row));
      const hasHistory = Boolean(row.created_at || row.updated_at || row.created_by || row.updated_by);
      return <li key={`${templateMode ? "template" : "shift"}-${displayMobile(row.id)}`}>
        <details className={pageStyles.mobileItem} name={templateMode ? "schedule-shift-templates" : "schedule-shifts"}>
          <summary className={pageStyles.mobileSummary}>
            <span className={pageStyles.mobileIcon} data-shift-icon-type={row.shift_type === "OFF" ? "OFF" : row.shift_type === "HOLIDAY" ? "HOLIDAY" : "WORK"}>
              {row.shift_type === "OFF" ? <CalendarOff size={20} aria-hidden="true" /> : row.shift_type === "HOLIDAY" ? <CalendarHeart size={20} aria-hidden="true" /> : templateMode ? (
                <svg width={20} height={20} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
                  <circle cx="11" cy="13" r="9.5" />
                  <path d="M11 7.5v5.5h4" />
                  <path d="M16 2h6v10h-6z" fill="#eef4fa" stroke="#eef4fa" strokeWidth="4" />
                  <rect x="16.5" y="2.5" width="6" height="9" rx="0.8" fill="#eef4fa" strokeWidth="1.4" />
                  <path d="M18.2 5h2.6M18.2 7h2.6M18.2 9h2.6" strokeWidth="1.2" />
                </svg>
              ) : <Clock3 size={20} aria-hidden="true" />}
            </span>
            <span className={pageStyles.mobileIdentity}><strong>{startIndex + index + 1}. {title}</strong><small>{subtitle}</small></span>
            <span className={`${pageStyles.mobileState} ${active === false ? pageStyles.mobileInactive : ""}`}>{active === false ? "ปิดใช้งาน" : "ใช้งาน"}</span>
            <ChevronDown className={pageStyles.mobileChevron} size={17} aria-hidden="true" />
          </summary>
          <div className={pageStyles.mobileDetails}>
            <dl className={pageStyles.mobileFields}>{fields.map(([name, value], fieldIndex) => <Fragment key={String(name)}>
              {fieldIndex === 1 && <div className={pageStyles.mobileShiftRow}>
                <dt className={pageStyles.mobileShiftVisuallyHidden}>ช่วงเวลากะ</dt>
                <dd>
                  <ShiftTimeline row={row} />
                </dd>
              </div>}
              <div><dt>{String(name)}</dt><dd>{displayMobile(value)}</dd></div>
            </Fragment>)}</dl>
            {hasHistory && <ol className={pageStyles.mobileHistory} aria-label="ประวัติรายการ">
              <li><span className={pageStyles.mobileHistoryEvent}><time dateTime={typeof row.created_at === "string" ? row.created_at : undefined}>{mobileAuditDate(row.created_at)}</time><span className={pageStyles.mobileCreated}>ผู้สร้าง</span></span><span className={pageStyles.mobilePerson}><BsPersonCircle size={17} aria-hidden="true" /><strong>{displayMobile(row.created_by)}</strong></span></li>
              <li><span className={pageStyles.mobileHistoryEvent}><time dateTime={typeof row.updated_at === "string" ? row.updated_at : undefined}>{mobileAuditDate(row.updated_at)}</time><span className={pageStyles.mobileUpdated}>ผู้แก้ไข</span></span><span className={pageStyles.mobilePerson}><BsPersonCircle size={17} aria-hidden="true" /><strong>{displayMobile(row.updated_by)}</strong></span></li>
            </ol>}
            {onView && <div className={pageStyles.mobileActions}><button type="button" onClick={() => onView(row)}>ดูรายละเอียด</button></div>}
            {onStatus && canStatus?.(row) && <div className={pageStyles.mobileActions}><button type="button" onClick={() => onStatus(row)}>{active === false ? "เปิดใช้งาน" : "ปิดใช้งาน"}</button></div>}
            {allowed && onDelete && <div className={pageStyles.mobileActions}><button type="button" onClick={()=>onDelete(row)}>ลบแม่แบบ</button></div>}
            {allowed && <div className={pageStyles.mobileActions}>
              <button type="button" onClick={() => onEdit?.(row)}><Pencil size={15} aria-hidden="true" />{templateMode ? "แก้ไขแม่แบบกะ" : "แก้ไขกะงาน"}</button>
            </div>}
          </div>
        </details>
      </li>;
    })}
  </ul>;
}

export default function ShiftPage(props: SchedulesProps) {
  const templateMode = props.templateMode ?? false;
  const recordLabel = templateMode ? "แม่แบบกะ" : "กะงาน";
  const canCreate = true;
  const {createdShift, setCreatedShift, setShiftActive, manageTemplate, section, currentUserCode, teamMode, filteredShifts, sliceFiltered, controls, pages, setShiftModalOpen, shiftEditingId, setShiftEditingId, shiftInitialValues, setShiftInitialValues, shiftBusy, shiftInlineEdit, setShiftInlineEdit, error, setError, openShiftEdit, submitShift, modalStyles, RowActionsMenu, view, setView, safePage, pageSize} = useSchedulesController({ ...props, section: "shifts" });
  const [detailShift, setDetailShift] = useState<ShiftDetailRecord | null>(null);
  const [statusTarget, setStatusTarget] = useState<{id: string; active: boolean} | null>(null);
  const [deleteTarget,setDeleteTarget]=useState<string|null>(null);
  const openInlineCreate = () => {
    if (shiftBusy || !canCreate) return;
    setError("");
    setShiftEditingId(null);
    setShiftInitialValues(undefined);
    setShiftModalOpen(false);
    setShiftInlineEdit(true);

    setView({
      title: `เพิ่ม${recordLabel}`,
      rows: []
    });
  };

  if (view && shiftInlineEdit) return <SingleShift
    existingNames={props.data.shifts.filter(row => row.id !== shiftEditingId).map(row => row.name)}
    createMode={shiftInlineEdit && shiftEditingId === null}
    allowTemplates={!templateMode}
    templateMode={templateMode}
    teamMode={teamMode}
    title={view.title}
    rows={view.rows}
    onBack={() => {
      if (shiftBusy) return;
      setError("");
      setShiftModalOpen(false);
      setView(null);
      setShiftInlineEdit(false);
      setShiftEditingId(null);
      setShiftInitialValues(undefined);
    }}
    editValues={shiftInlineEdit ? shiftInitialValues : undefined}
    onSave={values => { void submitShift(values); }}
    busy={shiftBusy}
    error={error}
  />;
  return <section className={pageStyles.page} aria-label={recordLabel}>
    
    {error && <DismissibleNotice className={detailStyles.error} role="alert" message={error}>{error}</DismissibleNotice>}
    <div className={pageStyles.pageBody}>
        {section === "shifts" && <>
          {templateMode && teamMode && <p className={modalStyles.templateScopeNote}>สร้างแม่แบบกะได้ · แก้ไขได้เฉพาะแม่แบบที่สร้างเอง</p>}
          {controls(canCreate ? <button type="button" className={modalStyles.createButton} aria-label={`เพิ่ม${recordLabel}`} title={`เพิ่ม${recordLabel}`} onClick={openInlineCreate} disabled={shiftBusy}><Plus size={20} strokeWidth={2.2} aria-hidden="true" focusable="false" /></button> : null)}
          <ShiftSmItem templateMode={templateMode} startIndex={(safePage - 1) * pageSize} rows={sliceFiltered(filteredShifts)} onView={row => setDetailShift(filteredShifts.find(shift => shift.id === String(row.id)) ?? null)} onEdit={templateMode ? row => void openShiftEdit(String(row.id), true) : undefined} canEdit={row => !teamMode || row.created_by === currentUserCode} onStatus={row => setStatusTarget({id:String(row.id), active:row.is_active === false})} onDelete={templateMode?row=>setDeleteTarget(String(row.id)):undefined} canStatus={row => !teamMode || row.created_by === currentUserCode} />
          <div className={pageStyles.desktopTableScroll}>
            <table><thead><tr><th scope="col">ลำดับ</th><th scope="col">{templateMode ? "รหัสแม่แบบ" : "รหัสกะ"}</th><th scope="col">{templateMode ? "ชื่อแม่แบบ" : "ชื่อกะ"}</th><th scope="col" style={{ whiteSpace: "nowrap" }}>เวลาทำงาน (เข้า | ออก)</th><th scope="col">พัก</th><th scope="col">OT</th><th scope="col" style={{ whiteSpace: "nowrap" }}>ประเภทกะ</th><th scope="col">Shift Timeline</th><th scope="col">สถานะ</th><th scope="col">จัดการ</th></tr></thead><tbody>
              {sliceFiltered(filteredShifts).map((shift, index) => <tr key={`${templateMode ? "template" : "shift"}-${shift.id}`}><td>{(safePage - 1) * pageSize + index + 1}</td><td><span style={{ display: "inline-block", fontSize: "0.8em", fontWeight: 500, lineHeight: 1.35, padding: "3px 7px", borderRadius: "5px", backgroundColor: "#e8eff6", color: "#31536f", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shift.code ? `#${displayAttendanceCode(String(shift.code).replace(/^#+/, ""))}` : "—"}</span></td><td>{shift.name}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shiftWorkRange(shift)}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shiftBreakRange(shift)}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }} title={shiftOvertimeHint(shift)}>{shiftOvertimeRange(shift)}</td><td style={{ whiteSpace: "nowrap" }}>{shiftTypeLabel(shift)}</td><td><ShiftDaySpan start={shift.start} end={shift.end} crossesMidnight={shift.crosses_midnight} shiftType={shift.shift_type} /></td><td><StatusBadge value={shift.is_active} /></td><td><RowActionsMenu label="เปิดเมนูจัดการรายการ"><button type="button" onClick={() => setDetailShift(shift)}>ดูรายละเอียด</button>{(templateMode && (!teamMode || shift.created_by === currentUserCode)) && <button type="button" disabled={shiftBusy} onClick={() => void openShiftEdit(shift.id, true)}>แก้ไข</button>}{(!teamMode || shift.created_by === currentUserCode) && <button type="button" disabled={shiftBusy} onClick={() => setStatusTarget({id:shift.id, active:!shift.is_active})}>{shift.is_active ? "ปิดใช้งาน" : "เปิดใช้งาน"}</button>}{templateMode&&(!teamMode||shift.created_by===currentUserCode)&&<button type="button" disabled={shiftBusy} onClick={()=>setDeleteTarget(shift.id)}>ลบ</button>}</RowActionsMenu></td></tr>)}
            </tbody></table>
          </div>
          {pages}

        </>}
    </div>

    {view && !shiftInlineEdit && (
      <ScheduleDetailModal
        title={view.title}
        rows={view.rows}
        kind="Shift"
        onClose={() => setView(null)}
      />
    )}
    <ConfirmActionDialog open={statusTarget !== null} title={statusTarget?.active ? "เปิดใช้งานกะงาน" : "ปิดใช้งานกะงาน"} description={statusTarget?.active ? "เปิดให้เลือกกะงานนี้อีกครั้งหรือไม่" : "ปิดใช้งานกะงานนี้สำหรับการจัดตารางงานใหม่ โดยไม่แก้ไขเวลาหรือประวัติกะ"} confirmLabel="ยืนยัน" cancelLabel="ยกเลิก" busy={shiftBusy} onCancel={() => setStatusTarget(null)} onConfirm={async () => { if (statusTarget) { if(templateMode) await manageTemplate(statusTarget.id,statusTarget.active?"activate":"deactivate");else await setShiftActive(statusTarget.id, statusTarget.active); setStatusTarget(null); } }} />
    <ConfirmActionDialog open={deleteTarget!==null} title="ลบแม่แบบกะ" description="ต้องการลบแม่แบบกะนี้หรือไม่?" confirmLabel="ลบ" cancelLabel="ยกเลิก" busy={shiftBusy} onCancel={()=>setDeleteTarget(null)} onConfirm={async()=>{if(deleteTarget){await manageTemplate(deleteTarget,"delete");setDeleteTarget(null);}}}/>
    <SuccessModal open={createdShift !== null} title={`สร้าง${recordLabel}สำเร็จ`} message={createdShift ? `#${createdShift.shift_code} — ${createdShift.shift_name}` : ""} onOk={() => setCreatedShift(null)} onClose={() => setCreatedShift(null)} />
    {detailShift && <ShiftDetailDialog templateMode={templateMode} shift={detailShift} onClose={() => setDetailShift(null)} />}
  </section>;
}
