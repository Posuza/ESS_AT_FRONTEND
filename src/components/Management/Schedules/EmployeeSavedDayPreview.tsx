import EmpShiftTimeline from "./EmployeeShiftTimelinePanel";
import { PunchWindowLegend } from "./PunchWindowTimeline";
import { ChevronDown, LogIn, LogOut, MapPin, X } from 'lucide-react';
import type { Shift } from './EmployeeShiftWorkspace';
import { actualShiftTimeline } from './empShiftTimelineUtils';
import { dateLabel, plannedLabel, shiftTypeLabel, stampLabel, timeLabel } from './empShiftFormat';
import { clipSegments } from '@/utils/schedules/calendarTimeline';
import timeline from '@/components/Management/Modal/ShiftDetailDialog.module.css';
import s from '@/pages/HR/Management/Schedules/Schedule/EmployeeSchedulePage.module.css';
import ui from './EmployeeCalendarViewEdit.module.css';

type Location = { id: number; name: string };
// The API stores Bangkok wall-clock timestamps; avoid local browser timezone conversion.
function relativeMinute(value: string | null | undefined, day: string): number | null {
  if (!value) return null;
  const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(value);
  if (!m || Number(m[2]) > 23 || Number(m[3]) > 59) return null;
  const n = (Date.parse(`${m[1]}T00:00:00Z`) - Date.parse(`${day}T00:00:00Z`)) / 60000 + Number(m[2]) * 60 + Number(m[3]);
  return Number.isFinite(n) ? n : null;
}
function dayAt(day: string, offset: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + offset * 86400000).toISOString().slice(0, 10);
}
const duration = (n: number | null | undefined) => n == null || !Number.isFinite(n) ? '—' : `${Math.floor(n / 60)} ชม.${n % 60 ? ` ${n % 60} นาที` : ''}`;
const shortStamp = (v: string | null | undefined, day: string) => !v ? '—' : v.slice(0, 10) === day ? timeLabel(v) : stampLabel(v);

export default function EmployeeSavedDayPreview({ employee, day, shifts, locations = [], onClose }: {
  employee: {code:string;name:string}; day:string; shifts:Shift[]; locations?:Location[]; onClose:()=>void;
}) {
  return <section className={`${s.previewDayDetail} ${ui.preview}`} aria-label="รายละเอียดกะงานพนักงาน">
    <header className={s.previewDetailHeader}>
      <strong>{dateLabel(day)}</strong><small className={ui.identity}>{employee.code} · {employee.name}</small>
      <button type="button" aria-label="ปิดรายละเอียดกะงาน" onClick={onClose}><X size={16}/></button>
    </header>
    {!shifts.length && <p className={s.previewDetailEmpty}>ไม่มีกะงานในวันนี้</p>}
    {shifts.map(shift => {
      const actual = actualShiftTimeline(shift);
      const remark = (shift as Shift & {remark?:string|null}).remark;
      const start = relativeMinute(shift.planned_start_at, day), end = relativeMinute(shift.planned_end_at, day);
      const windows = (['checkin','checkout'] as const).map(kind => {
        const open = shift[`${kind}_open_at`], close = shift[`${kind}_close_at`];
        const id = shift[`${kind}_location_id`];
        return {kind,open,close,from:relativeMinute(open,day),to:relativeMinute(close,day),
          location:shift[`${kind}_location_name`] || locations.find(l=>l.id===Number(id))?.name || shift[`${kind}_location_type`] || (id ? `#${id}` : 'ไม่ระบุสถานที่'),
          grace:kind==='checkin'?shift.grace_in_minutes:shift.grace_out_minutes};
      });
      // Keep the normal 24/48-hour layout, extending it only for legitimate adjacent-day windows.
      const first = Math.min(0,...actual.days,...windows.map(w=>Math.floor((w.from??0)/1440)));
      const last = Math.max(0,...actual.days,...windows.map(w=>Math.ceil((w.to??0)/1440)-1));
      const plotSafe = Number.isInteger(first) && Number.isInteger(last) && first >= -3 && last <= 3;
      const fixedOt = actual.segments.filter(seg=>seg.kind==='ot').reduce((n,seg)=>n+seg.to-seg.from,0);
      return <article key={shift.emp_shift_code} className={s.previewDetailGroup}>
        <div className={ui.shiftName}><strong>{shift.shift_name || shiftTypeLabel(shift.shift_type)}</strong>{shift.status==='CANCELLED'&&<small>ยกเลิก</small>}</div>
        {shift.shift_type==='WORK' ? <>
          {actual.valid && plotSafe ? <div className={s.previewPlot}>
            {Array.from({length:last-first+1},(_,i)=>first+i).map(offset=><div className={s.previewPlotDay} key={offset}>
              <div className={s.previewPlotLabels}><span>{dateLabel(dayAt(day,offset))}</span><span>{plannedLabel(shift)}</span></div>
              <div className={s.previewPlotGrid} role="img" aria-label={`ช่วงทำงานและลงเวลา ${dateLabel(dayAt(day,offset))}`}>
                <div className={`${timeline.track} ${s.previewDetailTrack}`}>{clipSegments(actual.segments,offset*1440).map((seg,i)=><span key={i} className={`${timeline.segment} ${timeline[seg.kind]}`} style={{left:`${seg.from/14.4}%`,width:`${(seg.to-seg.from)/14.4}%`}}/>)}</div>
                {windows.map(w=>{if(w.from===null||w.to===null||w.to<w.from)return null;const from=Math.max(0,w.from-offset*1440),to=Math.min(1440,w.to-offset*1440);return to>from?<span key={w.kind} className={s.previewPunchBar} data-kind={w.kind} style={{left:`${from/14.4}%`,width:`${(to-from)/14.4}%`}}/>:null;})}
                {[start,end,...actual.segments.filter(seg=>seg.kind==='ot').map(seg=>seg.to)].filter((n):n is number=>n!==null&&n>=offset*1440&&n<(offset+1)*1440).map((n,i)=><span key={i} className={s.previewMarker} style={{left:`${(n-offset*1440)/14.4}%`}}/>)}
              </div>
              <div className={`${timeline.axis} ${s.previewDetailAxis}`}>{['00:00','06:00','12:00','18:00','24:00'].map(t=><span key={t}>{t}</span>)}</div>
            </div>)}
          </div>:<p className={s.previewDetailEmpty}>ไม่สามารถแสดงช่วงเวลากะได้ · {plannedLabel(shift)}</p>}
          <div className={`${timeline.legend} ${s.previewDetailLegend}`}>
            <span><i className={timeline.work}/> {duration(shift.work_minutes)} - เวลาทำงาน</span>
            <span><i className={timeline.rest}/> {shift.break_minutes??'—'} นาที - เวลาพัก{shift.break_minutes&&!actual.breakPlaced?' (ไม่ระบุช่วงเวลา)':''}</span>
            <span><i className={timeline.ot}/> {shift.overtime_mode==='ADDITIONAL'?'ตามจริง':shift.overtime_mode==='NONE'?duration(0):actual.otPlaced?duration(fixedOt):'—'} - OT</span>
            <PunchWindowLegend windows={windows.map(w=>({...w,name:w.kind==="checkin"?"เข้างาน":"ออกงาน",color:w.kind==="checkin"?"#0ea5e9":"#8b5cf6"}))}/>
          </div>
          <div className={s.previewPunchDetails}>{windows.map(w=>{const Icon=w.kind==='checkin'?LogIn:LogOut;return <details key={w.kind} className={s.previewPunchDetail}>
            <summary><div className={s.previewPunchHeading}><Icon size={13} data-kind={w.kind}/><span>{w.kind==='checkin'?'เข้างาน':'ออกงาน'}</span><span className={s.previewPunchTime}>{shortStamp(w.open,day)}–{shortStamp(w.close,day)}</span><ChevronDown size={12} className={s.previewPunchChevron}/></div><div className={s.previewPunchLocation}><MapPin size={11}/><span>{w.location}</span></div></summary>
            <div className={s.previewPunchExpanded}><span>เปิดลงเวลา</span><span>{stampLabel(w.open)}</span><span>ปิดลงเวลา</span><span>{stampLabel(w.close)}</span><span>ผ่อนผัน</span><span>{w.grace==null?'—':`${w.grace} นาที`}</span></div>
          </details>;})}</div>
        </>:["OFF","HOLIDAY"].includes(shift.shift_type)?<EmpShiftTimeline shift={shift}/>:<p className={s.previewDetailEmpty}>{shiftTypeLabel(shift.shift_type)}</p>}
        {remark&&<div className={ui.remark}><strong>หมายเหตุ</strong><span>{remark}</span></div>}
      </article>;
    })}
  </section>;
}
