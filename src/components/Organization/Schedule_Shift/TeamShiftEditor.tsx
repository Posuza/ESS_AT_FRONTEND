import {useState,type FormEvent} from "react";
import {groupScheduling,type Mode,type ResolvedSchedule,type AdjustmentDetail,type CatalogRow,type Interval} from "@/services/groupScheduling.service";
import styles from "./TeamShiftEditor.module.css";
const inputStamp=(s:unknown)=>String(s??"").replace(" ","T").slice(0,16);
const stamp=(s:string)=>s.length===16?s+":00":s;
const clock=(p:Interval)=>p.start_at.slice(11,16)+" – "+p.end_at.slice(11,16);
const kinds=[["LEAVE","ลา / ลดช่วงเวลาทำงาน"],["DAY_SWAP","สลับวันเต็มวัน"],["TIME_SWAP","สลับช่วงเวลา"],["TIME_CHANGE","เปลี่ยนเวลาทำงาน"],["OT_ADD","เพิ่ม OT"],["OT_CHANGE","เปลี่ยน OT"],["OT_CANCEL","ยกเลิก OT"],["OFF_DAY_SWAP","เปลี่ยนวันหยุดที่สลับไว้"]];
export default function TeamShiftEditor({mode,day,name,existing,onClose,onSave}:{mode:Mode;day:ResolvedSchedule;name:string;existing?:AdjustmentDetail;onClose:()=>void;onSave:(p:CatalogRow,code?:string,cancelReason?:string)=>Promise<void>}){
 const base=day.work_periods[0], [kind,setKind]=useState(String(existing?.adjustment_type??"LEAVE")),[period,setPeriod]=useState("CUSTOM"),[a,setA]=useState(inputStamp(existing?.from_start_at??base?.start_at)),[b,setB]=useState(inputStamp(existing?.from_end_at??base?.end_at)),[target,setTarget]=useState(String(existing?.to_date??day.work_date)),[c,setC]=useState(inputStamp(existing?.to_start_at)),[d,setD]=useState(inputStamp(existing?.to_end_at)),[ot,setOt]=useState(String(existing?.ot_mode??"FIXED")),[reason,setReason]=useState(existing?.reason??""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const sourceDate=existing?.from_date??day.work_date,sourceCode=String(existing?.from_calendar_item_code??day.calendar_item_code);
 const isOT=kind.startsWith("OT_"),swap=["DAY_SWAP","TIME_SWAP","OFF_DAY_SWAP"].includes(kind),destination=swap||kind==="TIME_CHANGE"||["OT_ADD","OT_CHANGE"].includes(kind);
 const sourceRequired=kind!=="OT_ADD"&&!(isOT&&day.ot_type==="FLEXIBLE"&&!a&&!b);
 function choose(v:string){setPeriod(v);if(v==="FULL"&&base){setA(inputStamp(base.start_at));setB(inputStamp(base.end_at));}else if(v==="FIRST"||v==="SECOND"){const opposite=day.half_options?.[v==="FIRST"?"HALF_SECOND":"HALF_FIRST"];if(opposite){setA(inputStamp(opposite.start_at));setB(inputStamp(opposite.end_at));}}}
 async function save(e:FormEvent){e.preventDefault();setBusy(true);setError("");try{
  let dest=destination?sourceCode:null;
  if(swap){const selected=await groupScheduling.resolve(mode,day.employee_code,target);if(!selected||selected.assignment_code!==day.assignment_code)throw Error("วันที่ปลายทางต้องอยู่ในแผนตารางงานเดียวกัน");dest=selected.calendar_item_code;}
  const fixed=destination&&isOT&&ot==="FIXED",hasTo=destination&&(!isOT||fixed);
  const minutes=fixed?(Date.parse(stamp(d)+"Z")-Date.parse(stamp(c)+"Z"))/60000:null;
  if(fixed&&(!minutes||!Number.isInteger(minutes)||minutes<=0))throw Error("ช่วงเวลา OT ไม่ถูกต้อง");
  await onSave({assignment_code:day.assignment_code,adjustment_type:kind,from_calendar_item_code:sourceCode,from_start_at:kind==="OT_ADD"||!a?null:stamp(a),from_end_at:kind==="OT_ADD"||!b?null:stamp(b),to_calendar_item_code:dest,to_start_at:hasTo?stamp(c):null,to_end_at:hasTo?stamp(d):null,ot_mode:isOT&&destination?ot:null,ot_duration:minutes,reason:reason.trim()},existing?.adjustment_code);
 }catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 async function cancel(){if(reason.trim().length<3){setError("กรุณาระบุเหตุผลยกเลิกอย่างน้อย 3 ตัวอักษร");return;}setBusy(true);try{await onSave({},existing?.adjustment_code,reason.trim());}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}}
 return <form className={styles.editor} onSubmit={save}><header className={styles.header}>{day.employee_code} – {name}</header><div className={styles.body}>
 <div className={styles.field}>วันที่<div className={styles.fixedDate}>{sourceDate}</div></div>
 <div className={styles.field}>แผนตารางงาน<div className={styles.fixedDate}>{day.employee_group_name??day.employee_group_code} · {day.shift_name??"วันหยุด"}</div></div>
 <div className={styles.summary}>ช่วงเวลาทำงาน: {day.work_periods.map(clock).join(" / ")||"ไม่มี"}</div>
 <label className={styles.field}>ประเภทการปรับ<select aria-label="ประเภทการปรับ" value={kind} onChange={e=>{setKind(e.target.value);setPeriod("CUSTOM");setA("");setB("");setC("");setD("");}}>{kinds.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select></label>
 {kind==="LEAVE"&&!existing&&<label className={styles.field}>เลือกช่วงเวลาทำงาน<select value={period} onChange={e=>choose(e.target.value)}><option value="CUSTOM">ระบุช่วงเวลาที่ไม่ทำงาน</option><option value="FULL" disabled={day.work_periods.length!==1}>ลาทั้งวัน</option><option value="FIRST" disabled={!day.half_options?.HALF_SECOND}>ทำงานครึ่งแรก</option><option value="SECOND" disabled={!day.half_options?.HALF_FIRST}>ทำงานครึ่งหลัง</option></select></label>}
 {kind!=="OT_ADD"&&<div className={styles.times}><label className={styles.field}>เริ่มต้นทาง<input aria-label="เริ่มต้นทาง" type="datetime-local" required={sourceRequired} value={a} onChange={e=>setA(e.target.value)}/></label><label className={styles.field}>สิ้นสุดต้นทาง<input aria-label="สิ้นสุดต้นทาง" type="datetime-local" required={sourceRequired} value={b} onChange={e=>setB(e.target.value)}/></label></div>}
 {swap&&<label className={styles.field}>เลือกวันที่สลับ<input type="date" required value={target} onChange={e=>setTarget(e.target.value)}/></label>}
 {isOT&&destination&&<label className={styles.field}>ประเภท OT<select aria-label="ประเภท OT" value={ot} onChange={e=>setOt(e.target.value)}><option value="FIXED">กำหนดเวลา</option><option value="FLEXIBLE">ตามเวลาจริง</option></select></label>}
 {destination&&(!isOT||ot==="FIXED")&&<div className={styles.times}><label className={styles.field}>เริ่มปลายทาง<input aria-label="เริ่มปลายทาง" type="datetime-local" required value={c} onChange={e=>setC(e.target.value)}/></label><label className={styles.field}>สิ้นสุดปลายทาง<input aria-label="สิ้นสุดปลายทาง" type="datetime-local" required value={d} onChange={e=>setD(e.target.value)}/></label></div>}
 <label className={styles.field}>เหตุผล<textarea aria-label="เหตุผล" required maxLength={2000} rows={2} value={reason} onChange={e=>setReason(e.target.value)}/></label>
 {error&&<p role="alert" className={styles.warning}>{error}</p>}
 </div><footer className={styles.footer}><div className={styles.actions}><button type="button" disabled={busy} onClick={onClose}>ปิด</button>{existing&&<button type="button" disabled={busy} onClick={()=>void cancel()}>ยกเลิกรายการ</button>}<button type="submit" disabled={busy} className={styles.primary}>บันทึก</button></div></footer></form>;
}
