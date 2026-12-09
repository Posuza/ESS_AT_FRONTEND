import { displayAttendanceCode } from "@/utils/attendanceCode";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { Calendar, CalendarClock, CalendarCog, CalendarDays, CalendarRange, ChevronLeft, ChevronRight, FileText, Repeat2, X } from "lucide-react";
import ScheduleAuditHistory from "./ScheduleAuditHistory";
import StatusBadge from "@/components/Management/StatusBadge";
import shell from "@/components/Management/Modal/WorkPlaceLocationDetailModal.module.css";
import ScheduleCalendar from "./ScheduleCalendar";
import { iso, monthDates, monthMove, monthStart, validDate, weekday, bangkokToday, type Schedule as PatternSchedule } from "@/utils/schedules/scheduleCalendar.utils";
import type { Data, Day, Design, Locations, Plan, Shift } from "@/utils/schedules/planning.types";
import c from "./PlanningDetailDialog.module.css";

type Detail = {kind:"designs";record:Design}|{kind:"schedules";record:Plan};
type Props = {detail:Detail;data:Data;shifts:Shift[];designs:Design[];onClose:()=>void};
const missing="--:--:--";
const dayNames:Record<string,string>={WORK:"ทำงาน",OFF:"วันหยุด",HOLIDAY:"วันหยุดนักขัตฤกษ์"};
const scopes:Record<string,string>={EMPLOYEE:"พนักงาน",FIELD:"สายงาน",DEPARTMENT:"แผนก",DIVISION:"ฝ่าย"};
const units:Record<string,string>={DAY:"วัน",WEEK:"สัปดาห์",MONTH:"เดือน",YEAR:"ปี"};
const designChoices={
 DAY:{label:"รายวัน",description:"รูปแบบเดียวกันทุกวัน",Icon:CalendarClock},
 WEEK:{label:"รายสัปดาห์",description:"กำหนดกะตามวันในสัปดาห์",Icon:CalendarRange},
 MONTH:{label:"รายเดือน",description:"กำหนดตามช่วงวันที่และวันในสัปดาห์",Icon:CalendarDays},
 YEAR:{label:"รายปี",description:"แม่แบบสำหรับปีปฏิทินที่เลือก",Icon:Calendar},
 CUSTOM:{label:"กำหนดเอง",description:"แม่แบบสำหรับช่วงวันที่ที่เลือก",Icon:CalendarCog},
} as const;
const dateLabel=(v?:string|null)=>v&&/^\d{4}-\d{2}-\d{2}/.test(v)?`${v.slice(8,10)}/${v.slice(5,7)}/${v.slice(0,4)}`:v||missing;
const employeeName=(code:string,data:Data)=>{const e=data.employees.find(x=>x.employee_code===code);return e?`${code} · ${e.first_name} ${e.last_name}`:code;};
function targetName(p:Plan,data:Data){if(p.target_scope==="EMPLOYEE")return employeeName(String(p.target_id),data);const collection=p.target_scope==="FIELD"?data.fields:p.target_scope==="DEPARTMENT"?data.departments:p.target_scope==="DIVISION"?data.divisions:[];return collection.find(x=>String(x.id)===String(p.target_id))?.name??String(p.target_id);}
function locationName(value:Locations,which:"checkin"|"checkout",data:Data,...fallbacks:(Locations|undefined)[]):string{
 for(const source of [value,...fallbacks]){const type=source?.[`${which}_location_type`];if(!type)continue;if(type==="UNSPECIFIED")return "ไม่ลงทะเบียน";const id=source?.[`${which}_location_id`];return data.locations.find(l=>l.id===id)?.name??(id!=null?`#${id}`:"ไม่ระบุ");}
 return "ไม่ระบุ";
}
function Field({label,children}:{label:string;children:ReactNode}){return <div className={c.field}><dt>{label}</dt><dd>{children??"—"}</dd></div>;}
function TemplateInfo({design}:{design:Design}){
 const choice=designChoices[design.design_type==="CUSTOM"&&design.period_type!=="MONTH"&&design.period_type!=="YEAR"?"CUSTOM":design.period_type as "DAY"|"WEEK"|"MONTH"|"YEAR"];
 const Icon=choice.Icon;
 return <section className={c.section}>
  <h3>ข้อมูลแม่แบบ</h3>
  <div className={c.templateLayout}>
  <div className={c.selectedDesign}>{design.repeat_enabled&&<Repeat2 className={c.repeatIndicator} size={16} aria-label="มีการทำซ้ำ"/>}<span className={c.designIcon}><Icon size={23} aria-hidden="true"/></span><div><div className={c.designTitle}><strong>{choice.label}</strong></div><small>{choice.description}</small></div></div>
  <dl className={c.templateFacts}>
   <div><dt>ช่วง</dt><dd>{design.period_count} {units[design.period_type]}</dd></div>
   <div><dt>การทำซ้ำ</dt><dd>{design.repeat_enabled?`ทุก ${design.repeat_interval} ${units[design.period_type]}`:"ไม่ทำซ้ำ"}</dd></div>
   {design.period_start&&<div><dt><CalendarDays size={17} aria-hidden="true"/>วันที่อ้างอิง</dt><dd>{dateLabel(design.period_start)}</dd></div>}
   {design.period_end&&<div><dt><CalendarDays size={17} aria-hidden="true"/>วันที่สิ้นสุดรูปแบบ</dt><dd>{dateLabel(design.period_end)}</dd></div>}
  </dl>
  </div>
 </section>;
}
function DayDetails({item,plan,data,shifts}:{item:Day;plan:Plan;data:Data;shifts:Shift[]}){
 const shared=item.employee_code?plan.items.find(i=>i.work_date===item.work_date&&!i.employee_code):undefined;
 const sh=shifts.find(s=>s.id===item.shift_code),start=item.planned_start_time||sh?.start,end=item.planned_end_time||sh?.end;
 return <div className={c.dayDetails}><strong>{item.employee_code?employeeName(item.employee_code,data):"ทุกคน (ตารางส่วนกลาง)"}</strong><dl className={c.fields}>
 <Field label="ประเภทวัน">{dayNames[item.day_type??""]||"ไม่ระบุ"}</Field>
 {item.day_type==="WORK"&&<><Field label="กะงาน">{sh?`${displayAttendanceCode(sh.code)} · ${sh.name}`:item.shift_code?`#${displayAttendanceCode(item.shift_code)}`:"—"}</Field><Field label="เวลาทำงาน (เข้า | ออก)">{start?.slice(0,5)||"--:--"} | {end?.slice(0,5)||"--:--"}{start&&end&&end.slice(0,5)<start.slice(0,5)?" (+1 วัน)":""}</Field><Field label="รูปแบบการทำงาน">{item.work_mode==="WFH"?"ทำงานที่บ้าน":item.work_mode==="ONSITE"?"ที่ทำงาน":"—"}</Field><Field label="สถานที่เช็กอิน">{locationName(item,"checkin",data,shared,plan)}</Field><Field label="สถานที่เช็กเอาต์">{locationName(item,"checkout",data,shared,plan)}</Field></>}
 {item.reason&&<Field label="หมายเหตุ">{item.reason}</Field>}
 </dl></div>;
}
function OperationalCalendar({plan,data,shifts}:{plan:Plan;data:Data;shifts:Shift[]}){
 const first=validDate(plan.start)??bangkokToday();const [month,setMonth]=useState(()=>monthStart(first));const [selected,setSelected]=useState(iso(first));
 const [filter,setFilter]=useState("");
 const shared=new Map(plan.items.filter(i=>!i.employee_code).map(i=>[i.work_date,i]));
 const individual=plan.items.filter(i=>i.employee_code);
 const codes=[...new Set(individual.flatMap(i=>i.employee_code?[i.employee_code]:[]))];
 const activeDay=(key:string)=>filter?individual.find(i=>i.employee_code===filter&&i.work_date===key)??shared.get(key):shared.get(key);
 const rows=filter?[activeDay(selected)].filter((i):i is Day=>!!i):plan.items.filter(i=>i.work_date===selected).sort((a,b)=>(a.employee_code??"").localeCompare(b.employee_code??""));
 const previous=monthMove(month,-1),next=monthMove(month,1);
 const inRange=(key:string)=>key>=plan.start&&key<=plan.end;
 const move=(m:Date)=>{setMonth(m);setSelected(iso(m)<plan.start?plan.start:iso(m));};
 return <section className={c.section}><h3>ปฏิทินตารางงาน</h3>
 {codes.length>0&&<label className={c.filter}>แสดงปฏิทิน<select value={filter} onChange={e=>setFilter(e.target.value)}><option value="">ตารางส่วนกลางและรายการรายบุคคล</option>{codes.map(code=><option key={code} value={code}>{employeeName(code,data)}</option>)}</select></label>}
 <div className={c.nav}><button type="button" aria-label="เดือนก่อนหน้า" disabled={iso(month)<=(iso(monthStart(first)))} onClick={()=>move(previous)}><ChevronLeft size={18}/></button><strong>{new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric",timeZone:"UTC"}).format(month)}</strong><button type="button" aria-label="เดือนถัดไป" disabled={iso(next)>plan.end} onClick={()=>move(next)}><ChevronRight size={18}/></button></div>
 <div className={c.calendar}>{["จ","อ","พ","พฤ","ศ","ส","อา"].map(d=><span key={d}>{d}</span>)}{Array.from({length:weekday(month)-1},(_,i)=><span key={`blank-${i}`}/>)}{monthDates(month).map(d=>{const key=iso(d),item=activeDay(key),sh=shifts.find(s=>s.id===item?.shift_code),count=individual.filter(i=>i.work_date===key).length;return <button key={key} type="button" disabled={!inRange(key)} data-kind={item?.day_type??"UNKNOWN"} aria-pressed={selected===key} aria-label={`${dateLabel(key)} ${dayNames[item?.day_type??""]??"ไม่ระบุ"}`} onClick={()=>setSelected(key)}><strong>{d.getUTCDate()}</strong><small>{item?.day_type==="WORK"?sh?.code?displayAttendanceCode(sh.code):"ทำงาน":dayNames[item?.day_type??""]??"—"}</small>{!filter&&count>0&&<small>+{count} รายบุคคล</small>}</button>;})}</div>
 <div className={c.day}><h4>{dateLabel(selected)}</h4>{rows.length?rows.map(i=><DayDetails key={`${i.work_date}-${i.employee_code??"shared"}`} item={i} plan={plan} data={data} shifts={shifts}/>):<p>ไม่พบรายการตารางงาน</p>}</div>
 </section>;
}
export default function PlanningDetailDialog({detail,data,shifts,designs,onClose}:Props){
 const titleId=useId(),ref=useRef<HTMLDialogElement>(null),closeRef=useRef<HTMLButtonElement>(null);const closeHandler=useRef(onClose);
 useEffect(()=>{closeHandler.current=onClose;},[onClose]);
 useEffect(()=>{const dialog=ref.current;if(!dialog)return;const previous=document.activeElement,overflow=document.body.style.overflow;dialog.showModal();document.body.style.overflow="hidden";closeRef.current?.focus();return()=>{dialog.close();document.body.style.overflow=overflow;if(previous instanceof HTMLElement&&previous.isConnected)previous.focus();};},[]);
 const record=detail.record;
 const auditRows: [string,string][] = [
  ["สร้างโดย / เมื่อ", `${record.created_by || "—"} · ${record.created_at || "—"}`],
  ["แก้ไขโดย / เมื่อ", `${record.updated_by || "—"} · ${record.updated_at || "—"}`],
 ];
 return createPortal(<dialog ref={ref} className={`${shell.dialog} ${c.dialog}`} aria-labelledby={titleId} onCancel={e=>{e.preventDefault();closeHandler.current();}}>
 <header className={shell.header}><span className={shell.headingIcon}>{detail.kind==="designs"?<FileText size={23}/>:<CalendarDays size={23}/>}</span><div className={shell.headingText}><h2 id={titleId}>{detail.kind==="designs"?"รายละเอียดแม่แบบตารางงาน":"รายละเอียดตารางงาน"}</h2></div><button ref={closeRef} className={shell.close} type="button" onClick={onClose} aria-label="ปิดรายละเอียด"><X size={19}/></button></header>
 <div className={c.content}><section className={c.section}><div className={c.identityRow}><div className={c.identity}><small>#{displayAttendanceCode(record.code)}</small><h3>{record.name}</h3></div><div className={c.identityStatus}><StatusBadge value={record.is_active}/></div></div></section>
 {detail.kind==="designs"?<><TemplateInfo design={detail.record}/><section className={c.section}><h3>รูปแบบตารางงาน</h3><ScheduleCalendar schedule={{...detail.record,lifecycle_status:detail.record.lifecycle_status||"PUBLISHED"} as PatternSchedule} shifts={shifts} hideInfo hideHeading/></section></>:<><section className={c.section}><h3>การมอบหมายและช่วงเวลา</h3><dl className={c.fields}><Field label="แม่แบบตารางงาน">{detail.record.source_schedule_template_code?designs.find(d=>d.id===detail.record.source_schedule_template_code)?.name??`#${displayAttendanceCode(detail.record.source_schedule_template_code)}`:"กำหนดเอง"}</Field><Field label="ขอบเขต">{scopes[detail.record.target_scope]??detail.record.target_scope}</Field><Field label="ผู้รับมอบหมาย">{targetName(detail.record,data)}</Field><Field label="วันที่เริ่มมีผล">{dateLabel(detail.record.start)}</Field><Field label="วันที่สิ้นสุด">{dateLabel(detail.record.end)}</Field><Field label="สถานที่เช็กอินเริ่มต้น">{locationName(detail.record,"checkin",data)}</Field><Field label="สถานที่เช็กเอาต์เริ่มต้น">{locationName(detail.record,"checkout",data)}</Field></dl></section><OperationalCalendar plan={detail.record} data={data} shifts={shifts}/></>}
 <section className={c.section}><h3>ประวัติรายการ</h3><ScheduleAuditHistory rows={auditRows}/></section>
 </div></dialog>,document.body);
}
