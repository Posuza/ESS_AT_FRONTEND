import { useState, type ReactNode } from 'react';
import { Calendar1, CalendarRange, CalendarDays, Calendars, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { add, date, iso, bangkokToday, validDate, monthDates, monthMove, monthStart, resolve, weekday, type Schedule, type Item } from '@/utils/schedules/scheduleCalendar.utils';
import styles from './ScheduleCalendar.module.css';
import { calendarLegend, clipSegments, dateSegments, itemTimeline, shiftTimeLabel, DAY_MINUTES, type CalendarShift } from '@/utils/schedules/calendarTimeline';
import { shiftDurationLabel } from '@/components/Management/shiftTableFormat';
import type { Segment } from '@/components/Management/Modal/shiftDetailTimeline';
const days=['จันทร์','อังคาร','พุธ','พฤหัสบดี','ศุกร์','เสาร์','อาทิตย์'];
const shortDays=['จ','อ','พ','พฤ','ศ','ส','อา'];
const labels:Record<string,string>={WORK:'ทำงาน',OFF:'หยุด',HOLIDAY:'วันหยุด',UNKNOWN:'ไม่ระบุ',OUTSIDE:'นอกช่วง'};
const units={DAY:'วัน',WEEK:'สัปดาห์',MONTH:'เดือน',YEAR:'ปี'};
const periodLabels={DAY:'รายวัน',WEEK:'รายสัปดาห์',MONTH:'รายเดือน',YEAR:'รายปี'};
const periodIcons={DAY:Calendar1,WEEK:CalendarRange,MONTH:CalendarDays,YEAR:Calendars};
const fmt=(d:Date, options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat('th-TH',{...options,timeZone:'UTC'}).format(d);
const monthName=(d:Date)=>fmt(d,{month:'long',year:'numeric'});
export default function ScheduleCalendar({schedule:s,shifts,renderEditor,hideInfo=false,hideHeading=hideInfo}:{schedule:Schedule;shifts:CalendarShift[];renderEditor?:(day:Date,item:Item|undefined)=>ReactNode;hideInfo?:boolean;hideHeading?:boolean}) {
 const today=bangkokToday();
 const initial=iso(validDate(s.period_start) ?? today);
 const [anchorText,setAnchor]=useState(initial);
 const [cursor,setCursor]=useState(date(initial));
 const [selected,setSelected]=useState(date(initial));
 const [mode,setMode]=useState(s.period_type);
 const [detailOpen,setDetailOpen]=useState(false);
 const [fromYear,setFromYear]=useState(false);
 const anchor=validDate(s.period_start) ?? date(anchorText);
 const get=(d:Date)=>resolve(s,d,anchor);
 const move=(n:number)=>{const d=mode==='YEAR'?monthMove(cursor,n*12):mode==='MONTH'?monthMove(cursor,n):add(cursor,n*(mode==='WEEK'?7:1));setCursor(d);setSelected(d);setDetailOpen(false);};
 const week=Array.from({length:7},(_,i)=>add(cursor,i-weekday(cursor)+1));
 const visible=mode==='DAY'?[cursor]:mode==='WEEK'?week:mode==='MONTH'?monthDates(cursor):Array.from({length:12},(_,i)=>monthDates(new Date(Date.UTC(cursor.getUTCFullYear(),i,1)))).flat();
 const counts=visible.reduce<Record<string,number>>((a,d)=>{const k=get(d).kind;a[k]=(a[k]||0)+1;return a;},{});
 const detail=get(selected), item=detail.item, shift=shifts.find(x=>x.id===item?.shift_code);
 const dayKey=iso(selected);
 const segmentsByDate=new Map<string,Segment[]>();
 for(const d of [...visible,selected]) if(!segmentsByDate.has(iso(d))) segmentsByDate.set(iso(d),dateSegments(d,get,shifts));
 const segmentsFor=(d:Date)=>segmentsByDate.get(iso(d))??[];
 const timeFor=(day:Date)=>{const entry=get(day).item;return shiftTimeLabel(entry,shifts.find(x=>x.id===entry?.shift_code));};
 const timeline=itemTimeline(item,shift);
 const daySegments=segmentsFor(selected);
 const legend=calendarLegend(detail.kind,timeline);
 const duration=(n:number|null)=>n===null?"—":shiftDurationLabel(n);
 const flexibleBreak=detail.kind==='WORK' && !!legend.rest && !timeline.breakPlaced;
 const hasCarry=daySegments.some(t=>t.kind==='work')&&detail.kind!=='WORK';
 const background=(d:Date)=>segmentsFor(d).filter(t=>t.kind==='work').map((t,i)=><span key={i} className={styles.workShade} style={{left:`${t.from/14.4}%`,width:`${(t.to-t.from)/14.4}%`}} aria-hidden="true"/>);
 const cell=(d:Date,mini=false)=>{const k=get(d).kind;const label=`${iso(d)} ${labels[k]||k}${segmentsFor(d).some(t=>t.kind==='work')&&k!=='WORK'?' · ต่อเนื่องจากวันก่อน':''}`;return mini?<span key={iso(d)} className={styles.miniCell} data-kind={k} title={label}>{background(d)}<span className={styles.cellText}>{d.getUTCDate()}</span></span>:<button type="button" key={iso(d)} className={styles.cell} data-kind={k} aria-label={`${label}${k==='WORK'?` · ${timeFor(d)}`:''}`} aria-pressed={(detailOpen||!!renderEditor)&&iso(d)===dayKey} onClick={()=>{const sameDate=iso(d)===dayKey;setSelected(d);setCursor(d);setDetailOpen(open=>sameDate?!open:true);}}>{background(d)}<span className={styles.cellText}><strong>{d.getUTCDate()}</strong>{k==='WORK'&&<small className={styles.slot}>{timeFor(d).replace(' – ', ' | ')}</small>}<small className={styles.cellStatus}>{labels[k]||k}</small>{k!=='WORK'&&segmentsFor(d).some(t=>t.kind==='work')&&<small className={styles.cellStatus}>ต่อเนื่องจากวันก่อน</small>}</span></button>;};
 const detailedTimeline=()=>{
   const rows=[{day:selected,segments:daySegments}];
   if(item?.shift_code||detail.kind==='WORK') for(let i=1;i<timeline.dayCount;i++){const segments=clipSegments(timeline.segments,i*DAY_MINUTES);if(segments.length)rows.push({day:add(selected,i),segments});}
   return <div className={styles.timeline}>
     {mode!=='DAY'&&<button type="button" className={styles.timelineClose} aria-label="ปิดรายละเอียดวัน" title="ปิดรายละเอียดวัน" onClick={()=>setDetailOpen(false)}><X size={16} aria-hidden="true"/></button>}
     {rows.map(({day,segments})=><div className={styles.timelineDay} key={iso(day)}><strong>{fmt(day,{weekday:'long',day:'numeric',month:'short'})}</strong><div className={styles.track} role="img" aria-label={`ช่วงเวลาทำงาน ${iso(day)}`}>{(['work','rest','ot'] as const).flatMap(kind=>segments.filter(t=>t.kind===kind).map((t,i)=><span key={`${kind}-${i}`} className={`${styles.segment} ${styles[kind]}`} style={{left:`${t.from/14.4}%`,width:`${(t.to-t.from)/14.4}%`}}/>))}</div><div className={styles.axis}>{['00:00','06:00','12:00','18:00','24:00'].map(t=><span key={t}>{t}</span>)}</div></div>)}
     <div className={styles.legend} aria-label="ระยะเวลาของกะที่เริ่มในวันที่เลือก">
       <span><i className={styles.work} aria-hidden="true"/>{duration(legend.work)} - เวลาทำงาน</span>
       <span title={flexibleBreak?'ไม่ระบุช่วงเวลาพัก':undefined}><i className={styles.rest} aria-hidden="true"/>{legend.rest===null?'—':`${legend.rest} นาที`} - เวลาพัก{flexibleBreak&&<small className={styles.legendHint}> (ไม่ระบุช่วงเวลา)</small>}</span>
       <span><i className={styles.ot} aria-hidden="true"/>{legend.actualOT?'ตามจริง':duration(legend.ot)} - OT</span>
     </div>
     {detail.kind==='WORK'&&timeline.gross===null&&<p className={styles.note}>ไม่สามารถแสดงช่วงเวลาทำงานได้</p>}
     {detail.kind==='WORK'&&timeline.input.overtime_mode==='ADDITIONAL'&&<p className={styles.note}>OT ตามจริง ไม่แสดงช่วงเวลาล่วงหน้า</p>}
     {hasCarry&&<p className={styles.note}>มีช่วงเวลาทำงานต่อเนื่องจากวันก่อน (ไม่นับรวมในระยะเวลากะของวันที่เลือก)</p>}
   </div>;
 };
 return <div className={`${styles.root} notranslate`} translate="no">
 {!hideInfo && <section className={styles.info}><div className={styles.identity}><div><h3>{s.name}</h3><span>{s.code}</span></div><strong>{s.is_active?(s.lifecycle_status==='PUBLISHED'?'เผยแพร่แล้ว':s.lifecycle_status):'ปิดใช้งาน'}</strong></div><dl className={styles.meta}>{[['ช่วง',`${s.period_count} ${units[s.period_type]}`],['รูปแบบ',s.design_type==='CUSTOM'?'กำหนดเอง':'คงที่'],...(s.period_start?[[s.repeat_enabled?'วันที่อ้างอิงรอบ':'วันที่เริ่มรูปแบบ',s.period_start]]:[]),...(s.period_end?[['วันที่สิ้นสุดรูปแบบ',s.period_end]]:[]),['การทำซ้ำ',s.repeat_enabled?`ทุก ${s.repeat_interval} ${units[s.period_type]}`:'ไม่ทำซ้ำ']].map(([k,v])=><div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl></section>}
 {!hideHeading && <h3 className={styles.heading}><CalendarDays size={18}/><span>รูปแบบตารางงาน</span></h3>}
 {!s.period_start && (!s.repeat_enabled || s.repeat_interval>1 || s.period_type==='WEEK' && s.period_count>1) && <label className={styles.anchor}><span>วันที่เริ่มสมมติสำหรับรอบตาราง</span> <input type="date" value={anchorText} onChange={e=>{if(validDate(e.target.value)){setAnchor(e.target.value);setCursor(date(e.target.value));setSelected(date(e.target.value));setDetailOpen(false);}}}/></label>}
 {s.period_type==='YEAR'&&<p className={styles.note}>แม่แบบรายปีใช้วันที่จริงของปีที่เลือก ไม่ทำซ้ำอัตโนมัติในปีถัดไป</p>}
 <div className={styles.periodToolbar}>
 <div className={styles.periodSelector}><div className={styles.periodLabel} aria-live="polite">ช่วงเวลา : <strong>{periodLabels[fromYear ? "YEAR" : mode]}</strong></div><div className={styles.tabs} role="group" aria-label="เลือกช่วงเวลา">{(['DAY','WEEK','MONTH','YEAR'] as const).map(k=>{const Icon=periodIcons[k];return <button type="button" key={k} aria-label={periodLabels[k]} title={periodLabels[k]} aria-pressed={(fromYear ? "YEAR" : mode)===k} onClick={()=>{setFromYear(false);setMode(k);setSelected(cursor);setDetailOpen(false);}}><Icon size={20} strokeWidth={1.8} aria-hidden="true"/></button>;})}</div></div>
 <div className={styles.summary}>{Object.keys(labels).filter(k=>counts[k]||k==='WORK'||k==='OFF').map(k=><div key={k} data-kind={k}><span>{labels[k]}</span><strong>{`${counts[k]||0} วัน`}</strong></div>)}</div>
 </div>
 <div className={styles.navRow}>{fromYear&&mode==='MONTH'&&<button type="button" className={styles.yearReturn} aria-label="กลับไปดูรายปี" title="กลับไปดูรายปี" onClick={()=>{setFromYear(false);setMode('YEAR');setDetailOpen(false);}}><Calendars size={20} aria-hidden="true"/></button>}<div className={styles.nav}><button type="button" onClick={()=>move(-1)} aria-label="ก่อนหน้า"><ChevronLeft size={18}/></button><strong>{mode==='YEAR'?fmt(cursor,{year:'numeric'}):mode==='MONTH'?monthName(cursor):mode==='WEEK'?`${fmt(week[0],{day:'numeric',month:'short'})} – ${fmt(week[6],{day:'numeric',month:'short',year:'numeric'})}`:fmt(cursor,{day:'numeric',month:'long',year:'numeric'})}</strong><button type="button" onClick={()=>move(1)} aria-label="ถัดไป"><ChevronRight size={18}/></button></div></div>
 {mode==='WEEK'&&s.period_type==='WEEK'&&s.period_count>1&&<p className={styles.note}>{`รอบ ${s.period_count} สัปดาห์ · เริ่ม ${iso(anchor)}`}</p>}
 {mode==='YEAR'?<div key="year" className={styles.year}>{Array.from({length:12},(_,i)=>{const d=new Date(Date.UTC(cursor.getUTCFullYear(),i,1));const dates=monthDates(d);return <button type="button" key={i} className={styles.month} onClick={()=>{setFromYear(true);setMode('MONTH');setCursor(d);setSelected(d);setDetailOpen(false);}}><strong>{fmt(d,{month:'long'})}</strong><div className={styles.miniGrid}>{['จ','อ','พ','พฤ','ศ','ส','อา'].map(w=><span key={w} className={styles.miniWeekday}>{w}</span>)}{Array.from({length:weekday(d)-1},(_,j)=><span key={'empty'+j}/>)}{dates.map(x=>cell(x,true))}</div><small>{`${dates.filter(x=>get(x).kind==='WORK').length} วันทำงาน`}</small></button>;})}</div>:mode==='DAY'?detailedTimeline():<div key={mode} className={styles.grid} data-mode={mode}>{(mode==='MONTH'||mode==='WEEK')&&days.map((d,i)=><span className={styles.dayTitle} key={d} aria-label={d}><span className={styles.longDay}>{d}</span><span className={styles.shortDay} aria-hidden="true">{shortDays[i]}</span></span>)}{mode==='MONTH'&&Array.from({length:weekday(monthStart(cursor))-1},(_,i)=><span key={'empty'+i}/>)}{visible.map(d=>cell(d))}</div>}
 {mode!=='DAY'&&detailOpen&&detailedTimeline()}
 {renderEditor && <div className={styles.editor}>{renderEditor(selected,item)}</div>}
 </div>;
}
