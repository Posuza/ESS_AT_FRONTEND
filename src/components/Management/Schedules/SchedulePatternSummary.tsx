import { currentPatterns } from "@/utils/schedules/schedulePatternSummary.utils";
import { useState } from "react";
import { validDate, bangkokToday, monthStart, monthDates, monthMove, iso, add, weekday, resolve, type Schedule, type Item } from "@/utils/schedules/scheduleCalendar.utils";
import { patternTime, type PatternShift } from "@/utils/schedules/schedulePatternTime";
import { itemTimeline, clipSegments, DAY_MINUTES } from "@/utils/schedules/calendarTimeline";
import ShiftDaySpan from "@/components/Management/ShiftDaySpan";
import styles from "./ScheduleDayPatterns.module.css";

const names = ["วันจันทร์", "วันอังคาร", "วันพุธ", "วันพฤหัสบดี", "วันศุกร์", "วันเสาร์", "วันอาทิตย์"];
const initials = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"];
const kinds: Record<string,string> = {WORK:"ทำงาน", OFF:"วันหยุด", HOLIDAY:"วันหยุดนักขัตฤกษ์", UNKNOWN:"ไม่ระบุ", OUTSIDE:"นอกช่วงแม่แบบ"};
const monthFormat = new Intl.DateTimeFormat("th-TH", {month:"short",year:"numeric",timeZone:"UTC"});
export function SchedulePatternLegend() {
  const entries = [
    {kind:"WORK", label:"ช่วงเวลาทำงาน", start:8, end:17},
    {kind:"OFF", label:"หยุด"},
    {kind:"HOLIDAY", label:"นักขัตฤกษ์"},
    {kind:"UNKNOWN", label:"ไม่ระบุ"},
  ];
  return <div className={styles.legend} role="group" aria-label="คำอธิบายรูปแบบวัน" translate="no">
    {entries.map(({kind,label,start,end}) => <span key={kind}><i className={`${styles.weekBadge} ${styles.hourBadge}`} data-kind={kind} data-has-work={kind==="WORK"} aria-hidden="true">{start !== undefined && end !== undefined && <span className={styles.hourShade} style={{left:`${start/24*100}%`,width:`${(end-start)/24*100}%`}}/>}</i>{label}</span>)}
  </div>;
}
export function SchedulePatternSummary({schedule, shifts = [], compact = false}: {schedule: Schedule; shifts?: readonly PatternShift[]; compact?: boolean}) {
  const items = currentPatterns(schedule);
  const s={...schedule,items};
  const first=validDate(s.period_start)??validDate(items.filter(i=>i.specific_date).map(i=>i.specific_date!).sort()[0])??bangkokToday();
  const last=validDate(s.period_end);
  const [month,setMonth]=useState(()=>monthStart(first));
  const [cycle,setCycle]=useState(1);
  const shiftMap=new Map(shifts.map(sh=>[sh.id,sh]));
  const time=(item?:Item)=>item?.shift_code?patternTime(item,shiftMap.get(item.shift_code??"")):null;
  const label=(kind:string,item?:Item)=>`${kinds[kind]??kind}${item?.shift_code?` · ${shiftMap.get(item.shift_code??"")?.name??""} ${time(item)?.label??"ไม่ระบุเวลา"}`:""}`;
  type Cell={key:string;title:string;text:string;kind:string;item?:Item};
  const badges=(cells:Cell[],previous?:Item,wrap=false)=>{
    const timeline=(item?:Item)=>{
      if(item?.type!=="WORK") return [];
      const shift=shiftMap.get(item.shift_code??"");
      return itemTimeline(item,shift ? {...shift,crosses_midnight:shift.crosses_midnight??undefined}:undefined).segments.filter(segment=>segment.kind==="work");
    };
    const times=cells.map(c=>timeline(c.item));
    return cells.map((c,i)=>{
      const prior=i>0?times[i-1]:previous?timeline(previous):wrap?times[times.length-1]:[];
      const carry=clipSegments(prior,DAY_MINUTES);
      const segments=[...clipSegments(times[i],0),...carry];
      const tip=`${c.title}: ${label(c.kind,c.item)}${carry.length?" · กะต่อเนื่องจากวันก่อน":""}`;
      return <span key={c.key} className={`${styles.weekBadge} ${styles.hourBadge}`} data-kind={c.kind} data-has-work={segments.length>0} title={tip} role="img" aria-label={tip} translate="no">
        {segments.map((segment,index)=><span key={index} className={styles.hourShade} style={{left:`${segment.from/14.4}%`,width:`${(segment.to-segment.from)/14.4}%`}} aria-hidden="true"/>)}
        <span className={styles.hourText}>{c.text}</span>
      </span>;
    });
  };
  const onlyWeek=s.period_type==="WEEK"&&s.design_type!=="CUSTOM"&&items.every(i=>i.match_type!=="DATE");
  const daily=s.period_type==="DAY"&&s.design_type!=="CUSTOM"&&items.length>0&&(items.length===1&&!s.repeat_enabled&&items[0].match_type==="DATE"||items.length===7&&items.every(i=>i.match_type==="WEEKDAY"&&["type","shift_code","work_mode","planned_start_time","planned_end_time"].every(k=>i[k as keyof Item]===items[0][k as keyof Item])));
  if(daily){
    const item=items[0];
    const shift=shiftMap.get(item.shift_code??"");
    const interval=time(item);
    const repeatText=s.repeat_enabled?`ทุก ${s.repeat_interval} วัน`:"ครั้งเดียว";
    return <div className={`${styles.patternPreview} ${styles.dailyPreview} ${compact ? styles.compactPreview : ""}`}>
      {item.type==="WORK"&&interval ? <>
        <ShiftDaySpan start={item.planned_start_time||shift?.start} end={item.planned_end_time||shift?.end} crossesMidnight={interval.overnight} fullWidth compactLabels/>
        {(s.period_count !== 1 || s.repeat_interval !== 1) && <div className={styles.dailyMeta}>
          <span className={styles.dailyTime}>{interval.label}</span>
          <small className={styles.dailyStatus}>{`${kinds[item.type]??item.type} · ${repeatText}`}</small>
        </div>}
      </> : <>
        <div className={styles.previewLine}>
          {badges([{key:"daily",title:"รูปแบบรายวัน",text:"วัน",kind:item.type,item}])}
          <span>{label(item.type,item)}</span>
        </div>
        <small className={styles.dailyStatus}>{repeatText}</small>
      </>}
    </div>;
  }
  if(onlyWeek){
    const itemFor=(w:number,d:number)=>items.find(i=>i.match_type==="CYCLE_DAY"&&i.cycle_week===w&&i.weekday===d)??items.find(i=>i.match_type==="WEEKDAY"&&i.weekday===d);
    const wrap=s.repeat_enabled&&s.repeat_interval===1;
    const renderWeek=(n:number)=>{
      const prev=n>1?itemFor(n-1,7):wrap?itemFor(s.period_count,7):undefined;
      const cells=names.map((title,i)=>{const item=itemFor(n,i+1);return {key:String(i),title,text:initials[i],kind:item?.type??"UNKNOWN",item}});
      return <div className={styles.cycleWeek} key={n} translate="no">
        <div className={styles.weekSummary}>{badges(cells,prev)}</div>
      </div>;
    };
    const n=Math.max(1,Math.min(cycle,s.period_count));
    return <div className={`${styles.patternPreview} ${compact ? styles.compactPreview : ""}`} translate="no">
      {s.period_count>1&&<div className={`${styles.previewLine} ${styles.calendarNav}`}>
        <button type="button" className={styles.navButton} aria-label="สัปดาห์ก่อนหน้า" disabled={n<=1} onClick={()=>setCycle(n-1)}>‹</button>
        <strong className={styles.navLabel}>สัปดาห์ {n}/{s.period_count}</strong>
        <button type="button" className={styles.navButton} aria-label="สัปดาห์ถัดไป" disabled={n>=s.period_count} onClick={()=>setCycle(n+1)}>›</button>
      </div>}
      {renderWeek(n)}
    </div>;
  }
  const shortCustomDays = s.design_type === "CUSTOM" && last && s.period_start
    ? Math.round((last.getTime() - first.getTime()) / 86400000) + 1
    : 0;
  if (shortCustomDays === 7) {
    const range = Array.from({length: shortCustomDays}, (_, i) => add(first, i));
    const cells = range.map(d => {
      const item = items.find(i => i.match_type === "DATE" && i.specific_date === iso(d));
      return {key: iso(d), title: iso(d), text: String(d.getUTCDate()), kind: item?.type ?? "UNKNOWN", item};
    });
    const previous = items.find(i => i.match_type === "DATE" && i.specific_date === iso(add(first, -1)));
    return <div className={styles.patternPreview} translate="no">
      <div className={styles.calendarNav}>
        <button type="button" className={styles.navButton} aria-label="สัปดาห์ก่อนหน้า" disabled>‹</button>
        <strong className={styles.navLabel}>{monthFormat.format(first)}</strong>
        <button type="button" className={styles.navButton} aria-label="สัปดาห์ถัดไป" disabled>›</button>
      </div>
      <div className={styles.weekSummary}>
        {range.map(d => <span key={"day-" + iso(d)} className={styles.dayHeading}>{initials[weekday(d) - 1]}</span>)}
        {badges(cells, previous)}
      </div>
    </div>;
  }
  const min=s.period_start?monthStart(first):null;
  const max=last?monthStart(last):null;
  const dates=monthDates(month);
  // Unanchored regular patterns can be previewed independently of an assignment.
  const anchor=validDate(s.period_start)??add(month,-1);
  const cells=dates.map(d=>{const {kind,item}=resolve(s,d,anchor);return {key:iso(d),title:iso(d),text:String(d.getUTCDate()),kind,item}});
  const prev=resolve(s,add(month,-1),anchor).item;
  return <div className={`${styles.patternPreview} ${styles.calendarPreview} ${compact ? styles.compactPreview : ""}`} translate="no">
    <div className={`${styles.previewLine} ${styles.calendarNav}`}>
      <button type="button" className={styles.navButton} aria-label="เดือนก่อนหน้า" disabled={!!min&&month<=min} onClick={()=>setMonth(m=>monthMove(m,-1))}>‹</button>
      <strong className={styles.navLabel}>{monthFormat.format(month)}</strong>
      <button type="button" className={styles.navButton} aria-label="เดือนถัดไป" disabled={!!max&&month>=max} onClick={()=>setMonth(m=>monthMove(m,1))}>›</button>
    </div>
    <div className={`${styles.weekSummary} ${styles.calendarGrid}`}>{initials.map((v,i)=><span key={i} className={styles.dayHeading}>{v}</span>)}{Array.from({length:weekday(month)-1},(_,i)=><span key={`empty-${i}`}/>)}{badges(cells,prev)}</div>
  </div>;
}
