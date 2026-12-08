import type { Shift } from './EmployeeShiftWorkspace';
export type TimelineSegment={from:number;to:number;kind:'work'|'rest'|'ot'};
// SQLite stores local wall-clock values; use UTC arithmetic only to avoid browser TZ/DST conversion.
function minute(value:string|null|undefined,day:string):number|null {
  const m=/^(\d{4}-\d{2}-\d{2})[ T](\d{2}):(\d{2})/.exec(value??'');
  if(!m||+m[2]>23||+m[3]>59)return null;
  const offset=(Date.parse(`${m[1]}T00:00:00Z`)-Date.parse(`${day}T00:00:00Z`))/60000;
  return Number.isFinite(offset)?offset+Number(m[2])*60+Number(m[3]):null;
}
export function actualShiftTimeline(shift:Shift){
  const segments:TimelineSegment[]=[];
  const push=(a:string|null|undefined,b:string|null|undefined,kind:TimelineSegment['kind'])=>{const from=minute(a,shift.work_date),to=minute(b,shift.work_date);if(from!==null&&to!==null&&to>from&&to-from<=1440&&from>=-1440&&to<=4320)segments.push({from,to,kind});};
  if(shift.shift_type==='WORK'){
    push(shift.planned_start_at,shift.planned_end_at,'work');
    if(shift.break_minutes!==0)push(shift.break_start_at,shift.break_end_at,'rest');
    if(shift.overtime_mode==='FIXED')push(shift.overtime_start_at,shift.overtime_end_at,'ot');
  } else if(shift.shift_type==='OFF'||shift.shift_type==='HOLIDAY'){
    push(shift.break_start_at||shift.planned_start_at,shift.break_end_at||shift.planned_end_at,'rest');
  }
  const first=Math.min(0,...segments.map(x=>Math.floor(x.from/1440))),last=Math.max(0,...segments.map(x=>Math.ceil(x.to/1440)-1));
  return {segments,days:Array.from({length:last-first+1},(_,i)=>first+i),valid:segments.some(x=>x.kind===(shift.shift_type==='WORK'?'work':'rest')),breakPlaced:segments.some(x=>x.kind==='rest'),otPlaced:segments.some(x=>x.kind==='ot')};
}
