import PunchWindowTimeline, { employeePunchWindows, punchWindowDays, PunchWindowLegend, punchLegendEntries } from "./PunchWindowTimeline";
import { Info } from 'lucide-react';
import { add, date, iso } from '@/utils/schedules/scheduleCalendar.utils';
import { shiftDurationLabel } from '@/components/Management/shiftTableFormat';
import styles from '@/components/Management/Modal/ShiftDetailDialog.module.css';
import type { Shift } from './EmployeeShiftWorkspace';
import { dateLabel, shiftTypeLabel } from './empShiftFormat';
import { actualShiftTimeline } from './empShiftTimelineUtils';
export default function EmpShiftTimeline({shift}:{shift:Shift}){
  const t=actualShiftTimeline(shift);
  const isRest=shift.shift_type==='OFF'||shift.shift_type==='HOLIDAY';
  if(shift.shift_type!=='WORK'&&!isRest)return <p className={styles.note}>{shiftTypeLabel(shift.shift_type)}</p>;
  const windows=isRest?null:employeePunchWindows(shift);
  const days=punchWindowDays(t.days,windows);
  const ot=t.segments.find(x=>x.kind==='ot');
  return <div className={styles.timeline}>
    {(t.valid||isRest)?days.map(day=><div className={styles.day} key={day}><strong>{dateLabel(iso(add(date(shift.work_date),day)))}</strong><div className={styles.track} role="img" aria-label={isRest?"ช่วงเวลาหยุด":"ช่วงเวลาทำงาน พัก และ OT"}>{t.segments.map((seg,i)=>{const from=Math.max(seg.from,day*1440),to=Math.min(seg.to,(day+1)*1440);return to>from?<span key={i} className={`${styles.segment} ${styles[seg.kind]}`} style={{left:`${(from-day*1440)/14.4}%`,width:`${(to-from)/14.4}%`,background:isRest?(shift.shift_type==='HOLIDAY'?'#b7791f':'#8795a1'):undefined}}/>:null;})}</div>{!isRest&&<PunchWindowTimeline windows={windows} day={day}/>}<div className={styles.axis}>{['00:00','06:00','12:00','18:00','24:00'].map(x=><span key={x}>{x}</span>)}</div></div>):<p className={styles.note}>{isRest?"ยังไม่ได้กำหนดช่วงเวลาพัก":"ไม่สามารถแสดงช่วงเวลากะได้"}</p>}
    {isRest&&!t.valid&&<p className={styles.note}><Info size={14}/>ยังไม่ได้กำหนดช่วงเวลาพัก</p>}
    <div className={styles.legend}>{isRest?<span><i style={{background:shift.shift_type==="HOLIDAY"?"#b7791f":"#8795a1"}}/><span>{t.valid?shiftDurationLabel(shift.break_minutes):"ไม่ระบุเวลา"} - {shiftTypeLabel(shift.shift_type)}</span></span>:<><span><i className={styles.work}/><span>{shiftDurationLabel(shift.work_minutes)} - เวลาทำงาน</span></span><span><i className={styles.rest}/><span>{shiftDurationLabel(shift.break_minutes)} - เวลาพัก</span></span><span><i className={styles.ot}/><span>{shift.overtime_mode==='ADDITIONAL'?'ตามจริง':shift.overtime_mode==='NONE'?'0 นาที':ot?shiftDurationLabel(ot.to-ot.from):'—'} - OT</span></span><PunchWindowLegend windows={punchLegendEntries(windows)}/></>}</div>
    {!isRest&&!!shift.break_minutes&&!t.breakPlaced&&<p className={styles.note}><Info size={14}/>มีระยะเวลาพัก แต่ไม่มีช่วงเวลาพักที่ระบุ</p>}
    {!isRest&&shift.overtime_mode==='ADDITIONAL'&&<p className={styles.note}><Info size={14}/>OT ตามเวลาออกงานจริง ไม่แสดงช่วงเวลาล่วงหน้า</p>}
  </div>;
}
