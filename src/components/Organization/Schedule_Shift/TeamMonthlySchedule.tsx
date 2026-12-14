import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import styles from "./TeamMonthlySchedule.module.css";

const monthFormat=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{month:"long",year:"numeric",timeZone:"UTC"});
const dayFormat=new Intl.DateTimeFormat("th-TH",{weekday:"long",timeZone:"UTC"});
const shortDate=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"});
const bangkokToday=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const iso=(d:Date)=>d.toISOString().slice(0,10);
export type TeamScheduleSegment={id:string;workingPeriod?:string;nonWorkingPeriod?:string;reason?:string;swapDate?:string;swapGroup?:string;remark?:string};
export type TeamScheduleDay={date:string;announcement?:string;status?:"WORK"|"OFF"|"PARTIAL"|"SWAPPED";segments:TeamScheduleSegment[]};
type Props={title:string;employeeCode:string;employeeName:string;onSelectDate:(date:string)=>void;planName?:string;days?:TeamScheduleDay[]};
const swapColors=["#e8d8f6","#fce0cc","#d8eaf9","#d9eee1"];
function swapColor(key:string){let hash=0;for(const char of key)hash=(hash*31+char.charCodeAt(0))>>>0;return swapColors[hash%swapColors.length];}
function swapLabel(value:string){const d=new Date(value+"T00:00:00Z");return Number.isNaN(d.getTime())?value:shortDate.format(d);}

export default function TeamMonthlySchedule({title,employeeCode,employeeName,onSelectDate,planName,days=[]}:Props){
 const today=bangkokToday();
 const [month,setMonth]=useState(()=>today.slice(0,7)+"-01");
 const first=new Date(month+"T00:00:00Z");
 const year=first.getUTCFullYear(),m=first.getUTCMonth();
 const dates=Array.from({length:new Date(Date.UTC(year,m+1,0)).getUTCDate()},(_,i)=>new Date(Date.UTC(year,m,i+1)));
 const move=(delta:number)=>setMonth(iso(new Date(Date.UTC(year,m+delta,1))));
 return <>
   <div className={styles.toolbar}>
     <h1 id="team-schedule-title" className={styles.pageTitle}>{title}</h1>
     <div className={styles.navigation}>
     <button type="button" aria-label="เดือนก่อนหน้า" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
     <div className={styles.monthTitle}><strong>{monthFormat.format(first)}</strong></div>
     <button type="button" aria-label="เดือนถัดไป" onClick={()=>move(1)}><ChevronRight size={18}/></button>
     </div>
   </div>
   <section className={styles.sheet} aria-label={"ตารางกะงานรายเดือน "+employeeName}>
   <div className={styles.scroll}>
    <table className={styles.table}>
      <colgroup>{["employee","plan","announcement","weekday","date","working","nonworking","reason","swap","remark","action"].map(col=><col key={col} className={styles[col+"Col"]}/>)}</colgroup>
      <thead><tr>{["รหัสพนักงาน","แผนตารางงาน","ประกาศทำงานวันเสาร์","วัน","วันที่","ช่วงเวลาทำงาน","ช่วงที่ไม่ได้ทำงาน","สาเหตุที่ไม่ได้ทำงาน","วันที่สลับ","หมายเหตุ","จัดการ"].map(title=><th key={title} scope="col">{title}</th>)}</tr></thead>
      <tbody>{dates.flatMap((d,dayIndex)=>{
        const date=iso(d),past=date<today,day=days.find(item=>item.date===date);
        const segments:TeamScheduleSegment[]=day?.segments.length?day.segments:[{id:"empty"}];
        const statusClass=day?.status==="WORK"?styles.work:day?.status==="OFF"?styles.off:day?.status==="PARTIAL"?styles.partial:day?.status==="SWAPPED"?styles.swapped:styles.unknown;
        return segments.map((segment,index)=><tr key={date+"-"+segment.id} className={date===today?styles.today:past?styles.past:undefined}>
          {index===0&&<>
            <td rowSpan={segments.length} className={styles.identity}>{dayIndex===0?employeeCode:""}</td>
            <td rowSpan={segments.length} className={styles.identity}>{dayIndex===0?(planName??"—"):""}</td>
            <td rowSpan={segments.length}>{day?.announcement??""}</td>
            <td rowSpan={segments.length} className={statusClass}>{dayFormat.format(d)}</td>
            <th scope="row" rowSpan={segments.length} className={styles.dateCell}>{shortDate.format(d)}</th>
          </>}
          <td>{segment.workingPeriod??""}</td>
          <td className={styles.nonworking}>{segment.nonWorkingPeriod??""}</td>
          <td>{segment.reason??""}</td>
          <td style={segment.swapDate?{backgroundColor:swapColor(segment.swapGroup??[date,segment.swapDate].sort().join("|"))}:undefined}>{segment.swapDate?swapLabel(segment.swapDate):""}</td>
          <td>{segment.remark??""}</td>
          {index===0&&<td rowSpan={segments.length}><button type="button" className={styles.add} disabled={past} aria-label={"เพิ่มกะงาน "+shortDate.format(d)} onClick={()=>onSelectDate(date)}><Plus size={15}/></button></td>}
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
   </div>
 </>;
}
