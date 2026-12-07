import { useMemo, useState, useRef, type CSSProperties } from 'react';
import { ClipboardPaste, Copy, X, ChevronLeft, ChevronRight, Lock, Plus, Calendar1, CalendarRange, CalendarDays, Calendars } from 'lucide-react';
import StatusBadge from '@/components/Management/StatusBadge';
import TablePagination from '@/components/TablePagination';
import { bangkokToday, date, iso } from '@/utils/schedules/scheduleCalendar.utils';
import type { Shift } from './EmployeeShiftWorkspace';
import { canEditShift, isDayOff, dateLabel, plannedLabel, shiftTypeLabel, usageLabel, usageState } from './empShiftFormat';
import { columnsFor, indexShifts, moveAnchor, type Period } from './empShiftCalendarUtils';
import calendar from './ScheduleCalendar.module.css';
import s from './EmployeeShiftWorkspace.module.css';
import EmployeeDayShiftDialog from './EmployeeDayShiftDialog';
const periods: {id:Period; label:string}[]=[{id:'day',label:'วัน'},{id:'week',label:'สัปดาห์'},{id:'month',label:'เดือน'},{id:'year',label:'ปี'}];
const periodIcons={day:Calendar1,week:CalendarRange,month:CalendarDays,year:Calendars};
const monthLabel=new Intl.DateTimeFormat('th-TH-u-ca-buddhist',{month:'long',year:'numeric',timeZone:'UTC'});
const monthShort=new Intl.DateTimeFormat('th-TH',{month:'short',timeZone:'UTC'});
const dayLabel=new Intl.DateTimeFormat('th-TH',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
const weekDateLabel=new Intl.DateTimeFormat('th-TH-u-ca-buddhist',{day:'numeric',month:'short',timeZone:'UTC'});
export type CalendarEmployee={code:string; name:string};
type Props={onPaste:(source:Shift,employee:string,day:string)=>Promise<void>;server:import("./EmployeeShiftWorkspace").CalendarResult|null; rows:Shift[]; allRows:Shift[]; employees:CalendarEmployee[]; anchor:string; period:Period; onPeriod:(v:Period)=>void; onAnchor:(v:string)=>void; page:number; size:number; onPage:(n:number)=>void; onSize:(n:number)=>void; onOpen:(r:Shift,editing?:boolean)=>void; onCancel:(r:Shift,reason:string)=>Promise<void>; loadDeletions:(employee:string,day:string)=>Promise<import("./EmployeeShiftWorkspace").Log[]>; readOnly:boolean; onCreate?:(employee:string,day:string)=>void; showEmpty:boolean; emptyEmployeeCodes:string[]};
export default function EmpShiftCalendar({server,rows,allRows,employees,anchor,period,onPeriod,onAnchor,page,size,onPage,onSize,onOpen,onCancel,loadDeletions,readOnly,onCreate,showEmpty,emptyEmployeeCodes,onPaste}:Props){
  const [daySelection,setDaySelection]=useState<{employee:CalendarEmployee;day:string}|null>(null);
  const [copied,setCopied]=useState<Shift|null>(null),[copyError,setCopyError]=useState(''),[pasting,setPasting]=useState(false);
  const pasteLock=useRef(false);
  const cols=useMemo(()=>columnsFor(anchor,period),[anchor,period]);
  const from=cols[0].from,to=cols[cols.length-1].to,today=iso(bangkokToday());
  const inPeriod=useMemo(()=>rows.filter(r=>r.work_date>=from&&r.work_date<=to),[rows,from,to]);
  const previousDate=server?.previous_date;
  const nextDate=server?.next_date;
  const index=useMemo(()=>indexShifts(inPeriod,period),[inPeriod,period]);
  const occupied=useMemo(()=>new Set(allRows.filter(r=>r.work_date>=from&&r.work_date<=to).map(r=>`${r.employee_code}|${r.work_date}`)),[allRows,from,to]);
  const blockedDays=useMemo(()=>new Set(allRows.filter(r=>r.status==='ACTIVE'&&isDayOff(r.shift_type)).map(r=>`${r.employee_code}|${r.work_date}`)),[allRows]);
  const emptyAllowed=new Set(emptyEmployeeCodes);
  const people=employees;
  const canCreateDay=(employee:string,day:string)=>!readOnly&&!!onCreate&&emptyAllowed.has(employee)&&day>=today&&!blockedDays.has(`${employee}|${day}`);
  const pasteAllowed=(employee:string,day:string)=>canCreateDay(employee,day)&&!allRows.some(r=>r.employee_code===employee&&r.work_date===day&&r.status==='ACTIVE');
  const openDay=async(employee:CalendarEmployee,day:string)=>{
    if(!copied){setDaySelection({employee,day});return;}
    if(pasteLock.current||!pasteAllowed(employee.code,day))return;
    pasteLock.current=true;setPasting(true);setCopyError('');
    try{await onPaste(copied,employee.code,day);}catch(e){setCopyError(e instanceof Error?e.message:String(e));}finally{pasteLock.current=false;setPasting(false);}
  };
  const safe=server?.page??page;
  const total=server?.total??0, shiftTotal=server?.shifts??0, emptyTotal=server?.empty??0;
  const range=period==='year'?String(date(anchor).getUTCFullYear()+543):period==='month'?monthLabel.format(date(anchor)):from===to?dateLabel(from):`${weekDateLabel.format(date(from))} – ${weekDateLabel.format(date(to))}`;
  return <section className={s.calendarWorkspace} aria-label="ปฏิทินกะงานพนักงาน">
    <div className={s.calendarControls}>
      <div className={s.calendarPeriodGroup}>
        <div className={`${calendar.tabs} ${s.calendarTabs}`} role="group" aria-label="เลือกช่วงเวลา">{periods.map(p=>{const Icon=periodIcons[p.id];return <button key={p.id} type="button" aria-label={p.label} title={p.label} aria-pressed={period===p.id} onClick={()=>onPeriod(p.id)}><Icon size={20} strokeWidth={1.8} aria-hidden="true"/></button>;})}</div>
      </div>
      <div className={`${calendar.nav} ${s.calendarNav}`}>
        <div className={s.periodArrow}>
          <span className={s.periodIconAnchor}><button type="button" onClick={()=>onAnchor(moveAnchor(anchor,period,-1))} aria-label="ช่วงก่อนหน้า"><ChevronLeft size={17}/></button>
          {previousDate&&<button type="button" className={s.periodRecordDot} data-direction="previous" onClick={()=>onAnchor(previousDate)} title={`ไปยังกะงานก่อนหน้า: ${dateLabel(previousDate)}`} aria-label={`ไปยังกะงานก่อนหน้า ${dateLabel(previousDate)}`}/>}</span>
        </div>
        <div className={s.calendarRangeSummary}>
          <strong aria-live="polite">{range}</strong>
          <div className={s.calendarInlineMeta} aria-live="polite">
            <span title={`พนักงาน: ${total.toLocaleString()} / กะงาน: ${shiftTotal.toLocaleString()}${showEmpty ? ` / พนักงานที่ไม่มีกะในช่วงนี้: ${emptyTotal.toLocaleString()}` : ''}`}>
              (<span className={s.calendarMetaLabel}>กะงาน: </span><strong>{total.toLocaleString()}/{shiftTotal.toLocaleString()}{showEmpty && `/${emptyTotal.toLocaleString()}`}</strong>)
            </span>
          </div>
        </div>
        <div className={s.periodArrow}>
          <span className={s.periodIconAnchor}><button type="button" onClick={()=>onAnchor(moveAnchor(anchor,period,1))} aria-label="ช่วงถัดไป"><ChevronRight size={17}/></button>
          {nextDate&&<button type="button" className={s.periodRecordDot} data-direction="next" onClick={()=>onAnchor(nextDate)} title={`ไปยังกะงานถัดไป: ${dateLabel(nextDate)}`} aria-label={`ไปยังกะงานถัดไป ${dateLabel(nextDate)}`}/>}</span>
        </div>
      </div>
    </div>
    {copied&&<div className={s.copyBar} role="status"><Copy size={16}/><span>{copied.shift_name||shiftTypeLabel(copied.shift_type)} · {plannedLabel(copied)} — เลือกช่องว่างเพื่อวางกะงาน</span><button type="button" aria-label="ยกเลิกการคัดลอก" disabled={pasting} onClick={()=>{setCopied(null);setCopyError('');}}><X size={17}/></button></div>}
    {copyError&&<p role="alert" className={s.copyError}>{copyError}</p>}
    <div className={s.calendarScroll} tabIndex={0} role="region" aria-label="ตารางกะงาน เลื่อนแนวนอน" key={period}>
      <table className={s.calendarTable} data-period={period} style={{"--date-count":cols.length} as CSSProperties}><colgroup><col className={s.employeeCol}/>{cols.map(col=><col key={col.key}/>)}</colgroup><thead><tr><th scope="col" className={s.employeeSticky}>พนักงาน</th>{cols.map(col=><th scope="col" key={col.key} data-today={col.from<=today&&col.to>=today} data-date-state={col.to<today?'past':col.from>today?'future':'today'} className={s.dateColumn}>{period==='year'?monthShort.format(date(col.key)):dayLabel.format(date(col.key))}</th>)}</tr></thead>
        <tbody>{people.map(emp=><tr key={emp.code}><th scope="row" className={s.employeeSticky}><strong>{emp.code}</strong><small>{emp.name}</small></th>{cols.map(col=>{const shifts=index.get(`${emp.code}|${col.key}`)??[];
          const active=shifts.filter(r=>r.status==='ACTIVE');
          const count=(state:ReturnType<typeof usageState>)=>active.filter(r=>usageState(r)===state).length;
          const completed=count('out'), inProgress=count('in'), unused=count('unused'), linked=count('linked'), invalid=count('invalid');
          const off=active.filter(r=>r.shift_type==='OFF').length;
          const holidays=active.filter(r=>r.shift_type==='HOLIDAY').length;
          const cancelled=shifts.length-active.length;
          return <td key={col.key} onClick={e=>{if(period!=='year'&&!(e.target as HTMLElement).closest?.('button'))openDay(emp,col.key);}} data-today={col.from<=today&&col.to>=today} data-date-state={col.to<today?'past':col.from>today?'future':'today'}>
          {period==='year'?<button type="button" className={s.monthSummary} data-summary-state={!shifts.length?'empty':completed===shifts.length?'complete':'present'} onClick={()=>{onAnchor(col.key);onPeriod('month');}} aria-label={`${emp.name} ${monthLabel.format(date(col.key))} ${shifts.length} กะงาน, ใช้แล้ว ${completed}, ยังไม่ออกงาน ${inProgress}, ยังไม่ใช้ ${unused}, ล็อกแล้ว ${linked}, ข้อมูลผิดปกติ ${invalid}, หยุด ${off}, วันหยุดนักขัตฤกษ์ ${holidays}, ยกเลิก ${cancelled}`}>
            {shifts.length===0?<span className={s.monthEmpty}>—</span>:<><strong>{shifts.length} กะ</strong>
              {completed>0&&<small className={s.monthCompleted}>{completed} ใช้แล้ว</small>}
              {inProgress>0&&<small className={s.monthInProgress}>{inProgress} ยังไม่ออกงาน</small>}
              {unused>0&&<small className={s.monthUnused}>{unused} ยังไม่ใช้</small>}
              {linked>0&&<small className={s.monthUnused}>{linked} ล็อกแล้ว</small>}
              {invalid>0&&<small className={s.monthCancelled}>{invalid} ข้อมูลผิดปกติ</small>}
              {off>0&&<small className={s.monthUnused}>{off} หยุด</small>}
              {holidays>0&&<small className={s.monthUnused}>{holidays} นักขัตฤกษ์</small>}
              {cancelled>0&&<small className={s.monthCancelled}>{cancelled} ยกเลิก</small>}
            </>}
          </button>:<div className={s.shiftStack}>{shifts.map(r=>{
            const editable=!readOnly&&canEditShift(r);
            const locked=!canEditShift(r);
            return <div key={r.emp_shift_code} className={s.calendarShift} data-kind={r.shift_type} data-cancelled={r.status==='CANCELLED'} data-editable={editable} data-usage={usageState(r)}>
              <button type="button" className={s.shiftDetailButton} onClick={()=>openDay(emp,col.key)} title={r.emp_shift_code} aria-label={`${emp.name} ${dateLabel(r.work_date)} ${r.shift_name||shiftTypeLabel(r.shift_type)} ${plannedLabel(r)} ${usageLabel(r).label} จัดการกะงาน`}>
                <strong>{r.shift_name||shiftTypeLabel(r.shift_type)}</strong>
                {r.shift_type==='WORK'&&<span className={s.shiftTime} title={plannedLabel(r)}>{period==='day'?plannedLabel(r):plannedLabel(r).replace(' (+1 วันหรือมากกว่า)', ' (+1+)')}</span>}
                {usageState(r)!=='nonwork'&&<StatusBadge className={s.calendarUsage} value={r.status} {...usageLabel(r)}/>}
              </button>
              {locked&&<div className={s.cellActions}><span className={s.cellLock} title="กะงานถูกล็อก"><Lock size={13}/></span></div>}
            </div>;
          })}{!shifts.length?<button type="button" className={canCreateDay(emp.code,col.key)?s.emptyShift:s.dayCellOpen} disabled={!!copied&&(pasting||!pasteAllowed(emp.code,col.key))} onClick={()=>openDay(emp,col.key)} aria-label={`ดูกะงาน ${emp.name} ${dateLabel(col.key)}`} title="ดูกะงาน">{canCreateDay(emp.code,col.key)?<>{copied?<ClipboardPaste size={15}/>:<Plus size={15}/>}<span>{copied?"วางกะงาน":"เพิ่มกะงาน"}</span></>:<span className={s.emptyCell} title={occupied.has(`${emp.code}|${col.key}`)?'มีกะงานที่ไม่ตรงกับตัวกรอง':'ไม่มีกะงาน'}>—</span>}</button>:null}</div>}
        </td>;})}</tr>)}</tbody></table>
      {!people.length&&<p className={s.calendarEmpty}>ไม่พบพนักงานหรือกะงานตามเงื่อนไข</p>}
    </div>
    {daySelection&&<EmployeeDayShiftDialog key={`${daySelection.employee.code}|${daySelection.day}`} employee={daySelection.employee} day={daySelection.day} shifts={allRows.filter(r=>r.employee_code===daySelection.employee.code&&r.work_date===daySelection.day)} readOnly={readOnly} onCopy={!readOnly&&onCreate? r=>{setCopied(r);setCopyError('');setDaySelection(null);}:undefined} canAdd={canCreateDay(daySelection.employee.code,daySelection.day)} onClose={()=>setDaySelection(null)} onOpen={onOpen} onCreate={()=>onCreate?.(daySelection.employee.code,daySelection.day)} onCancel={onCancel} loadDeletions={loadDeletions}/>}
    <TablePagination total={total} page={safe} pageSize={size} pageSizeOptions={[10,20,50]} onPageChange={onPage} onPageSizeChange={onSize}/>
  </section>;
}
