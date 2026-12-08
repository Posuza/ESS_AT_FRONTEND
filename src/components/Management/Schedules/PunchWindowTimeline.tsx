import { Fragment } from "react";
import { clockMinute } from "../Modal/shiftDetailTimeline";

export type PunchWindow = { from:number; to:number };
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
const dayLabel=(day:number)=>day===0?"วันงาน":day===-1?"วันก่อนหน้า":day===1?"วันถัดไป":`${day>0?"+":""}${day} วัน`;
const stamp=(minute:number)=>{
  const day=Math.floor(minute/1440),m=minute-day*1440;
  return `${String(Math.floor(m/60)).padStart(2,"0")}:${String(Math.floor(m%60)).padStart(2,"0")}${day? ` (${day>0?"+":""}${day} วัน)`:""}`;
};
export default function PunchWindowTimeline({windows,showChart=true}:{windows:ReturnType<typeof templatePunchWindows>;showChart?:boolean}){
  if(!windows)return null;
  const {checkin,checkout,end}=windows;
  const cutoff=Math.max((Math.floor(end/1440)+1)*1440-1/60,checkin.to,checkout.to);
  const rows=[{name:"เช็กอิน",color:"#0284c7",...checkin},{name:"เช็กเอาต์",color:"#8b5cf6",...checkout}];
  const first=Math.min(0,Math.floor(checkin.from/1440),Math.floor(checkout.from/1440));
  const last=Math.max(0,Math.floor(checkin.to/1440),Math.floor(checkout.to/1440));
  const days=last-first<=14?Array.from({length:last-first+1},(_,i)=>first+i):[];
  return <div style={{padding:"10px",borderTop:"1px solid #d6dee7",fontSize:12,color:"#344b65",minWidth:0}}>
    <strong>ช่วงเวลาเปิด – ปิดลงเวลา (ตามกฎกะ)</strong>
    {showChart&&days.map(day=><Fragment key={day}><div style={{marginTop:8,fontWeight:600}}>{dayLabel(day)}</div>{rows.map(row=>{
      const from=Math.max(day*1440,row.from),to=Math.min((day+1)*1440,row.to);
      const point=row.from===row.to&&row.from>=day*1440&&row.from<(day+1)*1440;
      return <div key={row.name} style={{display:"grid",gridTemplateColumns:"64px minmax(0,1fr)",alignItems:"center",gap:6,marginTop:5}}><span style={{color:row.color}}>{row.name}</span><div style={{height:8,position:"relative",background:"#dce3e9",borderRadius:4,overflow:"hidden"}}>{(to>from||point)&&<span style={{position:"absolute",left:`${(from-day*1440)/14.4}%`,width:point?2:`${(to-from)/14.4}%`,height:"100%",background:row.color,borderRadius:3}}/>}</div></div>;
    })}<div style={{display:"flex",justifyContent:"space-between",marginLeft:70,fontSize:10,marginTop:3}}>{["00:00","06:00","12:00","18:00","24:00"].map(t=><span key={t}>{t}</span>)}</div></Fragment>)}
    <table style={{width:"100%",borderCollapse:"collapse",marginTop:8,tableLayout:"fixed",fontSize:12}}><thead><tr style={{background:"#e7edf4"}}><th style={{textAlign:"left",padding:5}}>ประเภท</th><th style={{textAlign:"left",padding:5}}>เปิด</th><th style={{textAlign:"left",padding:5}}>ปิด</th></tr></thead><tbody>{rows.map(row=><tr key={row.name}><td style={{padding:5,color:row.color,fontWeight:600}}>{row.name}</td><td style={{padding:5,overflowWrap:"anywhere"}}>{stamp(row.from)}</td><td style={{padding:5,overflowWrap:"anywhere"}}>{stamp(row.to)}</td></tr>)}</tbody></table>
    <div style={{marginTop:8,lineHeight:1.6,color:"#52677e"}}>ช่วงเวลารับบันทึกจริง (รวมผิดเวลา): เช็กอิน {stamp(checkin.from)} – {stamp(cutoff)} · เช็กเอาต์ {stamp(Math.min(checkin.from,checkout.from))} – {stamp(cutoff)}</div>
  </div>;
}
