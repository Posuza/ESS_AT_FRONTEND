import { shiftDurationLabel } from "../shiftTableFormat";
import { clockMinute } from "../Modal/shiftDetailTimeline";

export type PunchWindow = { from:number; to:number };
export function PunchWindowLegend({windows}:{windows:readonly {name:string;from:number|null;to:number|null;color:string}[]}) {
  return <>{windows.map(w=><span key={w.name} title={w.name+" · ช่วงเวลาที่อนุญาตให้ลงเวลา"} style={{display:"inline-flex",alignItems:"center",gap:5,flexWrap:"nowrap"}}><i aria-hidden="true" style={{background:w.color,width:11,height:11,borderRadius:2,display:"inline-block",flexShrink:0}}/><span>{w.from!==null&&w.to!==null&&Number.isFinite(w.from)&&Number.isFinite(w.to)&&w.to>=w.from?shiftDurationLabel(w.to-w.from):"—"} - {w.name}</span></span>)}</>;
}
export function punchLegendEntries(windows:ReturnType<typeof templatePunchWindows>) {
  return [{name:"เข้างาน",color:"#0ea5e9",from:windows?.checkin.from??null,to:windows?.checkin.to??null},{name:"ออกงาน",color:"#8b5cf6",from:windows?.checkout.from??null,to:windows?.checkout.to??null}];
}
type Rules = {checkin_open_before_minutes?:number;checkin_open_after_minutes?:number;checkout_open_before_minutes?:number;checkout_open_after_minutes?:number};
export function templatePunchWindows(start:number|null,end:number|null,rules:Rules) {
  if(start===null||end===null||end<=start) return null;
  const values=[rules.checkin_open_before_minutes,rules.checkin_open_after_minutes,rules.checkout_open_before_minutes,rules.checkout_open_after_minutes];
  if(values.some(v=>typeof v!=="number"||!Number.isFinite(v)||v<0)) return null;
  const [a,b,c,d]=values as number[];
  return {checkin:{from:start-a,to:start+b},checkout:{from:end-c,to:end+d},end};
}
function wallMinute(value:string|null|undefined,day:string) {
  const match=/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(value??"");
  if(!match)return null;
  const clock=clockMinute(match[2]);
  const delta=(Date.parse(match[1]+"T00:00:00Z")-Date.parse(day+"T00:00:00Z"))/60000;
  return clock!==null&&Number.isFinite(delta)?delta+clock:null;
}
export function employeePunchWindows(shift:{work_date:string;planned_end_at?:string|null;checkin_open_at?:string|null;checkin_close_at?:string|null;checkout_open_at?:string|null;checkout_close_at?:string|null}) {
  const [a,b,c,d,end]=[shift.checkin_open_at,shift.checkin_close_at,shift.checkout_open_at,shift.checkout_close_at,shift.planned_end_at].map(v=>wallMinute(v,shift.work_date));
  if(a===null||b===null||c===null||d===null||end===null||b<a||d<c)return null;
  return {checkin:{from:a,to:b},checkout:{from:c,to:d},end};
}
export function punchWindowDays(days:number[],windows:ReturnType<typeof templatePunchWindows>){
  if(!windows)return days;
  const first=Math.min(...days,Math.floor(windows.checkin.from/1440),Math.floor(windows.checkout.from/1440));
  const last=Math.max(...days,Math.floor(windows.checkin.to/1440),Math.floor(windows.checkout.to/1440));
  return last-first<=14?Array.from({length:last-first+1},(_,i)=>first+i):days;
}
const clock=(n:number)=>{const m=((n%1440)+1440)%1440;return String(Math.floor(m/60)).padStart(2,"0")+":"+String(m%60).padStart(2,"0");};
export default function PunchWindowTimeline({windows,day}:{windows:ReturnType<typeof templatePunchWindows>;day:number}){
  if(!windows)return null;
  return <div style={{position:"relative",height:14,backgroundImage:"repeating-linear-gradient(to right,#94a3b822 0px,#94a3b822 1px,transparent 1px,transparent calc(100% / 24))"}}>
    {([{name:"เข้างาน",color:"#0ea5e9",...windows.checkin},{name:"ออกงาน",color:"#8b5cf6",...windows.checkout}]).map((w,i)=>{
      const from=Math.max(day*1440,w.from),to=Math.min((day+1)*1440,w.to);
      const point=w.from===w.to&&w.from>=day*1440&&w.from<(day+1)*1440;
      return to>from||point?<span key={w.name} role="img" aria-label={w.name+" "+clock(w.from)+" – "+clock(w.to)} title={w.name+" "+clock(w.from)+" – "+clock(w.to)} style={{position:"absolute",top:3+i*6,height:4,borderRadius:2,left:`${(from-day*1440)/14.4}%`,width:point?2:`${(to-from)/14.4}%`,background:w.color}}/>:null;
    })}
  </div>;
}
