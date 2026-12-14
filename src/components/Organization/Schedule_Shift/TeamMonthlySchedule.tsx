import { useEffect, useState } from "react";
import api from "@/lib/api";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import styles from "./TeamMonthlySchedule.module.css";
import { SAMPLE_MONTH, SAMPLE_DAYS } from "./teamScheduleSample";

const monthFormat=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{month:"long",year:"numeric",timeZone:"UTC"});
const dayFormat=new Intl.DateTimeFormat("th-TH",{weekday:"long",timeZone:"UTC"});
const shortDate=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const bangkokToday=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const iso=(d:Date)=>d.toISOString().slice(0,10);
export type TeamScheduleSegment={id:string;planLabel?:string;workingPeriod?:string;nonWorkingPeriod?:string;reason?:string;swapDate?:string;swapGroup?:string;swapRole?:"SOURCE"|"TARGET";remark?:string};
export type TeamScheduleDay={date:string;announcement?:string;status?:"WORK"|"OFF"|"PARTIAL"|"SWAPPED";segments:TeamScheduleSegment[]};
type Person={employee_code:string;first_name:string;last_name:string};
type ShiftRow={emp_shift_code:string;work_date:string;shift_type:string;shift_name?:string;planned_start_at?:string;planned_end_at?:string;remark?:string;locked:boolean};
type DailyResponse={employee_code:string;employees:Person[];rows:ShiftRow[]};
type Props={title:string;employeeCode:string;employeeName:string;onSelectDate:(date:string,employeeCode:string,employeeName:string)=>void};
function periodLabel(row:ShiftRow){
 if(!row.planned_start_at||!row.planned_end_at)return "";
 const start=row.planned_start_at,end=row.planned_end_at;
 return start.slice(11,16)+" – "+end.slice(11,16)+(end.slice(0,10)!==start.slice(0,10)?" ("+end.slice(0,10)+")":"");
}
function groupRows(rows:ShiftRow[]):TeamScheduleDay[]{
 const grouped=new Map<string,TeamScheduleDay>();
 for(const row of rows){
  const date=row.work_date.slice(0,10);
  let day=grouped.get(date);
  if(!day){day={date,segments:[]};grouped.set(date,day);}
  if(row.shift_type==="WORK")day.status="WORK";
  else if(!day.status&&["OFF","HOLIDAY"].includes(row.shift_type))day.status="OFF";
  const range=periodLabel(row);
  day.segments.push({id:row.emp_shift_code,planLabel:[row.shift_name,row.shift_type==="WORK"?range:""].filter(Boolean).join(" · "),workingPeriod:row.shift_type==="WORK"?range:row.shift_type==="OFF"?"วันหยุดประจำสัปดาห์":row.shift_type==="HOLIDAY"?"วันหยุดนักขัตฤกษ์":"",nonWorkingPeriod:["OFF","HOLIDAY"].includes(row.shift_type)?range:undefined,remark:row.remark});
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
 const [sampleMode,setSampleMode]=useState(false);
 const visibleDays=sampleMode?SAMPLE_DAYS:days;
 const toggleSample=()=>{setSampleMode(v=>!v);if(!sampleMode)setMonth(SAMPLE_MONTH);};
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
 const move=(delta:number)=>setMonth(iso(new Date(Date.UTC(year,m+delta,1))));
 return <>
   <div className={styles.toolbar}>
     <h1 id="team-schedule-title" className={styles.pageTitle}>{title}</h1>
     <label className={styles.sampleToggle}><input type="checkbox" checked={sampleMode} onChange={toggleSample}/> ตัวอย่างข้อมูล</label>
   </div>
   <div className={styles.filterToolbar}>
   <div className={styles.employeeFilter}><label>พนักงาน <select disabled={sampleMode} value={target} onChange={event=>setTarget(event.target.value)}>
     {!people.some(p=>p.employee_code===target)&&<option value={target}>{target} – {targetName}</option>}
     {people.map(p=><option key={p.employee_code} value={p.employee_code}>{p.employee_code} – {p.first_name} {p.last_name}</option>)}
   </select></label></div>
     <div className={styles.navigation}>
     <button type="button" aria-label="เดือนก่อนหน้า" disabled={sampleMode} onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
     <div className={styles.monthTitle}><strong>{monthFormat.format(first)}</strong></div>
     <button type="button" aria-label="เดือนถัดไป" disabled={sampleMode} onClick={()=>move(1)}><ChevronRight size={18}/></button>
     </div>
   </div>
   {sampleMode&&<p className={styles.sampleNotice}>ข้อมูลตัวอย่างสำหรับตรวจสอบรูปแบบตาราง — ไม่ใช่ข้อมูลพนักงานจริง</p>}
   {!sampleMode&&loading&&<p className={styles.notice} role="status">กำลังโหลดข้อมูลกะงาน...</p>}
   {!sampleMode&&error&&<div className={styles.loadError} role="alert">{error} <button type="button" onClick={()=>setRetry(v=>v+1)}>ลองใหม่</button></div>}
   <section className={styles.sheet} aria-label={"ตารางกะงานรายเดือน "+targetName} aria-busy={!sampleMode&&loading}>
   <div className={styles.scroll}>
    <table className={styles.table}>
      <colgroup>{["employee","plan","announcement","weekday","date","working","nonworking","reason","swap","remark","action"].map(col=><col key={col} className={styles[col+"Col"]}/>)}</colgroup>
      <thead><tr>{["รหัสพนักงาน","แผนตารางงาน","ประกาศทำงานวันเสาร์","วัน","วันที่","ช่วงเวลาทำงาน","ช่วงที่ไม่ได้ทำงาน","สาเหตุที่ไม่ได้ทำงาน","วันที่สลับ","หมายเหตุ","จัดการ"].map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
      <tbody>{dates.flatMap((d,dayIndex)=>{
        const date=iso(d),past=date<today,day=visibleDays.find(item=>item.date===date);
        const segments:TeamScheduleSegment[]=day?.segments.length?day.segments.flatMap(segment=>{
          if(!segment.swapDate||!segment.swapRole)return [segment];
          const original:TeamScheduleSegment={id:segment.id+"-original",planLabel:segment.planLabel,workingPeriod:segment.swapRole==="SOURCE"?"ก่อนสลับ: "+(segment.planLabel?.match(/\d{2}:\d{2}\s*[–-]\s*\d{2}:\d{2}/)?.[0]??"ตามแผนเดิม"):"ก่อนสลับ: วันหยุด"};
          return [original,{...segment,planLabel:undefined,workingPeriod:"หลังสลับ: "+(segment.workingPeriod??"—")}];
        }):[{id:"empty"}];
        const statusClass=day?.status==="WORK"?styles.work:day?.status==="OFF"?styles.off:day?.status==="PARTIAL"?styles.partial:day?.status==="SWAPPED"?styles.swapped:styles.unknown;
        return segments.map((segment,index)=><tr key={date+"-"+segment.id} className={date===today?styles.today:past?styles.past:undefined}>
          {index===0&&<td rowSpan={segments.length} className={styles.identity}>{dayIndex===0?(sampleMode?"TEST":target):""}</td>}
          <td className={styles.identity}>{segment.planLabel??""}</td>
          {index===0&&<>
            <td rowSpan={segments.length}>{day?.announcement??""}</td>
            <td rowSpan={segments.length} className={statusClass}>{dayFormat.format(d)}</td>
            <th scope="row" rowSpan={segments.length} className={styles.dateCell}>{shortDate.format(d)}</th>
          </>}
          <td>{segment.workingPeriod??""}</td>
          <td className={styles.nonworking}>{segment.nonWorkingPeriod??""}</td>
          <td>{segment.reason??""}</td>
          <td className={segment.swapRole==="SOURCE"?styles.swapTarget:segment.swapRole==="TARGET"?styles.swapSource:undefined}>{segment.swapDate?<><span>{swapLabel(segment.swapDate)}</span>{segment.swapRole&&<small className={styles.swapDirection}>{segment.swapRole==="SOURCE"?"สลับไป":"สลับจาก"}</small>}</>:""}</td>
          <td>{segment.remark??""}</td>
          {index===0&&<td rowSpan={segments.length}><button type="button" className={styles.add} disabled={sampleMode||past||loading||!!error} aria-label={"เพิ่มกะงาน "+shortDate.format(d)} onClick={()=>onSelectDate(date,target,targetName)}><Plus size={15}/></button></td>}
        </tr>);
      })}</tbody>
    </table>
   </div>
 </section>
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
