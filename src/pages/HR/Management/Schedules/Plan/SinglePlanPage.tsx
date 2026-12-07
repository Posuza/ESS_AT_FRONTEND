import { useState } from "react";
import ConfirmActionDialog from "@/components/Management/Modal/ConfirmActionDialog";
import { ChevronLeft, ChevronRight, Save, Lock, Unlock, Plus, Pencil, Copy, Check, X } from "lucide-react";
import { itemTimeline, clipSegments, calendarLegend, DAY_MINUTES } from "@/utils/schedules/calendarTimeline";
import { add, bangkokToday, date, iso, monthDates, monthMove, monthStart, validDate, weekday } from "@/utils/schedules/scheduleCalendar.utils";
import { build, exact, keyWeekday, keysFor, needsPatternAnchor, range, type Config, type Design, type DayRule, type Rules } from "@/utils/schedules/planBuilder.utils";
import { loadEdit, preserveWindow, type ExistingSchedule, type InitialEdit, type EditPayload } from "@/utils/schedules/planEdit.utils";
import type { Design as PlanningDesign, Shift as PlanningShift } from "@/utils/schedules/planning.types";
import { designOptions as options } from "@/components/Management/Schedules/DesignTypeLabel";
import { designLabels } from "@/utils/schedules/designType.utils";
import SinglePlanningEditor from "@/components/Management/Schedules/SinglePlanningEditor";
import s from "@/components/Management/Schedules/PlanningLayout.module.css";
import styles from "./SinglePlanPage.module.css";

type Shift = {id:string;name:string;code?:string;start:string;end:string;is_active:boolean;shift_type?:string;crosses_midnight?:boolean;break_minutes?:number;break_start_time?:string|null;break_end_time?:string|null};
type BuilderProps = { shifts:Shift[]; codes:string[]; existingNames?:string[]; busy:boolean; onCancel:()=>void; onSave:(payload:ReturnType<typeof build>)=>Promise<void>; editSchedule?:ExistingSchedule; initial?:InitialEdit; onUpdate?:(payload:EditPayload)=>Promise<void>; designLibrary?:boolean; onAddShift?:(callback:(id:string)=>void)=>void };
const names=["จันทร์","อังคาร","พุธ","พฤหัสบดี","ศุกร์","เสาร์","อาทิตย์"];
const off:DayRule={type:"OFF",shift_code:null,work_mode:null};
const fmt=(d:Date,opts:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat("th-TH",{...opts,timeZone:"UTC"}).format(d);
const today=bangkokToday();
const monday=iso(add(today,(8-weekday(today))%7));
function PlanBuilder({shifts,existingNames=[],busy,onCancel,onSave,editSchedule,initial,onUpdate,designLibrary,onAddShift}:BuilderProps){
 const code=editSchedule?.code??"AUTO"; const [name,setName]=useState(editSchedule?.name??"");
 const [c,setC]=useState<Config>(initial?.config??{design:"Weekly",weeks:1,start:monday,end:"",repeat:"regular",interval:"2",year:today.getUTCFullYear(),rangeStart:iso(today),rangeEnd:iso(today)});
 const [rules,setRules]=useState<Rules>(initial?.rules??{}); const [selected,setSelected]=useState("1:1"); const [month,setMonth]=useState(monthStart(validDate(initial?.config.rangeStart)||today));
 const [yearOverview,setYearOverview]=useState(true); const [week,setWeek]=useState(1); const [notice,setNotice]=useState("");
 const selectableOptions=options.filter(({name})=>!designLibrary||name!=="Custom"||c.design==="Custom");
 const [patternsExpanded,setPatternsExpanded]=useState(false);
 const [patternLocked,setPatternLocked]=useState(true);
 const [pendingDesign,setPendingDesign]=useState<Design|null>(null);
 const [enabled,setEnabled]=useState(editSchedule?.is_active??true); const [reason,setReason]=useState("");
 const active=shifts.filter(x=>x.is_active); const available=shifts.filter(x=>x.is_active||Object.values(initial?.rules??{}).some(r=>r.shift_code===x.id)); const keys=keysFor(c); const current=keys.includes(selected)?selected:keys[0]||"";
 const unit=c.design==="Daily"?"วัน":c.design==="Weekly"?"สัปดาห์":"เดือน";
 const [dayVisible,setDayVisible]=useState(false);
 const [editingDay,setEditingDay]=useState<string|null>(null);
 const [draftRule,setDraftRule]=useState<DayRule|undefined>(undefined);
 const isEditing=editingDay===current;
 const rule=isEditing?draftRule:rules[current];
 const openDay=()=>{setDraftRule(rules[current]?{...rules[current]}:undefined);setEditingDay(current);};
 const closeDay=()=>{setEditingDay(null);setDraftRule(undefined);};
 const [copySource,setCopySource]=useState<string|null>(null);
 const [targets,setTargets]=useState<string[]>([]);
 const [overwrite,setOverwrite]=useState(false);
 const complete=(r:DayRule|undefined)=>!!r&&(r.type!=="WORK"||!!r.shift_code);
 const copyRule=copySource?rules[copySource]:undefined;
 const copying=!!copySource&&keys.includes(copySource)&&complete(copyRule);
 const canCopy=complete(rule)&&(!rule?.shift_code||active.some(x=>x.id===rule.shift_code));
 const endCopy=()=>{setCopySource(null);setTargets([]);setOverwrite(false);};
 const toggleTarget=(key:string)=>{if(key!==copySource)setTargets(old=>old.includes(key)?old.filter(k=>k!==key):[...old,key]);};
 const applyCopy=()=>{if(!copying||!copyRule||busy)return;setRules(old=>{const next={...old};for(const k of targets){if(keys.includes(k)&&k!==copySource&&(!complete(old[k])||overwrite))next[k]={...copyRule};}return next;});endCopy();};
 const chooseTargets=(office:boolean)=>setTargets(keys.filter(k=>k!==copySource&&!complete(rules[k])&&(!office||(keyWeekday(k)!==null&&Number(keyWeekday(k))<=5))));
 const unitLabel=c.design==="Weekly"&&c.weeks>1?`รอบ ${c.weeks} สัปดาห์`:unit;
 const missing=keys.filter(k=>!rules[k]||rules[k].type==="WORK"&&!rules[k].shift_code).length;
 const edit=(patch:Partial<DayRule>)=>setDraftRule(old=>({... (old||off),...patch}));
 const commitDay=()=>{if(!isEditing||busy|| (draftRule&&!complete(draftRule)))return;setRules(old=>{const next={...old};if(draftRule)next[current]=draftRule;else delete next[current];return next;});closeDay();};
 const applyDesign=(design:Design)=>{setDayVisible(false);endCopy();setEditingDay(null);setPatternLocked(true);setPatternsExpanded(false);setYearOverview(true);setRules({});setWeek(1);setSelected("");setNotice("");setMonth(design==="Yearly"?date(`${c.year}-01-01`):monthStart(today));setC(old=>({...old,design,weekdayFallback:false,start:design==="Weekly"?monday:iso(today),end:"",repeat:"regular",interval:"2"}));};
 const [nameFocused,setNameFocused]=useState(false);
 const normalizeName=(v:string)=>v.trim().toLowerCase();
 const needle=normalizeName(name);
 const matchingNames=needle?existingNames.filter(v=>normalizeName(v).includes(needle)).sort((a,b)=>Number(normalizeName(b)===needle)-Number(normalizeName(a)===needle)||Number(normalizeName(b).startsWith(needle))-Number(normalizeName(a).startsWith(needle))).slice(0,5):[];
 const duplicateName=!!needle&&existingNames.some(v=>normalizeName(v)===needle);
 const switchDesign=(design:Design)=>{if(busy||patternLocked||design===c.design||!selectableOptions.some(o=>o.name===design))return;if(Object.keys(rules).length){setPendingDesign(design);return;}applyDesign(design);};
 const confirmDesign=()=>{if(busy||patternLocked||!pendingDesign)return;applyDesign(pendingDesign);setPendingDesign(null);};
 const setRange=(patch:Partial<Config>)=>{setDayVisible(false);endCopy();setEditingDay(null);setYearOverview(true);const next={...c,...patch};setC(next);setSelected("");const start=range(next)[0];if(/^\d{4}-\d{2}-\d{2}$/.test(start)&&Number.isFinite(date(start).getTime()))setMonth(monthStart(date(start)));};
 const initials=["จ","อ","พ","พฤ","ศ","ส","อา"];
 const workSegments=(key:string)=>{
   const r=rules[key]; if(r?.type!=="WORK"||!r.shift_code)return [];
   const shift=shifts.find(x=>x.id===r.shift_code);
   return itemTimeline({ ...r, match_type:"DATE", specific_date:null, cycle_week:null, weekday:null },shift).segments.filter(x=>x.kind==="work");
 };
 const previousKey=(key:string)=>{
   if(key==="daily")return c.repeat==="regular"?key:"";
   if(exact(c.design)){const prev=iso(add(date(key),-1));return keys.includes(prev)?prev:"";}
   const [group,day]=key.split(":"); const n=Number(day);
   if(n>1)return `${group}:${n-1}`;
   if(c.design==="Weekly")return Number(group)>1?`${Number(group)-1}:7`:c.repeat==="regular"?`${c.weeks}:7`:"";
   return ""; // Monthly groups are day-of-month bands, not consecutive weeks.
 };
 const monthlyKey=(d:Date)=>`${Math.floor((d.getUTCDate()-1)/7)+1}:${weekday(d)}`;
 const tile=(key:string,label:string,calendarDay?:Date)=>{
   const r=rules[key];const shift=shifts.find(x=>x.id===r?.shift_code);
   const kind=r?.type==="WORK"&&!shift?"UNKNOWN":r?.type||"UNKNOWN";
   const prev=calendarDay&&c.design==="Monthly"?monthlyKey(add(calendarDay,-1)):previousKey(key);
   const segments=[...clipSegments(workSegments(key),0),...clipSegments(workSegments(prev),DAY_MINUTES)];
   const title=`${label}: ${kind==="WORK"?`${shift?.name??""} ${r?.planned_start_time||shift?.start||""} – ${r?.planned_end_time||shift?.end||""}`:kind==="OFF"?"วันหยุด":kind==="HOLIDAY"?"นักขัตฤกษ์":"ยังไม่กำหนด"}`;
   return <button type="button" key={calendarDay?iso(calendarDay):key} disabled={busy} className={styles.tile} data-kind={kind} data-has-work={segments.length>0} aria-pressed={copying?targets.includes(key):dayVisible&&current===key} data-copy-target={copying&&targets.includes(key)} data-copy-source={copying&&copySource===key} aria-label={title} title={title} translate="no" onClick={()=>{if(copying){toggleTarget(key);return;}if(dayVisible&&current===key){closeDay();setDayVisible(false);return;}closeDay();setSelected(key);setDayVisible(true);if(c.design==="Yearly"&&yearOverview){setMonth(monthStart(date(key)));setYearOverview(false);}}}>{segments.map((seg,i)=><i key={i} className={styles.tileShade} style={{left:`${seg.from/14.4}%`,width:`${(seg.to-seg.from)/14.4}%`}} aria-hidden="true"/>)}<strong>{label}</strong>{copying&&targets.includes(key)&&<Check className={styles.copyCheck} size={12} aria-hidden="true"/>}</button>;
 };
 const moveMonth=(n:number)=>{if(!copying)setDayVisible(false);closeDay();const next=monthMove(month,n);setMonth(next);setSelected(monthDates(next).map(iso).find(k=>keys.includes(k))||"");};
 const openMonth=(d:Date)=>{if(!copying)setDayVisible(false);closeDay();setMonth(monthStart(d));setSelected(c.design==="Monthly"?monthlyKey(d):iso(d));setYearOverview(false);};
 const monthGrid=(d:Date,monthly=false)=><div className={styles.seven}>{initials.map(n=><span key={n} translate="no" className={styles.calendarWeekday}>{n}</span>)}{Array.from({length:weekday(monthStart(d))-1},(_,i)=><span key={`blank${i}`}/>)}{monthDates(d).map(day=>monthly?tile(monthlyKey(day),String(day.getUTCDate()),day):keys.includes(iso(day))?tile(iso(day),String(day.getUTCDate())):<span key={iso(day)} className={styles.outside}>{day.getUTCDate()}</span>)}</div>;
 const monthlyMove=(n:number)=>{if(!copying)setDayVisible(false);closeDay();const next=monthMove(month,n);setMonth(next);setSelected(monthlyKey(next));};
 const selectedShift=shifts.find(x=>x.id===rule?.shift_code);
 const selectedTimeline=itemTimeline(rule?{...rule,match_type:"DATE",specific_date:null,cycle_week:null,weekday:null}:undefined,selectedShift);
 const totals=calendarLegend(rule?.type??"UNKNOWN",selectedTimeline);
 const duration=(n:number|null)=>n===null?"ไม่ระบุ":`${Math.floor(n/60)?`${Math.floor(n/60)} ชม. `:""}${n%60||n===0?`${n%60} นาที`:""}`.trim();
 const dailyTimeline=<div className={styles.selectedTimeline}><button type="button" className={styles.selectedTimelineClose} aria-label="ปิดรายละเอียดวัน" title="ปิด" disabled={busy} onClick={()=>{closeDay();endCopy();setDayVisible(false);}}><X size={16} aria-hidden="true"/></button><strong>{current==="daily"?"ทุกวันที่ใช้แม่แบบ":exact(c.design)?fmt(date(current),{weekday:"long",day:"numeric",month:"long",year:"numeric"}):`${current.startsWith("fallback:")?"วันเริ่มต้น":`${c.design==="Monthly"?"ช่วง":"สัปดาห์"} ${current.split(":")[0]}`} · ${names[Number(current.split(":")[1])-1]}`}</strong>{Array.from({length:Math.max(1,selectedTimeline.dayCount)},(_,day)=><div key={day}>{selectedTimeline.dayCount>1&&<small>วัน{day+1}</small>}<div className={styles.selectedTrack}>{clipSegments(selectedTimeline.segments,day*DAY_MINUTES).map((seg,i)=><i key={i} data-kind={seg.kind} style={{left:`${seg.from/14.4}%`,width:`${(seg.to-seg.from)/14.4}%`}}/>)}</div><div className={styles.selectedTicks}>{["00:00","06:00","12:00","18:00","24:00"].map(h=><span key={h}>{h}</span>)}</div></div>)}<div className={styles.selectedLegend}><span data-kind="work">{duration(totals.work)} · เวลาทำงาน</span><span data-kind="rest">{duration(totals.rest)} · เวลาพัก</span><span data-kind="ot">{totals.actualOT?"ตามจริง":duration(totals.ot)} · OT</span></div></div>;
 const [rangeStart,rangeEnd]=range(c);
 const submit=async()=>{setNotice("");try{if(duplicateName)throw Error("ชื่อนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น");if(keys.some(k=>!!rules[k]?.shift_code&&!active.some(x=>x.id===rules[k].shift_code&&(x.shift_type??"WORK")===rules[k].type)&&initial?.rules[k]?.shift_code!==rules[k].shift_code))throw Error("เลือกกะที่ใช้งานสำหรับทุกวันทำงาน");const payload=build(c,rules,code,name,!!editSchedule);if(editSchedule&&initial&&onUpdate){if(reason.trim().length<8)throw Error("ระบุเหตุผลการแก้ไขอย่างน้อย 8 ตัวอักษร");await onUpdate({...preserveWindow(payload,editSchedule,initial.config,c),is_active:enabled,reason:reason.trim(),expected_updated_at:editSchedule.updated_at??null});}else await onSave(payload);}catch(e){setNotice(e instanceof Error?e.message:"ไม่สามารถบันทึกแม่แบบ");}};
 return <>
 <ConfirmActionDialog open={pendingDesign!==null} title="เปลี่ยนรูปแบบแม่แบบหรือไม่?" description={`เปลี่ยนจาก ${designLabels[c.design]} เป็น ${designLabels[pendingDesign??c.design]}? รูปแบบวัน กะงาน และการเกิดซ้ำเดิมจะถูกล้าง แต่รหัสและชื่อแม่แบบจะคงเดิม`} cancelLabel="ใช้รูปแบบเดิม" confirmLabel="เปลี่ยนรูปแบบ" busy={busy} onCancel={()=>setPendingDesign(null)} onConfirm={confirmDesign}/>
 <section className={`${s.section} ${styles.identitySection}`}><h3>{designLibrary?"ข้อมูลแม่แบบ":"ข้อมูลตารางงาน"}</h3><div className={`${s.formGrid} ${s.identityGrid} ${styles.identityFields}`}><label><span>รหัสแม่แบบ</span><input readOnly value={editSchedule?`#${code}`:"#ST-XXXXX"} /></label><div className={styles.nameField}><label><span>ชื่อแม่แบบ *</span><input disabled={busy} value={name} maxLength={100} autoComplete="off" aria-invalid={duplicateName} onFocus={()=>setNameFocused(true)} onBlur={()=>setNameFocused(false)} onChange={e=>setName(e.target.value)} placeholder="ระบุชื่อแม่แบบ"/></label>{(nameFocused||duplicateName)&&matchingNames.length>0&&<div className={styles.namePopup} role="status">{matchingNames.map((v,i)=><div key={`${v}-${i}`} className={normalizeName(v)===needle?styles.duplicateName:undefined}>{v}</div>)}{duplicateName&&<div className={styles.nameWarning}>ชื่อนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น</div>}</div>}</div></div></section>
 <section className={s.section}><h3>รูปแบบแม่แบบ</h3><div className={styles.body}><p>เลือกรูปแบบแม่แบบเพื่อใช้สร้างตารางงานพนักงานภายหลัง ยังไม่ใช่การมอบหมายหรือเผยแพร่ตารางงาน</p>
 {!patternsExpanded && <div className={styles.designToolbar} role="group" aria-label="เลือกรูปแบบแม่แบบ" translate="no">
   {selectableOptions.map(({name,Icon}) => <button type="button" key={name} className={styles.designTool} disabled={busy||patternLocked} aria-pressed={c.design===name} aria-label={designLabels[name]} title={designLabels[name]} onClick={()=>switchDesign(name)}><Icon size={19} aria-hidden="true"/></button>)}
 </div>}
 <div className={styles.designs} data-expanded={patternsExpanded} role="group" aria-label="รูปแบบแม่แบบตารางงาน">{selectableOptions.filter(({name})=>patternsExpanded||name===c.design).map(({name,Icon,help})=><div className={styles.designCardShell} key={name}><button type="button" disabled={busy||patternLocked} className={styles.design} aria-pressed={c.design===name} aria-expanded={name===c.design?patternsExpanded:undefined} onClick={()=>{if(patternLocked)return;if(name===c.design){setPatternLocked(true);setPatternsExpanded(false);return;}switchDesign(name);}}><span className={styles.patternHeading}><Icon size={24}/><strong>{designLabels[name]}</strong></span><small>{help}</small></button>{name===c.design&&<button type="button" className={styles.patternLock} disabled={busy} aria-label={patternLocked?"ปลดล็อกรูปแบบแม่แบบ":"ล็อกรูปแบบแม่แบบ"} aria-pressed={patternLocked} title={patternLocked?"ปลดล็อก":"ล็อก"} onClick={()=>{setPatternLocked(!patternLocked);setPatternsExpanded(patternLocked);setPendingDesign(null);}}>{patternLocked?<Lock size={14} aria-hidden="true"/>:<Unlock size={14} aria-hidden="true"/>}</button>}</div>)}</div>{c.design==="Weekly"&&<label className={styles.inline}>จำนวนสัปดาห์ในรอบ<select disabled={busy} value={c.weeks} onChange={e=>{const weeks=Number(e.target.value);setDayVisible(false);endCopy();setEditingDay(null);setC(old=>({...old,weeks,repeat:old.repeat==="custom"?"regular":old.repeat}));setWeek(1);setSelected("1:1");}}>{Array.from({length:52},(_,i)=><option key={i+1} value={i+1}>{i+1} สัปดาห์</option>)}</select></label>}</div></section>
 <section className={s.section}><h3>ขอบเขตเวลาและการเกิดซ้ำ</h3><div className={styles.body}>
 {exact(c.design)?<> {c.design==="Yearly"&&<label className={styles.inline}>ปีปฏิทิน<select disabled={busy} value={c.year} onChange={e=>setRange({year:Number(e.target.value)})}>{Array.from({length:11},(_,i)=>today.getUTCFullYear()-2+i).map(y=><option key={y}>{y}</option>)}</select></label>}
 {c.design==="Custom"&&<div className={styles.two}><label>วันที่เริ่ม<input disabled={busy} type="date" value={c.rangeStart} onChange={e=>setRange({rangeStart:e.target.value})}/></label><label>วันที่สิ้นสุด<input disabled={busy} type="date" min={c.rangeStart} value={c.rangeEnd} onChange={e=>setRange({rangeEnd:e.target.value})}/></label></div>}
<p>ช่วงวันที่ของรูปแบบแม่แบบ ไม่ใช่ช่วงมอบหมายพนักงาน</p></>:<>
 <fieldset className={styles.radios}><legend>กำหนดความถี่ของรูปแบบ</legend>{(["regular","once",...(c.design!=="Weekly"||c.weeks===1?["custom"]:[])] as Config["repeat"][]).map(v=><label key={v}><input disabled={busy} type="radio" name="schedule-repeat" checked={c.repeat===v} onChange={()=>setC(old=>({...old,repeat:v}))}/><span>{v==="regular"?`ทุก${unitLabel}`:v==="once"?"หนึ่งรอบปฏิทิน":"กำหนดช่วงเอง"}</span></label>)}</fieldset>
 {c.repeat==="custom"&&<label className={styles.inline}>เกิดซ้ำทุก <input disabled={busy} type="number" min={1} max={100} value={c.interval} onChange={e=>setC(old=>({...old,interval:e.target.value}))}/><span>{unit}</span></label>}
 {needsPatternAnchor(c)&&<><label className={styles.inline}>{c.repeat==="once"?"วันที่เริ่มรอบ":"วันอ้างอิงรอบ"}<input type="date" disabled={busy} value={c.start} onChange={e=>setC(old=>({...old,start:e.target.value}))}/></label><p>{c.design==="Weekly"?"เลือกวันจันทร์เป็นวันเริ่มรอบ ":""}{c.repeat==="once"?"รูปแบบสิ้นสุดเมื่อครบรอบ":"ใช้เป็นวันอ้างอิงการเกิดซ้ำ ไม่ใช่วันเริ่มมอบหมายพนักงาน"}</p></>}
 {editSchedule&&(editSchedule.period_start||editSchedule.period_end)&&initial&&JSON.stringify(c)===JSON.stringify(initial.config)&&!needsPatternAnchor(c)&&<p>ช่วงวันที่แม่แบบเดิม: {editSchedule.period_start||"--:--:--"} – {editSchedule.period_end||"--:--:--"}. คงไว้หากไม่เปลี่ยนการเกิดซ้ำ</p>}<p>กำหนดช่วงวันที่ของพนักงานในเมนูตารางงาน รอบการเกิดซ้ำเริ่มตามวันที่เริ่มตารางงาน หากไม่มีวันอ้างอิงเดิม</p></>}
 </div></section>
 <section className={s.section}><h3>รูปแบบวันทำงาน</h3><div className={styles.body}>
 <p>{c.design==="Monthly"?"เลือกวันที่ในปฏิทินเพื่อกำหนดกฎตามช่วงวันที่และวันในสัปดาห์":c.design==="Daily"?"กำหนดรูปแบบเดียวสำหรับทุกวันที่ใช้แม่แบบ":exact(c.design)?"เลือกแต่ละวันเพื่อกำหนดกะหรือวันหยุดในช่วงวันที่นี้":"เลือกวันเพื่อกำหนดกะ แต่ละสัปดาห์ในรอบกำหนดต่างกันได้"}</p>
 <div className={styles.counts}><div data-kind="WORK"><span>ทำงาน</span><strong>{keys.filter(k=>rules[k]?.type==="WORK"&&!!rules[k].shift_code).length}</strong></div><div data-kind="OFF"><span>หยุด / นักขัตฤกษ์</span><strong>{keys.filter(k=>rules[k]?.type==="OFF"||rules[k]?.type==="HOLIDAY").length}</strong></div><div><span>{c.design==="Monthly"?"กฎที่ยังไม่กำหนด":"ยังไม่กำหนด"}</span><strong>{missing}</strong></div></div>
 {c.design==="Daily"?tile("daily","ทุกวันที่ใช้แม่แบบ"):c.design==="Weekly"?<>{c.weeks>1&&<div className={styles.nav}><button type="button" aria-label="สัปดาห์ก่อน" disabled={busy||week<=1} onClick={()=>{if(!copying)setDayVisible(false);closeDay();setWeek(week-1);setSelected(`${week-1}:1`);}}><ChevronLeft size={16}/></button><strong translate="no">สัปดาห์ {week}/{c.weeks}</strong><button type="button" aria-label="สัปดาห์ถัดไป" disabled={busy||week>=c.weeks} onClick={()=>{if(!copying)setDayVisible(false);closeDay();setWeek(week+1);setSelected(`${week+1}:1`);}}><ChevronRight size={16}/></button></div>}<div className={styles.seven}>{initials.map((n,i)=>tile(`${week}:${i+1}`,n))}</div></>:c.design==="Monthly"?<>
 <div className={styles.nav}><button type="button" aria-label="เดือนก่อน" disabled={busy} onClick={()=>monthlyMove(-1)}><ChevronLeft size={16}/></button><strong>{fmt(month,{month:"long",year:"numeric"})}</strong><button type="button" aria-label="เดือนถัดไป" disabled={busy} onClick={()=>monthlyMove(1)}><ChevronRight size={16}/></button></div>
 {monthGrid(month,true)}
 {c.weekdayFallback&&<details className={styles.extraRules}><summary>กฎสำรองตามวันในสัปดาห์</summary><div className={styles.seven}>{initials.map((n,i)=>tile(`fallback:${i+1}`,n))}</div></details>}
 </>:c.design==="Yearly"&&yearOverview?<>
 <div className={styles.nav}><button type="button" aria-label="ปีก่อน" disabled={busy||c.year<=today.getUTCFullYear()-2} onClick={()=>setRange({year:c.year-1})}><ChevronLeft size={16}/></button><strong>{fmt(date(`${c.year}-01-01`),{year:"numeric"})}</strong><button type="button" aria-label="ปีถัดไป" disabled={busy||c.year>=today.getUTCFullYear()+8} onClick={()=>setRange({year:c.year+1})}><ChevronRight size={16}/></button></div>
 <div className={styles.yearGrid}>{Array.from({length:12},(_,i)=>{const d=new Date(Date.UTC(c.year,i,1));const dates=monthDates(d);return <div className={styles.yearMonth} key={i}><button type="button" className={styles.monthOpen} disabled={busy} onClick={()=>openMonth(d)}>{fmt(d,{month:"long"})}<ChevronRight size={14}/></button>{monthGrid(d)}<small>{dates.filter(x=>rules[iso(x)]?.type==="WORK"&&!!rules[iso(x)]?.shift_code).length} วันทำงาน</small></div>;})}</div>
 </>:<>{!keys.length?<p role="alert">เลือกช่วงวันที่ไม่เกิน 366 วัน</p>:<>{c.design==="Yearly"&&<button type="button" className={styles.yearBack} onClick={()=>{if(!copying)setDayVisible(false);closeDay();setYearOverview(true);}}>กลับไปมุมมองรายปี</button>}<div className={styles.nav}><button type="button" aria-label="เดือนก่อน" disabled={busy||iso(month)<=rangeStart.slice(0,7)+"-01"} onClick={()=>moveMonth(-1)}><ChevronLeft size={20}/></button><strong>{fmt(month,{month:"long",year:"numeric"})}</strong><button type="button" aria-label="เดือนถัดไป" disabled={busy||iso(month)>=rangeEnd.slice(0,7)+"-01"} onClick={()=>moveMonth(1)}><ChevronRight size={20}/></button></div>{monthGrid(month)}</>}</>}
 {current&&dayVisible&&<>
 {dailyTimeline}
 <div className={styles.editor}>
 <div className={styles.dayEditorHead}><strong>รายการกะงาน</strong><div className={styles.dayActions}>
 {!copying&&(isEditing||complete(rule))&&<button type="button" disabled={busy} aria-label={isEditing?"ปิดตัวแก้ไข":"แก้ไขวัน"} onClick={isEditing?closeDay:openDay}>{isEditing?<X size={16}/>:<Pencil size={16}/>}</button>}
 {!copying&&!isEditing&&canCopy&&keys.length>1&&<button type="button" disabled={busy} aria-label="คัดลอกวัน" onClick={()=>{setEditingDay(null);setCopySource(current);setTargets([]);setOverwrite(false);}}><Copy size={16}/></button>}
 </div></div>
 {copying?<div className={styles.copyPanel}><p>เลือกวันที่ต้องการคัดลอกจากปฏิทิน ({targets.length})</p><div className={styles.buttons}><button type="button" disabled={busy} onClick={()=>chooseTargets(false)}>ทุกวันว่าง</button>{c.design!=="Daily"&&<button type="button" disabled={busy} onClick={()=>chooseTargets(true)}>วันว่าง จ.–ศ.</button>}<button type="button" disabled={busy} onClick={()=>setTargets([])}>ล้างการเลือก</button></div>{targets.some(k=>complete(rules[k]))&&<label className={styles.copyConfirm}><input type="checkbox" checked={overwrite} onChange={e=>setOverwrite(e.target.checked)}/> ยืนยันแทนที่วันที่กำหนดแล้ว</label>}<div className={styles.buttons}><button type="button" disabled={busy} onClick={endCopy}><X size={15}/> ยกเลิก</button><button type="button" disabled={busy||!targets.length||(!overwrite&&targets.every(k=>complete(rules[k])))} onClick={applyCopy}><Check size={15}/> นำไปใช้</button></div></div>:editingDay===current?<><div className={styles.three}><label>ประเภทวัน<select disabled={busy} value={rule?.type||""} onChange={e=>{const type=e.target.value as DayRule["type"];if(!type){setDraftRule(undefined);}else edit({...off,type,planned_start_time:null,planned_end_time:null});}}><option value="">ยังไม่กำหนด</option><option value="WORK">ทำงาน</option><option value="OFF">วันหยุด</option><option value="HOLIDAY">นักขัตฤกษ์</option></select></label>{rule&&<><label>กะงาน<select disabled={busy} value={rule.shift_code??""} onChange={e=>edit({shift_code:e.target.value||null,planned_start_time:null,planned_end_time:null})}><option value="">เลือกกะงาน</option>{available.filter(x=>(x.shift_type??"WORK")===rule.type&&(x.is_active||x.id===rule.shift_code)).map(x=><option key={x.id} value={x.id}>{x.code && x.code!==x.name ? `${x.code} · ` : ""}{x.name} ({x.start.slice(0,5)}–{x.end.slice(0,5)})</option>)}</select>{onAddShift&&rule.type==="WORK"&&<button type="button" disabled={busy} onClick={()=>onAddShift(id=>edit({shift_code:id,planned_start_time:null,planned_end_time:null}))}>+ เพิ่มกะ</button>}</label></>}</div>{editSchedule&&<label>หมายเหตุ<input disabled={busy||!rule} maxLength={255} value={rule?.reason??""} onChange={e=>{if(rule)edit({reason:e.target.value});}} /></label>}{editSchedule&&rule?.type==="WORK"&&(rule.planned_start_time||rule.planned_end_time)&&<p>เวลาที่กำหนดไว้เดิม: {rule.planned_start_time||"--:--"} – {rule.planned_end_time||"--:--"} (คงไว้จนกว่าจะเปลี่ยนกะ)</p>}<div className={styles.buttons}><button type="button" disabled={busy||!!draftRule&&!complete(draftRule)} onClick={commitDay}><Check size={15}/> เสร็จสิ้น</button></div></>:<div className={styles.assignedShiftList}>{complete(rule)?rule?.shift_code?<div className={styles.assignedShiftRow}><div><strong>{selectedShift?.name??"กะงาน"}</strong>{selectedShift?.code&&<small>#{selectedShift.code}</small>}<span>{rule.planned_start_time||selectedShift?.start.slice(0,5)||"--:--"} | {rule.planned_end_time||selectedShift?.end.slice(0,5)||"--:--"}</span></div><button type="button" disabled={busy} aria-label="แก้ไขกะงาน" onClick={openDay}><Pencil size={16}/></button></div>:<p>{rule?.type==="HOLIDAY"?"นักขัตฤกษ์":"วันหยุด"}</p>:<button type="button" className={styles.daySummary} disabled={busy} onClick={openDay}><Plus size={18}/> กำหนดกะงานหรือวันหยุด</button>}</div>}
 </div></>}
 </div></section>
 {editSchedule&&<section className={s.section}><h3>สถานะการใช้งาน</h3><div className={styles.body}><div className={s.statusControl}><strong>สถานะใช้งาน</strong><label className={s.statusToggle}><span>{enabled?"ใช้งาน":"ปิดใช้งาน"}</span><input type="checkbox" role="switch" aria-label="สถานะใช้งาน" checked={enabled} disabled={busy} onChange={e=>setEnabled(e.target.checked)}/><i aria-hidden="true"/></label></div><label>เหตุผลในการแก้ไข *<input disabled={busy} value={reason} maxLength={500} onChange={e=>setReason(e.target.value)} placeholder="อย่างน้อย 8 ตัวอักษร"/></label><p>การแก้ไขแม่แบบจะใช้ในการสร้างตารางครั้งต่อไป โปรดตรวจสอบก่อนบันทึก</p></div></section>}
 <div className={`${s.actions} ${styles.footerActions}`} translate="no"><div className={styles.feedback} aria-live="polite">{notice&&<p role="alert">{notice}</p>}{missing>0&&!editSchedule&&<p>ยังไม่ได้กำหนด {missing} วัน</p>}</div><button type="button" disabled={busy} onClick={onCancel}>ยกเลิก</button><button type="button" className={styles.save} disabled={busy||isEditing||copying||duplicateName||!name.trim()||(!editSchedule&&c.design==="Monthly"&&missing>0)} onClick={()=>void submit()}><Save size={16}/>{busy?"กำลังบันทึก…":editSchedule?"บันทึกการแก้ไข":"บันทึกแม่แบบ"}</button></div>
 </>;
}

type PageProps = {mode:"new"|"edit";busy:boolean;onBack:()=>void;design:PlanningDesign|null;shifts:PlanningShift[];codes:string[]; existingNames?:string[];onSave:(payload:ReturnType<typeof build>|EditPayload)=>Promise<void>;onAddShift?:(callback:(id:string)=>void)=>void};
export default function SinglePlanPage({mode,busy,onBack,design,shifts,codes,existingNames,onSave,onAddShift}:PageProps) {
  const initial=design?loadEdit(design):undefined;
  return <div className={styles.page}><SinglePlanningEditor kind="designs" mode={mode} busy={busy} onBack={onBack}>
    {design&&!initial?<section className={styles.unsupported}><h3>{design.code} · {design.name}</h3><p>รูปแบบนี้ยังไม่รองรับการแก้ไขโดยไม่สูญเสียข้อมูล กรุณาสร้างแม่แบบใหม่</p></section>
      :<PlanBuilder key={design?.id??"new"} designLibrary shifts={shifts} codes={codes} existingNames={existingNames} busy={busy} onCancel={onBack} onSave={onSave} editSchedule={design??undefined} initial={initial??undefined} onUpdate={onSave} onAddShift={onAddShift}/>}
  </SinglePlanningEditor></div>;
}
