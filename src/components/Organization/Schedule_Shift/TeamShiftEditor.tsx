import {useEffect,useState,type FormEvent} from "react";
import {groupScheduling,type Mode,type ResolvedSchedule,type AdjustmentDetail,type CatalogRow,type Interval} from "@/services/groupScheduling.service";
import styles from "./TeamShiftEditor.module.css";
const inputStamp=(s:unknown)=>String(s??"").replace(" ","T").slice(0,16);
const stamp=(s:string)=>s.length===16?s+":00":s;
const clock=(p:Interval)=>p.start_at.slice(11,16)+" – "+p.end_at.slice(11,16);
const localDate=(v:string)=>new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(v+"T00:00:00Z"));
const contains=(list:Interval[],p:Interval|undefined)=>!!p&&list.some(x=>inputStamp(x.start_at)<=inputStamp(p.start_at)&&inputStamp(p.end_at)<=inputStamp(x.end_at));
const moveInterval=(p:Interval,date:string,origin:string)=>{const delta=Date.parse(date+"T00:00:00Z")-Date.parse(origin+"T00:00:00Z");return {start_at:new Date(Date.parse(inputStamp(p.start_at)+"Z")+delta).toISOString().slice(0,16),end_at:new Date(Date.parse(inputStamp(p.end_at)+"Z")+delta).toISOString().slice(0,16)};};
const kinds=[["LEAVE","ลา / ลดช่วงเวลาทำงาน"],["DAY_SWAP","สลับวันเต็มวัน"],["TIME_SWAP","สลับช่วงเวลา"],["TIME_CHANGE","เปลี่ยนเวลาทำงาน"],["OT_ADD","เพิ่ม OT"],["OT_CHANGE","เปลี่ยน OT"],["OT_CANCEL","ยกเลิก OT"],["OFF_DAY_SWAP","เปลี่ยนวันหยุดที่สลับไว้"]];
export default function TeamShiftEditor({mode,day,name,existing,onClose,onSave}:{mode:Mode;day:ResolvedSchedule;name:string;existing?:AdjustmentDetail;onClose:()=>void;onSave:(p:CatalogRow,code?:string,cancelReason?:string)=>Promise<void>}){
 const base=day.work_periods[0], [kind,setKind]=useState(String(existing?.adjustment_type??"LEAVE")),[period,setPeriod]=useState("CUSTOM"),[a,setA]=useState(inputStamp(existing?.from_start_at??base?.start_at)),[b,setB]=useState(inputStamp(existing?.from_end_at??base?.end_at)),[target,setTarget]=useState(String(existing?.to_date??day.work_date)),[c,setC]=useState(inputStamp(existing?.to_start_at)),[d,setD]=useState(inputStamp(existing?.to_end_at)),[ot,setOt]=useState(String(existing?.ot_mode??"FIXED")),[reason,setReason]=useState(existing?.reason??""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const [direction,setDirection]=useState("OUT"),[otherDay,setOtherDay]=useState<ResolvedSchedule|null>(null),[otherLoading,setOtherLoading]=useState(false);
 const [reasonType,setReasonType]=useState("อื่น ๆ");
 const incoming=!existing&&direction==="IN"&&["DAY_SWAP","TIME_SWAP"].includes(kind);
 const source=incoming?otherDay:day;
 const sourceDate=existing?.from_date??(incoming?target:day.work_date),sourceCode=String(existing?.from_calendar_item_code??source?.calendar_item_code??"");
 useEffect(()=>{let live=true;setOtherDay(null);if(!incoming||!target||target===day.work_date){setOtherLoading(false);return;}setOtherLoading(true);groupScheduling.resolve(mode,day.employee_code,target).then(x=>{if(live)setOtherDay(x?.assignment_code===day.assignment_code?x:null);}).catch(()=>{if(live)setOtherDay(null);}).finally(()=>{if(live)setOtherLoading(false);});return()=>{live=false;};},[incoming,target,mode,day.employee_code,day.assignment_code,day.work_date]);
 const full=source?.base_work_periods.length===1?source.base_work_periods[0]:undefined;
 const first=source?.half_options?.HALF_FIRST,second=source?.half_options?.HALF_SECOND;
 const available=(p:Interval|undefined)=>contains(source?.work_periods??[],p);
 const preset=(v:string)=>kind==="LEAVE"?(v==="FIRST"?second:v==="SECOND"?first:full):(v==="FIRST"?first:v==="SECOND"?second:full);
 const presetAvailable=(v:string)=>available(preset(v));
 const sourceOptions=[["FULL",kind==="LEAVE"?"ลาเต็มวัน":"เต็มวัน"],["FIRST",kind==="LEAVE"?"ทำงานครึ่งแรก":"ครึ่งแรก"],["SECOND",kind==="LEAVE"?"ทำงานครึ่งหลัง":"ครึ่งหลัง"]];
 const noSource=!existing&&!kind.startsWith("OT_")&&kind!=="OFF_DAY_SWAP"&&!source?.work_periods.length;

 const isOT=kind.startsWith("OT_"),swap=["DAY_SWAP","TIME_SWAP","OFF_DAY_SWAP"].includes(kind),destination=swap||kind==="TIME_CHANGE"||["OT_ADD","OT_CHANGE"].includes(kind);
 const sourceRequired=kind!=="OT_ADD"&&!(isOT&&day.ot_type==="FLEXIBLE"&&!a&&!b);
 function choose(v:string){setPeriod(v);if(v==="CUSTOM")return;const p=preset(v);if(!p||!available(p))return;setA(inputStamp(p.start_at));setB(inputStamp(p.end_at));if(swap&&kind!=="OFF_DAY_SWAP"){const destDate=incoming?day.work_date:target;if(destDate){const x=moveInterval(p,destDate,sourceDate);setC(x.start_at);setD(x.end_at);}}}
 function selectTarget(v:string){setTarget(v);if(incoming){setA("");setB("");setC("");setD("");setPeriod("CUSTOM");}else if(a&&b&&v&&kind!=="OFF_DAY_SWAP"){const x=moveInterval({start_at:a,end_at:b},v,sourceDate);setC(x.start_at);setD(x.end_at);}}
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{
  let dest=destination?sourceCode:null;
  if(noSource||!sourceCode)throw Error("ไม่มีช่วงเวลาทำงานที่สามารถปรับได้");
  if(swap){const destinationDate=incoming?day.work_date:target;const selected=await groupScheduling.resolve(mode,day.employee_code,destinationDate);if(!selected||selected.assignment_code!==day.assignment_code)throw Error("วันที่ปลายทางต้องอยู่ในแผนตารางงานเดียวกัน");dest=selected.calendar_item_code;}
  if(!existing&&!isOT&&kind!=="OFF_DAY_SWAP"&&!contains(source?.work_periods??[],{start_at:a,end_at:b}))throw Error("ช่วงต้นทางต้องอยู่ในเวลาทำงานที่ยังเหลืออยู่");
  const fixed=destination&&isOT&&ot==="FIXED",hasTo=destination&&(!isOT||fixed);
  const minutes=fixed?(Date.parse(stamp(d)+"Z")-Date.parse(stamp(c)+"Z"))/60000:null;
  if(fixed&&(!minutes||!Number.isInteger(minutes)||minutes<=0))throw Error("ช่วงเวลา OT ไม่ถูกต้อง");
  await onSave({assignment_code:day.assignment_code,adjustment_type:kind,from_calendar_item_code:sourceCode,from_start_at:kind==="OT_ADD"||!a?null:stamp(a),from_end_at:kind==="OT_ADD"||!b?null:stamp(b),to_calendar_item_code:dest,to_start_at:hasTo?stamp(c):null,to_end_at:hasTo?stamp(d):null,ot_mode:isOT&&destination?ot:null,ot_duration:minutes,reason:(!existing&&kind==="LEAVE"&&reasonType!=="อื่น ๆ"?reasonType+(reason.trim()?" · "+reason.trim():""):reason.trim())},existing?.adjustment_code);
 }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 async function cancel(){if(reason.trim().length<3){setError("กรุณาระบุเหตุผลยกเลิกอย่างน้อย 3 ตัวอักษร");return;}setBusy(true);try{await onSave({},existing?.adjustment_code,reason.trim());}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 return <form className={styles.editor} onSubmit={save}><header className={styles.header}>{day.employee_code} – {name}</header><div className={styles.body}>
 <div className={styles.field}>วันที่<div className={styles.fixedDate}>{localDate(day.work_date)}</div></div>
 <div className={styles.field}>แผนตารางงาน<div className={styles.fixedDate}>{day.employee_group_name??day.employee_group_code} · {day.shift_name??"วันหยุด"}</div></div>
 <div className={styles.planInfo}><div className={styles.planHeading}>ช่วงเวลาตามแผนตารางงานหลัก</div><div>เต็มวัน / ตามปฏิทิน <span>{day.base_work_periods.map(clock).join(" / ")||"วันหยุด"}</span></div><div>ครึ่งแรก <span>{day.half_options?.HALF_FIRST?clock(day.half_options.HALF_FIRST):"—"}</span></div><div>ครึ่งหลัง <span>{day.half_options?.HALF_SECOND?clock(day.half_options.HALF_SECOND):"—"}</span></div></div>
 <div className={styles.summary}>ช่วงเวลาทำงานปัจจุบัน: {day.work_periods.map(clock).join(" / ")||"ไม่มี"}{day.non_working_periods.length>0&&<div className={styles.removed}>ช่วงที่ไม่ได้ทำงาน: {day.non_working_periods.map(clock).join(" / ")}</div>}</div>
 <label className={styles.field}>ประเภทการปรับ<select aria-label="ประเภทการปรับ" value={kind} onChange={e=>{setKind(e.target.value);setDirection(!day.work_periods.length&&["DAY_SWAP","TIME_SWAP"].includes(e.target.value)?"IN":"OUT");setPeriod("CUSTOM");setA("");setB("");setC("");setD("");}}>{kinds.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 {!existing&&["DAY_SWAP","TIME_SWAP"].includes(kind)&&<label className={styles.field}>ทิศทางการสลับ<select value={direction} onChange={e=>{setDirection(e.target.value);setPeriod("CUSTOM");setA("");setB("");setC("");setD("");}}><option value="OUT">สลับวันทำงานเป็นวันหยุด</option><option value="IN">สลับวันหยุดเป็นวันทำงาน</option></select></label>}
 {swap&&<label className={styles.field}>เลือกวันที่สลับ<input type="date" required value={target} onChange={e=>selectTarget(e.target.value)}/></label>}
 {incoming&&<p className={styles.notice}>{otherLoading?"กำลังโหลดตารางต้นทาง...":otherDay?"ช่วงเวลาทำงานต้นทาง: "+(otherDay.work_periods.map(clock).join(" / ")||"ไม่มี"):"เลือกวันทำงานต้นทางในแผนเดียวกัน"}</p>}
 {!existing&&["LEAVE","DAY_SWAP","TIME_SWAP","TIME_CHANGE"].includes(kind)&&<fieldset className={styles.periods}><legend>{kind==="LEAVE"?"เลือกช่วงเวลาทำงาน":"เลือกช่วงเวลาที่ต้องการปรับ"}</legend>{sourceOptions.map(([v,l])=><label key={v}><input type="radio" name="period" checked={period===v} disabled={!presetAvailable(v)} onChange={()=>choose(v)}/>{l}{preset(v)&&<small>({clock(preset(v)!)})</small>}</label>)}<label><input type="radio" name="period" checked={period==="CUSTOM"} onChange={()=>choose("CUSTOM")}/>ระบุช่วงเวลาเอง</label></fieldset>}
 {noSource&&<p className={styles.warning}>ไม่มีช่วงเวลาทำงานที่สามารถปรับได้ กรุณาเลือกประเภทการปรับหรือวันที่ต้นทางที่เหมาะสม</p>}
 {kind!=="OT_ADD"&&<div className={styles.times}><label className={styles.field}>{kind==="LEAVE"?"เริ่มช่วงที่ไม่ได้ทำงาน":"เริ่มต้นทาง"}<input aria-label="เริ่มต้นทาง" type="datetime-local" required={sourceRequired} value={a} onChange={e=>{setA(e.target.value);setPeriod("CUSTOM");}}/></label><label className={styles.field}>{kind==="LEAVE"?"สิ้นสุดช่วงที่ไม่ได้ทำงาน":"สิ้นสุดต้นทาง"}<input aria-label="สิ้นสุดต้นทาง" type="datetime-local" required={sourceRequired} value={b} onChange={e=>{setB(e.target.value);setPeriod("CUSTOM");}}/></label></div>}
 {isOT&&destination&&<label className={styles.field}>ประเภท OT<select aria-label="ประเภท OT" value={ot} onChange={e=>setOt(e.target.value)}><option value="FIXED">กำหนดเวลา</option><option value="FLEXIBLE">ตามเวลาจริง</option></select></label>}
 {destination&&(!isOT||ot==="FIXED")&&<div className={styles.times}><label className={styles.field}>เริ่มปลายทาง<input aria-label="เริ่มปลายทาง" type="datetime-local" required value={c} onChange={e=>setC(e.target.value)}/></label><label className={styles.field}>สิ้นสุดปลายทาง<input aria-label="สิ้นสุดปลายทาง" type="datetime-local" required value={d} onChange={e=>setD(e.target.value)}/></label></div>}
 {kind==="LEAVE"&&!existing&&<label className={styles.field}>ระบุเหตุผล<select value={reasonType} onChange={e=>setReasonType(e.target.value)}>{["ลากิจ","ลาพักร้อน","ลาป่วย","อื่น ๆ"].map(v=><option key={v}>{v}</option>)}</select></label>}
 <label className={styles.field}>{kind==="LEAVE"&&!existing?"ข้อมูลเพิ่มเติม":"เหตุผล"}<textarea aria-label="เหตุผล" required={!!existing||kind!=="LEAVE"||reasonType==="อื่น ๆ"} maxLength={2000} rows={2} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 {error&&<p role="alert" className={styles.warning}>{error}</p>}
 </div><footer className={styles.footer}><div className={styles.actions}><button type="button" disabled={busy} onClick={onClose}>ปิด</button>{existing&&<button type="button" disabled={busy} onClick={()=>void cancel()}>ยกเลิกรายการ</button>}<button type="submit" disabled={busy||noSource||otherLoading} className={styles.primary}>บันทึก</button></div></footer></form>;
}
