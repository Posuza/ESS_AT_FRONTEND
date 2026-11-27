import ShiftDetailDialog, { type ShiftDetailRecord } from "@/components/Management/Modal/ShiftDetailDialog";
import { useState } from "react";
import { shiftWorkRange, shiftBreakRange, shiftOvertimeRange, shiftOvertimeHint, shiftTypeLabel } from "@/components/Management/shiftTableFormat";
import ShiftDaySpan from "@/components/Management/ShiftDaySpan";
import StatusBadge from "@/components/Management/StatusBadge";
import ScheduleDetailModal from "@/components/Management/Schedules/ScheduleDetailModal";
import type { SchedulesProps } from "../SchedulesController";
import { useSchedulesController } from "../SchedulesController";

import SingleShift from "./SingleShift";
import pageStyles from "./ShiftPage.module.css";
import { Fragment } from "react";
import { Plus, ChevronDown, Clock3, Pencil } from "lucide-react";
import { BsPersonCircle } from "react-icons/bs";


/* Shift-only mobile card and timeline UI live in this page. */
type MobileRow = Record<string, unknown>;
type MobileProps = { startIndex: number; rows: unknown[]; onEdit?: (row: MobileRow) => void; canEdit?: (row: MobileRow) => boolean };
const displayMobile = (value: unknown) => value == null || value === "" ? "—" : String(value);
function mobileText(row: MobileRow) {
  return {
    title: displayMobile(row.name),
    subtitle: `กะ · ${displayMobile(row.start)} – ${displayMobile(row.end)}`,
    fields: [
      ["รหัสกะ", row.code ?? null],
      ["ผ่อนผันเข้างาน", row.grace_in_minutes == null ? null : `${row.grace_in_minutes} นาที`],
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
  const rest = Math.min(gross, Math.max(0, Math.floor(Number(row.break_minutes) || 0)));
  const segments: { from: number; to: number; kind: "work" | "rest" | "ot" }[] = [{ from: start, to: end, kind: "work" }];
  const bs = clockMinute(row.break_start_time), be = clockMinute(row.break_end_time);
  let estimated = false;
  if (rest > 0) {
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
          return <span key={i} className={`${pageStyles.timelineSegment} ${pageStyles[segment.kind]}`} style={{ left: `${(left - day * 1440) / 14.4}%`, width: `${(right - left) / 14.4}%` }} title={segment.kind === "rest" && estimated ? "เวลาพักโดยประมาณ" : segment.kind} />;
        })}
      </div>
      <div className={pageStyles.timelineAxis}>{[0, 6, 12, 18, 24].map(h => <span key={h}>{clock(h)}{day === 1 && <small>({clock(h + 24)})</small>}</span>)}</div>
    </div>)}
    <div className={pageStyles.timelineLegend}>
      <span><i className={pageStyles.work} />{durationLabel(gross - rest)} - เวลาทำงาน</span>
      <span title={estimated ? "ตำแหน่งเวลาพักโดยประมาณ" : undefined}><i className={pageStyles.rest} />{rest}min - เวลาพัก{estimated ? "*" : ""}</span>
      <span><i className={pageStyles.ot} />{ot === null ? (row.overtime_mode === "ADDITIONAL" ? "Auto" : "—") : durationLabel(ot)} - OT</span>
      {estimated && <small className={pageStyles.estimatedNote}>* ตำแหน่งเวลาพักโดยประมาณ</small>}
    </div>
  </div>;
}
// This private component shares the controller's section state and has no independent route.
// eslint-disable-next-line react-refresh/only-export-components
function ShiftSmItem({ startIndex, rows, onEdit, canEdit }: MobileProps) {
  if (!rows.length) return <p className={pageStyles.mobileEmpty}>ไม่พบรายการที่ตรงกับตัวกรอง</p>;
  return <ul className={pageStyles.mobileList} aria-label="กะงาน แบบมือถือ">
    {rows.map((raw, index) => {
      const row = raw as MobileRow;
      const { title, subtitle, fields } = mobileText(row);
      const active = row.is_active;
      const allowed = onEdit && (!canEdit || canEdit(row));
      const hasHistory = Boolean(row.created_at || row.updated_at || row.created_by || row.updated_by);
      return <li key={`${displayMobile(row.id)}-${index}`}>
        <details className={pageStyles.mobileItem} name="schedule-shifts">
          <summary className={pageStyles.mobileSummary}>
            <span className={pageStyles.mobileIcon}><Clock3 size={20} aria-hidden="true" /></span>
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
            {allowed && <div className={pageStyles.mobileActions}>
              <button type="button" onClick={() => onEdit?.(row)}><Pencil size={15} aria-hidden="true" />แก้ไขกะงาน</button>
            </div>}
          </div>
        </details>
      </li>;
    })}
  </ul>;
}

export default function ShiftPage(props: SchedulesProps) {
  const {section, currentUserCode, teamMode, filteredShifts, sliceFiltered, controls, pages, setShiftModalOpen, shiftEditingId, setShiftEditingId, shiftInitialValues, setShiftInitialValues, shiftBusy, shiftInlineEdit, setShiftInlineEdit, error, setError, openShiftEdit, submitShift, modalStyles, RowActionsMenu, view, setView, safePage, pageSize} = useSchedulesController({ ...props, section: "shifts" });
  const [detailShift, setDetailShift] = useState<ShiftDetailRecord | null>(null);
  const openInlineCreate = () => {
    if (shiftBusy) return;

    setError("");
    setShiftEditingId(null);
    setShiftInitialValues(undefined);
    setShiftModalOpen(false);
    setShiftInlineEdit(true);

    setView({
      title: "เพิ่มกะงาน",
      rows: []
    });
  };

  if (view && shiftInlineEdit) return <SingleShift
    createMode={shiftInlineEdit && shiftEditingId === null}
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
  return <section className={pageStyles.page} aria-label="กะงาน">
    
    <div className={pageStyles.pageBody}>
        {section === "shifts" && <>
          {controls(<button type="button" className={modalStyles.createButton} aria-label="เพิ่มกะงาน" title="เพิ่มกะงาน" onClick={openInlineCreate} disabled={shiftBusy}><Plus size={20} strokeWidth={2.2} aria-hidden="true" focusable="false" /></button>)}
          <ShiftSmItem startIndex={(safePage - 1) * pageSize} rows={sliceFiltered(filteredShifts)} onEdit={row => void openShiftEdit(Number(row.id), true)} canEdit={row => !teamMode || row.created_by === currentUserCode} />
          <div className={pageStyles.desktopTableScroll}>
            <table><thead><tr><th scope="col">ลำดับ</th><th scope="col">รหัสกะ</th><th scope="col">ชื่อกะ</th><th scope="col" style={{ whiteSpace: "nowrap" }}>เวลาทำงาน (เข้า | ออก)</th><th scope="col">พัก</th><th scope="col">OT</th><th scope="col" style={{ whiteSpace: "nowrap" }}>ประเภทกะ</th><th scope="col">Shift Timeline</th><th scope="col">สถานะ</th><th scope="col">จัดการ</th></tr></thead><tbody>
              {sliceFiltered(filteredShifts).map((shift, index) => <tr key={shift.id}><td>{(safePage - 1) * pageSize + index + 1}</td><td>{shift.code}</td><td>{shift.name}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shiftWorkRange(shift)}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shiftBreakRange(shift)}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }} title={shiftOvertimeHint(shift)}>{shiftOvertimeRange(shift)}</td><td style={{ whiteSpace: "nowrap" }}>{shiftTypeLabel(shift)}</td><td><ShiftDaySpan start={shift.start} end={shift.end} crossesMidnight={shift.crosses_midnight} /></td><td><StatusBadge value={shift.is_active} /></td><td><RowActionsMenu label="เปิดเมนูจัดการรายการ"><button type="button" onClick={() => setDetailShift(shift)}>ดูรายละเอียด</button>{(!teamMode || shift.created_by === currentUserCode) && <button type="button" disabled={shiftBusy} onClick={() => void openShiftEdit(shift.id, true)}>แก้ไข</button>}<button type="button" disabled title="ยังไม่มี endpoint แยกสำหรับเปลี่ยนสถานะกะงาน">เปลี่ยนสถานะ</button></RowActionsMenu></td></tr>)}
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
    {detailShift && <ShiftDetailDialog shift={detailShift} onClose={() => setDetailShift(null)} />}
  </section>;
}
