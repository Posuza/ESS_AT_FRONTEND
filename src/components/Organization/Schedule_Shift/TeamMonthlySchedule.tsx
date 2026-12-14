import { useEffect, useRef, useState } from "react";
import api from "@/lib/api";
import EmployeeShiftAuditHistory from "@/components/Management/Schedules/EmployeeShiftAuditHistory";
import type { Log } from "@/components/Management/Schedules/EmployeeShiftWorkspace";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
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
 const historyDialog=useRef<HTMLDialogElement>(null);
 const [detail,setDetail]=useState<{date:string;shift:TeamScheduleSegment}|null>(null);
 const [logs,setLogs]=useState<Log[]>([]);
 const [historyLoading,setHistoryLoading]=useState(false);
 const [historyError,setHistoryError]=useState("");
 const now=new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(new Date()).replace(" ","T");
 const editable=(date:string,s:TeamScheduleSegment)=>!s.locked&&date>=today&&(date>today||!!s.startAt&&s.startAt.replace(" ","T")>now)&&(!s.swapDate||s.swapDate>today);
 useEffect(()=>{setDetail(null);},[month,target]);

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
 const historyOpen=!!detail;
 useEffect(()=>{if(!historyOpen)return;const dialog=historyDialog.current;if(!dialog)return;const previous=document.activeElement;const overflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow="hidden";return()=>{if(dialog.open)dialog.close();document.body.style.overflow=overflow;if(previous instanceof HTMLElement&&previous.isConnected)previous.focus({preventScroll:true});};},[historyOpen]);
 useEffect(()=>{if(!detail)return;const controller=new AbortController();setLogs([]);setHistoryError("");setHistoryLoading(true);api.get<Log[]>("/schedule-planning/team/employee-shifts/"+encodeURIComponent(detail.shift.id)+"/history",undefined,{signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setLogs(data);}).catch(err=>{if(!controller.signal.aborted)setHistoryError(err instanceof Error?err.message:"ไม่สามารถโหลดประวัติ");}).finally(()=>{if(!controller.signal.aborted)setHistoryLoading(false);});return()=>controller.abort();},[detail]);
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
   {loading&&<p className={styles.notice} role="status">กำลังโหลดข้อมูลกะงาน...</p>}
   {error&&<div className={styles.loadError} role="alert">{error} <button type="button" onClick={()=>setRetry(v=>v+1)}>ลองใหม่</button></div>}
   <section className={styles.sheet} aria-label={"ตารางกะงานรายเดือน "+targetName} aria-busy={loading}>
   <div className={styles.scroll}>
    <table className={styles.table}>
      <colgroup>{["employee","plan","announcement","weekday","date","working","nonworking","reason","swap","remark","edit","detail"].map(col=><col key={col} className={styles[col+"Col"]}/>)}</colgroup>
      <thead><tr>{["รหัสพนักงาน","แผนตารางงาน","ประกาศวันทำงาน / วันหยุด","วัน","วันที่","ช่วงเวลาทำงาน","ช่วงที่ไม่ได้ทำงาน","สาเหตุที่ไม่ได้ทำงาน","วันที่สลับ","หมายเหตุ"].map(title=><th key={title} scope="col">{title}</th>)}<th scope="col">ดำเนินการ</th><th scope="col">ประวัติการแก้ไข</th></tr></thead>
      <tbody>{dates.flatMap((d,dayIndex)=>{
        const date=iso(d),past=date<today,day=days.find(item=>item.date===date);
        const segments:TeamScheduleSegment[]=day?.segments.length?day.segments.flatMap(segment=>{
          if(!segment.swapDate||!segment.swapRole)return [segment];
          const original:TeamScheduleSegment={id:segment.id+"-original",planLabel:segment.planLabel,workingPeriod:"ก่อนสลับ: "+(segment.originalPeriod??"ไม่ระบุ")};
          return [original,{...segment,planLabel:undefined,workingPeriod:"หลังสลับ: "+(segment.workingPeriod??"—")}];
        }):[{id:"empty"}];
        const statusClass=day?.status==="WORK"?styles.work:day?.status==="OFF"?styles.off:day?.status==="PARTIAL"?styles.partial:day?.status==="SWAPPED"?styles.swapped:styles.unknown;
        return segments.map((segment,index)=>{
          const pairStart=segment.id.endsWith("-original")&&segments[index+1]?.id===segment.id.slice(0,-9);
          const pairEnd=index>0&&segments[index-1].id===segment.id+"-original";
          const actionShift=pairStart?segments[index+1]:segment;
          const actualShift=day?.segments.find(s=>s.id===actionShift.id)??actionShift;
          const actionSpan=pairStart?2:1;
          return <tr key={date+"-"+segment.id} className={date===today?styles.today:past?styles.past:undefined}>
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
          {!pairEnd&&<>
            <td rowSpan={actionSpan} className={actualShift.swapRole==="SOURCE"?styles.swapTarget:actualShift.swapRole==="TARGET"?styles.swapSource:undefined}>{actualShift.swapDate?<><span>{swapLabel(actualShift.swapDate)}</span>{actualShift.swapRole&&<small className={styles.swapDirection}>{actualShift.swapRole==="SOURCE"?"สลับไป":"สลับจาก"}</small>}</>:""}</td>
            <td rowSpan={actionSpan}>{actualShift.remark??""}</td>
          </>}
          {!pairEnd&&<>
            <td rowSpan={actionSpan} className={`${styles.iconCell} ${pairStart?styles.pairedAction:""}`}>{!loading&&!error&&(!day?.segments.length?(!past&&<button type="button" className={styles.iconAction} aria-label="เพิ่มกะงาน" title="เพิ่มกะงาน" onClick={()=>onSelectDate(date,target,targetName)}>เพิ่ม</button>):editable(date,actualShift)&&<button type="button" className={styles.iconAction} aria-label="แก้ไขกะงาน" title="แก้ไข" onClick={()=>onSelectDate(date,target,targetName,actualShift)}>แก้ไข</button>)}</td>
            <td rowSpan={actionSpan} className={`${styles.iconCell} ${pairStart?styles.pairedAction:""}`}>{day?.segments.length&&!loading&&!error?<button type="button" className={styles.iconAction} aria-label="ดูประวัติกะงาน" onClick={()=>{setLogs([]);setHistoryError("");setHistoryLoading(true);setDetail({date,shift:actualShift});}}>ดูประวัติ</button>:null}</td>
          </>}
        </tr>;
        });
      })}</tbody>
    </table>
   </div>
 </section>
   {detail&&<dialog ref={historyDialog} className={styles.historyDialog} aria-labelledby="team-history-title" onCancel={event=>{event.preventDefault();setDetail(null);}}><div className={styles.historyShell}><header className={styles.historyHeader}><h2 id="team-history-title">ประวัติการแก้ไข · {detail.shift.id}</h2><button type="button" className={styles.historyClose} aria-label="ปิด" onClick={()=>setDetail(null)} autoFocus><X size={20}/></button></header><div className={styles.historyBody}>{historyLoading?<p role="status">กำลังโหลดประวัติ...</p>:historyError?<p role="alert" className={styles.loadError}>{historyError}</p>:logs.length?<EmployeeShiftAuditHistory key={detail.shift.id} logs={logs}/>:<p>ไม่พบประวัติการแก้ไข</p>}</div></div></dialog>}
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
