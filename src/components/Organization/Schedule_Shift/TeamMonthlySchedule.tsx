import { useState } from "react";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import styles from "./TeamMonthlySchedule.module.css";

const monthFormat=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{month:"long",year:"numeric",timeZone:"UTC"});
const dayFormat=new Intl.DateTimeFormat("th-TH",{weekday:"short",timeZone:"UTC"});
const shortDate=new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",timeZone:"UTC"});
const bangkokToday=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const iso=(d:Date)=>d.toISOString().slice(0,10);
type Props={employeeCode:string;employeeName:string;onSelectDate:(date:string)=>void};

export default function TeamMonthlySchedule({employeeCode,employeeName,onSelectDate}:Props){
 const today=bangkokToday();
 const [month,setMonth]=useState(()=>today.slice(0,7)+"-01");
 const first=new Date(month+"T00:00:00Z");
 const year=first.getUTCFullYear(),m=first.getUTCMonth();
 const dates=Array.from({length:new Date(Date.UTC(year,m+1,0)).getUTCDate()},(_,i)=>new Date(Date.UTC(year,m,i+1)));
 const move=(delta:number)=>setMonth(iso(new Date(Date.UTC(year,m+delta,1))));
 return <section className={styles.sheet} aria-label="ตารางกะงานรายเดือน">
   <header className={styles.header}>{employeeCode} – {employeeName}</header>
   <div className={styles.plan}>แผนตารางงาน: <span>ยังไม่ได้เชื่อมต่อข้อมูล</span></div>
   <div className={styles.navigation}>
     <button type="button" aria-label="เดือนก่อนหน้า" onClick={()=>move(-1)}><ChevronLeft size={18}/></button>
     <strong>{monthFormat.format(first)}</strong>
     <button type="button" aria-label="เดือนถัดไป" onClick={()=>move(1)}><ChevronRight size={18}/></button>
   </div>
   <div className={styles.scroll}>
    <table className={styles.table}>
      <thead><tr><th scope="col">วันที่</th><th scope="col">ช่วงเวลาทำงาน</th><th scope="col">ช่วงที่ไม่ได้ทำงาน</th><th scope="col">สาเหตุ</th><th scope="col">วันที่สลับ</th><th scope="col">หมายเหตุ</th><th scope="col" aria-label="จัดการ"></th></tr></thead>
      <tbody>{dates.map(d=>{const date=iso(d),past=date<today;return <tr key={date} className={date===today?styles.today:past?styles.past:undefined}>
        <th scope="row"><span>{shortDate.format(d)}</span><small>{dayFormat.format(d)}</small></th>
        <td>—</td><td>—</td><td>—</td><td>—</td><td>—</td>
        <td><button type="button" className={styles.add} disabled={past} aria-label={"เพิ่มกะงาน "+shortDate.format(d)} onClick={()=>onSelectDate(date)}><Plus size={15}/></button></td>
      </tr>})}</tbody>
    </table>
   </div>
   <p className={styles.notice}>ตัวอย่างหน้าตารางรายเดือน — ยังไม่ได้เชื่อมต่อข้อมูลกะงาน</p>
 </section>;
}
