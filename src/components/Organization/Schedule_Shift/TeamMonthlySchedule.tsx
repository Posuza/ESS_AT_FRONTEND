import { useEffect, useState } from "react";
import api from "@/lib/api";
import { ChevronLeft, ChevronRight, Plus, Pencil, Trash2, Eye } from "lucide-react";
import styles from "./TeamMonthlySchedule.module.css";

const monthFormat=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{month:"long",year:"numeric",timeZone:"UTC"});
const dayFormat=new Intl.DateTimeFormat("th-TH",{weekday:"long",timeZone:"UTC"});
const shortDate=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const bangkokToday=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const iso=(d:Date)=>d.toISOString().slice(0,10);
export type TeamScheduleSegment={id:string;planLabel?:string;workingPeriod?:string;nonWorkingPeriod?:string;reason?:string;swapDate?:string;swapGroup?:string;swapRole?:"SOURCE"|"TARGET";originalPeriod?:string;remark?:string;locked?:boolean;startAt?:string;adjusted?:boolean};
export type TeamScheduleDay={date:string;announcement?:string;announcementStatus?:"WORK"|"OFF"|"HOLIDAY";status?:"WORK"|"OFF"|"PARTIAL"|"SWAPPED";segments:TeamScheduleSegment[]};
type Person={employee_code:string;first_name:string;last_name:string};
type ShiftAdjustment={original_period:string;non_working_period?:string|null;leave_reason?:string|null;swap_date?:string|null;swap_role?:"SOURCE"|"TARGET"|null;swap_group?:string|null};
type ShiftRow={adjustment?:ShiftAdjustment;emp_shift_code:string;work_date:string;shift_type:string;shift_name?:string;planned_start_at?:string;planned_end_at?:string;remark?:string;locked:boolean};
type DailyResponse={employee_code:string;employees:Person[];rows:ShiftRow[]};
export type SelectedShift={id:string;planLabel?:string;workingPeriod?:string;nonWorkingPeriod?:string;reason?:string;swapDate?:string;remark?:string};
type Props={title:string;employeeCode:string;employeeName:string;onSelectDate:(date:string,employeeCode:string,employeeName:string,shift?:SelectedShift)=>void};
function periodLabel(row:ShiftRow){
 if(!row.planned_start_at||!row.planned_end_at)return "";
 const start=row.planned_start_at,end=row.planned_end_at;
 return start.slice(11,16)+" – "+end.slice(11,16)+(end.slice(0,10)!==start.slice(0,10)?" ("+end.slice(0,10)+")":"");
}
function fullDayRest(row:ShiftRow):boolean{
 const start=row.planned_start_at,end=row.planned_end_at;
 if(!start||!end)return true;
 if(start.slice(11,16)!=="00:00"||end.slice(11,16)!=="00:00")return false;
 const from=Date.parse(start.slice(0,10)+"T00:00:00Z");
 const to=Date.parse(end.slice(0,10)+"T00:00:00Z");
 return to-from===86400000;
}
function groupRows(rows:ShiftRow[]):TeamScheduleDay[]{
 const grouped=new Map<string,TeamScheduleDay>();
 const recordedTypes=new Map<string,Set<string>>();
 for(const row of rows){
  const date=row.work_date.slice(0,10);
  let day=grouped.get(date);
  if(!day){day={date,segments:[]};grouped.set(date,day);}
  if(row.shift_type==="WORK"&&day.status!=="SWAPPED"&&day.status!=="PARTIAL")day.status="WORK";
  else if(!day.status&&["OFF","HOLIDAY"].includes(row.shift_type))day.status="OFF";
  const types=recordedTypes.get(date)??new Set<string>();
  types.add(row.shift_type);recordedTypes.set(date,types);
  const range=periodLabel(row);
  const adjustment=row.adjustment;
  if(adjustment?.swap_role==="TARGET")day.status="SWAPPED";
  else if(day.status!=="SWAPPED"&&(adjustment?.swap_role==="SOURCE"||adjustment?.non_working_period))day.status="PARTIAL";
  day.segments.push({id:row.emp_shift_code,locked:row.locked,startAt:row.planned_start_at,adjusted:!!adjustment,
   planLabel:row.shift_name??"",
   workingPeriod:row.shift_type==="WORK"?range:row.shift_type==="OFF"?(adjustment?.swap_role==="SOURCE"?"วันหยุดหลังสลับ":(row.shift_name?.includes("วันหยุดประจำสัปดาห์")?"วันหยุดประจำสัปดาห์":"วันหยุด")):row.shift_type==="HOLIDAY"?"วันหยุดนักขัตฤกษ์":"",
   nonWorkingPeriod:adjustment?.non_working_period??(["OFF","HOLIDAY"].includes(row.shift_type)&&!fullDayRest(row)?range:undefined),
   originalPeriod:adjustment?.original_period,reason:adjustment?.leave_reason??undefined,
   swapDate:adjustment?.swap_date??undefined,swapRole:adjustment?.swap_role??undefined,swapGroup:adjustment?.swap_group??undefined,remark:row.remark});
 }
 for(const day of grouped.values()){
  const types=recordedTypes.get(day.date)!;
  const weekday=new Date(day.date+"T00:00:00Z").getUTCDay();
  if(types.has("WORK")){
   if(weekday===0||weekday===6||day.status==="SWAPPED"){day.announcement="วันทำงาน";day.announcementStatus="WORK";}
  }else if(types.has("HOLIDAY")){day.announcement="วันหยุดนักขัตฤกษ์";day.announcementStatus="HOLIDAY";}
  else if(types.has("OFF")){
   day.announcement=day.segments.some(s=>s.workingPeriod==="วันหยุดประจำสัปดาห์")?"วันหยุดประจำสัปดาห์":"วันหยุด";
   day.announcementStatus="OFF";
  }
 }
 return Array.from(grouped.values());
}
function swapLabel(value:string){const d=new Date(value+"T00:00:00Z");return Number.isNaN(d.getTime())?value:shortDate.format(d);}

export default function TeamMonthlySchedule({title,employeeCode,employeeName,onSelectDate}:Props){
 const today=bangkokToday();
 const [month,setMonth]=useState(()=>today.slice(0,7)+"-01");
 const first=new Date(month+"T00:00:00Z");
 const year=first.getUTCFullYear(),m=first.getUTCMonth();
 const dates=Array.from({length:new Date(Date.UTC(year,m+1,0)).getUTCDate()},(_,i)=>new Date(Date.UTC(year,m,i+1)));
 const [target,setTarget]=useState(employeeCode);
 const [people,setPeople]=useState<Person[]>([]);
 const [days,setDays]=useState<TeamScheduleDay[]>([]);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [retry,setRetry]=useState(0);
 const [detail,setDetail]=useState<{date:string;shift:TeamScheduleSegment}|null>(null);
 const [busy,setBusy]=useState(false);
 const [actionError,setActionError]=useState("");
 const now=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date()).replace(" ","T");
 const editable=(date:string,s:TeamScheduleSegment)=>!s.locked&&date>=today&&(date>today||!!s.startAt&&s.startAt.replace(" ","T")>now)&&(!s.swapDate||s.swapDate>today);
 useEffect(()=>{setDetail(null);setActionError("");},[month,target]);

 const deleteShift=async(date:string,s:TeamScheduleSegment)=>{
  if(!editable(date,s)||s.adjusted||s.swapRole)return;
  const reason=window.prompt("ระบุเหตุผลในการลบกะงาน "+date);if(!reason?.trim())return;
  if(!window.confirm("ยืนยันการลบกะงาน "+date+" "+(s.workingPeriod??"")+" ?"))return;
  setBusy(true);setActionError("");
  try{const base="/schedule-planning/team/employee-shifts/"+encodeURIComponent(s.id);const fresh=await api.get<{edit_version?:string;locked:boolean;status:string;planned_start_at?:string}>(base);const current=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date()).replace(" ","T");if(fresh.locked||fresh.status!=="ACTIVE"||!fresh.edit_version||date<bangkokToday()||date===bangkokToday()&&(!fresh.planned_start_at||fresh.planned_start_at.replace(" ","T")<=current))throw Error("ไม่สามารถลบกะงานที่เริ่มแล้วหรือถูกล็อก");await api.post(base+"/delete",{reason:reason.trim(),expected_version:fresh.edit_version});setRetry(v=>v+1);}catch(err){setActionError(err instanceof Error?err.message:"ไม่สามารถลบกะงาน");}finally{setBusy(false);}
 };
 const end=iso(new Date(Date.UTC(year,m+1,0)));
 const person=people.find(p=>p.employee_code===target);
 const targetName=person?[person.first_name,person.last_name].filter(Boolean).join(" "):target===employeeCode?employeeName:target;
 useEffect(()=>{
  const controller=new AbortController();
  setLoading(true);setError("");setDays([]);
  api.get<DailyResponse>("/schedule-planning/team/daily-schedule",{start:month,end,employee_code:target},{signal:controller.signal})
   .then(data=>{if(!controller.signal.aborted){setPeople(data.employees);setDays(groupRows(data.rows));}})
   .catch(err=>{if(!controller.signal.aborted)setError(err instanceof Error?err.message:"ไม่สามารถโหลดข้อมูลกะงาน");})
   .finally(()=>{if(!controller.signal.aborted)setLoading(false);});
  return ()=>controller.abort();
 },[month,end,target,retry]);
 useEffect(()=>{if(!detail)return;const close=(event:KeyboardEvent)=>{if(event.key==="Escape")setDetail(null);};document.addEventListener("keydown",close);return()=>document.removeEventListener("keydown",close);},[detail]);
 const move=(delta:number)=>setMonth(iso(new Date(Date.UTC(year,m+delta,1))));
 return <>
   <div className={styles.toolbar}>
     <h1 id="team-schedule-title" className={styles.pageTitle}>{title}</h1>
   </div>
   <div className={styles.filterToolbar}>
   <div className={styles.employeeFilter}><label>พนักงาน <select value={target} onChange={event=>setTarget(event.target.value)}>
     {!people.some(p=>p.employee_code===target)&&<option value={target}>{target} – {targetName}</option>}
     {people.map(p=><option key={p.employee_code} value={p.employee_code}>{p.employee_code} – {p.first_name} {p.last_name}</option>)}
   </select></label></div>
     <div className={styles.navigation}>
     <button type="button" aria-label="เดือนก่อนหน้า" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
     <div className={styles.monthTitle}><strong>{monthFormat.format(first)}</strong></div>
     <button type="button" aria-label="เดือนถัดไป" onClick={()=>move(1)}><ChevronRight size={18}/></button>
     </div>
   </div>
   {actionError&&<p className={styles.loadError} role="alert">{actionError}</p>}
   {loading&&<p className={styles.notice} role="status">กำลังโหลดข้อมูลกะงาน...</p>}
   {error&&<div className={styles.loadError} role="alert">{error} <button type="button" onClick={()=>setRetry(v=>v+1)}>ลองใหม่</button></div>}
   <section className={styles.sheet} aria-label={"ตารางกะงานรายเดือน "+targetName} aria-busy={loading}>
   <div className={styles.scroll}>
    <table className={styles.table}>
      <colgroup>{["employee","plan","announcement","weekday","date","working","nonworking","reason","swap","remark","edit","delete","detail"].map(col=><col key={col} className={styles[col+"Col"]}/>)}</colgroup>
      <thead><tr>{["รหัสพนักงาน","แผนตารางงาน","ประกาศวันทำงาน / วันหยุด","วัน","วันที่","ช่วงเวลาทำงาน","ช่วงที่ไม่ได้ทำงาน","สาเหตุที่ไม่ได้ทำงาน","วันที่สลับ","หมายเหตุ","แก้ไข","ลบ","รายละเอียด"].map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
      <tbody>{dates.flatMap((d,dayIndex)=>{
        const date=iso(d),past=date<today,day=days.find(item=>item.date===date);
        const segments:TeamScheduleSegment[]=day?.segments.length?day.segments.flatMap(segment=>{
          if(!segment.swapDate||!segment.swapRole)return [segment];
          const original:TeamScheduleSegment={id:segment.id+"-original",planLabel:segment.planLabel,workingPeriod:"ก่อนสลับ: "+(segment.originalPeriod??"ไม่ระบุ")};
          return [original,{...segment,planLabel:undefined,workingPeriod:"หลังสลับ: "+(segment.workingPeriod??"—")}];
        }):[{id:"empty"}];
        const statusClass=day?.status==="WORK"?styles.work:day?.status==="OFF"?styles.off:day?.status==="PARTIAL"?styles.partial:day?.status==="SWAPPED"?styles.swapped:styles.unknown;
        return segments.map((segment,index)=><tr key={date+"-"+segment.id} className={date===today?styles.today:past?styles.past:undefined}>
          {index===0&&<td rowSpan={segments.length} className={styles.identity}>{dayIndex===0?target:""}</td>}
          {index===0&&<td rowSpan={segments.length} className={`${styles.identity} ${styles.planCell}`}>{Array.from(new Set(segments.map(s=>s.planLabel).filter(Boolean))).map(label=><div key={label}>{label}</div>)}</td>}
          {index===0&&<>
            <td rowSpan={segments.length} className={day?.announcementStatus==="WORK"?styles.work:day?.announcementStatus==="HOLIDAY"?styles.publicHoliday:day?.announcementStatus==="OFF"?styles.off:undefined}>{day?.announcement??""}</td>
            <td rowSpan={segments.length} className={statusClass}>{dayFormat.format(d)}</td>
            <th scope="row" rowSpan={segments.length} className={styles.dateCell}>{shortDate.format(d)}</th>
          </>}
          <td>{segment.workingPeriod??""}</td>
          <td className={styles.nonworking}>{segment.nonWorkingPeriod??""}</td>
          <td>{segment.reason??""}</td>
          <td className={segment.swapRole==="SOURCE"?styles.swapTarget:segment.swapRole==="TARGET"?styles.swapSource:undefined}>{segment.swapDate?<><span>{swapLabel(segment.swapDate)}</span>{segment.swapRole&&<small className={styles.swapDirection}>{segment.swapRole==="SOURCE"?"สลับไป":"สลับจาก"}</small>}</>:""}</td>
          <td>{segment.remark??""}</td>
          {!segment.id.endsWith("-original")?<><td className={styles.iconCell}>{!loading&&!error&&!busy&&(!day?.segments.length?(!past&&<button type="button" className={styles.add} aria-label="เพิ่มกะงาน" title="เพิ่มกะงาน" onClick={()=>onSelectDate(date,target,targetName)}><Plus size={15}/></button>):editable(date,segment)&&<button type="button" className={styles.iconAction} aria-label="แก้ไขกะงาน" title="แก้ไข" onClick={()=>onSelectDate(date,target,targetName,segment)}><Pencil size={15}/></button>)}</td><td className={styles.iconCell}>{day?.segments.length&&!loading&&!error&&!busy&&editable(date,segment)&&!segment.adjusted&&!segment.swapRole?<button type="button" className={`${styles.iconAction} ${styles.deleteAction}`} aria-label="ลบกะงาน" title="ลบ" onClick={()=>void deleteShift(date,segment)}><Trash2 size={15}/></button>:null}</td><td className={styles.iconCell}>{day?.segments.length&&!loading&&!error?<button type="button" className={styles.iconAction} aria-label="รายละเอียดกะงาน" title="รายละเอียด" onClick={()=>setDetail({date,shift:day.segments.find(s=>s.id===segment.id)??segment})}><Eye size={15}/></button>:null}</td></>:<><td/><td/><td/></>}
        </tr>);
      })}</tbody>
    </table>
   </div>
 </section>
   {detail&&<div className={styles.detailBackdrop} onClick={()=>setDetail(null)}><section role="dialog" aria-modal="true" aria-label="รายละเอียดกะงาน" className={styles.detailPanel} onClick={event=>event.stopPropagation()}><h3>รายละเอียดกะงาน</h3><dl><dt>รหัสกะงาน</dt><dd>{detail.shift.id}</dd><dt>วันที่</dt><dd>{swapLabel(detail.date)}</dd><dt>แผนตารางงาน</dt><dd>{detail.shift.planLabel||"—"}</dd><dt>ช่วงเวลาทำงาน</dt><dd>{detail.shift.workingPeriod||"—"}</dd><dt>ช่วงที่ไม่ได้ทำงาน</dt><dd>{detail.shift.nonWorkingPeriod||"—"}</dd><dt>สาเหตุ</dt><dd>{detail.shift.reason||"—"}</dd><dt>วันที่สลับ</dt><dd>{detail.shift.swapDate?swapLabel(detail.shift.swapDate):"—"}</dd><dt>หมายเหตุ</dt><dd>{detail.shift.remark||"—"}</dd></dl><button type="button" onClick={()=>setDetail(null)} autoFocus>ปิด</button></section></div>}
   <div className={styles.legend} aria-label="คำอธิบายสีสถานะ">
     <span><i className={styles.work}/>วันทำงาน</span>
     <span><i className={styles.off}/>วันหยุด</span>
     <span><i className={styles.partial}/>ปรับเปลี่ยนเวลา</span>
     <span><i className={styles.swapped}/>สลับวันทำงาน</span>
     <span><i className={styles.swapSource}/>วันที่ต้นทาง (สลับจาก)</span>
     <span><i className={styles.swapTarget}/>วันที่ปลายทาง (สลับไป)</span>
   </div>
 </>;
}
