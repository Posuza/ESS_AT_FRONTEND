// DEV_SIMULATION: REMOVE BEFORE PRODUCTION
import { businessNow } from "../../../lib/clock";
import {useEffect,useId,useState,type FormEvent} from "react";
import {groupScheduling,type Mode,type ResolvedSchedule,type AdjustmentDetail,type CatalogRow,type Interval} from "@/services/groupScheduling.service";
import styles from "./TeamShiftEditor.module.css";
import DatePicker from "@/components/DatePicker/DatePicker";
import ShiftClockSelect from "@/components/Management/Modal/ShiftClockSelect";
import {allowedClocks, bangkokMinute, canEditAdjustment, containsPeriod, intersectPeriods, mergePeriods, minimumAdjustmentStart, nextBusinessMinute, unelapsedPeriods} from "./adjustmentTime";
import {useBusinessMinute} from "./useBusinessMinute";
const inputStamp=(s:unknown)=>String(s??"").replace(" ","T").slice(0,16);
const stamp=(s:string)=>s.length===16?s+":00":s;
const clock=(p:Interval)=>p.start_at.slice(11,16)+" – "+p.end_at.slice(11,16);
const localDate=(v:string)=>new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(v+"T00:00:00Z"));

const moveInterval=(p:Interval,date:string,origin:string)=>{const delta=Date.parse(date+"T00:00:00Z")-Date.parse(origin+"T00:00:00Z");return {start_at:new Date(Date.parse(p.start_at.replace(" ","T")+"Z")+delta).toISOString().slice(0,19),end_at:new Date(Date.parse(p.end_at.replace(" ","T")+"Z")+delta).toISOString().slice(0,19)};};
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
export default function TeamShiftEditor({mode,day,name,existing,onClose,onSave}:{mode:Mode;day:ResolvedSchedule;name:string;existing?:AdjustmentDetail;onClose:()=>void;onSave:(p:CatalogRow,code?:string,cancel?:boolean)=>Promise<void>}){
 const oldSwap=!!existing&&["DAY_SWAP","TIME_SWAP"].includes(existing.adjustment_type)&&existing.from_date!==existing.to_date;
 const oldIncoming=oldSwap&&existing?.to_date===day.work_date;
 const supported=!existing||oldSwap||existing.adjustment_type==="LEAVE";
 const [op,setOp]=useState(oldSwap?(oldIncoming?"IN":"OUT"):existing?savedPart(day,existing):day.base_work_periods.length?"FULL":"CUSTOM");
 const [part,setPart]=useState("CUSTOM"),[target,setTarget]=useState(String(oldSwap?(oldIncoming?existing?.from_date:existing?.to_date)??"": ""));
 const [a,setA]=useState(inputStamp(existing?.from_start_at)),[b,setB]=useState(inputStamp(existing?.from_end_at));
 const [reasonType,setReasonType]=useState(existing&&!oldSwap?parseReason(existing.reason??"").type:existing?"ลากิจ":day.base_work_periods.length?"ทำงานปกติ":"ลากิจ"),[reason,setReason]=useState(existing&&!oldSwap?parseReason(existing.reason??"").remark:existing?.reason??""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [other,setOther]=useState<ResolvedSchedule|null>(null),[loading,setLoading]=useState(false),[checkedTarget,setCheckedTarget]=useState("");
 const errorId=useId();
 const currentMinute=useBusinessMinute();
 const existingEditable=!existing||canEditAdjustment(existing,currentMinute,mode);
 const swapping=op==="OUT"||op==="IN",incoming=op==="IN";
 const hrCorrection=mode==="hr";
 const offRecord=!swapping&&!day.base_work_periods.length;
 const mayCreate=mode==="hr"?day.adjustment_hr_create_allowed:day.adjustment_create_allowed;
 useEffect(()=>{let live=true;setOther(null);setCheckedTarget("");if(!swapping||!target||target===day.work_date){setLoading(false);return;}setLoading(true);groupScheduling.resolve(mode,day.employee_code,target).then(x=>{if(live)setOther(x?.assignment_code===day.assignment_code?x:null);}).catch(()=>{if(live)setOther(null);}).finally(()=>{if(live){setCheckedTarget(target);setLoading(false);}});return()=>{live=false;};},[swapping,target,mode,day.employee_code,day.assignment_code,day.work_date]);
 const matchedOther=other?.work_date===target?other:null;
 const source=incoming?matchedOther:day,dest=swapping?(incoming?day:matchedOther):null;
 const sourceDate=incoming?target:day.work_date,destDate=incoming?day.work_date:target;
 const full=source?.base_work_periods.length===1?source.base_work_periods[0]:undefined;
 const first=source?.half_options?.HALF_FIRST,second=source?.half_options?.HALF_SECOND;
 const chosen=swapping?part:op;
 const normal=!swapping&&op==="FULL"&&reasonType==="ทำงานปกติ";
 const interval=chosen==="CUSTOM"?{start_at:a,end_at:b}:chosen==="FULL"?full:chosen==="FIRST"?(swapping?first:second):(swapping?second:first);
 const start=inputStamp(interval?.start_at),end=inputStamp(interval?.end_at);
 const valid=!!start&&!!end&&start<end;
 // The backend validates against the master first, then the effective source.
 // While editing, restore only this record's original removal (not other leaves).
 const master=(schedule:ResolvedSchedule|null|undefined)=>schedule?.base_day_type.startsWith("WORK_")?schedule.base_work_periods:[];
 const sourceMaster=master(source),destMaster=master(dest);
 const restore=existing&&existing.master_compatible!==false&&source?.calendar_item_code===existing.from_calendar_item_code&&["LEAVE","DAY_SWAP","TIME_SWAP"].includes(existing.adjustment_type)
  ? [{start_at:inputStamp(existing.from_start_at),end_at:inputStamp(existing.from_end_at)}]:[];
 const sourceWork=mergePeriods([...(source?.work_periods??[]),...restore]);
 const destOnSource=swapping&&destDate&&sourceDate?destMaster.map(p=>moveInterval(p,sourceDate,destDate)):[];
 const commonMaster=swapping?(dest?.base_day_type==="OFF"?sourceMaster:intersectPeriods(sourceMaster,destOnSource)):sourceMaster;
 const dayBoundary={start_at:day.work_date+"T00:00",end_at:new Date(Date.parse(day.work_date+"T00:00:00Z")+86400000).toISOString().slice(0,16)};
 const masterAvailable=offRecord?[dayBoundary]:intersectPeriods(sourceWork,commonMaster);
 const cutoff=hrCorrection?sourceDate+"T00:00":minimumAdjustmentStart(existing?nextBusinessMinute(currentMinute):currentMinute,sourceDate,swapping?destDate:undefined);
 const availablePeriods=unelapsedPeriods(masterAvailable,cutoff);
 const available=valid&&containsPeriod(availablePeriods,start,end);
 // ORIGINAL: const today=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
 // DEV_SIMULATION: REMOVE BEFORE PRODUCTION
 const today=currentMinute.slice(0,10);
 const dateAllowed=(date:string)=>hrCorrection||date>=today;
 const minimumTarget=hrCorrection?undefined:today;
 const targetAllowed=!!target&&dateAllowed(target)&&target!==day.work_date;
 const dayAllowed=hrCorrection||dateAllowed(day.work_date);
 const dayError=!existingEditable?"รายการนี้เริ่มแล้วหรือถูกล็อก ไม่สามารถแก้ไขหรือยกเลิกได้":!dayAllowed?"ไม่สามารถปรับย้อนหลังได้":!existing&&mayCreate===false?"รายการนี้ต้องให้ฝ่าย HR แก้ไข":!offRecord&&!incoming&&!master(day).length?"วันดังกล่าวไม่มีช่วงเวลาทำงานในแผนหลัก":"";
 const targetError=swapping&&target?(!targetAllowed?"กรุณาเลือกวันที่อื่นในช่วงที่อนุญาต":checkedTarget===target&&!loading?(!matchedOther?"ไม่พบแผนตารางงานเดียวกันในวันที่เลือก":!master(matchedOther).length&&!(dest?.base_day_type==="OFF"&&sourceMaster.length)?"วันที่เลือกเป็นวันหยุดหรือไม่มีช่วงเวลาทำงานในแผนหลัก":!commonMaster.length?"ช่วงเวลาของแผนหลักทั้งสองวันไม่ตรงกัน":""):""):"";
 const allowedStarts=allowedClocks(availablePeriods,sourceDate);
 const allowedEnds=allowedClocks(availablePeriods,sourceDate,a);
 const startError=a&&(!swapping||checkedTarget===target)&&!loading&&!allowedStarts.includes(clockValue(a,sourceDate))?(a<cutoff?"ไม่สามารถเลือกเวลาเริ่มต้นย้อนหลังได้":"เวลาเริ่มต้นอยู่นอกช่วงเวลาที่อนุญาต"):"";
 const endError=b&&(!swapping||checkedTarget===target)&&!loading?(!a?"กรุณาเลือกเวลาเริ่มต้นก่อน":b<=a?"เวลาสิ้นสุดต้องหลังเวลาเริ่มต้น":!allowedEnds.includes(clockValue(b,sourceDate))?"เวลาสิ้นสุดอยู่นอกช่วงเวลาที่อนุญาต":""):"";
 const periodError=!normal&&!dayError&&!targetError&&(!swapping||!!matchedOther&&!loading)?(!availablePeriods.length?(masterAvailable.length?"ไม่มีช่วงเวลาทำงานที่เหลือหลังเวลาปัจจุบัน":"ไม่มีช่วงเวลาทำงานที่สามารถปรับได้"):chosen!=="CUSTOM"&&!available?(start&&start<cutoff?"ไม่สามารถเลือกช่วงเวลาที่เริ่มไปแล้วได้":"ช่วงเวลาที่เลือกไม่อยู่ในช่วงเวลาทำงานที่อนุญาต"):""):"";
 const ready=supported&&existingEditable&&(normal?!existing:dayAllowed&&!dayError&&available&&(chosen!=="CUSTOM"||(!startError&&!endError))&&(!swapping||!!matchedOther&&targetAllowed&&!targetError&&!loading));
 const moved=swapping&&available&&sourceDate&&destDate?moveInterval({start_at:start,end_at:end},destDate,sourceDate):null;
 const previewWork=source===day?sourceWork:day.work_periods;
 const result=normal||!ready?day.work_periods:incoming?(moved?mergePeriods([...day.work_periods,moved]):day.work_periods):remaining(previewWork,start,end);
 const nonWorking=result.reduce<Interval[]>((periods,p)=>remaining(periods,inputStamp(p.start_at),inputStamp(p.end_at)),day.base_work_periods);
 function changeOp(v:string){setOp(v);if(v==="FULL"&&!existing)setReasonType("ทำงานปกติ");else if(reasonType==="ทำงานปกติ")setReasonType("ลากิจ");setPart("FULL");setA("");setB("");setTarget("");setError("");}
 async function save(e:FormEvent){e.preventDefault();setError("");if(!ready)return;if(normal){onClose();return;}
  // Recheck on submit in case the minute changed since the last render.
  const latestMinute=bangkokMinute(businessNow());
  if(existing&&!canEditAdjustment(existing,latestMinute,mode)){
   setError("รายการนี้เริ่มแล้วหรือถูกล็อก ไม่สามารถแก้ไขหรือยกเลิกได้");return;
  }
  if(!hrCorrection&&start<minimumAdjustmentStart(existing?nextBusinessMinute(latestMinute):latestMinute,sourceDate,swapping?destDate:undefined)){
   setError("ไม่สามารถเลือกเวลาเริ่มต้นย้อนหลังได้");return;
  }
  setBusy(true);try{
  if(!source||!valid)throw Error("กรุณาระบุช่วงเวลาให้ถูกต้อง");
  if(swapping&&(!dest||!moved))throw Error("กรุณาเลือกวันที่สลับในแผนเดียวกัน");
  const effectiveKind=swapping?(chosen==="FULL"?"DAY_SWAP":"TIME_SWAP"):"LEAVE";
  const note=swapping?reason.trim():(reason.trim()?reasonType+" · "+reason.trim():reasonType);
  await onSave({assignment_code:day.assignment_code,adjustment_type:effectiveKind,from_calendar_item_code:source.calendar_item_code,from_start_at:stamp(start),from_end_at:stamp(end),to_calendar_item_code:dest?.calendar_item_code??null,to_start_at:moved?stamp(moved.start_at):null,to_end_at:moved?stamp(moved.end_at):null,ot_mode:null,ot_duration:null,reason:note||"สลับเปลี่ยนช่วงเวลาทำงาน"},existing?.adjustment_code);
 }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 async function cancel(){if(!existing||busy)return;setError("");if(!canEditAdjustment(existing,bangkokMinute(businessNow()),mode)){setError("รายการนี้เริ่มแล้วหรือถูกล็อก ไม่สามารถยกเลิกได้");return;}setBusy(true);try{await onSave({},existing.adjustment_code,true);}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 return <form className={styles.editor} onSubmit={save}><header className={styles.header}>{day.employee_code} – {name}</header><div className={styles.body}>
 <div className={styles.field}>วันที่<div className={`${styles.fixedDate} ${dayError?styles.invalidDate:""}`} aria-invalid={!!dayError||undefined}>{localDate(day.work_date)}</div>{dayError&&<p role="alert" className={styles.fieldError}>{dayError}</p>}</div>
 <div className={styles.field}>แผนตารางงาน<div className={styles.fixedDate}>{day.employee_group_name??day.employee_group_code} · {day.shift_name??"วันหยุด"}</div></div>
 {supported?<><label className={styles.field}>เลือกช่วงเวลาทำงาน<select value={op} onChange={e=>changeOp(e.target.value)}>{options.map(([v,l])=><option key={v} value={v} disabled={(!!existing&&(oldSwap?!["OUT","IN"].includes(v):["OUT","IN"].includes(v)))||(!day.base_work_periods.length&&v!=="CUSTOM"&&v!=="IN")||(!hrCorrection&&day.work_date<today&&["OUT","IN"].includes(v))}>{l}</option>)}</select></label>
 {swapping&&<><label className={styles.field}>เลือกช่วงเวลาทำงานที่สลับเปลี่ยน<select value={part} onChange={e=>{setPart(e.target.value);setA("");setB("");}}>{swapOptions.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label><div className={styles.field}><DatePicker label="เลือกวันที่สลับ" minDate={minimumTarget} disabledDates={[day.work_date]} value={target} invalid={!!targetError} aria-describedby={targetError?errorId+"-date":undefined} onChange={v=>{setTarget(v);setA("");setB("");}}/>{targetError&&<p role="alert" id={errorId+"-date"} className={styles.fieldError}>{targetError}</p>}</div>{loading&&<p className={styles.notice}>กำลังโหลดตารางงาน...</p>}</>}
 {!swapping&&<label className={styles.field}>ระบุเหตุผล<select value={reasonType} onChange={e=>setReasonType(e.target.value)}>{[...(op==="FULL"&&!existing?["ทำงานปกติ"]:[]),...(op==="FULL"||reasonType==="วันหยุด"?["วันหยุด"]:[]),"ลากิจ","ลาพักร้อน","ลาป่วย","อื่น ๆ"].map(v=><option key={v}>{v}</option>)}</select></label>}
 {chosen==="CUSTOM"&&<div className={styles.field}>{swapping?"ระบุช่วงเวลาที่สลับเปลี่ยน":"ระบุช่วงเวลาที่ไม่ทำงาน"}<div className={styles.times}>
 <div><span>เริ่ม</span><ShiftClockSelect aria-label="เริ่ม" value={clockValue(a,sourceDate)} allowedTimes={allowedStarts} invalid={!!startError} aria-describedby={startError?errorId+"-start":undefined} showIcon clearable disabled={busy||loading||!!dayError||!!targetError} onChange={e=>{const next=clockStamp(e.target.value,sourceDate);setA(next);if(b&&!containsPeriod(availablePeriods,next,b))setB("");}}/>{startError&&<p id={errorId+"-start"} role="alert" className={styles.fieldError}>{startError}</p>}</div>
 <div><span>สิ้นสุด</span><ShiftClockSelect aria-label="สิ้นสุด" value={clockValue(b,sourceDate)} allowedTimes={allowedEnds} invalid={!!endError} aria-describedby={endError?errorId+"-end":undefined} showIcon clearable disabled={busy||loading||!!dayError||!!targetError||!a||!!startError} onChange={e=>setB(clockStamp(e.target.value,sourceDate))}/>{endError&&<p id={errorId+"-end"} role="alert" className={styles.fieldError}>{endError}</p>}</div>
 </div></div>}
 {swapping&&dest?.base_day_type==="OFF"&&<p className={styles.notice}>บันทึกการสลับวันเพื่อรายงานเท่านั้น ไม่เปิดสิทธิ์ลงเวลาในวันหยุดตามแผนหลัก</p>}
 {offRecord&&<p className={styles.notice}>บันทึกเพื่อเป็นประวัติเท่านั้น ไม่หักวันลาเนื่องจากเป็นวันหยุดตามแผนหลัก</p>}
 {periodError&&<p role="alert" className={styles.fieldError}>{periodError}</p>}
 {!normal&&<label className={styles.field}>หมายเหตุ<textarea rows={2} maxLength={2000} value={reason} onChange={e=>setReason(e.target.value)}/></label>}
 {swapping&&available&&<div className={styles.summary}>{incoming?"สลับเปลี่ยนวันหยุดเป็นวันทำงาน":"สลับเปลี่ยนวันทำงานเป็นวันหยุด"}: {clock({start_at:start,end_at:end})}</div>}
 
 <div className={styles.summary}><div>ช่วงเวลาทำงาน ({result.map(clock).join(" / ")||"ไม่มี"})</div><div>ช่วงที่ไม่ได้ทำงาน ({nonWorking.map(clock).join(" / ")||"ไม่มี"})</div></div>

 </>:<><p className={styles.notice}>รายการนี้ไม่อยู่ในแบบฟอร์มปรับช่วงเวลาทำงาน</p></>}
 {error&&<p role="alert" className={styles.warning}>{error}</p>}
 </div><footer className={styles.footer}><div className={styles.actions}><button type="button" disabled={busy} onClick={onClose}>ปิด</button>{existing&&<button type="button" className={styles.danger} disabled={busy||!existingEditable} onClick={()=>void cancel()}>ยกเลิกรายการ</button>}{supported&&<button type="submit" disabled={busy||loading||!ready} className={styles.primary}>บันทึก</button>}</div></footer></form>;
}

