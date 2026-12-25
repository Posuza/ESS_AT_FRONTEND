// DEV_SIMULATION: REMOVE BEFORE PRODUCTION
import { businessToday } from "../../../lib/clock";
import {useEffect,useState,type FormEvent} from "react";
import {groupScheduling,type Mode,type ResolvedSchedule,type AdjustmentDetail,type CatalogRow,type Interval} from "@/services/groupScheduling.service";
import styles from "./TeamShiftEditor.module.css";
import DatePicker from "@/components/DatePicker/DatePicker";
import ShiftClockSelect from "@/components/Management/Modal/ShiftClockSelect";
const inputStamp=(s:unknown)=>String(s??"").replace(" ","T").slice(0,16);
const stamp=(s:string)=>s.length===16?s+":00":s;
const clock=(p:Interval)=>p.start_at.slice(11,16)+" – "+p.end_at.slice(11,16);
const localDate=(v:string)=>new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(v+"T00:00:00Z"));
const contains=(list:Interval[],p:Interval|undefined)=>!!p&&list.some(x=>inputStamp(x.start_at)<=inputStamp(p.start_at)&&inputStamp(p.end_at)<=inputStamp(x.end_at));
const moveInterval=(p:Interval,date:string,origin:string)=>{const delta=Date.parse(date+"T00:00:00Z")-Date.parse(origin+"T00:00:00Z");return {start_at:new Date(Date.parse(inputStamp(p.start_at)+"Z")+delta).toISOString().slice(0,16),end_at:new Date(Date.parse(inputStamp(p.end_at)+"Z")+delta).toISOString().slice(0,16)};};
// Convert the shared clock's 24:00–47:59 values to actual next-day timestamps.
function clockValue(value:string,date:string){
 if(!value||!date)return "";
 const offset=Math.round((Date.parse(value.slice(0,10)+"T00:00:00Z")-Date.parse(date+"T00:00:00Z"))/86400000);
 return String(Number(value.slice(11,13))+offset*24).padStart(2,"0")+value.slice(13,16);
}
function clockStamp(value:string,date:string){
 if(!value||!date)return "";
 const [h,m]=value.split(":").map(Number);
 return new Date(Date.parse(date+"T00:00:00Z")+(h*60+m)*60000).toISOString().slice(0,16);
}
const options=[["FULL","เต็มวัน"],["FIRST","ครึ่งแรก"],["SECOND","ครึ่งหลัง"],["CUSTOM","ระบุช่วงเวลา (กรณีมีลารายชั่วโมง)"],["OUT","สลับเปลี่ยนวันทำงานเป็นวันหยุด"],["IN","สลับเปลี่ยนวันหยุดเป็นวันทำงาน"]];
const swapOptions=[["FULL","เต็มวัน"],["FIRST","ครึ่งแรก"],["SECOND","ครึ่งหลัง"],["CUSTOM","ระบุช่วงเวลา (ชั่วโมง)"]];
function remaining(values:Interval[],a:string,b:string){
 return values.flatMap(p=>{const x=inputStamp(p.start_at),y=inputStamp(p.end_at);if(!a||!b||a>=b||b<=x||a>=y)return [p];return [...(x<a?[{start_at:x,end_at:a}]:[]),...(b<y?[{start_at:b,end_at:y}]:[])];});
}
const reasonTypes=["วันหยุด","ลากิจ","ลาพักร้อน","ลาป่วย","อื่น ๆ"];
function parseReason(value:string){const [head,...tail]=value.split(" · ");return reasonTypes.includes(head)?{type:head,remark:tail.join(" · ")}:{type:"อื่น ๆ",remark:value};}
function savedPart(day:ResolvedSchedule,existing?:AdjustmentDetail){if(!existing)return "FULL";const same=(p?:Interval)=>!!p&&inputStamp(p.start_at)===inputStamp(existing.from_start_at)&&inputStamp(p.end_at)===inputStamp(existing.from_end_at);return same(day.base_work_periods.length===1?day.base_work_periods[0]:undefined)?"FULL":same(day.half_options?.HALF_SECOND)?"FIRST":same(day.half_options?.HALF_FIRST)?"SECOND":"CUSTOM";}
export default function TeamShiftEditor({mode,day,name,existing,onClose,onSave}:{mode:Mode;day:ResolvedSchedule;name:string;existing?:AdjustmentDetail;onClose:()=>void;onSave:(p:CatalogRow,code?:string,cancelReason?:string)=>Promise<void>}){
 const oldSwap=!!existing&&["DAY_SWAP","TIME_SWAP"].includes(existing.adjustment_type)&&existing.from_date!==existing.to_date;
 const oldIncoming=oldSwap&&existing?.to_date===day.work_date;
 const supported=!existing||oldSwap||existing.adjustment_type==="LEAVE";
 const [op,setOp]=useState(oldSwap?(oldIncoming?"IN":"OUT"):existing?savedPart(day,existing):day.work_periods.length?"FULL":"IN");
 const [part,setPart]=useState("CUSTOM"),[target,setTarget]=useState(String(oldSwap?(oldIncoming?existing?.from_date:existing?.to_date)??"": ""));
 const [a,setA]=useState(inputStamp(existing?.from_start_at)),[b,setB]=useState(inputStamp(existing?.from_end_at));
 const [reasonType,setReasonType]=useState(existing&&!oldSwap?parseReason(existing.reason??"").type:existing?"ลากิจ":"ทำงานปกติ"),[reason,setReason]=useState(existing&&!oldSwap?parseReason(existing.reason??"").remark:existing?.reason??""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [other,setOther]=useState<ResolvedSchedule|null>(null),[loading,setLoading]=useState(false);
 const swapping=op==="OUT"||op==="IN",incoming=op==="IN";
 useEffect(()=>{let live=true;setOther(null);if(!swapping||!target||target===day.work_date){setLoading(false);return;}setLoading(true);groupScheduling.resolve(mode,day.employee_code,target).then(x=>{if(live)setOther(x?.assignment_code===day.assignment_code?x:null);}).catch(()=>{if(live)setOther(null);}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[swapping,target,mode,day.employee_code,day.assignment_code,day.work_date]);
 const source=incoming?other:day,sourceDate=incoming?target:day.work_date,destDate=incoming?day.work_date:target;
 const full=source?.base_work_periods.length===1?source.base_work_periods[0]:undefined;
 const first=source?.half_options?.HALF_FIRST,second=source?.half_options?.HALF_SECOND;
 const chosen=swapping?part:op;
 const normal=!swapping&&op==="FULL"&&reasonType==="ทำงานปกติ";
 const interval=chosen==="CUSTOM"?{start_at:a,end_at:b}:chosen==="FULL"?full:chosen==="FIRST"?(swapping?first:second):(swapping?second:first);
 const start=inputStamp(interval?.start_at),end=inputStamp(interval?.end_at);
 const valid=!!start&&!!end&&start<end;
 const available=valid&&contains(source?.work_periods??[],{start_at:start,end_at:end});
 const editingSame=!!existing&&supported&&((oldSwap&&swapping)||(existing.adjustment_type==="LEAVE"&&!swapping));
 // ORIGINAL: const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 // DEV_SIMULATION: REMOVE BEFORE PRODUCTION
 const today=businessToday();
 const targetAllowed=target>=today&&target!==day.work_date;
 const ready=supported&&(normal?!existing:valid&&(available||editingSame)&&(!swapping||!!other&&targetAllowed));
 const moved=swapping&&valid&&sourceDate&&destDate?moveInterval({start_at:start,end_at:end},destDate,sourceDate):null;
 const previewWork=existing?.adjustment_type==="LEAVE"?[...day.work_periods,...day.base_work_periods.flatMap(p=>{const x=inputStamp(p.start_at)>inputStamp(existing.from_start_at)?inputStamp(p.start_at):inputStamp(existing.from_start_at),y=inputStamp(p.end_at)<inputStamp(existing.from_end_at)?inputStamp(p.end_at):inputStamp(existing.from_end_at);return x<y?remaining([{start_at:x,end_at:y}], "", ""):[];})].sort((x,y)=>inputStamp(x.start_at).localeCompare(inputStamp(y.start_at))).reduce<Interval[]>((acc,p)=>{const last=acc[acc.length-1];if(last&&inputStamp(p.start_at)<=inputStamp(last.end_at)){if(inputStamp(p.end_at)>inputStamp(last.end_at))acc[acc.length-1]={...last,end_at:p.end_at};}else acc.push(p);return acc;},[]):day.work_periods;
 const result=normal?day.work_periods:incoming?(moved?[...day.work_periods,moved]:day.work_periods):remaining(previewWork,start,end);
 const nonWorking=result.reduce<Interval[]>((periods,p)=>remaining(periods,inputStamp(p.start_at),inputStamp(p.end_at)),day.base_work_periods);
 function changeOp(v:string){setOp(v);if(v==="FULL"&&!existing)setReasonType("ทำงานปกติ");else if(reasonType==="ทำงานปกติ")setReasonType("ลากิจ");setPart("FULL");setA("");setB("");setTarget("");setError("");}
 async function save(e:FormEvent){e.preventDefault();setError("");if(!ready)return;if(normal){onClose();return;}setBusy(true);try{
  if(!source||!valid)throw Error("กรุณาระบุช่วงเวลาให้ถูกต้อง");
  const dest=swapping?(incoming?day:other):null;
  if(swapping&&(!dest||!moved))throw Error("กรุณาเลือกวันที่สลับในแผนเดียวกัน");
  const effectiveKind=swapping?(chosen==="FULL"?"DAY_SWAP":"TIME_SWAP"):"LEAVE";
  const note=swapping?reason.trim():(reason.trim()?reasonType+" · "+reason.trim():reasonType);
  await onSave({assignment_code:day.assignment_code,adjustment_type:effectiveKind,from_calendar_item_code:source.calendar_item_code,from_start_at:stamp(start),from_end_at:stamp(end),to_calendar_item_code:dest?.calendar_item_code??null,to_start_at:moved?stamp(moved.start_at):null,to_end_at:moved?stamp(moved.end_at):null,ot_mode:null,ot_duration:null,reason:note||"สลับเปลี่ยนช่วงเวลาทำงาน"},existing?.adjustment_code);
 }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 async function cancel(){if(!existing)return;if(reason.trim().length<3){setError("กรุณาระบุเหตุผลยกเลิกอย่างน้อย 3 ตัวอักษร");return;}setBusy(true);try{await onSave({},existing.adjustment_code,reason.trim());}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 return <form className={styles.editor} onSubmit={save}><header className={styles.header}>{day.employee_code} – {name}</header><div className={styles.body}>
 <div className={styles.field}>วันที่<div className={styles.fixedDate}>{localDate(day.work_date)}</div></div>
 <div className={styles.field}>แผนตารางงาน<div className={styles.fixedDate}>{day.employee_group_name??day.employee_group_code} · {day.shift_name??"วันหยุด"}</div></div>
 {supported?<><label className={styles.field}>เลือกช่วงเวลาทำงาน<select value={op} onChange={e=>changeOp(e.target.value)}>{options.map(([v,l])=><option key={v} value={v} disabled={!!existing&&(oldSwap?!["OUT","IN"].includes(v):["OUT","IN"].includes(v))}>{l}</option>)}</select></label>
 {swapping&&<><label className={styles.field}>เลือกช่วงเวลาทำงานที่สลับเปลี่ยน<select value={part} onChange={e=>{setPart(e.target.value);setA("");setB("");}}>{swapOptions.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><DatePicker label="เลือกวันที่สลับ" minDate={today} disabledDates={[day.work_date]} value={target} onChange={v=>{setTarget(v);setA("");setB("");}}/>{loading&&<p className={styles.notice}>กำลังโหลดตารางงาน...</p>}</>}
 {!swapping&&<label className={styles.field}>ระบุเหตุผล<select value={reasonType} onChange={e=>setReasonType(e.target.value)}>{[...(op==="FULL"&&!existing?["ทำงานปกติ"]:[]),...(op==="FULL"||reasonType==="วันหยุด"?["วันหยุด"]:[]),"ลากิจ","ลาพักร้อน","ลาป่วย","อื่น ๆ"].map(v=><option key={v}>{v}</option>)}</select></label>}
 {chosen==="CUSTOM"&&<div className={styles.field}>{swapping?"ระบุช่วงเวลาที่สลับเปลี่ยน":"ระบุช่วงเวลาที่ไม่ทำงาน"}<div className={styles.times}><div><span>เริ่ม</span><ShiftClockSelect aria-label="เริ่ม" value={clockValue(a,sourceDate)} extended showIcon clearable disabled={busy||!sourceDate} onChange={e=>setA(clockStamp(e.target.value,sourceDate))}/></div><div><span>สิ้นสุด</span><ShiftClockSelect aria-label="สิ้นสุด" value={clockValue(b,sourceDate)} extended showIcon clearable disabled={busy||!sourceDate} onChange={e=>setB(clockStamp(e.target.value,sourceDate))}/></div></div></div>}
 {!normal&&<label className={styles.field}>หมายเหตุ<textarea rows={2} maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
 {swapping&&valid&&<div className={styles.summary}>{incoming?"สลับเปลี่ยนวันหยุดเป็นวันทำงาน":"สลับเปลี่ยนวันทำงานเป็นวันหยุด"}: {clock({start_at:start,end_at:end})}</div>}
 
 <div className={styles.summary}><div>ช่วงเวลาทำงาน ({result.map(clock).join(" / ")||"ไม่มี"})</div><div>ช่วงที่ไม่ได้ทำงาน ({nonWorking.map(clock).join(" / ")||"ไม่มี"})</div></div>
 {!normal&&valid&&!available&&!editingSame&&<p className={styles.warning}>ช่วงเวลาต้นทางไม่พร้อมสำหรับการปรับ</p>}
 </>:<><p className={styles.notice}>รายการนี้ไม่อยู่ในแบบฟอร์มปรับช่วงเวลาทำงาน</p><label className={styles.field}>เหตุผลยกเลิก<textarea value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
 {error&&<p role="alert" className={styles.warning}>{error}</p>}
 </div><footer className={styles.footer}><div className={styles.actions}><button type="button" disabled={busy} onClick={onClose}>ปิด</button>{existing&&<button type="button" className={styles.danger} disabled={busy} onClick={()=>void cancel()}>ยกเลิกรายการ</button>}{supported&&<button type="submit" disabled={busy||loading||!ready} className={styles.primary}>บันทึก</button>}</div></footer></form>;
}
