import styles from "./GroupSchedulingWorkspace.module.css";
export type CalendarCell={date:string;label:string;detail?:string;kind:"work"|"half"|"off"|"holiday"|"missing"|"conflict";adjusted?:boolean};
const weekdays=["จ.","อ.","พ.","พฤ.","ศ.","ส.","อา."];
export default function SchedulingMonthGrid({month,cells,selected,onSelect,allowMissing=false}:{month:string;cells:CalendarCell[];selected?:string;onSelect:(day:string)=>void;allowMissing?:boolean}){
  const [y,m]=month.split("-").map(Number);
  if(!y||!m||m<1||m>12)return null;
  const offset=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
  const count=new Date(Date.UTC(y,m,0)).getUTCDate();
  const byDate=new Map(cells.map(c=>[c.date,c]));
  return <div className={styles.monthPanel}>
    <div className={styles.monthTitle}>{new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric",timeZone:"UTC"}).format(new Date(Date.UTC(y,m-1,1)))}</div>
    <div className={styles.monthGrid}>
      {weekdays.map(d=><div className={styles.weekday} key={d}>{d}</div>)}
      {Array.from({length:offset},(_,i)=><span key={"blank"+i}/>)}
      {Array.from({length:count},(_,i)=>{
        const date=month+"-"+String(i+1).padStart(2,"0"),cell=byDate.get(date);
        const kind=cell?.kind??"missing";
        return <button type="button" key={date} data-kind={kind} aria-pressed={selected===date} disabled={kind==="conflict"||kind==="missing"&&!allowMissing} className={styles.dayCell} onClick={()=>onSelect(date)} title={cell?.detail??cell?.label??"ยังไม่กำหนด"}>
          <span className={styles.dayNumber}>{i+1}{cell?.adjusted&&<span className={styles.adjustedDot} title="มีการปรับตาราง"/>}</span>
          <span>{cell?.label??"ยังไม่กำหนด"}</span>{cell?.detail&&<small>{cell.detail}</small>}
        </button>;
      })}
    </div>
    <div className={styles.legend}>{[["work","เต็มวัน"],["half","ครึ่งวัน"],["off","วันหยุด"],["holiday","นักขัตฤกษ์"],["missing","ยังไม่กำหนด"],["conflict","ข้อมูลขัดแย้ง"]].map(([kind,label])=><span key={kind}><i data-kind={kind}/>{label}</span>)}</div>
  </div>;
}
