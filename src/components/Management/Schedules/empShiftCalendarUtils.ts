import { add, date, iso, monthDates, monthMove, monthStart, weekday } from '@/utils/schedules/scheduleCalendar.utils';
import type { Shift } from './EmployeeShiftWorkspace';
export type Period = 'day'|'week'|'month'|'year';
export type CalendarColumn = { key:string; from:string; to:string };
export function columnsFor(anchor:string, period:Period):CalendarColumn[] {
  const d=date(anchor);
  if(period==='year') return Array.from({length:12},(_,i)=>{const m=new Date(Date.UTC(d.getUTCFullYear(),i,1));return {key:iso(m),from:iso(m),to:iso(add(monthMove(m,1),-1))};});
  const days=period==='day'?[d]:period==='week'?Array.from({length:7},(_,i)=>add(d,i-weekday(d)+1)):monthDates(d);
  return days.map(day=>({key:iso(day),from:iso(day),to:iso(day)}));
}
export function moveAnchor(anchor:string,period:Period,n:number):string {
  const d=date(anchor);
  return iso(period==='year'?new Date(Date.UTC(d.getUTCFullYear()+n,0,1)):period==='month'?monthMove(monthStart(d),n):add(d,n*(period==='week'?7:1)));
}
export const columnKey=(workDate:string,period:Period)=>period==='year'?`${workDate.slice(0,7)}-01`:workDate;
export function indexShifts(rows:Shift[],period:Period) {
  const index=new Map<string,Shift[]>();
  for(const r of rows){const key=`${r.employee_code}|${columnKey(r.work_date,period)}`;const list=index.get(key);if(list)list.push(r);else index.set(key,[r]);}
  for(const list of index.values())list.sort((a,b)=>a.work_date.localeCompare(b.work_date)||(a.planned_start_at??'').localeCompare(b.planned_start_at??'')||a.emp_shift_code.localeCompare(b.emp_shift_code));
  return index;
}
