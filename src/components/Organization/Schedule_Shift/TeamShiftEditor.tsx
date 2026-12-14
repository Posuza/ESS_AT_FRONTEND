import {useId,useState} from "react";
import type { SelectedShift } from "./TeamMonthlySchedule";
import DatePicker from "@/components/DatePicker/DatePicker";
import styles from "./TeamShiftEditor.module.css";

type Range = {start:string;end:string};
type Period = "FULL"|"FIRST"|"SECOND"|"CUSTOM";
type Mode = "WORK"|"SWAP_TO_OFF"|"SWAP_TO_WORK"|"OFF";
type Plan = {id:string;label:string;shifts:Range[]};
const plans:Plan[] = [
 {id:"executive",label:"ผู้บริหารระดับสูง (08:00–17:00)",shifts:[{start:"08:00",end:"17:00"}]},
 {id:"office",label:"พนักงานสำนักงานใหญ่ (08:00–17:00)",shifts:[{start:"08:00",end:"17:00"}]},
 {id:"coordination",label:"พนักงานศูนย์ประสานงาน (08:00–17:00)",shifts:[{start:"08:00",end:"17:00"}]},
 {id:"reception",label:"ประชาสัมพันธ์สำนักงานใหญ่ (3 ผลัด)",shifts:[]},
 {id:"training",label:"สถาบันฝึกอบรม (4 ผลัด)",shifts:[]},
 {id:"operations",label:"ปฏิบัติการ (2 ผลัด)",shifts:[]},
 {id:"ioc",label:"IOC (3 ผลัด)",shifts:[]}
];
const minutes=(v:string)=>{const [h,m]=v.split(":").map(Number);return h*60+m;};
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const periods:[Period,string][]=[["FULL","เต็มวัน"],["FIRST","ครึ่งแรก"],["SECOND","ครึ่งหลัง"],["CUSTOM","ระบุช่วงเวลา(กรณีมีลารายชั่วโมง)"]];
const label=(r:Range)=>r.start+" – "+r.end;
function selectedRange(period:Period,base:Range,split:string,custom:Range):Range{
 return period==="FIRST"?{start:base.start,end:split}:period==="SECOND"?{start:split,end:base.end}:period==="CUSTOM"?custom:base;
}
function subtract(base:Range,excluded:Range):Range[]{
 const result:Range[]=[];
 if(minutes(base.start)<minutes(excluded.start))result.push({start:base.start,end:excluded.start});
 if(minutes(excluded.end)<minutes(base.end))result.push({start:excluded.end,end:base.end});
 return result;
}
type ExistingShift=SelectedShift;
const parseRange=(value?:string):Range|null=>{const m=value?.trim().match(/^(\d{2}:\d{2})\s*[–—-]\s*(\d{2}:\d{2})$/);return m?{start:m[1],end:m[2]}:null;};
const equalRange=(a:Range|null,b:Range)=>!!a&&a.start===b.start&&a.end===b.end;
function initialValues(shift:ExistingShift|undefined,base:Range|undefined){
 const mode:Mode=shift?.swapRole==="SOURCE"?"SWAP_TO_OFF":shift?.swapRole==="TARGET"?"SWAP_TO_WORK":shift?.shiftType==="OFF"||shift?.shiftType==="HOLIDAY"?"OFF":"WORK";
 const actual=parseRange(shift?.workingPeriod),excluded=parseRange(shift?.nonWorkingPeriod);
 const affected=mode==="SWAP_TO_OFF"?excluded:mode==="SWAP_TO_WORK"?actual:excluded;
 let period:Period="FULL",custom:Range={start:"08:00",end:"09:00"},unresolved=false;
 if(shift&&mode!=="OFF"){
  if(!base)unresolved=true;
  else {
   const split=base.start==="08:00"&&base.end==="17:00"?"11:30":null;
   const first=split?{start:base.start,end:split}:null,second=split?{start:split,end:base.end}:null;
   const selected=mode==="WORK"?actual:affected;
   if(equalRange(selected,base))period="FULL";
   else if(first&&equalRange(selected,first))period="FIRST";
   else if(second&&equalRange(selected,second))period="SECOND";
   else if(affected){period="CUSTOM";custom=affected;}
   else unresolved=true;
   if(mode==="WORK"&&period==="CUSTOM"&&(!actual||subtract(base,custom).length!==1||!equalRange(actual,subtract(base,custom)[0])))unresolved=true;
   if(mode!=="WORK"&&!shift.swapDate)unresolved=true;
  }
 }
 return {mode,period,custom,unresolved};
}
type Props={existingShift?:ExistingShift;employeeCode:string;employeeName:string;onCancel:()=>void;initialDate?:string;plansOverride?:Plan[];locations?:string[];outsideAllowed?:boolean};
export default function TeamShiftEditor({employeeCode,employeeName,onCancel,initialDate,plansOverride,locations,outsideAllowed,existingShift}:Props){
 const id=useId(),catalog=plansOverride??plans;
 const storedName=existingShift?.planLabel;
 const matched=catalog.find(x=>x.label===storedName);
 const storedPlan:Plan|undefined=storedName&&!matched?{id:"stored",label:storedName,shifts:[]}:undefined;
 const availablePlans=storedPlan?[storedPlan,...catalog]:catalog;
 const initialPlan=matched??storedPlan??(!existingShift?availablePlans[0]:undefined);
 const initialIndex=initialPlan?.shifts.findIndex(x=>equalRange(parseRange(existingShift?.originalPeriod),x)||equalRange(parseRange(existingShift?.workingPeriod),x))??-1;
 const initial=initialValues(existingShift,initialPlan?.shifts[Math.max(0,initialIndex)]);
 const [unresolved,setUnresolved]=useState(initial.unresolved);
 const date=initialDate??today();
 const [planId,setPlanId]=useState(initialPlan?.id??""),[shiftIndex,setShiftIndex]=useState(Math.max(0,initialIndex));
 const [mode,setMode]=useState<Mode>(initial.mode),[period,setPeriod]=useState<Period>(initial.period),[swapDate,setSwapDate]=useState(existingShift?.swapDate??""),[reason,setReason]=useState(existingShift?existingShift.reason??"":"ลากิจ"),[note,setNote]=useState(existingShift?.remark??"");
 const [custom,setCustom]=useState<Range>(initial.custom);
 const plan=availablePlans.find(x=>x.id===planId),base=plan?.shifts[shiftIndex];
 // Reference mockup explicitly defines 11:30 as the half-day boundary for 08:00–17:00.
 // Other shifts require a configured boundary before half-day calculation is enabled.
 const split=base?.start==="08:00"&&base?.end==="17:00"?"11:30":null;
 const chosen=base?selectedRange(period,base,split??base.start,custom):null;
 const valid=!unresolved&&!!base&&!!chosen&&minutes(base.end)>minutes(base.start)&&minutes(chosen.start)>=minutes(base.start)&&minutes(chosen.end)<=minutes(base.end)&&minutes(chosen.end)>minutes(chosen.start)&&(period!=="FIRST"&&period!=="SECOND"||!!split);
 const work:Range[]=valid&&base&&chosen?(mode==="SWAP_TO_OFF"||mode==="WORK"&&period==="CUSTOM"?subtract(base,chosen):[chosen]):[];
 const swap=mode==="SWAP_TO_OFF"||mode==="SWAP_TO_WORK";
 const leave=mode==="WORK"&&period!=="FULL";
 const nonWorking=valid&&base&&chosen&&leave?(period==="CUSTOM"?[chosen]:subtract(base,chosen)):[];
 const changePlan=(value:string)=>{setPlanId(value);setShiftIndex(0);setPeriod("FULL");setUnresolved(false);};
 return <section className={styles.editor} aria-label="กำหนดกะงานพนักงาน">
  <header className={styles.header}>{employeeCode} – {employeeName}</header>
  <div className={styles.body}>
   <div className={styles.singleDate}>
   <div className={styles.field}><span>วันที่</span><div className={styles.fixedDate}><time dateTime={date}>{new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"))}</time></div></div>
   </div>
   <label className={styles.field} htmlFor={id+"plan"}>แผนตารางงาน<select id={id+"plan"} value={planId} onChange={e=>changePlan(e.target.value)}>{!planId&&<option value="">ไม่ระบุแผนตารางงาน</option>}{availablePlans.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
   {plan&&plan.shifts.length>1&&<label className={styles.field}>ผลัดงาน<select value={shiftIndex} onChange={e=>{setShiftIndex(Number(e.target.value));setPeriod("FULL");}}>{plan.shifts.map((x,i)=><option key={i} value={i}>{label(x)}</option>)}</select></label>}
   {!base&&<p className={styles.warning}>ยังไม่มีข้อมูลช่วงเวลาของแผนนี้</p>}
   <label className={styles.field}>เลือกช่วงเวลาทำงาน<select value={mode==="OFF"?"OFF":swap?mode:unresolved?"":period} onChange={e=>{const value=e.target.value;setUnresolved(false);if(value==="OFF"){setMode("OFF");setPeriod("FULL");return;}if(value==="SWAP_TO_OFF"||value==="SWAP_TO_WORK"){setMode(value);setPeriod("FULL");}else{setMode("WORK");setPeriod(value as Period);}setSwapDate("");}}>{unresolved&&<option value="">ไม่สามารถระบุช่วงเวลาเดิมได้</option>}{(mode==="OFF"||existingShift?.shiftType==="OFF"||existingShift?.shiftType==="HOLIDAY")&&<option value="OFF">{existingShift?.shiftType==="HOLIDAY"?"วันหยุดนักขัตฤกษ์":"วันหยุด"}</option>}{periods.map(([value,name])=><option key={value} value={value} disabled={(value==="FIRST"||value==="SECOND")&&!split}>{name}</option>)}<option value="SWAP_TO_OFF">สับเปลี่ยนวันทำงานเป็นวันหยุด</option><option value="SWAP_TO_WORK">สับเปลี่ยนวันหยุดเป็นวันทำงาน</option></select></label>
   {swap&&<label className={styles.field}>เลือกช่วงเวลาทำงานที่สับเปลี่ยน<select value={unresolved?"":period} onChange={e=>{setPeriod(e.target.value as Period);setUnresolved(false);}}>{unresolved&&<option value="">ไม่สามารถระบุช่วงเวลาเดิมได้</option>}{periods.map(([value,name])=><option key={value} value={value} disabled={(value==="FIRST"||value==="SECOND")&&!split}>{value==="CUSTOM"?"ระบุช่วงเวลา(ชั่วโมง)":name}</option>)}</select></label>}
   {!swap&&<div className={styles.summary}>ช่วงเวลาทำงาน: {mode==="OFF"?"ไม่มี":valid?(work.map(label).join(" / ")||"ไม่มี"):"—"}</div>}
   {mode!=="OFF"&&period==="CUSTOM"&&<div className={styles.times}><label className={styles.field}>{mode==="WORK"?"เริ่มช่วงเวลาที่ไม่ทำงาน":"เริ่มช่วงเวลาที่สับเปลี่ยน"}<input type="time" value={custom.start} onChange={e=>setCustom(x=>({...x,start:e.target.value}))}/></label><label className={styles.field}>สิ้นสุดช่วงเวลา<input type="time" value={custom.end} onChange={e=>setCustom(x=>({...x,end:e.target.value}))}/></label></div>}
   {swap&&<DatePicker label="เลือกวันที่สลับ" value={swapDate} onChange={setSwapDate} minDate={today()} />}
   {swap&&!swapDate&&<p className={styles.warning}>กรุณาเลือกวันที่สลับ</p>}
   {swap&&swapDate===date&&<p className={styles.warning}>กรุณาเลือกวันที่สลับที่ต่างจากวันที่กำหนด</p>}
   {nonWorking.length>0&&<div className={styles.warning}>ช่วงเวลาที่ไม่ได้ทำงาน: {nonWorking.map(label).join(" / ")}</div>}
   {leave&&<label className={styles.field}>ระบุเหตุผล<select value={reason} onChange={e=>setReason(e.target.value)}>{!reason&&<option value="">ไม่ระบุเหตุผล</option>}{Array.from(new Set([...(reason&&!["ลากิจ","ลาพักร้อน","ลาป่วย","อื่น ๆ"].includes(reason)?[reason]:[]),"ลากิจ","ลาพักร้อน","ลาป่วย","อื่น ๆ"])).map(x=><option key={x}>{x}</option>)}</select></label>}
   {(swap||leave)&&<label className={styles.field}>{leave?"ข้อมูลเพิ่มเติม":"หมายเหตุ"}<textarea value={note} onChange={e=>setNote(e.target.value)} rows={2}/></label>}
   {unresolved&&<p className={styles.warning}>ไม่สามารถจับคู่ข้อมูลเดิมกับตัวเลือกได้ กรุณาตรวจสอบช่วงเวลาเดิม: {existingShift?.workingPeriod||"—"}{existingShift?.nonWorkingPeriod?" / "+existingShift.nonWorkingPeriod:""}</p>}
   {mode!=="OFF"&&base&&!valid&&!unresolved&&<p className={styles.warning}>กรุณาระบุช่วงเวลาให้อยู่ภายในกะงาน</p>}
   {valid&&chosen&&swap&&<div className={styles.summary}>{mode==="SWAP_TO_OFF"?"สับเปลี่ยนวันทำงาน ("+label(chosen)+") เป็นวันหยุด":"สับเปลี่ยนวันหยุดเป็นวันทำงาน ("+label(chosen)+")"}</div>}
   {swap&&<div className={styles.summary}>ช่วงเวลาทำงาน: {valid?(work.map(label).join(" / ")||"ไม่มี"):"—"}</div>}
   <div className={styles.locations}><strong>สถานที่อนุญาตให้ลงเวลาเข้า-ออก งาน</strong>{locations?<ul>{locations.length?locations.map(x=><li key={x}>{x}</li>):<li>ไม่มีพื้นที่</li>}</ul>:<ul><li>ยังไม่ได้เชื่อมต่อข้อมูลสถานที่</li></ul>}<strong className={styles.outside}>อนุญาตให้ลงเวลาเข้า-ออก ชั่วคราว (กำหนดระยะเวลา)</strong><ul><li>{outsideAllowed===undefined?"ยังไม่ได้เชื่อมต่อข้อมูลสิทธิ์":outsideAllowed?"อนุญาต":"ไม่อนุญาต"}</li></ul></div>
   <p className={styles.notice}>ทดลองส่วนติดต่อผู้ใช้เท่านั้น ยังไม่มีการบันทึกข้อมูล</p>
   </div>
  <footer className={styles.footer}><div className={styles.actions}><button type="button" onClick={onCancel}>ยกเลิก</button><button type="button" className={styles.primary} disabled>บันทึก</button></div></footer>
 </section>;
}
