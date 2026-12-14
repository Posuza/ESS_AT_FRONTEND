import {useId,useState} from "react";
import DatePicker from "@/components/DatePicker/DatePicker";
import styles from "./TeamShiftEditor.module.css";

type Range = {start:string;end:string};
type Period = "FULL"|"FIRST"|"SECOND"|"CUSTOM";
type Mode = "WORK"|"SWAP_TO_OFF"|"SWAP_TO_WORK";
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
type ExistingShift={id:string;planLabel?:string;workingPeriod?:string;nonWorkingPeriod?:string;reason?:string;swapDate?:string;remark?:string};
type Props={existingShift?:ExistingShift;employeeCode:string;employeeName:string;onCancel:()=>void;initialDate?:string;plansOverride?:Plan[];locations?:string[];outsideAllowed?:boolean};
export default function TeamShiftEditor({employeeCode,employeeName,onCancel,initialDate,plansOverride,locations,outsideAllowed,existingShift}:Props){
 const id=useId(),availablePlans=plansOverride??plans;
 const date=initialDate??today();
 const [planId,setPlanId]=useState(availablePlans[0]?.id??""),[shiftIndex,setShiftIndex]=useState(0);
 const [mode,setMode]=useState<Mode>("WORK"),[period,setPeriod]=useState<Period>("FULL"),[swapDate,setSwapDate]=useState(""),[reason,setReason]=useState("ลากิจ"),[note,setNote]=useState("");
 const [custom,setCustom]=useState<Range>({start:"08:00",end:"09:00"});
 const plan=availablePlans.find(x=>x.id===planId),base=plan?.shifts[shiftIndex];
 // Reference mockup explicitly defines 11:30 as the half-day boundary for 08:00–17:00.
 // Other shifts require a configured boundary before half-day calculation is enabled.
 const split=base?.start==="08:00"&&base?.end==="17:00"?"11:30":null;
 const chosen=base?selectedRange(period,base,split??base.start,custom):null;
 const valid=!!base&&!!chosen&&minutes(base.end)>minutes(base.start)&&minutes(chosen.start)>=minutes(base.start)&&minutes(chosen.end)<=minutes(base.end)&&minutes(chosen.end)>minutes(chosen.start)&&(period!=="FIRST"&&period!=="SECOND"||!!split);
 const work:Range[]=valid&&base&&chosen?(mode==="SWAP_TO_OFF"||mode==="WORK"&&period==="CUSTOM"?subtract(base,chosen):[chosen]):[];
 const swap=mode!=="WORK";
 const leave=mode==="WORK"&&period!=="FULL";
 const nonWorking=valid&&base&&chosen&&leave?(period==="CUSTOM"?[chosen]:subtract(base,chosen)):[];
 const changePlan=(value:string)=>{setPlanId(value);setShiftIndex(0);setPeriod("FULL");};
 return <section className={styles.editor} aria-label="กำหนดกะงานพนักงาน">
  <header className={styles.header}>{employeeCode} – {employeeName}</header>
  <div className={styles.body}>
   {existingShift&&<div className={styles.summary}>แก้ไขกะงาน · {existingShift.id}<br/>{existingShift.planLabel}<br/>ช่วงเวลาทำงานปัจจุบัน: {existingShift.workingPeriod||"—"}{existingShift.nonWorkingPeriod&&<><br/>ช่วงที่ไม่ได้ทำงาน: {existingShift.nonWorkingPeriod}</>}{existingShift.swapDate&&<><br/>วันที่สลับ: {existingShift.swapDate}</>}<br/>ยังไม่รองรับการบันทึกการแก้ไข</div>}
   <div className={styles.singleDate}>
   <div className={styles.field}><span>วันที่</span><div className={styles.fixedDate}><time dateTime={date}>{new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"))}</time></div></div>
   </div>
   <label className={styles.field} htmlFor={id+"plan"}>แผนตารางงาน<select id={id+"plan"} value={planId} onChange={e=>changePlan(e.target.value)}>{availablePlans.map(x=><option key={x.id} value={x.id}>{x.label}</option>)}</select></label>
   {plan&&plan.shifts.length>1&&<label className={styles.field}>ผลัดงาน<select value={shiftIndex} onChange={e=>{setShiftIndex(Number(e.target.value));setPeriod("FULL");}}>{plan.shifts.map((x,i)=><option key={i} value={i}>{label(x)}</option>)}</select></label>}
   {!base&&<p className={styles.warning}>ยังไม่มีข้อมูลช่วงเวลาของแผนนี้</p>}
   <label className={styles.field}>เลือกช่วงเวลาทำงาน<select value={swap?mode:period} onChange={e=>{const value=e.target.value;if(value==="SWAP_TO_OFF"||value==="SWAP_TO_WORK"){setMode(value);setPeriod("FULL");}else{setMode("WORK");setPeriod(value as Period);}setSwapDate("");}}>{periods.map(([value,name])=><option key={value} value={value} disabled={(value==="FIRST"||value==="SECOND")&&!split}>{name}</option>)}<option value="SWAP_TO_OFF">สับเปลี่ยนวันทำงานเป็นวันหยุด</option><option value="SWAP_TO_WORK">สับเปลี่ยนวันหยุดเป็นวันทำงาน</option></select></label>
   {swap&&<label className={styles.field}>เลือกช่วงเวลาทำงานที่สับเปลี่ยน<select value={period} onChange={e=>setPeriod(e.target.value as Period)}>{periods.map(([value,name])=><option key={value} value={value} disabled={(value==="FIRST"||value==="SECOND")&&!split}>{value==="CUSTOM"?"ระบุช่วงเวลา(ชั่วโมง)":name}</option>)}</select></label>}
   {period==="CUSTOM"&&<div className={styles.times}><label className={styles.field}>{mode==="WORK"?"เริ่มช่วงเวลาที่ไม่ทำงาน":"เริ่มช่วงเวลาที่สับเปลี่ยน"}<input type="time" value={custom.start} onChange={e=>setCustom(x=>({...x,start:e.target.value}))}/></label><label className={styles.field}>สิ้นสุดช่วงเวลา<input type="time" value={custom.end} onChange={e=>setCustom(x=>({...x,end:e.target.value}))}/></label></div>}
   {swap&&<DatePicker label="เลือกวันที่สลับ" value={swapDate} onChange={setSwapDate} minDate={today()} />}
   {swap&&!swapDate&&<p className={styles.warning}>กรุณาเลือกวันที่สลับ</p>}
   {swap&&swapDate===date&&<p className={styles.warning}>กรุณาเลือกวันที่สลับที่ต่างจากวันที่กำหนด</p>}
   {!swap&&<div className={styles.summary}>ชั่วโมงการทำงาน: {valid?(work.map(label).join(" / ")||"ไม่มี"):"—"}</div>}
   {nonWorking.length>0&&<div className={styles.warning}>ระบุช่วงเวลาที่ไม่ทำงาน: {nonWorking.map(label).join(" / ")}</div>}
   {leave&&<label className={styles.field}>ระบุเหตุผล<select value={reason} onChange={e=>setReason(e.target.value)}>{["ลากิจ","ลาพักร้อน","ลาป่วย","อื่น ๆ"].map(x=><option key={x}>{x}</option>)}</select></label>}
   {(swap||leave)&&<label className={styles.field}>{leave?"ข้อมูลเพิ่มเติม":"หมายเหตุ"}<textarea value={note} onChange={e=>setNote(e.target.value)} rows={2}/></label>}
   {base&&!valid&&<p className={styles.warning}>กรุณาระบุช่วงเวลาให้อยู่ภายในกะงาน</p>}
   {valid&&chosen&&swap&&<div className={styles.summary}>{mode==="SWAP_TO_OFF"?"สับเปลี่ยนวันทำงาน ("+label(chosen)+") เป็นวันหยุด":"สับเปลี่ยนวันหยุดเป็นวันทำงาน ("+label(chosen)+")"}</div>}
   {swap&&<div className={styles.summary}>ชั่วโมงการทำงาน: {valid?(work.map(label).join(" / ")||"ไม่มี"):"—"}</div>}
   <div className={styles.locations}><strong>สถานที่อนุญาตให้ลงเวลาเข้า-ออก งาน</strong>{locations?<ul>{locations.length?locations.map(x=><li key={x}>{x}</li>):<li>ไม่มีพื้นที่</li>}</ul>:<ul><li>ยังไม่ได้เชื่อมต่อข้อมูลสถานที่</li></ul>}<strong className={styles.outside}>อนุญาตให้ลงเวลาเข้า-ออก ชั่วคราว (กำหนดระยะเวลา)</strong><ul><li>{outsideAllowed===undefined?"ยังไม่ได้เชื่อมต่อข้อมูลสิทธิ์":outsideAllowed?"อนุญาต":"ไม่อนุญาต"}</li></ul></div>
   <p className={styles.notice}>ทดลองส่วนติดต่อผู้ใช้เท่านั้น ยังไม่มีการบันทึกข้อมูล</p>
   </div>
  <footer className={styles.footer}><div className={styles.actions}><button type="button" onClick={onCancel}>ยกเลิก</button><button type="button" className={styles.primary} disabled>บันทึก</button></div></footer>
 </section>;
}
