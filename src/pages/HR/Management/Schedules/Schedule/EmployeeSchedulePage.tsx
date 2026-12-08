import { PunchWindowLegend } from "@/components/Management/Schedules/PunchWindowTimeline";
import DismissibleNotice from "@/components/Management/DismissibleNotice";
import { MultiGroupLocationPreview, MULTI_GROUP_PREVIEW, GroupLocationPreview, groupCodeOf, PENDING_SPECIFIED, isGroupLocation, shiftLocationPayload, groupLocationValue, validWizardLocation } from "@/components/Management/Schedules/ConnectedLocationSelector";
import ShiftClockSelect from "@/components/Management/Modal/ShiftClockSelect";
import timelineStyles from "@/components/Management/Modal/ShiftDetailDialog.module.css";
import { buildShiftTimeline, clockMinute, type Segment, type TimelineInput } from "@/components/Management/Modal/shiftDetailTimeline";
import { clipSegments } from "@/utils/schedules/calendarTimeline";
import { createPortal } from "react-dom";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleUser } from "@fortawesome/free-solid-svg-icons";
import { useEffect, useMemo, useState, useRef, useLayoutEffect, type FormEvent, type ReactNode } from "react";
import { Calendar1, Calendars, CalendarDays, CalendarOff, CalendarRange, ChevronLeft, ChevronRight, ChevronDown, ChevronUp, Check, ClipboardCheck, LayoutTemplate, Settings2, CalendarPlus, Info, Search, UserRound, Users, X, LogIn, LogOut, MapPin, PartyPopper, Trash2, Eye, Pencil, Undo2, Redo2, RotateCcw, Copy, ArrowLeftRight } from "lucide-react";
import DatePicker from "@/components/DatePicker/DatePicker";
import api from "@/lib/api";
import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
import { useStore } from "@/store/store";
import type { EmployeeScheduleDraft, EmployeeScheduleSlot } from "@/store/Slice/schedule/employeeScheduleDraft";
import type { Data, Day, Design } from "@/utils/schedules/planning.types";
import { bangkokToday, iso } from "@/utils/schedules/scheduleCalendar.utils";
import { Section } from "@/components/Management/Schedules/EmployeeShiftEditorFields";
import TablePagination from "@/components/TablePagination";
import { EmpShiftHeader } from "@/components/Management/Schedules/EmpShiftSingle";
import layout from "@/components/Management/Schedules/PlanningLayout.module.css";
import editor from "@/components/Management/Schedules/EmployeeShiftEditor.module.css";
import button from "@/components/Management/Schedules/EmployeeShiftWorkspace.module.css";
import s from "./EmployeeSchedulePage.module.css";
import feedback from "./CalendarConflictFeedback.module.css";
import EmployeeScheduleReview from "./EmployeeScheduleReview";

type Preview = { employee_count: number; day_count: number; shift_count: number; can_submit: boolean; conflicts: { employee_code: string; work_date: string; message: string }[] };
type ExistingShift = { emp_shift_code: string; employee_code: string; work_date: string; shift_name: string | null; shift_type: string; planned_start_at: string | null; planned_end_at: string | null; status: string; locked: number; break_start_at?: string | null; break_end_at?: string | null; overtime_start_at?: string | null; overtime_end_at?: string | null; checkin_open_at?: string | null; checkin_close_at?: string | null; checkout_open_at?: string | null; checkout_close_at?: string | null; checkin_location_name?: string | null; checkout_location_name?: string | null; overtime_mode?: string | null; break_minutes?: number | null; grace_in_minutes?: number | null; grace_out_minutes?: number | null; };
type Props = { teamMode: boolean; data: Data; initialDate: string; onBack: () => void; onSaved: () => void; onOpenExisting: (code: string) => void };
type Step = "range" | "employees" | "effective" | "plan" | "review";
const steps: { id: Step; label: string; Icon: typeof CalendarDays }[] = [
  { id: "range", label: "ช่วงวันที่", Icon: CalendarRange },
  { id: "employees", label: "พนักงาน", Icon: Users },
  { id: "effective", label: "สร้างแผน", Icon: Calendar1 },
  { id: "plan", label: "แผนกะงาน", Icon: CalendarDays },
  { id: "review", label: "ตรวจสอบ", Icon: ClipboardCheck },
];
const blankSlot = (): EmployeeScheduleSlot => ({ kind: "WORK", templateCode: "", workMode: "ONSITE", checkinLocation: "", checkoutLocation: "" });
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error);
const maxScheduleEnd = (start: string): string => {
  const date = new Date(`${start}T00:00:00Z`);
  if (!Number.isFinite(date.getTime())) return "";
  const target = new Date(date);
  target.setUTCDate(1);
  target.setUTCMonth(target.getUTCMonth() + 4);
  const last = new Date(target);
  last.setUTCMonth(last.getUTCMonth() + 1, 0);
  target.setUTCDate(Math.min(date.getUTCDate(), last.getUTCDate()));
  target.setUTCDate(target.getUTCDate() - 1);
  return target.toISOString().slice(0, 10);
};
const validScheduleRange = (start: string, end: string) => Boolean(start && end && end >= start && end <= maxScheduleEnd(start));
const datesBetween = (start: string, end: string) => {
  if (!validScheduleRange(start, end)) return [];
  const count = Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) + 1;
  return Array.from({ length: count }, (_, index) => new Date(Date.parse(`${start}T00:00:00Z`) + index * 86400000).toISOString().slice(0, 10));
};
const dayLabel = (day: string) => new Intl.DateTimeFormat("th-TH", { weekday: "short", day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${day}T00:00:00Z`));
const overrideKey = (employee: string, day: string) => `${employee}|${day}`;
const minutes = (value: string) => { const [hours, minute] = value.slice(0, 5).split(":").map(Number); return hours * 60 + minute; };
const findShift = (data: Data, code: string) => data.shifts.find(sh => sh.id === code || sh.code === code);

// ESS_TEMPLATE_LOCATIONS_V1
const templateLocations = (data:Data, code:string) => {
 const t=findShift(data,code) as (Record<string,unknown>|undefined);
 const v=(k:string)=>t?.[k+'_location_type']==='MULTI_GROUP_ASSIGNMENT'?MULTI_GROUP_PREVIEW:t?.[k+'_location_type']==='GROUP_ASSIGNMENT'?groupLocationValue(typeof t?.[k+'_group_code']==='string'?String(t[k+'_group_code']):null):String(t?.[k+'_location_id']??'');
 return {checkinLocation:v('checkin'),checkoutLocation:v('checkout')};
};

const cloneSlot = (slot: EmployeeScheduleSlot): EmployeeScheduleSlot => ({ ...slot, adjustment: slot.adjustment ? { ...slot.adjustment } : undefined });
const isDayOffOnly = (slots: EmployeeScheduleSlot[]) => slots.length > 0 && slots.every(slot => slot.kind === "OFF");
const appendCopiedShift = (slots: EmployeeScheduleSlot[], source: EmployeeScheduleSlot) => isDayOffOnly(slots) ? [cloneSlot(source)] : [...slots, cloneSlot(source)];
const shiftDuration = (shift: Data["shifts"][number]) => { const difference = minutes(shift.end) - minutes(shift.start); return difference <= 0 ? difference + 1440 : difference; };

type GroupSelectionProps = { allDates: string[]; onToggle: (checked: boolean) => void; selectable: boolean };
type BulkProps = GroupSelectionProps & {commonFirst?:boolean;employeeCodes:string[];sourceSlots:EmployeeScheduleSlot[];days:string[];data:Data;disabled:boolean;apply:(days:string[],patch:Partial<EmployeeScheduleSlot>,remove:boolean)=>void};
// ESS_WIZARD_LOCATION_DROPDOWN_V3
function WizardLocationControl({label,value,onChange,sites,employeeCodes,dates,disabled=false,emptyValue='',explicitPending:_explicitPending,commonFirst=false}:{label:string;value:string;onChange:(v:string)=>void;sites:Data['locations'];employeeCodes:string[];dates:string[];disabled?:boolean;emptyValue?:string;explicitPending?:boolean;commonFirst?:boolean}) {
 const mode=value===MULTI_GROUP_PREVIEW?MULTI_GROUP_PREVIEW:isGroupLocation(value)?'GROUP_ASSIGNMENT':value&&value!=='none'?'SPECIFIED':'UNSPECIFIED';
 const siteValue=mode==='SPECIFIED'&&value!==PENDING_SPECIFIED?value:'';
 return <div style={{minWidth:0,display:'flex',flexDirection:'column',gap:8}} translate="no">
 <label>{label}<select aria-label={label} value={mode} disabled={disabled} onChange={e=>{const next=e.currentTarget.value;if(next!==mode)onChange(next==='SPECIFIED'?PENDING_SPECIFIED:next==='GROUP_ASSIGNMENT'?groupLocationValue(null):next===MULTI_GROUP_PREVIEW?MULTI_GROUP_PREVIEW:emptyValue);}}>
 <option value="UNSPECIFIED">ไม่ระบุสถานที่</option><option value="SPECIFIED">ระบุสถานที่</option>{mode==='GROUP_ASSIGNMENT'&&<option value="GROUP_ASSIGNMENT" disabled>ตามกลุ่มเดิม (ข้อมูลเดิม)</option>}<option value={MULTI_GROUP_PREVIEW}>ตามกลุ่มผู้ใช้</option>
 </select></label>
 {mode==='SPECIFIED'&&<label>เลือกสถานที่<select aria-label={label+' · เลือกสถานที่'} required disabled={disabled} value={siteValue} onChange={e=>onChange(e.currentTarget.value||PENDING_SPECIFIED)}><option value="">เลือกสถานที่</option>{siteValue&&!sites.some(s=>s.is_active&&String(s.id)===siteValue)&&<option value={siteValue} disabled>สถานที่เดิม #{siteValue}</option>}{sites.filter(s=>s.is_active).map(s=><option key={s.id} value={String(s.id)}>{(s as typeof s & {location_code?:string}).location_code ? `${(s as typeof s & {location_code?:string}).location_code} · ` : ''}{s.name}</option>)}</select></label>}
 {mode===MULTI_GROUP_PREVIEW&&<MultiGroupLocationPreview sites={sites} employeeCodes={employeeCodes} dates={dates} commonFirst={commonFirst}/>}
 {mode==='GROUP_ASSIGNMENT'&&<GroupLocationPreview sites={sites} employeeCodes={employeeCodes} dates={dates} selectedGroup={groupCodeOf(value)} onGroupChange={code=>onChange(groupLocationValue(code))} disabled={disabled}/>}
 </div>;
}

function BulkAdjustCard({commonFirst=false,employeeCodes,sourceSlots,days,allDates,onToggle,selectable,data,disabled,apply,onRemove,index,usedNames}:{index:number;onRemove:()=>void;usedNames:string[]}&BulkProps) {

 const included=days.length>0;
 const [expanded,setExpanded]=useState(false);
 const [values,setValues]=useState<Record<string,string>>({});
 const originalTemplate=findShift(data,sourceSlots[0]?.templateCode??'');
 const [templateMode,setTemplateMode]=useState(originalTemplate?.id??'__custom__');
 const keepTemplate=false; // Keeping a template does not prevent independent overrides.
 const [rules,setRules]=useState<'checkin'|'checkout'|null>(null);
 const [ruleDraft,setRuleDraft]=useState<Record<string,string>>({});
 const openRules=(k:'checkin'|'checkout')=>{setRuleDraft(Object.fromEntries([k+'_open_offset',k+'_close_offset',k==='checkin'?'grace_in_minutes':'grace_out_minutes'].map(key=>[key,current(key)])));setRules(k);};
 const graceKey=rules==='checkin'?'grace_in_minutes':'grace_out_minutes';
 const ruleKeys=rules?[rules+'_open_offset',rules+'_close_offset',graceKey]:[];
 const validRules=ruleKeys.every(k=>ruleDraft[k]==null||ruleDraft[k]===''||(Number.isInteger(Number(ruleDraft[k]))&&(k!==graceKey||Number(ruleDraft[k])>=0)));
 const originalSlot=sourceSlots[0];
 const selectedTemplate=findShift(data,templateMode);
 const switched=templateMode!==(originalTemplate?.id??'__custom__')&&templateMode!=='__custom__';
 const baseline=(key:string):string=>{
   const slot=originalSlot;
   const template=switched?selectedTemplate:originalTemplate;
   const raw={...template,...(switched?{}:slot?.adjustment)} as Record<string,unknown>;
   if(key==='plannedStart'||key==='plannedEnd')return String((switched?undefined:slot?.[key])||template?.[key==='plannedStart'?'start':'end']||'').slice(0,5);
   if(key==='shift_name')return String(raw.shift_name??template?.name??'');
   if(key==='workMode')return slot?.workMode??'ONSITE';
   if(key==='checkinLocation'||key==='checkoutLocation')return (switched?templateLocations(data,templateMode)[key]:slot?.[key])||'none';
   if(key==='breakMode')return raw.break_start_time&&raw.break_end_time&&raw.break_minutes!==0?'SCHEDULED':Number(raw.break_minutes)>0?'FLEX':raw.break_minutes===0?'NONE':'';
   if(key==='overtime_mode')return String(raw[key]??'');
   if(key.endsWith('_offset')&&raw[key]==null){const prefix=key.replace(/_(open|close)_offset$/,'');const n=raw[prefix+(key.endsWith('_open_offset')?'_open_before_minutes':'_open_after_minutes')];if(n!=null)return String(Number(n)*(key.endsWith('_open_offset')?-1:1));}
   return String(raw[key]??'');
 };
 const current=(key:string)=>values[key]??baseline(key);
 const inheritedTime=(key:string)=>baseline(key).slice(0,5);
 const restore=()=>{setValues({});setTemplateMode(originalTemplate?.id??'__custom__');setRuleDraft({});setRules(null);};
 const clock=(key:string,label:string,inactive=false)=><ShiftClockSelect showIcon value={values[key]??inheritedTime(key)} clearable disabled={disabled||inactive} aria-label={label} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}/>;
 const ruleTime=(key:string,label:string,k:'checkin'|'checkout')=><div className={s.bulkLabel}><span>{label}</span><div className={s.bulkTimeGroup}>{clock(key,label,keepTemplate)}<button data-has-rules={[k+'_open_offset',k+'_close_offset',k==='checkin'?'grace_in_minutes':'grace_out_minutes'].some(ruleKey=>current(ruleKey).trim()!=='')} disabled={disabled||keepTemplate} type='button' aria-label={label+' ตั้งค่าลงเวลา'} onClick={()=>openRules(k)}><Settings2 size={16}/></button></div></div>;

 const field=(key:string,label:string,type='text',inactive=false)=><label>{label}{type==='time'?<ShiftClockSelect showIcon value={values[key]??inheritedTime(key)} clearable disabled={disabled||inactive} aria-label={label} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}/>:<input disabled={disabled||inactive} type={type} value={current(key)} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}/>}</label>;
 const select=(key:string,label:string,options:{value:string;label:string}[],inactive=false)=><label>{label}<select disabled={inactive} value={current(key)} onChange={e=>setValues(v=>({...v,[key]:e.target.value}))}><option value="" disabled>ไม่ระบุ</option>{options.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>;
 const target=days;
 const isLocationKey=(k:string)=>k==='checkinLocation'||k==='checkoutLocation';
 const locationsEnabled=true; // Location rules are independent of the work mode.
 const breakMode=current('breakMode'), otMode=current('overtime_mode');
 const breakDuration=(values.break_start_time??inheritedTime('break_start_time'))&&(values.break_end_time??inheritedTime('break_end_time'))?(minutes((values.break_end_time??inheritedTime('break_end_time')))-minutes((values.break_start_time??inheritedTime('break_start_time')))+1440)%1440:0;
 const validBreak=breakMode==='FLEX'?Number.isInteger(Number(current('break_minutes')))&&Number(current('break_minutes'))>0:breakMode==='SCHEDULED'?breakDuration>0:true;
 const validOT=otMode!=='FIXED'||Boolean((values.overtime_start_time??inheritedTime('overtime_start_time'))&&(values.overtime_end_time??inheritedTime('overtime_end_time'))&&(values.overtime_start_time??inheritedTime('overtime_start_time'))!==(values.overtime_end_time??inheritedTime('overtime_end_time')));
 const templateFields=['shift_name','plannedStart','plannedEnd','breakMode','overtime_mode','checkin_open_offset','checkin_close_offset','checkout_open_offset','checkout_close_offset','grace_in_minutes','grace_out_minutes'];
 const ignored=(k:string)=>(keepTemplate&&templateFields.includes(k))||(!locationsEnabled&&isLocationKey(k))||(['break_minutes','break_start_time','break_end_time','overtime_start_time','overtime_end_time'].includes(k));
 const dirty=switched||Object.entries(values).some(([k,v])=>v!==baseline(k));
 const normalizeName=(name:string)=>name.trim().normalize('NFC').toLowerCase();
 const occupied=new Set(usedNames.map(normalizeName));
 const originalName=String(originalSlot?.adjustment?.shift_name||originalTemplate?.name||'');
 const inheritedName=baseline('shift_name')||originalName||'กะงาน';
 const baseName=inheritedName.replace(/\s*\(v\d+\)$/i,'').trim();
 const automaticName=values.shift_name===undefined||normalizeName(values.shift_name)===normalizeName(inheritedName)||normalizeName(values.shift_name)===normalizeName(originalName);
 const versionNumbers=usedNames.map(name=>{const match=name.trim().match(/^(.*?)\s*\(v(\d+)\)$/i);return match&&normalizeName(match[1])===normalizeName(baseName)?Number(match[2]):0;});
 let version=Math.max(0,...versionNumbers)+1;
 while(occupied.has(normalizeName(`${baseName} (v${version})`)))version++;
 const finalName=automaticName?`${baseName} (v${version})`:current('shift_name').trim();
 const nameError=!automaticName&&(!finalName?'กรุณาระบุชื่อกะงาน':occupied.has(normalizeName(finalName))?'ชื่อกะงานนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น':'');
 const hasChanges=dirty;
 const canUpdate=!disabled&&included&&target.length>0&&hasChanges&&Boolean(current('plannedStart')&&current('plannedEnd'))&&validBreak&&validOT&&!nameError&&(['checkinLocation','checkoutLocation'] as const).every(k=>validWizardLocation(current(k),data.locations));
 const commit=()=>{if(!canUpdate)return;const patch:Partial<EmployeeScheduleSlot>=switched?templateLocations(data,templateMode):{}, adjustment:NonNullable<EmployeeScheduleSlot['adjustment']>={}; for(const [k,v] of Object.entries(values)){if(k==='remark'){adjustment.remark=v.trim()||null;continue;}if(v===''||ignored(k)||k==='breakMode')continue;if(k==='plannedStart'||k==='plannedEnd'||k==='templateCode'||k==='workMode'||k==='checkinLocation'||k==='checkoutLocation')Object.assign(patch,{[k]:v==='none'?'':v});else adjustment[k]=k.endsWith('_minutes')||k.endsWith('_offset')?Number(v):v;} if(!keepTemplate&&breakMode&&['breakMode','break_minutes','break_start_time','break_end_time'].some(k=>k in values)){adjustment.break_minutes=breakMode==='NONE'?0:breakMode==='FLEX'?Number(current('break_minutes')):breakDuration;adjustment.break_start_time=breakMode==='SCHEDULED'?(values.break_start_time??inheritedTime('break_start_time')):null;adjustment.break_end_time=breakMode==='SCHEDULED'?(values.break_end_time??inheritedTime('break_end_time')):null;} if(!keepTemplate&&otMode&&['overtime_mode','overtime_start_time','overtime_end_time'].some(k=>k in values)){adjustment.overtime_start_time=otMode==='FIXED'?(values.overtime_start_time??inheritedTime('overtime_start_time')):null;adjustment.overtime_end_time=otMode==='FIXED'?(values.overtime_end_time??inheritedTime('overtime_end_time')):null;} adjustment.shift_name=finalName;if(Object.keys(adjustment).length)patch.adjustment=adjustment;apply(target,patch,false);onRemove();};
 return <section className={`${s.generatorPanel} ${s.bulkPanel} ${s.bulkRuleCard}`}><header className={s.bulkHeader}><input className={s.shiftInclude} type="checkbox" aria-label="รวมกะงานนี้" checked={included && days.length===allDates.length} ref={el=>{if(el)el.indeterminate=included&&days.length<allDates.length;}} disabled={disabled||!selectable} onChange={e=>onToggle(e.target.checked)}/><span>{dirty&&!nameError?finalName:current('shift_name')||`ปรับแต่งกะงาน ${index+1}`}<small>{allDates.length ? `${dayLabel(allDates[0])}${allDates.length>1?` – ${dayLabel(allDates[allDates.length-1])}`:""} · ${allDates.length} วัน` : "0 วัน"}</small></span><button type="button" className={s.shiftExpand} aria-label="ขยายหรือย่อกะงาน" aria-expanded={expanded} onClick={()=>setExpanded(v=>!v)}>{expanded?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button></header><fieldset hidden={!expanded} disabled={disabled||!included} className={s.generatorBody} style={{border:0,minWidth:0}}><div className={`${editor.fields} ${s.bulkBasic}`}><label>แม่แบบกะ<select value={templateMode} onChange={e=>{const mode=e.target.value;setTemplateMode(mode);setValues(v=>{const next={...v};for(const key of [...templateFields,'break_minutes','break_start_time','break_end_time','overtime_start_time','overtime_end_time','templateCode','checkinLocation','checkoutLocation'])delete next[key];if(mode&&mode!=='__custom__'&&mode!==originalTemplate?.id){next.templateCode=mode;const selectedTemplate=findShift(data,mode);if(selectedTemplate)next.shift_name=selectedTemplate.name;}return next;});}}><option value="__custom__">กำหนดเอง</option>{data.shifts.filter(x=>x.is_active&&(x.shift_type??'WORK')==='WORK').map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><label>ชื่อกะงาน<input type="text" disabled={disabled} value={current('shift_name')} aria-invalid={Boolean(nameError)} onChange={e=>setValues(v=>({...v,shift_name:e.target.value}))}/>{nameError?<small role="alert" style={{color:'#b91c1c'}}>{nameError}</small>:dirty&&automaticName?<small>ชื่อใหม่: {finalName}</small>:null}</label></div>
 <label>หมายเหตุ<textarea maxLength={1000} rows={2} value={current('remark')} onChange={e=>setValues(v=>({...v,remark:e.target.value}))}/></label><h4>เวลาทำงาน</h4><div className={`${editor.fields} ${s.bulkWork}`}>{ruleTime('plannedStart','เวลาเข้า','checkin')}{ruleTime('plannedEnd','เวลาออก','checkout')}<div className={s.bulkBreak}><span>เวลาพัก (นาที)</span><div className={s.bulkBreakMode}>{select('breakMode','',[{value:'NONE',label:'ไม่พัก'},{value:'FLEX',label:'ระบุนาที'},{value:'SCHEDULED',label:'กำหนดช่วงเวลา'}],keepTemplate)}{breakMode==='FLEX'&&<input aria-label="เวลาพัก (นาที)" type="number" min={1} step={1} disabled={disabled||keepTemplate||breakMode!=='FLEX'} value={current('break_minutes')} onChange={e=>setValues(v=>({...v,break_minutes:e.target.value}))}/>}</div></div>{breakMode==='SCHEDULED'&&field('break_start_time','เริ่มพัก','time')}{breakMode==='SCHEDULED'&&field('break_end_time','สิ้นสุดพัก','time')}</div>
 <h4>OT ตามกะ</h4><div className={`${editor.fields} ${s.bulkOT}`}>{select('overtime_mode','รูปแบบ OT',[{value:'NONE',label:'ไม่มี OT'},{value:'FIXED',label:'กำหนดเวลา'},{value:'ADDITIONAL',label:'ตามจริง'}],keepTemplate)}{otMode==='FIXED'&&field('overtime_start_time','เริ่ม OT','time')}{otMode==='FIXED'&&field('overtime_end_time','สิ้นสุด OT','time')}</div>
 <h4 className={s.bulkLocationHeading}><MapPin size={15}/> รูปแบบงานและสถานที่</h4><div className={s.bulkPunchGrid}><div className={s.bulkModeField} style={{gridColumn:"1 / -1"}}>{select('workMode','รูปแบบงาน',[{value:'ONSITE',label:'ที่ทำงาน'},{value:'WFH',label:'ทำงานที่บ้าน'}])}</div>{(['checkin','checkout'] as const).map(k=>{const key=k==='checkin'?'checkinLocation':'checkoutLocation';return <div key={k} className={s.bulkLocationField}><WizardLocationControl label={k==='checkin'?'สถานที่เข้างาน':'สถานที่ออกงาน'} commonFirst={commonFirst} value={current(key)} onChange={v=>setValues(old=>({...old,[key]:v}))} sites={data.locations} employeeCodes={employeeCodes} dates={days} disabled={disabled||!locationsEnabled} emptyValue="none" explicitPending/></div>})}</div>
{expanded&&(['checkinLocation','checkoutLocation'] as const).some(k=>!validWizardLocation(current(k),data.locations))&&<small role="alert" style={{color:'#b91c1c'}}>กรุณาเลือกสถานที่หรือกลุ่มผู้ใช้ให้ครบถ้วนก่อนอัปเดต</small>}
{expanded&&dirty&&<div className={s.bulkFooterActions}><button type="button" className={`${button.secondary} ${s.bulkRestoreAction}`} aria-label="คืนค่า" title="คืนค่า" onClick={restore}><RotateCcw size={16}/><span>คืนค่า</span></button><button type="button" className={button.secondary} aria-label="ยกเลิก" title="ยกเลิก" disabled={disabled} onClick={onRemove}><X size={16}/><span>ยกเลิก</span></button><button type="button" className={button.primary} aria-label="อัปเดต" title="อัปเดต" disabled={!canUpdate} onClick={commit}><Check size={16}/><span>อัปเดต</span></button></div>}
</fieldset>{rules&&createPortal(<div className={s.bulkRuleOverlay} onClick={()=>setRules(null)}><form role="dialog" aria-modal="true" aria-label={rules==='checkin'?'กฎการเข้างาน':'กฎการออกงาน'} className={s.bulkRuleDialog} onClick={e=>e.stopPropagation()} onSubmit={e=>{e.preventDefault();if(!validRules)return;setValues(v=>({...v,...Object.fromEntries(ruleKeys.map(k=>[k,ruleDraft[k]??'']))}));setRules(null);}}><header><strong>{rules==='checkin'?'กฎการเข้างาน':'กฎการออกงาน'}</strong><button type="button" aria-label="ปิด" onClick={()=>setRules(null)}><X size={14}/></button></header><div className={s.bulkRuleFields}>{ruleKeys.map((k,i)=>{const raw=ruleDraft[k]??'';const n=Math.abs(Number(raw));const sign=raw!==''&&Number(raw)!==0?Math.sign(Number(raw)):(i===0?-1:1);const label=i===2?'ผ่อนผัน':i===0?(sign<0?'เปิดลงเวลาก่อนเวลา':'เปิดลงเวลาหลังเวลา'):(sign<0?'ปิดลงเวลาก่อนเวลา':'ปิดลงเวลาหลังเวลา');const duration=raw!==''&&Number.isFinite(n)?`${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`:'';return <div key={k} className={s.ruleDurationField}><span>{label} (ชม.:นาที)</span><div className={s.ruleDurationRow}><ShiftClockSelect showIcon duration clearable value={duration} aria-label={label} onChange={e=>{const value=e.target.value;const [h,m]=value.split(':').map(Number);setRuleDraft(v=>({...v,[k]:value?String((h*60+m)*sign):''}));}}/></div></div>;})}</div><footer><button type="button" className={button.secondary} onClick={()=>setRules(null)}><X size={16}/></button><button type="submit" className={button.primary} disabled={!validRules}><Check size={16}/></button></footer></form></div>,document.body)}</section>;
}

function BulkDayOffCard({ data, kind, slot, dates, allDates, onToggle, selectable, disabled, onApply }: GroupSelectionProps & { data: Data; kind: "OFF" | "HOLIDAY"; slot: EmployeeScheduleSlot; dates: string[]; disabled: boolean; onApply: (patch: Partial<EmployeeScheduleSlot>) => void }) {
  const included=dates.length>0;
  const [expanded, setExpanded] = useState(false);
  const [selectedKind, setSelectedKind] = useState(kind);
  const originalName=String(slot.adjustment?.shift_name??findShift(data,slot.templateCode)?.name??(kind==="OFF"?"วันหยุด":"นักขัตฤกษ์"));
  const [templateCode,setTemplateCode]=useState(slot.templateCode);
  const [plannedStart,setPlannedStart]=useState(slot.plannedStart??"");
  const [plannedEnd,setPlannedEnd]=useState(slot.plannedEnd??"");
  const template=findShift(data,templateCode);
  const validTemplate=Boolean(template?.is_active&&template.shift_type===selectedKind);
  const start=(plannedStart||template?.start||"").slice(0,5),end=(plannedEnd||template?.end||"").slice(0,5);
  const originalRemark=String(slot.adjustment?.remark??"");
  const [offName,setOffName]=useState(originalName);
  const [remark,setRemark]=useState(originalRemark);
  const changed=selectedKind!==kind||offName!==originalName||remark!==originalRemark||templateCode!==slot.templateCode||plannedStart!==(slot.plannedStart??"")||plannedEnd!==(slot.plannedEnd??"");
  const Icon = kind === "OFF" ? CalendarOff : PartyPopper;
  const label = kind === "OFF" ? "วันหยุด (OFF)" : "วันหยุดนักขัตฤกษ์ (HOLIDAY)";
  return <section className={`${s.generatorPanel} ${s.bulkPanel} ${s.bulkRuleCard} ${s.bulkDayOffCard}`}>
    <header className={s.bulkHeader}>
      <input className={s.shiftInclude} type="checkbox" aria-label={`รวม ${label}`} checked={included && dates.length===allDates.length} ref={el=>{if(el)el.indeterminate=included&&dates.length<allDates.length;}} disabled={disabled||!selectable} onChange={event=>onToggle(event.target.checked)}/>
      <Icon size={18} aria-hidden="true"/>
      <span>{originalName}<small>{allDates.length ? `${dayLabel(allDates[0])}${allDates.length > 1 ? ` – ${dayLabel(allDates[allDates.length - 1])}` : ""} · ${allDates.length} วัน` : "0 วัน"}</small></span>
      <button type="button" className={s.shiftExpand} aria-label={`ขยายหรือย่อ ${label}`} aria-expanded={expanded} onClick={() => setExpanded(value => !value)}>{expanded ? <ChevronUp size={16}/> : <ChevronDown size={16}/>}</button>
    </header>
    <fieldset hidden={!expanded} disabled={disabled || !included} className={s.generatorBody} style={{ border:0, minWidth:0 }}>
      <label>ประเภทวัน<select value={selectedKind} onChange={event => {setSelectedKind(event.target.value as "OFF" | "HOLIDAY");setTemplateCode("");setPlannedStart("");setPlannedEnd("");setOffName("");}}><option value="OFF">วันหยุด (OFF)</option><option value="HOLIDAY">วันหยุดนักขัตฤกษ์ (HOLIDAY)</option></select></label>
      <label>แม่แบบกะงาน<select required value={template?.id??templateCode} onChange={e=>{setTemplateCode(e.target.value);setPlannedStart("");setPlannedEnd("");setOffName(findShift(data,e.target.value)?.name??"");}}><option value="">เลือกแม่แบบกะงาน</option>{data.shifts.filter(t=>t.is_active&&t.shift_type===selectedKind).map(t=><option key={t.id} value={t.id}>{t.name} · {t.start}–{t.end}</option>)}</select></label>
      {validTemplate&&<><label>เริ่มพัก<ShiftClockSelect showIcon value={start} onChange={e=>setPlannedStart(e.target.value)}/></label><label>สิ้นสุดพัก<ShiftClockSelect showIcon value={end} onChange={e=>setPlannedEnd(e.target.value)}/></label></>}
      <label>ชื่อกะงาน<input maxLength={150} value={offName} onChange={e=>setOffName(e.target.value)}/></label>
      <label>หมายเหตุ<textarea maxLength={1000} rows={2} value={remark} onChange={e=>setRemark(e.target.value)}/></label>
      <div className={s.bulkFooterActions}><button type="button" className={button.secondary} onClick={() => {setSelectedKind(kind);setOffName(originalName);setRemark(originalRemark);setTemplateCode(slot.templateCode);setPlannedStart(slot.plannedStart??"");setPlannedEnd(slot.plannedEnd??"");}} disabled={!changed}><RotateCcw size={16} aria-hidden="true"/><span>คืนค่า</span></button><button type="button" className={button.primary} disabled={!changed || !validTemplate || !start || !end || !offName.trim() || !dates.length || disabled || !included} onClick={() => onApply({kind:selectedKind,templateCode,plannedStart,plannedEnd,checkinLocation:"",checkoutLocation:"",adjustment:{shift_name:offName.trim(),remark:remark.trim()||null}})}><Check size={16} aria-hidden="true"/><span>อัปเดต</span></button></div>
    </fieldset>
  </section>;
}

function ShiftSlots({ slots, change, data, disabled, employeeCodes, dates, singleCard=false }: { singleCard?:boolean; employeeCodes:string[]; dates:string[]; slots: EmployeeScheduleSlot[]; change: (slots: EmployeeScheduleSlot[]) => void; data: Data; disabled: boolean }) {
  const update = (index: number, patch: Partial<EmployeeScheduleSlot>) => change(slots.map((slot, i) => i === index ? { ...slot, ...patch } : slot));
  return <div className={s.slots}>
    {slots.map((slot, index) => <div className={s.slot} key={index} data-shift-editor="true">
      <div className={s.slotHead}><strong>กะงานที่ {index + 1}</strong><button type="button" className={button.secondary} disabled={disabled} onClick={() => change(slots.filter((_, i) => i !== index))}>นำออก</button></div>
      <div className={editor.fields}>
        <label>ประเภทวัน<select disabled={disabled} value={slot.kind} onChange={event => { const kind = event.target.value as EmployeeScheduleSlot["kind"]; const next={...slot,kind,templateCode:"",plannedStart:"",plannedEnd:"",adjustment:undefined}; if(kind==="WORK") update(index,next); else change([{...next,checkinLocation:"",checkoutLocation:""}]); }}><option value="WORK">ทำงาน</option><option value="OFF">วันหยุด</option><option value="HOLIDAY">นักขัตฤกษ์</option></select></label>
        <label>ชื่อกะงาน<input disabled={disabled} value={String(slot.adjustment?.shift_name??(findShift(data,slot.templateCode)?.name??""))} onChange={e=>update(index,{adjustment:{...slot.adjustment,shift_name:e.target.value}})}/></label><label className={editor.spanTwo}>หมายเหตุ<textarea disabled={disabled} value={String(slot.adjustment?.remark??"")} onChange={e=>update(index,{adjustment:{...slot.adjustment,remark:e.target.value}})}/></label>
        {<label>แม่แบบกะงาน<select disabled={disabled} value={slot.templateCode} onChange={event => update(index, { templateCode: event.target.value, ...templateLocations(data,event.target.value), plannedStart: "", plannedEnd: "" })}><option value="">เลือกกะงาน</option>{data.shifts.filter(shift => shift.is_active && (shift.shift_type??"WORK")===slot.kind).map(shift => <option key={shift.id} value={shift.id}>{shift.name} · {shift.start}–{shift.end}</option>)}</select></label>}
        {slot.templateCode && <>
          <label>{slot.kind==="WORK"?"เวลาเริ่มงาน":"เริ่มพัก"}<ShiftClockSelect showIcon disabled={disabled} value={(slot.plannedStart || findShift(data, slot.templateCode)?.start || "").slice(0,5)} onChange={event => update(index, { plannedStart: event.target.value })}/></label>
          <label>{slot.kind==="WORK"?"เวลาสิ้นสุดงาน":"สิ้นสุดพัก"}<ShiftClockSelect showIcon disabled={disabled} value={(slot.plannedEnd || findShift(data, slot.templateCode)?.end || "").slice(0,5)} onChange={event => update(index, { plannedEnd: event.target.value })}/></label>
          </>}
        {slot.kind === "WORK" && <><label>รูปแบบงาน<select disabled={disabled} value={slot.workMode} onChange={event => update(index, { workMode: event.target.value as EmployeeScheduleSlot["workMode"] })}><option value="ONSITE">ที่ทำงาน</option><option value="WFH">ทำงานที่บ้าน</option></select></label>
          {(["checkinLocation", "checkoutLocation"] as const).map(kind => <WizardLocationControl key={kind} label={kind==='checkinLocation'?'สถานที่เข้างาน':'สถานที่ออกงาน'} value={slot[kind]} onChange={v=>update(index,{[kind]:v})} sites={data.locations} employeeCodes={employeeCodes} dates={dates} disabled={disabled} explicitPending/>)}</>}
      </div>
    </div>)}
    {!singleCard&&<button type="button" className={button.secondary} disabled={disabled || slots.length >= 12 || slots.some(slot => slot.kind !== "WORK")} onClick={() => change([...slots, blankSlot()])}>+ เพิ่มกะงานในวันนี้</button>}
  </div>;
}

type RangeView = "day" | "week" | "month" | "year";
const rangeViews = [{ id: "day", label: "วัน", Icon: Calendar1 }, { id: "week", label: "สัปดาห์", Icon: CalendarRange }, { id: "month", label: "เดือน", Icon: CalendarDays }, { id: "year", label: "ปี", Icon: Calendars }] as const;
const rangeDate = (value: string) => new Date(`${value}T00:00:00Z`);
const rangeISO = (value: Date) => value.toISOString().slice(0, 10);
const rangeFormat = (value: Date, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("th-TH-u-ca-buddhist", { ...options, timeZone: "UTC" }).format(value);
type PreviewShift = TimelineInput & { name: string; kind: string; employee: string; checkinLocationName?: string; checkoutLocationName?: string; checkin_open_offset?: number; checkin_close_offset?: number; checkout_open_offset?: number; checkout_close_offset?: number; checkin_open_before_minutes?: number; checkin_open_after_minutes?: number; checkout_open_before_minutes?: number; checkout_open_after_minutes?: number; grace_in_minutes?: number; grace_out_minutes?: number };
function PreviewDayDetail({ value, shifts, close, employeeIdentity, savedShifts }: { value: string; shifts: PreviewShift[]; close?: () => void; employeeIdentity?: { code: string; name: string }; savedShifts?: ExistingShift[] }) {
  const groups = new Map<string, PreviewShift>();
  for (const shift of shifts) {
    const { employee, ...details } = shift;
    groups.set(JSON.stringify(details), shift);
  }
  const hours = (minutes: number) => `${Math.floor(minutes / 60)} ชม.${minutes % 60 ? ` ${minutes % 60} นาที` : ""}`;
  const split = savedShifts !== undefined;
  const entries = split ? [
    ...(savedShifts ?? []).map(row => ({ key: `saved:${row.emp_shift_code}`, source: "saved", saved: row, shift: {
      name: row.shift_name ?? row.shift_type, kind: row.shift_type, employee: row.employee_code,
      start: row.planned_start_at?.slice(11,16), end: row.planned_end_at?.slice(11,16),
      break_minutes: row.break_minutes, overtime_mode: row.overtime_mode,
      checkinLocationName: row.checkin_location_name ?? undefined, checkoutLocationName: row.checkout_location_name ?? undefined,
      grace_in_minutes: row.grace_in_minutes ?? undefined, grace_out_minutes: row.grace_out_minutes ?? undefined,
    } as PreviewShift })),
    ...shifts.map((shift,index) => ({key:`draft:${index}`,source:"draft",saved:undefined,shift})),
  ] : [...groups.entries()].map(([key,shift]) => ({key,source:"draft",saved:undefined,shift}));
  const minuteAt = (stamp?: string | null): number | null => {
    if (!stamp) return null;
    const ms = Date.parse(stamp.slice(0,19).replace(" ","T")+"Z") - Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(ms) ? Math.floor(ms/60000) : null;
  };
  return <section className={s.previewDayDetail} data-split={split} aria-label="รายละเอียดกะงาน">
    <header className={s.previewDetailHeader}>{employeeIdentity && <span className={s.previewDetailIdentity}><FontAwesomeIcon icon={faCircleUser} aria-hidden="true"/><span><strong>{employeeIdentity.code}</strong><small>{employeeIdentity.name}</small></span></span>}<strong>{rangeFormat(rangeDate(value), {weekday:"long",day:"numeric",month:"short"})}</strong>{close && <button type="button" aria-label="ปิดรายละเอียด" onClick={close}><X size={16}/></button>}</header>
    {!entries.length && <p className={s.previewDetailEmpty}>ไม่มีกะงาน</p>}
    {entries.map(({key,shift,source,saved})=>{
      const base=buildShiftTimeline(shift);
      const start=saved ? minuteAt(saved.planned_start_at) : clockMinute(shift.start);
      const endClock=clockMinute(shift.end);
      const end=saved ? minuteAt(saved.planned_end_at) : endClock===null?null:endClock+(base.overnight?1440:0);
      const segments: Segment[] = saved ? ([
        ["work",saved.planned_start_at,saved.planned_end_at],
        ["rest",saved.break_start_at,saved.break_end_at],
        ["ot",saved.overtime_mode==="FIXED"?saved.overtime_start_at:null,saved.overtime_end_at],
      ] as const).flatMap(([kind,a,b])=>{const from=minuteAt(a),to=minuteAt(b);return from!==null&&to!==null&&to>from?[{kind,from,to}]:[];}) : base.segments;
      const timeline=saved ? {...base,segments,breakPlaced:segments.some(x=>x.kind==="rest"),otPlaced:segments.some(x=>x.kind==="ot"),dayCount:Math.max(1,...segments.map(x=>Math.ceil(x.to/1440)))} : base;
      const duration=saved ? (start!==null&&end!==null&&end>start?end-start:null) : base.gross;
      const windows=(["checkin","checkout"] as const).map(kind=>{
        const anchor=kind==="checkin"?start:end;
        if(saved) return {kind,from:minuteAt(saved[`${kind}_open_at`]),to:minuteAt(saved[`${kind}_close_at`]),location:kind==="checkin"?shift.checkinLocationName:shift.checkoutLocationName,grace:kind==="checkin"?shift.grace_in_minutes:shift.grace_out_minutes};
        const before=shift[`${kind}_open_before_minutes`], after=shift[`${kind}_open_after_minutes`];
        const open=shift[`${kind}_open_offset`] ?? (before==null?null:-before);
        const close=shift[`${kind}_close_offset`] ?? after ?? null;
        return {kind,from:anchor===null||open===null?null:anchor+open,to:anchor===null||close===null?null:anchor+close,location:kind==="checkin"?shift.checkinLocationName:shift.checkoutLocationName,grace:kind==="checkin"?shift.grace_in_minutes:shift.grace_out_minutes};
      });
      const first=Math.min(0,...windows.map(w=>Math.floor((w.from??0)/1440)));
      const last=Math.max(timeline.dayCount-1,...windows.map(w=>Math.ceil((w.to??0)/1440)-1));
      const clock=(n:number)=>{const m=((n%1440)+1440)%1440;return `${String(Math.floor(m/60)).padStart(2,"0")}:${String(m%60).padStart(2,"0")}`;};
      const stamp=(n:number|null)=>n===null?"—":`${clock(n)}${Math.floor(n/1440)?` (${Math.floor(n/1440)>0?"+":""}${Math.floor(n/1440)} วัน)`:""}`;
      return <div key={key} className={s.previewDetailGroup} data-source={source}>
        {split && <div className={s.previewComparisonCard} data-source={source}><small>{source==="saved"?"เดิม":"ใหม่"}</small><strong>{shift.name}</strong>{shift.start&&shift.end&&<span>{shift.start} – {shift.end}</span>}</div>}
        {!split && groups.size > 1 && <div className={s.previewDetailEmpty}>{shift.name}</div>}
        {shift.kind !== "WORK" ? (()=>{const a=saved?minuteAt(saved.break_start_at):start;const b=saved?minuteAt(saved.break_end_at):end;if(a===null||b===null||b<=a)return <p className={s.previewDetailEmpty}>{shift.name} · ไม่ระบุเวลา</p>;const rest:Segment[]=[{kind:"rest",from:a,to:b}];return <><div className={s.previewPlot}>{Array.from({length:Math.ceil(b/1440)},(_,d)=><div key={d} className={s.previewPlotDay}><div className={s.previewPlotLabels}><span>{rangeFormat(new Date(rangeDate(value).getTime()+d*86400000),{day:"numeric",month:"short"})}</span></div><div className={`${timelineStyles.track} ${s.previewDetailTrack}`}>{clipSegments(rest,d*1440).map((seg,i)=><span key={i} className={`${timelineStyles.segment} ${timelineStyles.rest}`} style={{left:`${seg.from/14.4}%`,width:`${(seg.to-seg.from)/14.4}%`}}/>)}</div><div className={`${timelineStyles.axis} ${s.previewDetailAxis}`}>{["00:00","06:00","12:00","18:00","24:00"].map(t=><span key={t}>{t}</span>)}</div></div>)}</div><div className={`${timelineStyles.legend} ${s.previewDetailLegend}`}><span><i className={timelineStyles.rest}/> {b-a} นาที - เวลาหยุดพัก</span></div></>;})() : duration === null ? <p className={s.previewDetailEmpty}>ไม่ระบุเวลา</p> : <>
          <div className={s.previewPlot}>
          {Array.from({length:last-first+1},(_,i)=>first+i).map(day=><div className={s.previewPlotDay} key={day}>
            <div className={s.previewPlotLabels}><span>{rangeFormat(new Date(rangeDate(value).getTime()+day*86400000),{day:"numeric",month:"short"})}</span><span>{[start,end].filter((n):n is number=>n!==null&&Math.floor(n/1440)===day).map(clock).join(" – ")}</span></div>
            <div className={s.previewPlotGrid}>
              <div className={`${timelineStyles.track} ${s.previewDetailTrack}`}>{clipSegments(timeline.segments,day*1440).map((seg,i)=><span key={i} className={`${timelineStyles.segment} ${timelineStyles[seg.kind]}`} style={{left:`${seg.from/14.4}%`,width:`${(seg.to-seg.from)/14.4}%`}}/>)}</div>

              {windows.map(w=>{if(w.from===null||w.to===null||w.to<=w.from)return null;const from=Math.max(0,w.from-day*1440),to=Math.min(1440,w.to-day*1440);return to>from?<span key={w.kind} className={s.previewPunchBar} data-kind={w.kind} style={{left:`${from/14.4}%`,width:`${(to-from)/14.4}%`}}/>:null;})}
              {[start,end,...timeline.segments.filter(x=>x.kind==="ot").map(x=>x.to)].filter((n):n is number=>n!==null&&Math.floor(n/1440)===day).map((n,i)=><span key={i} className={s.previewMarker} style={{left:`${(n-day*1440)/14.4}%`}}/>)}
            </div>
          </div>)}
          <div className={`${timelineStyles.axis} ${s.previewDetailAxis}`}>{["00:00","06:00","12:00","18:00","24:00"].map(clock=><span key={clock}>{clock}</span>)}</div></div>
          <div className={`${timelineStyles.legend} ${s.previewDetailLegend}`}><span><i className={timelineStyles.work}/> {hours(shift.break_minutes == null ? duration : Math.max(0,duration-shift.break_minutes))} - {shift.break_minutes == null ? "ช่วงกะ (ไม่ทราบเวลาพัก)" : "เวลาทำงาน"}</span><span><i className={timelineStyles.rest}/> {shift.break_minutes ?? "—"} นาที - เวลาพัก{shift.break_minutes && !timeline.breakPlaced ? " (ไม่ระบุช่วงเวลา)" : ""}</span><span><i className={timelineStyles.ot}/> {shift.overtime_mode === "ADDITIONAL" ? "ตามจริง" : shift.overtime_mode === "NONE" ? hours(0) : timeline.otPlaced ? hours(timeline.segments.filter(x=>x.kind==="ot").reduce((n,x)=>n+x.to-x.from,0)) : "—"} - OT</span><PunchWindowLegend windows={windows.map(w=>({...w,name:w.kind==="checkin"?"เข้างาน":"ออกงาน",color:w.kind==="checkin"?"#0ea5e9":"#8b5cf6"}))}/></div>
          <div className={s.previewPunchDetails}>{windows.map(w=>{const Icon=w.kind==="checkin"?LogIn:LogOut;return <details key={w.kind} className={s.previewPunchDetail}><summary><div className={s.previewPunchHeading}><Icon size={13} data-kind={w.kind}/><span>{w.kind==="checkin"?"เข้างาน":"ออกงาน"}</span><span className={s.previewPunchTime}>{stamp(w.from)}–{stamp(w.to)}</span><ChevronDown size={12} className={s.previewPunchChevron}/></div><div className={s.previewPunchLocation}><MapPin size={11}/><span>{w.location||"ไม่ระบุสถานที่"}</span></div></summary><div className={s.previewPunchExpanded}><span>เปิดลงเวลา</span><span>{stamp(w.from)}</span><span>ปิดลงเวลา</span><span>{stamp(w.to)}</span><span>ผ่อนผัน</span><span>{w.grace==null?"—":`${w.grace} นาที`}</span></div></details>;})}</div>
        </>}
      </div>;
    })}
  </section>;
}

function ScheduleModeToggle({editing,onChange}:{editing:boolean;onChange:(value:boolean)=>void}) { return <div className={s.calendarMode} role="group" aria-label="โหมดปฏิทิน"><button type="button" aria-pressed={!editing} aria-label="ดูแผน" title="ดูแผน" onClick={()=>onChange(false)}><Eye size={16}/></button><button type="button" aria-pressed={editing} aria-label="แก้ไขแผน" title="แก้ไขแผน" onClick={()=>onChange(true)}><Pencil size={16}/></button></div>; }

function RangeCalendar({ start, end, effective, onSelect, indicators, details, nonWork, editDates, onEditDate, renderToolbar, onScopeChange, modeControls, copyMode, conflictDates }: { conflictDates?: Record<string, number>; modeControls?: ReactNode; copyMode?:boolean; renderToolbar?: (visibleDates: string[]) => ReactNode; onScopeChange?: () => void; editDates?: string[]; onEditDate?: (value:string)=>void; start: string; end: string; effective?: string; onSelect?: (value: string) => void; indicators?: (value: string) => Segment[]; details?: (value: string) => PreviewShift[]; nonWork?: (value: string) => "OFF" | "HOLIDAY" | undefined }) {
  const [view, setView] = useState<RangeView>("month");
  const [anchor, setAnchor] = useState(start);
  const [detailDate,setDetailDate] = useState<string | null>(null);
  useEffect(()=>setDetailDate(null),[start,end,view,anchor,effective]);
  useEffect(() => { setAnchor(start); }, [start]);
  const boundedAnchor = start && end >= start ? (anchor < start ? start : anchor > end ? end : anchor) : start;
  const current = rangeDate(boundedAnchor || start);
  if (!Number.isFinite(current.getTime())) return null;
  const y = current.getUTCFullYear(), m = current.getUTCMonth();
  const make = (month: number, day = 1) => new Date(Date.UTC(y, month, day));
  const offset = (current.getUTCDay() + 6) % 7;
  const week = new Date(current.getTime() - offset * 86400000);
  const dayCount = start && end && end >= start ? Math.round((rangeDate(end).getTime() - rangeDate(start).getTime()) / 86400000) + 1 : 0;
  const selected = (d: Date) => rangeISO(d) >= start && rangeISO(d) <= end;
  const periodKeyFor = (value: string) => view === "day" ? value : view === "month" ? value.slice(0,7) : view === "year" ? value.slice(0,4) : rangeISO(new Date(rangeDate(value).getTime() - ((rangeDate(value).getUTCDay()+6)%7)*86400000));
  const available = validScheduleRange(start,end) ? datesBetween(start,end) : [];
  const allMonths = Boolean(renderToolbar && view === "year");
  const visibleDates = available.filter(value => (!effective || value >= effective) && periodKeyFor(value) === periodKeyFor(rangeISO(current)));
  const keys = [...new Set(available.map(periodKeyFor))];
  const index = keys.indexOf(periodKeyFor(rangeISO(current)));
  const move = (direction: number) => {
    const target = available.find(value => periodKeyFor(value) === keys[index+direction]);
    if (target) { onScopeChange?.(); setAnchor(target); }
  };
  const cell = (d: Date, single = false) => {
    const value = rangeISO(d), inRange = selected(d);
    const state = effective && inRange ? value === effective ? "effective" : value < effective ? "old" : "new" : undefined;
    const marks = inRange ? indicators?.(value) ?? [] : [];
    const dayOff = inRange && !marks.length ? nonWork?.(value) : undefined;
    const content = <>{conflictDates?.[value] !== undefined && <span key={`conflict-${conflictDates[value]}`} className={feedback.flash} aria-hidden="true"/>}{marks.map((mark,i)=><span key={i} className={s.rangeWorkShade} style={{left:`${mark.from/14.4}%`,width:`${(mark.to-mark.from)/14.4}%`}} aria-hidden="true"/>)}<span className={s.rangeCellText}>{single ? rangeFormat(d, { dateStyle: "full" }) : d.getUTCDate()}</span>{details && view !== "year" && !single && marks.length > 0 && <span className={s.previewCellTimes}>{[...new Set(details(value).filter(x=>x.kind==="WORK"&&x.start&&x.end).map(x=>`${x.start!.slice(0,5)} | ${x.end!.slice(0,5)}`))].join(" · ")}</span>}{dayOff && view !== "year" && <span className={s.rangeNonWork} data-kind={dayOff}>{dayOff === "OFF" ? "วันหยุด" : "นักขัตฤกษ์"}</span>}</>;
    const props = { style:conflictDates?.[value]===-1?{background:"#fee2e2",color:"#991b1b",outline:"2px solid #dc2626",outlineOffset:"-2px"}:undefined, className: `${single ? s.rangeSingleDay : s.rangeDay} ${feedback.cell}`, "data-in-range": inRange, "data-state": state, "data-work": marks.length > 0, "data-non-work": dayOff, "data-edit-selected": editDates?.includes(value), "aria-label": `${copyMode?"วางกะงาน ":""}${rangeFormat(d,{dateStyle:"full"})}${dayOff === "OFF" ? " วันหยุด" : dayOff === "HOLIDAY" ? " วันหยุดนักขัตฤกษ์" : ""}` };
    return (onEditDate || onSelect || details) && (view !== "year" || Boolean(onEditDate)) ? <button key={value} type="button" {...props} disabled={!inRange || Boolean(onEditDate && effective && value<effective)} aria-pressed={onEditDate ? editDates?.includes(value) : details ? value===detailDate : value===effective} onClick={e=>{if(onEditDate){e.stopPropagation();onEditDate(value);return;} details ? setDetailDate(value===detailDate?null:value) : onSelect?.(value);}}>{content}</button> : <span key={value} {...props}>{content}</span>;
  };
  const weekdays = ["จ", "อ", "พ", "พฤ", "ศ", "ส", "อา"].map(d => <span key={d} className={s.rangeWeekday}>{d}</span>);
  const monthCard = (month: number) => {
    const first = make(month), count = make(month + 1, 0).getUTCDate();
    const target = available.find(value => value.slice(0, 7) === rangeISO(first).slice(0, 7));
    const openMonth = () => { if (target) { onScopeChange?.(); setAnchor(target); setView("month"); } };
    const title = rangeFormat(first, { month: "short", year: "numeric" });
    return <div key={month} className={s.rangeMonth}>
      {view === "year" ? <button type="button" className={s.rangeMonthHead} disabled={!target} onClick={openMonth} aria-label={`เปิดเดือน ${title}`}>{title}<ChevronRight size={12}/></button> : <div className={s.rangeMonthHead}>{title}</div>}
      <div className={s.rangeDays} onClick={view === "year" && target && !onEditDate ? openMonth : undefined}>{weekdays}{Array.from({ length: (first.getUTCDay() + 6) % 7 }, (_, i) => <span key={`blank-${i}`}/>)}{Array.from({ length: count }, (_, i) => cell(make(month, i + 1)))}</div>
    </div>;
  };
  return <div className={s.rangeCalendar} data-preview={Boolean(onSelect || details)} data-detail-preview={Boolean(details)} data-copy-mode={Boolean(copyMode)}><div className={s.rangeControls}><div className={s.rangeControlGroup}><div className={s.rangeTabs} role="group" aria-label="มุมมองปฏิทิน">{rangeViews.map(({ id, label, Icon }) => <button key={id} type="button" aria-label={renderToolbar && id === "year" ? "ทุกเดือน" : label} title={renderToolbar && id === "year" ? "ทุกเดือน" : label} aria-pressed={view === id} onClick={() => { if (view !== id) { onScopeChange?.(); setView(id); } }}><Icon size={19}/></button>)}</div>{modeControls}</div><div className={s.rangeNav}><button type="button" aria-label="ช่วงก่อนหน้า" disabled={index <= 0} onClick={() => move(-1)}><ChevronLeft size={17}/></button><div className={s.rangeNavTitle}><strong>{allMonths ? `ทุกเดือน · ${y + 543}` : view === "year" ? y + 543 : view === "month" ? rangeFormat(current, { month: "long", year: "numeric" }) : view === "week" ? `${rangeFormat(week, { day: "numeric", month: "short" })} – ${rangeFormat(new Date(week.getTime() + 6 * 86400000), { day: "numeric", month: "short", year: "numeric" })}` : rangeFormat(current, { dateStyle: "long" })}</strong><span role="status" className={s.rangeNavCount} data-invalid={!validScheduleRange(start, end)}>จำนวนวัน {renderToolbar ? visibleDates.length : effective ? Math.max(0, Math.round((rangeDate(end).getTime()-rangeDate(effective).getTime())/86400000)+1) : dayCount} วัน{!validScheduleRange(start, end) ? " (ช่วงวันที่ไม่ถูกต้องหรือเกิน 4 เดือน)" : ""}</span></div><button type="button" aria-label="ช่วงถัดไป" disabled={index < 0 || index >= keys.length-1} onClick={() => move(1)}><ChevronRight size={17}/></button></div></div>
  {renderToolbar?.(visibleDates)}
  {view === "year" ? <div className={s.rangeYear}>{Array.from({ length: 12 }, (_, i) => i).map(monthCard)}</div> : view === "month" ? <div className={s.rangeSingleMonth}>{monthCard(m)}</div> : view === "week" ? <div className={s.rangeDays}>{weekdays}{Array.from({ length: 7 }, (_, i) => cell(new Date(week.getTime() + i * 86400000)))}</div> : details && !onEditDate ? <PreviewDayDetail value={rangeISO(current)} shifts={details(rangeISO(current))}/> : details && onEditDate ? <button type="button" className={`${s.dailyEdit} ${feedback.cell}`} aria-label={copyMode?`วางกะงาน ${rangeFormat(current,{dateStyle:"full"})}`:undefined} data-effective={rangeISO(current)===effective} aria-pressed={Boolean(editDates?.includes(rangeISO(current)))} disabled={!visibleDates.includes(rangeISO(current))} onClick={e=>{e.stopPropagation();onEditDate(rangeISO(current));}}>
    <>{conflictDates?.[rangeISO(current)] !== undefined && <span key={`conflict-${conflictDates[rangeISO(current)]}`} className={feedback.flash} aria-hidden="true"/>}</><span className={s.dailyEditDate}>{rangeFormat(current,{dateStyle:"full"})}</span>
    {(() => {
      const groups = new Map<string, PreviewShift>();
      for (const shift of details(rangeISO(current))) { const {employee, ...config}=shift; groups.set(JSON.stringify(config),shift); }
      const rows=[...groups.values()];
      return (rows.length ? rows : [null]).map((shift,i)=>{
        const timeline=shift ? buildShiftTimeline(shift) : null;
        const start=shift ? clockMinute(shift.start) : null, end=shift ? clockMinute(shift.end) : null;
        const label=shift?.kind==="WORK" ? `${shift.start?.slice(0,5)||"—"} | ${shift.end?.slice(0,5)||"—"}` : shift?.name || "ไม่มีกะงาน";
        const center=start!==null&&end!==null ? (start+Math.min(1440,end+(timeline?.overnight?1440:0)))/2/14.4 : 50;
        const content=<>{timeline&&clipSegments(timeline.segments,0).map((seg,j)=><span key={j} className={seg.kind==="work"?s.rangeWorkShade:timelineStyles[seg.kind]} style={{left:`${seg.from/14.4}%`,width:`${(seg.to-seg.from)/14.4}%`}} aria-hidden="true"/>)}<span className={s.dailyTimelineLabel} style={{left:`clamp(44px, ${center}%, calc(100% - 44px))`}}>{label}</span></>;
        return <span key={i} className={s.dailyEditTrack}>{content}</span>;
      });
    })()}
    <span className={s.dailyEditAxis}>{["00:00","06:00","12:00","18:00","24:00"].map(t=><span key={t}>{t}</span>)}</span>
  </button> : cell(current, true)}{!onEditDate && details && detailDate && view !== "day" && view !== "year" && <PreviewDayDetail value={detailDate} shifts={details(detailDate)} close={()=>setDetailDate(null)}/>}</div>;
}

function TemplateSearch({ options, value, onChange, loading, disabled }: { options: Design[]; value: string; onChange: (value: string) => void; loading: boolean; disabled: boolean }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [position, setPosition] = useState<{left:number; top:number; width:number; maxHeight:number; color:string; background:string} | null>(null);
  const anchor = useRef<HTMLDivElement>(null);
  const popup = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selected = options.find(item => item.code === value);
  const matches = options.filter(item => `${item.name} ${item.code}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  const visible = open && !loading && !disabled;
  const close = () => { setOpen(false); setQuery(""); };
  useLayoutEffect(() => {
    if (!visible) return;
    const update = () => {
      const el = anchor.current;
      if (!el) return;
      const r = el.getBoundingClientRect();
      const below = window.innerHeight - r.bottom - 8;
      const above = r.top - 8;
      const desired = Math.min(240, popup.current?.scrollHeight ?? 240);
      const upward = below < desired && above > below;
      const maxHeight = Math.max(0, Math.min(240, upward ? above : below));
      const height = Math.min(desired, maxHeight);
      const style = getComputedStyle(el);
      setPosition({left:r.left, top:upward ? r.top-height-4 : r.bottom+4, width:r.width, maxHeight, color:style.color, background:style.backgroundColor});
    };
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    const observer = new ResizeObserver(update);
    if (anchor.current) observer.observe(anchor.current);
    return () => { observer.disconnect(); window.removeEventListener("resize", update); window.removeEventListener("scroll", update, true); };
  }, [visible, matches.length]);
  useEffect(() => {
    if (!visible) return;
    const outside = (event: PointerEvent) => { const target = event.target as Node; if (!anchor.current?.contains(target) && !popup.current?.contains(target)) close(); };
    const key = (event: KeyboardEvent) => { if (event.key === "Escape") { close(); input.current?.focus(); } };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", outside); document.removeEventListener("keydown", key); };
  }, [visible]);
  const choose = (code: string) => { onChange(code); close(); };
  return <div className={s.templateSearch}>
    <label htmlFor="schedule-template-search">แม่แบบตารางงาน</label>
    <div className={s.templateInput} ref={anchor}>
      <input ref={input} id="schedule-template-search" autoComplete="off" disabled={disabled || loading} readOnly={!!value} role="combobox" aria-expanded={visible} aria-controls="schedule-template-options" aria-autocomplete={value ? "none" : "list"} placeholder={loading ? "กำลังโหลดแม่แบบ..." : "ค้นหาแม่แบบตารางงาน"} value={value ? selected?.name ?? value : query} onClick={() => setOpen(true)} onChange={event => { setQuery(event.target.value); setOpen(true); }} onKeyDown={event => { if (event.key === "ArrowDown") { event.preventDefault(); setOpen(true); } if (event.key === "Enter") { event.preventDefault(); if (visible && matches.length === 1) choose(matches[0].code); else setOpen(true); } }}/>
      {value ? <button type="button" aria-label="ล้างแม่แบบ" disabled={disabled || loading} onClick={() => { onChange(""); setQuery(""); setOpen(true); input.current?.focus(); }}><X size={15}/></button> : <button type="button" aria-label="แสดงแม่แบบ" disabled={disabled || loading} aria-expanded={visible} onClick={() => { if (open) close(); else { setOpen(true); input.current?.focus(); } }}>{visible ? <ChevronUp size={15}/> : <ChevronDown size={15}/>}</button>}
    </div>
    {visible && position && createPortal(<div ref={popup} id="schedule-template-options" role="listbox" className={s.templateOptions} style={{...position, backgroundColor:position.background}}>{matches.length ? matches.map(item => <button type="button" role="option" key={item.code} aria-selected={value === item.code} onClick={() => choose(item.code)}><span>{item.name}</span></button>) : <span>ไม่พบแม่แบบตารางงาน</span>}</div>, document.body)}
  </div>;
}

export default function EmployeeSchedulePage({ teamMode, data, initialDate, onBack, onSaved, onOpenExisting }: Props) {
  const { askConfirm } = useAppDialogs("employee-shift-schedule");
  const today = iso(bangkokToday());
  const initial = initialDate >= today ? initialDate : today;
  const key = teamMode ? "team-employee-schedule" : "hr-employee-schedule";
  const draft = useStore(state => state.employeeScheduleDraft);
  const draftKey = useStore(state => state.employeeScheduleDraftKey);
  const begin = useStore(state => state.beginEmployeeScheduleDraft);
  const edit = useStore(state => state.editEmployeeScheduleDraft);
  const clear = useStore(state => state.clearEmployeeScheduleDraft);
  const [fieldId, setFieldId] = useState(""), [departmentId, setDepartmentId] = useState(""), [divisionId, setDivisionId] = useState(""), [search, setSearch] = useState("");
  const [employeePage, setEmployeePage] = useState(1), [employeePageSize, setEmployeePageSize] = useState(20);
  const [preview, setPreview] = useState<(Preview & { revision: number }) | null>(null);
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const [step, setStep] = useState<Step>(() => draft?.employeeCodes.length ? "effective" : "range");
  const [existing, setExisting] = useState<ExistingShift[]>([]), [existingBusy, setExistingBusy] = useState(false), [existingError, setExistingError] = useState("");
  const [designLoading, setDesignLoading] = useState(false);
  const [designs, setDesigns] = useState<Design[]>([]), [designError, setDesignError] = useState("");
  type Snapshot = Pick<EmployeeScheduleDraft,"shared"|"overrides">;
  const [editMode,setEditMode]=useState(false);
  const [picked,setPicked]=useState<string[]>([]);
  const [calendarTool,setCalendarTool]=useState<"custom"|"assign"|"copy"|"">("");
  const [copySource,setCopySource]=useState<{key:string;slot:EmployeeScheduleSlot}|null>(null);
  const [copyNotice,setCopyNotice]=useState("");
  const [conflictDates,setConflictDates]=useState<Record<string,number>>({});
  const [noticeSequence,setNoticeSequence]=useState(0);
  const conflictSequence=useRef(0);
  const conflictTimers=useRef<Record<string,ReturnType<typeof setTimeout>>>({});
  useEffect(()=>()=>{Object.values(conflictTimers.current).forEach(clearTimeout);},[]);
  useEffect(()=>{if(!copyNotice)return;const timer=setTimeout(()=>setCopyNotice(""),4000);return()=>clearTimeout(timer);},[copyNotice,noticeSequence]);
  const reportCopyConflict=(message:string,date?:string)=>{
    setCopyNotice(message);setNoticeSequence(n=>n+1);
    if(!date)return;
    const token=++conflictSequence.current;
    clearTimeout(conflictTimers.current[date]);
    setConflictDates(old=>({...old,[date]:token}));
    conflictTimers.current[date]=setTimeout(()=>{setConflictDates(old=>{const next={...old};delete next[date];return next;});delete conflictTimers.current[date];},4000);
  };
  const [assignment,setAssignment]=useState("");
  const [addingShift,setAddingShift]=useState(false);
  const [assignIncluded,setAssignIncluded]=useState(true);
  const [assignExpanded,setAssignExpanded]=useState(false);
  const { past, future, original } = useStore(state => state.employeeScheduleCalendarEditor);
  const resetHistory = useStore(state => state.resetEmployeeScheduleCalendarEditor);
  const record = useStore(state => state.recordEmployeeScheduleCalendarEdit);
  const undo = useStore(state => state.undoEmployeeScheduleCalendarEdit);
  const redoEdit = useStore(state => state.redoEmployeeScheduleCalendarEdit);
  const resetCalendar=(shared:Snapshot["shared"])=>{resetHistory(shared);setPicked([]);setCalendarTool("");setCopySource(null);setCopyNotice("");setEditMode(false);};
  useEffect(()=>{setCopySource(null);setCopyNotice("");},[draft?.startDate,draft?.endDate,draft?.employeeCodes.join(",")]);
  const [editorOpen, setEditorOpen] = useState(false);
  const [planEditMode, setPlanEditMode] = useState(false);
  const [planSelection, setPlanSelection] = useState<string[]>([]);
  const [planAction, setPlanAction] = useState<"add"|"custom"|"copy"|"">("");
  const [planEditSlots, setPlanEditSlots] = useState<EmployeeScheduleSlot[]>([]);
  const [planCopyKey, setPlanCopyKey] = useState("");
  const [planCopySlot, setPlanCopySlot] = useState<EmployeeScheduleSlot | null>(null);
  const [planActionError, setPlanActionError] = useState("");
  const [planActionKeys, setPlanActionKeys] = useState("");
  const [planAddingShift, setPlanAddingShift] = useState(false);
  const [matrixPage, setMatrixPage] = useState(1), [matrixSize, setMatrixSize] = useState(10);
  const [calendarView, setCalendarView] = useState<"day" | "week" | "month" | "year">("day");
  const generator = useStore(state => state.employeeScheduleGenerator);
  const updateGenerator = useStore(state => state.updateEmployeeScheduleGenerator);
  const { pattern, customDays, lengthFilter, rotation, rotationChoice, planSource, designCode } = generator;
  const setGenerator = <K extends keyof typeof generator,>(field: K, value: (typeof generator)[K] | ((old: (typeof generator)[K]) => (typeof generator)[K])) => {
    updateGenerator(old => ({ ...old, [field]: typeof value === "function" ? value(old[field]) : value }));
  };
  const setPattern = (value: typeof pattern | ((old: typeof pattern) => typeof pattern)) => setGenerator("pattern", value);
  const setCustomDays = (value: typeof customDays | ((old: typeof customDays) => typeof customDays)) => setGenerator("customDays", value);
  const setLengthFilter = (value: typeof lengthFilter | ((old: typeof lengthFilter) => typeof lengthFilter)) => setGenerator("lengthFilter", value);
  const setRotation = (value: typeof rotation | ((old: typeof rotation) => typeof rotation)) => setGenerator("rotation", value);
  const setRotationChoice = (value: typeof rotationChoice | ((old: typeof rotationChoice) => typeof rotationChoice)) => setGenerator("rotationChoice", value);
  const setPlanSource = (value: typeof planSource | ((old: typeof planSource) => typeof planSource)) => setGenerator("planSource", value);
  const setDesignCode = (value: typeof designCode | ((old: typeof designCode) => typeof designCode)) => setGenerator("designCode", value);
  useEffect(() => { if (draftKey !== key || !draft) begin(key, initial); }, [begin, draft, draftKey, key, initial]);
  useEffect(() => { if (step !== "effective") return; let live = true; setDesignLoading(true); setDesignError(""); setDesigns([]); void api.get<Design[]>(`/schedule-planning/${teamMode ? "team" : "hr"}/designs?reusable=true`).then(value => { if (live) { setDesigns(value); setDesignCode(old => value.some(item => item.is_active && item.code === old) ? old : ""); } }).catch(caught => { if (live) setDesignError(errorText(caught)); }).finally(() => { if (live) setDesignLoading(false); }); return () => { live = false; }; }, [step, teamMode]);
  const employees = useMemo(() => data.employees.filter(employee => employee.is_active !== false).sort((a, b) => a.employee_code.localeCompare(b.employee_code)), [data.employees]);
  const visible = useMemo(() => employees.filter(employee =>
    (!fieldId || String(employee.field_id) === fieldId) && (!departmentId || String(employee.department_id) === departmentId) &&
    (!divisionId || String(employee.division_id) === divisionId) && `${employee.employee_code} ${employee.first_name} ${employee.last_name}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
  ), [employees, fieldId, departmentId, divisionId, search]);
  const rangeDays = useMemo(() => draft ? datesBetween(draft.startDate, draft.endDate) : [], [draft?.startDate, draft?.endDate]);
  const effective = draft?.effectiveDate && draft.effectiveDate >= draft.startDate && draft.effectiveDate <= draft.endDate ? draft.effectiveDate : draft?.startDate ?? "";
  const days = rangeDays.filter(value => value >= effective);
  const selectedCodes = draft?.employeeCodes.join(",") ?? "";
  useEffect(() => {
    if (!draft || !selectedCodes || (step !== "effective" && step !== "plan" && step !== "review") || rangeDays.length < 1) { setExisting([]); setExistingBusy(false); return; }
    let live = true;
    setExistingBusy(true); setExistingError("");
    void api.post<{ rows: ExistingShift[] }>(`/schedule-planning/${teamMode ? "team" : "hr"}/employee-shifts/schedule/existing`, {
      employee_codes: selectedCodes.split(","), start_date: rangeISO(new Date(rangeDate(draft.startDate).getTime()-86400000)), end_date: rangeISO(new Date(rangeDate(draft.endDate).getTime()+86400000)),
    }).then(result => { if (live) setExisting(result.rows.filter(row => row.status === "ACTIVE")); }).catch(caught => { if (live) { setExisting([]); setExistingError(errorText(caught)); } }).finally(() => { if (live) setExistingBusy(false); });
    return () => { live = false; };
  }, [teamMode, step, selectedCodes, draft?.startDate, draft?.endDate, rangeDays.length]);
  const [weekendTemplate,setWeekendTemplate]=useState("");
  const [rotationType,setRotationType]=useState<"ALL"|"WORK"|"OFF"|"HOLIDAY">("ALL");
  if (!draft || draftKey !== key) return <p role="status">กำลังเตรียมตารางกะงาน...</p>;
  const change = (update: (old: EmployeeScheduleDraft) => EmployeeScheduleDraft) => edit(update);
  const selected = draft.employeeCodes;
  const employeeRows = visible;
  const selectedInResults = visible.filter(employee => selected.includes(employee.employee_code)).length;
  const safeEmployeePage = Math.min(employeePage, Math.max(1, Math.ceil(employeeRows.length / employeePageSize)));
  const pageEmployees = employeeRows.slice((safeEmployeePage - 1) * employeePageSize, safeEmployeePage * employeePageSize);
  const pageSelected = pageEmployees.length > 0 && pageEmployees.every(employee => selected.includes(employee.employee_code));
  const selectedEmployee = draft.selectedEmployee;
  const day = days.includes(draft.activeDate) ? draft.activeDate : effective;
  const currentKey = overrideKey(selectedEmployee, day);
  const hasOverride = Object.prototype.hasOwnProperty.call(draft.overrides, currentKey);
  const slots = hasOverride ? draft.overrides[currentKey] : draft.shared[day] ?? [];
  const changeSlots = (next: EmployeeScheduleSlot[]) => record(old => selectedEmployee
    ? { ...old, overrides: { ...old.overrides, [currentKey]: next } }
    : { ...old, shared: { ...old.shared, [day]: next } });
  const toApiSlot = (slot: EmployeeScheduleSlot) => ({ adjustment: slot.adjustment, shift_template_code: findShift(data,slot.templateCode)?.code || slot.templateCode || null,
    planned_start_time: slot.plannedStart || null, planned_end_time: slot.plannedEnd || null,
    custom: null,
    work_mode: slot.workMode, checkin_location_type: slot.kind === "WORK" ? shiftLocationPayload(slot.checkinLocation).type : null, checkin_location_id: slot.kind === "WORK" ? shiftLocationPayload(slot.checkinLocation).id : null, checkin_group_code: slot.kind === "WORK" ? shiftLocationPayload(slot.checkinLocation).group : null,
    checkout_location_type: slot.kind === "WORK" ? shiftLocationPayload(slot.checkoutLocation).type : null, checkout_location_id: slot.kind === "WORK" ? shiftLocationPayload(slot.checkoutLocation).id : null, checkout_group_code: slot.kind === "WORK" ? shiftLocationPayload(slot.checkoutLocation).group : null });
  const payload = () => ({ employee_codes: selected, start_date: draft.startDate, effective_date: effective, end_date: draft.endDate,
    days: days.map(value => ({ work_date: value, slots: (draft.shared[value] ?? []).map(toApiSlot) })),
    overrides: Object.entries(draft.overrides).filter(([value]) => selected.includes(value.split("|")[0]) && days.includes(value.split("|")[1]))
      .map(([value, values]) => ({ employee_code: value.split("|")[0], work_date: value.split("|")[1], slots: values.map(toApiSlot) })),
    reason: draft.reason.trim() });
  const effectiveSlots=selected.flatMap(code=>days.flatMap(value=>draft.overrides[overrideKey(code,value)]??draft.shared[value]??[]));
  const configured=effectiveSlots.length>0&&effectiveSlots.every(slot=>{const t=findShift(data,slot.templateCode);return t?.is_active&&(t.shift_type??"WORK")===slot.kind;});
  const locationDraftValid = [...days.flatMap(d=>draft.shared[d]??[]), ...Object.entries(draft.overrides).filter(([k])=>selected.includes(k.split("|")[0])&&days.includes(k.split("|")[1])).flatMap(([,v])=>v)].every(slot=>slot.kind!=="WORK"||[slot.checkinLocation,slot.checkoutLocation].every(v=>validWizardLocation(v,data.locations)));
  // Validate every employee's draft against adjacent days and existing occupied intervals.
  type Occupied={date:string;index:number;from:number;to:number;saved?:string};
  const overlapSlots=new Set<string>(), overlapSaved=new Set<string>(), overlapDates=new Set<string>(), overlapCells=new Set<string>();
  const clockMinute=(v:unknown)=>{const m=/^(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(String(v??""));return m&&Number(m[1])<24?Number(m[1])*60+Number(m[2]):NaN;};
  const wall=(v:string|null|undefined)=>v?Date.parse(v.replace(" ","T").replace(/Z$/,"")+"Z")/60000:NaN;
  const mark=(code:string,o:Occupied)=>{overlapDates.add(o.date);overlapCells.add(overrideKey(code,o.date));if(o.saved)overlapSaved.add(o.saved);else overlapSlots.add(overrideKey(code,o.date)+"|"+o.index);};
  for(const code of selected){
    const occupied:Occupied[]=[];
    for(const row of existing.filter(r=>r.employee_code===code&&r.status==="ACTIVE")){
      const spans=row.shift_type==="WORK"?[[row.planned_start_at,row.planned_end_at],...(row.overtime_mode==="FIXED"?[[row.overtime_start_at,row.overtime_end_at]]:[])]:row.shift_type==="OFF"||row.shift_type==="HOLIDAY"?[[row.break_start_at??row.planned_start_at,row.break_end_at??row.planned_end_at]]:[];
      for(const [a,b] of spans){const from=wall(a),to=wall(b);if(Number.isFinite(from)&&to>from)occupied.push({date:row.work_date,index:-1,from,to,saved:row.emp_shift_code});}
    }
    for(const value of days){
      const items=draft.overrides[overrideKey(code,value)]??draft.shared[value]??[];
      items.forEach((slot,index)=>{
        const t=findShift(data,slot.templateCode);if(!t)return;
        const start=clockMinute(slot.plannedStart||t.start),endClock=clockMinute(slot.plannedEnd||t.end);
        const base=Date.parse(value+"T00:00:00Z")/60000;
        const end=endClock+(endClock<=start?1440:0);
        const entry={date:value,index,from:base+start,to:base+end};
        if(!Number.isFinite(entry.from)||!Number.isFinite(entry.to)||entry.to<=entry.from){mark(code,entry);return;}
        occupied.push(entry);
        const rule={...t,...slot.adjustment} as {overtime_mode?:string;overtime_start_time?:string|null;overtime_end_time?:string|null};
        if(slot.kind==="WORK"&&rule.overtime_mode==="FIXED"){
          let a=clockMinute(rule.overtime_start_time),b=clockMinute(rule.overtime_end_time);
          if(a<start)a+=1440;
          while(Number.isFinite(b)&&b<a)b+=1440;
          if(Number.isFinite(a)&&b>a)occupied.push({...entry,from:base+a,to:base+b});
        }
      });
    }
    occupied.sort((a,b)=>a.from-b.from);
    for(let i=0;i<occupied.length;i++)for(let j=i+1;j<occupied.length&&occupied[j].from<occupied[i].to;j++){
      const a=occupied[i],b=occupied[j];
      if(a.saved&&b.saved)continue;
      if(!a.saved&&!b.saved&&a.date===b.date&&a.index===b.index)continue;
      mark(code,a);mark(code,b);
    }
  }
  const hasOverlap=overlapSlots.size>0;
  const overlapStyle={background:"#fee2e2",color:"#991b1b",outline:"2px solid #dc2626",outlineOffset:"-2px"};
  const canPreview = !hasOverlap && !existingBusy && !existingError && locationDraftValid && selected.length > 0 && draft.startDate >= today && days.length > 0 && configured && draft.reason.trim().length >= 8;
  const ready = canPreview && preview?.revision === draft.revision && preview.can_submit;
  const base = `/schedule-planning/${teamMode ? "team" : "hr"}/employee-shifts/schedule`;
  const doPreview = async () => { if (!canPreview || busy) return; setBusy(true); setError(""); setPreview(null);
    try { const result = await api.post<Preview>(`${base}/preview`, payload()); setPreview({ ...result, revision: draft.revision }); }
    catch (caught) { setError(errorText(caught)); } finally { setBusy(false); } };
  const submit = async (event: FormEvent) => { event.preventDefault(); if (!ready || busy) return; setBusy(true); setError("");
    try { const checked = await api.post<Preview>(`${base}/preview`, payload()); setPreview({...checked, revision:draft.revision}); if(!checked.can_submit){setError("พบกะงานทับซ้อน กรุณาแก้ไขก่อนบันทึก");return;} await api.post(base, payload()); clear(); onSaved(); } catch (caught) { setPreview(null); setError(errorText(caught)); } finally { setBusy(false); } };
  const toggleEmployee = (code: string) => change(old => ({ ...old, employeeCodes: old.employeeCodes.includes(code) ? old.employeeCodes.filter(value => value !== code) : [...old.employeeCodes, code], selectedEmployee: old.selectedEmployee === code ? "" : old.selectedEmployee }));
  const toggleEmployeePage = () => { const codes = pageEmployees.map(employee => employee.employee_code); change(old => ({ ...old, employeeCodes: pageSelected ? old.employeeCodes.filter(value => !codes.includes(value)) : [...new Set([...old.employeeCodes, ...codes])], selectedEmployee: pageSelected && codes.includes(old.selectedEmployee) ? "" : old.selectedEmployee })); };
  const weekendValid=Boolean(data.shifts.some(t=>t.id===weekendTemplate&&t.is_active&&t.shift_type==="OFF"));
  const filteredTemplates = data.shifts.filter(shift => shift.is_active && (rotationType==="ALL"||(shift.shift_type??"WORK")===rotationType) && (lengthFilter === "all" || (lengthFilter === "half" ? shiftDuration(shift) <= 360 : shiftDuration(shift) > 360)));
  const hasDraft = Object.keys(draft.shared).length > 0 || Object.keys(draft.overrides).length > 0;
  const confirmRegenerate = () => askConfirm("แผนกะงานฉบับร่างเดิม รวมถึงการแก้ไขเฉพาะพนักงาน จะถูกแทนที่ด้วยแผนใหม่ โดยไม่กระทบกะงานที่บันทึกแล้วหรือแม่แบบเดิม", { title: "ยืนยันการสร้างแผนใหม่", tone: "warning", confirmLabel: "สร้างแผนใหม่", cancelLabel: "ยกเลิก" });
  const applyPattern = async () => {
    if (busy || !rotation.length || !days.length || (pattern === "custom" && !customDays.length) || (pattern==="weekdays"&&!weekendValid)) return;
    if (hasDraft && !await confirmRegenerate()) return;
    let rotationIndex = 0;
    {
      const shared: Record<string, EmployeeScheduleSlot[]> = Object.fromEntries(days.map(value => [value, []]));
      for (const value of days) {
        const weekday = new Date(`${value}T00:00:00Z`).getUTCDay();
        if (pattern === "custom" && !customDays.includes(value)) continue;
        if (pattern === "weekdays" && (weekday === 0 || weekday === 6)) {
          shared[value] = [{...blankSlot(),kind:"OFF",templateCode:weekendTemplate}];
        } else {
          const templateCode=rotation[rotationIndex % rotation.length];
          const t=findShift(data,templateCode);
          const kind=t?.shift_type==="OFF"||t?.shift_type==="HOLIDAY"?t.shift_type:"WORK";
          shared[value] = [{ ...blankSlot(), kind, templateCode, ...templateLocations(data,templateCode) }];
          rotationIndex += 1;
        }
      }
      change(old=>({ ...old, shared, overrides: {}, selectedEmployee: "" })); resetCalendar(shared);
    }
    setPreview(null); setEditorOpen(false); setError("");
  };
  const applyDesign = async () => {
    if (!designCode || busy || !days.length) return;
    if (hasDraft && !await confirmRegenerate()) return;
    setBusy(true); setError("");
    try {
      const result = await api.post<{ items: Day[] }>(`/schedule-planning/${teamMode ? "team" : "hr"}/generate?reusable=true`, { schedule_template_code: designCode, start: effective, end: draft.endDate });
      const shared: Record<string, EmployeeScheduleSlot[]> = Object.fromEntries(days.map(value => [value, []]));
      for (const item of result.items) {
        if (!shared[item.work_date] || !item.day_type) continue;
        shared[item.work_date].push({ ...blankSlot(), kind: item.day_type, templateCode: item.shift_code ?? "", plannedStart: item.planned_start_time ?? "", plannedEnd: item.planned_end_time ?? "", workMode: item.work_mode === "WFH" ? "WFH" : "ONSITE", checkinLocation: String(item.checkin_location_type) === "MULTI_GROUP_ASSIGNMENT" ? MULTI_GROUP_PREVIEW : String(item.checkin_location_type) === "GROUP_ASSIGNMENT" ? groupLocationValue((item as typeof item & { checkin_group_code?: string | null }).checkin_group_code) : item.checkin_location_id == null ? "" : String(item.checkin_location_id), checkoutLocation: String(item.checkout_location_type) === "MULTI_GROUP_ASSIGNMENT" ? MULTI_GROUP_PREVIEW : String(item.checkout_location_type) === "GROUP_ASSIGNMENT" ? groupLocationValue((item as typeof item & { checkout_group_code?: string | null }).checkout_group_code) : item.checkout_location_id == null ? "" : String(item.checkout_location_id) });
      }
      if (!Object.values(shared).some(slots => slots.length)) throw new Error("แม่แบบนี้ไม่มีรายการในช่วงวันที่เลือก");
      if (Object.values(shared).some(slots => slots.length > 12)) throw new Error("แม่แบบมีกะเกิน 12 กะในหนึ่งวัน");
      change(old => ({ ...old, shared, overrides: {}, selectedEmployee: "" })); resetCalendar(shared);
      setPreview(null); setEditorOpen(false);
    } catch (caught) { setError(errorText(caught)); } finally { setBusy(false); }
  };
  const stepIndex = steps.findIndex(item => item.id === step);
  const history=(redo:boolean)=>{if(!(redo?future:past).length)return;if(redo)redoEdit();else undo();setPicked([]);setCalendarTool("");setCopySource(null);setCopyNotice("");};
  const editPicked=(transform:(slots:EmployeeScheduleSlot[],date:string)=>EmployeeScheduleSlot[])=>{const target=picked.filter(d=>days.includes(d));if(!target.length||busy)return;record(old=>{const shared={...old.shared},overrides={...old.overrides};for(const date of target){shared[date]=transform(shared[date]??[],date);for(const code of old.employeeCodes){const k=overrideKey(code,date);if(k in overrides)overrides[k]=transform(overrides[k],date);}}return {...old,shared,overrides};});};
  const slotKey=(slot:EmployeeScheduleSlot)=>JSON.stringify([slot.kind,findShift(data,slot.templateCode)?.id??slot.templateCode,slot.adjustment?.shift_name??'',slot.plannedStart??'',slot.plannedEnd??'',slot.workMode,slot.checkinLocation,slot.checkoutLocation,slot.adjustment??{}]);
  const usedShiftNames=[...data.shifts.map(x=>x.name),...existing.map(x=>x.shift_name??''),...Object.values(draft.shared).flat().concat(Object.values(draft.overrides).flat()).map(slot=>String(slot.adjustment?.shift_name||findShift(data,slot.templateCode)?.name||''))];
  const groups=new Map<string,{slots:EmployeeScheduleSlot[];dates:Set<string>}>();
  for(const date of days) for(const code of selected) for(const slot of draft.overrides[overrideKey(code,date)]??draft.shared[date]??[]){
    const key=slotKey(slot);const group=groups.get(key)??{slots:[],dates:new Set<string>()};group.slots.push(slot);group.dates.add(date);groups.set(key,group);
  }
  // Copy mode also offers explicit day-type sources when none exist in the draft.
  // Empty dates are not counted as off-days or holidays.
  if (calendarTool === "copy") {
    for (const kind of ["OFF", "HOLIDAY"] as const) {
      if (![...groups.values()].some(group => group.slots[0]?.kind === kind)) {
        const slot: EmployeeScheduleSlot = { ...blankSlot(), kind };
        groups.set(slotKey(slot), { slots: [slot], dates: new Set<string>() });
      }
    }
  }
  const candidate=assignment?{...blankSlot(),templateCode:assignment,...templateLocations(data,assignment)}:null;
  const interval=(slot:EmployeeScheduleSlot)=>{const template=findShift(data,slot.templateCode);const start=minutes(slot.plannedStart||template?.start||'');const end=minutes(slot.plannedEnd||template?.end||'');return [start,end<=start?end+1440:end];};
  const overlaps=(a:EmployeeScheduleSlot,b:EmployeeScheduleSlot)=>{const [x,y]=interval(a),[u,v]=interval(b);return ![x,y,u,v].every(Number.isFinite)||[-1440,0,1440].some(offset=>x<v+offset&&u+offset<y);};
  const assignmentBlocked=Boolean(candidate&&picked.some(date=>selected.some(code=>{const slots=draft.overrides[overrideKey(code,date)]??draft.shared[date]??[];return !isDayOffOnly(slots)&&(slots.length>=12||slots.some(slot=>slot.kind!=='WORK'||overlaps(slot,candidate)));})));
  const rangeFor=(slot:EmployeeScheduleSlot,date:string)=>{const [start,end]=interval(slot);const base=Date.parse(`${date}T00:00:00`)/60000;return [base+start,base+end] as const;};
  const pasteCopiedShift=(date:string)=>{
    if(!copySource||busy||!days.includes(date))return;
    if(existingBusy||existingError){reportCopyConflict("ยังตรวจสอบกะงานเดิมไม่ได้ กรุณารอให้โหลดข้อมูลสำเร็จ",date);return;}
    if(copySource.slot.kind!=="WORK"){
      const source=copySource.slot;
      const protectedHoliday=selected.some(code=>(draft.overrides[overrideKey(code,date)]??draft.shared[date]??[]).some(slot=>slot.kind==="HOLIDAY"&&slotKey(slot)!==slotKey(source))) || existing.some(row=>selected.includes(row.employee_code)&&row.work_date===date&&row.status==="ACTIVE"&&row.shift_type==="HOLIDAY");
      if(protectedHoliday){reportCopyConflict("ไม่สามารถแทนที่วันหยุดนักขัตฤกษ์ที่ได้รับการป้องกัน",date);return;}
      record(old=>{const shared={...old.shared,[date]:[cloneSlot(source)]};const overrides={...old.overrides};for(const code of old.employeeCodes){const key=overrideKey(code,date);if(key in overrides)overrides[key]=[cloneSlot(source)];}return {...old,shared,overrides};});
      setCopyNotice("");return;
    }
    const sharedForDate=draft.shared[date]??[];
    if(!isDayOffOnly(sharedForDate)&&(sharedForDate.length>=12||sharedForDate.some(slot=>slot.kind!=="WORK"))){reportCopyConflict(`${dayLabel(date)}: แผนหลักเต็มหรือมีประเภทวันไม่ถูกต้อง จึงไม่ได้วางกะ`,date);return;}
    const [from,to]=rangeFor(copySource.slot,date);
    if(!Number.isFinite(from)||!Number.isFinite(to)){reportCopyConflict("กะงานต้นทางไม่มีเวลาเริ่มหรือสิ้นสุดที่ถูกต้อง",date);return;}
    const conflict=selected.find(code=>{
      const current=draft.overrides[overrideKey(code,date)]??draft.shared[date]??[];
      if(!isDayOffOnly(current)&&(current.length>=12||current.some(slot=>slot.kind!=="WORK")))return true;
      for(const neighbor of [new Date(Date.parse(`${date}T00:00:00Z`)-86400000).toISOString().slice(0,10),date,new Date(Date.parse(`${date}T00:00:00Z`)+86400000).toISOString().slice(0,10)]){
        const entries=draft.overrides[overrideKey(code,neighbor)]??draft.shared[neighbor]??[];
        if(neighbor===date&&isDayOffOnly(entries))continue;
        if(entries.some(slot=>{if(slot.kind!=="WORK")return neighbor===date;const [a,b]=rangeFor(slot,neighbor);return from<b&&a<to;}))return true;
      }
      return existing.some(row=>{if(row.employee_code!==code||row.status!=="ACTIVE")return false;if(row.shift_type!=="WORK")return row.shift_type!=="OFF" && row.work_date===date;const a=row.planned_start_at?Date.parse(row.planned_start_at.replace(" ","T"))/60000:NaN;const b=row.planned_end_at?Date.parse(row.planned_end_at.replace(" ","T"))/60000:NaN;return Number.isFinite(a)&&Number.isFinite(b)&&from<b&&a<to;});
    });
    if(conflict){reportCopyConflict(`${dayLabel(date)}: กะงานทับซ้อนหรือเต็ม 12 กะสำหรับพนักงาน ${conflict} จึงไม่ได้วางกะ`,date);return;}
    record(old=>{const shared={...old.shared,[date]:appendCopiedShift(old.shared[date]??[],copySource.slot)};const overrides={...old.overrides};for(const code of old.employeeCodes){const key=overrideKey(code,date);if(key in overrides)overrides[key]=appendCopiedShift(overrides[key],copySource.slot);}return {...old,shared,overrides};});
    setCopyNotice("");
  };
  const nextDisabled = step === "range" ? rangeDays.length < 1 || draft.startDate < today : step === "employees" ? selected.length === 0 : step === "effective" ? !rangeDays.includes(effective) || effective < today || existingBusy || Boolean(existingError) || !configured : step === "plan" ? !configured || hasOverlap || existingBusy || Boolean(existingError) : false;
  const anchor = new Date(`${day}T00:00:00Z`);
  const periodKey = (value: string) => calendarView === "day" ? value : calendarView === "month" ? value.slice(0,7) : calendarView === "year" ? value.slice(0,4) : new Date(Date.parse(value) - ((new Date(value).getUTCDay()+6)%7)*86400000).toISOString().slice(0,10);
  const periods = [...new Set(days.map(periodKey))];
  const periodIndex = periods.indexOf(periodKey(day));
  const navigate = (delta: number) => { const target = days.find(value => periodKey(value) === periods[periodIndex+delta]); if(target) { setEditorOpen(false); change(old => ({...old, activeDate: target, selectedEmployee: ""})); } };
  const first = new Date(anchor); if(calendarView === "week") first.setUTCDate(first.getUTCDate() - (first.getUTCDay()+6)%7); if(calendarView === "month") first.setUTCDate(1); if(calendarView === "year") first.setUTCMonth(0,1);
  const count = calendarView === "week" ? 7 : calendarView === "month" ? new Date(Date.UTC(anchor.getUTCFullYear(),anchor.getUTCMonth()+1,0)).getUTCDate() : calendarView === "year" ? 12 : 1;
  const columns = Array.from({length:count}, (_,i) => { const d = new Date(first); if(calendarView === "year") d.setUTCMonth(i); else d.setUTCDate(d.getUTCDate()+i); const key = d.toISOString().slice(0,10); return {key, label: calendarView === "year" ? new Intl.DateTimeFormat("th-TH",{month:"short",timeZone:"UTC"}).format(d) : dayLabel(key), dates: calendarView === "year" ? days.filter(v=>v.startsWith(key.slice(0,7))) : days.includes(key)?[key]:[]}; });
  const safeMatrixPage = Math.min(matrixPage,Math.max(1,Math.ceil(selected.length/matrixSize)));
  const selectCell = (value: string, code: string) => { setEditorOpen(true); change(old => ({...old, activeDate:value, selectedEmployee:code})); };
  const matrixEmployees = selected.slice((safeMatrixPage-1)*matrixSize,safeMatrixPage*matrixSize);
  const matrixDates = columns.flatMap(col=>col.dates);
  const matrixKeys = (codes:string[], dates:string[]) => codes.flatMap(code=>dates.filter(value=>days.includes(value)&&value>=effective).map(value=>overrideKey(code,value)));
  const visibleMatrixKeys = matrixKeys(matrixEmployees,matrixDates);
  const selectionCount = (keys:string[]) => keys.filter(key=>planSelection.includes(key)).length;
  const togglePlanKeys = (keys:string[]) => { setPlanActionError("");setPlanSelection(old=>{const next=new Set(old);const all=keys.every(key=>next.has(key));for(const key of keys){if(all)next.delete(key);else next.add(key);}return [...next];});setEditorOpen(false); };
  const planCheckbox = (keys:string[],label:string) => <input type="checkbox" className={s.planCheckbox} aria-label={label} disabled={busy||!keys.length} checked={keys.length>0&&selectionCount(keys)===keys.length} ref={node=>{if(node)node.indeterminate=selectionCount(keys)>0&&selectionCount(keys)<keys.length;}} onChange={()=>togglePlanKeys(keys)}/>;
  const planTargets = visibleMatrixKeys.filter(key=>planSelection.includes(key));
  const singlePlanKey=planEditMode&&planTargets.length===1&&planAction!=="copy"?planTargets[0]:null;
  const planSlotsFor = (key:string, source:EmployeeScheduleDraft=draft) => source.overrides[key] ?? source.shared[key.split("|")[1]] ?? [];
  const planSignature = (items:EmployeeScheduleSlot[]) => JSON.stringify(items.map(slotKey));
  const planProtected = (key:string) => existing.some(row=>overrideKey(row.employee_code,row.work_date)===key && row.shift_type!=="WORK");
  const planCanAct = !busy&&!existingBusy&&!existingError&&planTargets.length>0&&!planTargets.some(planProtected);
  const closePlanAction = () => {setPlanAction("");setPlanAddingShift(false);setPlanCopySlot(null);setPlanActionError("");};
  const openPlanAction = (action:"add"|"custom"|"copy") => {
    if(planAction===action){closePlanAction();return;}
    setEditorOpen(false);setPlanAddingShift(false);setPlanCopySlot(null);setPlanActionError("");setPlanAction(action);setPlanCopyKey("");setPlanActionKeys(JSON.stringify(planTargets));
    setPlanEditSlots(action==="add"?[blankSlot()]:[]);
  };
  const applyPlanChanges = (updates:Record<string,EmployeeScheduleSlot[]>, targetKeys=planTargets, keepAction=false) => {
    const keys=Object.keys(updates);
    if(!keys.length||busy||existingBusy||existingError||keys.some(key=>!targetKeys.includes(key)||planProtected(key))) return;
    const candidateDraft={...draft,overrides:{...draft.overrides,...updates}};
    const fail=(message:string)=>{setPlanActionError(message);};
    for(const key of keys){
      const items=updates[key];const [code,date]=key.split("|");
      if(items.some(x=>x.kind!=="WORK")&&existing.some(row=>row.employee_code===code&&row.work_date===date)){fail(`${code} · ${dayLabel(date)}: มีกะงานเดิม ไม่สามารถเพิ่มวันหยุดได้`);return;}
      if(items.length>12|| (items.some(x=>x.kind!=="WORK")&&items.length>1)){fail(`${dayLabel(date)}: ประเภทวันหรือจำนวนกะไม่ถูกต้อง`);return;}
      if(items.some(x=>{const t=findShift(data,x.templateCode);return !t?.is_active||(t.shift_type??"WORK")!==x.kind;})){fail("กรุณาเลือกแม่แบบกะงาน");return;}
      const work=items.filter(x=>x.kind==="WORK");
      if(work.some(x=>![x.checkinLocation,x.checkoutLocation].every(v=>validWizardLocation(v,data.locations)))){fail("กรุณาเลือกสถานที่หรือกลุ่มผู้ใช้ให้ครบถ้วน");return;}
      for(let i=0;i<work.length;i++){
        const [from,to]=rangeFor(work[i],date);
        if(!Number.isFinite(from)||!Number.isFinite(to)||to<=from||to-from>1440){fail("เวลาเริ่มหรือสิ้นสุดกะไม่ถูกต้อง");return;}
        for(const otherDate of days){
          const otherKey=overrideKey(code,otherDate);
          const others=otherKey===key?work.slice(i+1):planSlotsFor(otherKey,candidateDraft).filter(x=>x.kind==="WORK");
          if(others.some(x=>{const [a,b]=rangeFor(x,otherDate);return from<b&&a<to;})){fail(`${code} · ${dayLabel(date)}: เวลากะงานซ้อนกัน`);return;}
        }
        if(existing.some(row=>row.employee_code===code&&row.status==="ACTIVE"&&row.planned_start_at&&row.planned_end_at&&from<Date.parse(row.planned_end_at)/60000&&Date.parse(row.planned_start_at)/60000<to)){fail(`${code} · ${dayLabel(date)}: ซ้อนกับกะงานเดิม`);return;}
      }
    }
    if(keys.every(key=>planSignature(updates[key])===planSignature(planSlotsFor(key)))){if(!keepAction)closePlanAction();return;}
    record(old=>({...old,overrides:{...old.overrides,...Object.fromEntries(keys.map(key=>[key,updates[key].map(cloneSlot)]))}}));
    if(!keepAction)closePlanAction();setEditorOpen(false);
  };
  const draftConflict = (code:string,date:string,slot:EmployeeScheduleSlot,index:number) => {
    if(overlapSlots.has(overrideKey(code,date)+"|"+index))return true;
    if(slot.kind!=="WORK")return existing.some(row=>row.employee_code===code&&row.work_date===date);
    const [a,b]=rangeFor(slot,date);
    if(!Number.isFinite(a)||!Number.isFinite(b)||b<=a)return true;
    return existing.some(row=>row.employee_code===code&&(row.shift_type!=="WORK"&&row.work_date===date||[ [row.planned_start_at,row.planned_end_at], ...(row.overtime_mode==="FIXED"?[[row.overtime_start_at,row.overtime_end_at]]:[]) ].some(([x,y])=>x&&y&&a<Date.parse(y.replace(" ","T"))/60000&&Date.parse(x.replace(" ","T"))/60000<b))) || days.some(d=>planSlotsFor(overrideKey(code,d)).some((other,i)=>{if(d===date&&i===index)return false;if(other.kind!=="WORK")return d===date;const [x,y]=rangeFor(other,d);return a<y&&x<b;}));
  };
  const planInlineGroups = new Map<string,{slot:EmployeeScheduleSlot;keys:Set<string>} >();
  for(const code of selected) for(const date of days){
    const cell=overrideKey(code,date);
    for(const slot of planSlotsFor(cell)){
      const key=slotKey(slot); const group=planInlineGroups.get(key)??{slot,keys:new Set<string>()};
      group.keys.add(cell);planInlineGroups.set(key,group);
    }
  }
  const planGroupToggle=(keys:string[],checked:boolean)=>{
    const visible=keys.filter(key=>visibleMatrixKeys.includes(key)&&!planProtected(key));
    setPlanSelection(old=>checked?[...new Set([...old,...visible])]:old.filter(key=>!visible.includes(key)));
    setPlanActionError("");setEditorOpen(false);
  };
  const patchPlanGroup=(groupKey:string,patch:Partial<EmployeeScheduleSlot>)=>{
    const keys=planTargets.filter(key=>planSlotsFor(key).some(slot=>slotKey(slot)===groupKey));
    applyPlanChanges(Object.fromEntries(keys.map(key=>[key,planSlotsFor(key).map(slot=>slotKey(slot)!==groupKey?slot:{...slot,...(patch.templateCode&&patch.templateCode!==slot.templateCode?{plannedStart:undefined,plannedEnd:undefined,adjustment:undefined}:{}),...patch,adjustment:{...(patch.templateCode&&patch.templateCode!==slot.templateCode?{}:slot.adjustment),...patch.adjustment}})])));
  };
  const pastePlanCopy=(keys:string[])=>{
    if(!planCopySlot||!keys.length)return;
    const updates=Object.fromEntries(keys.map(key=>{
      const current=planSlotsFor(key);
      const next=planCopySlot.kind!=="WORK"?[cloneSlot(planCopySlot)]:current.some(slot=>slotKey(slot)===slotKey(planCopySlot))?current:[...(isDayOffOnly(current)?[]:current),cloneSlot(planCopySlot)];
      return [key,next];
    }));
    applyPlanChanges(updates,keys,true);
  };
  const submitPlanAction = () => {
    if(!planCanAct||(planAction!=="add"&&planActionKeys!==JSON.stringify(planTargets)))return;
    const source=planAction==="copy"?planSlotsFor(planCopyKey):planEditSlots;
    if(!source.length)return;
    const updates:Record<string,EmployeeScheduleSlot[]>={};
    for(const key of planTargets){
      const current=planSlotsFor(key);
      if(planAction==="add"){
        if(source.some(x=>x.kind!=="WORK")){if(current.some(x=>x.kind==="WORK")){setPlanActionError("ใช้ปรับแต่งเพื่อเปลี่ยนวันทำงานเป็นวันหยุด");return;}updates[key]=source.map(cloneSlot);}
        else updates[key]=[...(isDayOffOnly(current)?[]:current),...source.filter(x=>!current.some(y=>slotKey(x)===slotKey(y)))];
      }else updates[key]=source.map(cloneSlot);
    }
    applyPlanChanges(updates);
  };
  const existingByCell = new Map<string, ExistingShift[]>(); existing.forEach(row => { const key = overrideKey(row.employee_code,row.work_date); existingByCell.set(key,[...(existingByCell.get(key) ?? []),row]); });
  const calendarNonWork = (value: string): "OFF" | "HOLIDAY" | undefined => {
    const kinds = selected.flatMap(code => [...(existingByCell.get(overrideKey(code,value))??[]).map(row=>row.shift_type), ...(value<effective?[]:(draft.overrides[overrideKey(code,value)]??draft.shared[value]??[]).map(slot=>slot.kind))]);
    if (kinds.includes("WORK")) return undefined;
    return kinds.includes("HOLIDAY") ? "HOLIDAY" : kinds.includes("OFF") ? "OFF" : undefined;
  };
  return <article className={layout.page} data-schedule-detail="true">
    <EmpShiftHeader title="สร้างตารางกะงาน" subtitle="กำหนดแผนรายวันและปรับกะเฉพาะพนักงานก่อนบันทึก" busy={busy} onBack={onBack}/>
    <form className={editor.sheet} onSubmit={submit}>
      <div className={s.wizard}><div className={s.wizardTop}><strong>จัดตารางกะงาน</strong><span>ขั้นตอน {stepIndex + 1} / {steps.length}</span></div><nav className={s.wizardSteps} aria-label="ขั้นตอนสร้างตารางกะงาน">{steps.map(item => <button type="button" key={item.id} aria-pressed={step === item.id} aria-current={step === item.id ? "step" : undefined} disabled={busy || steps.findIndex(x => x.id === item.id) > stepIndex} onClick={() => { setEditorOpen(false); setStep(item.id); }}><span className={s.stepIcon}><item.Icon size={18}/></span><span className={s.stepText}>{item.label}</span></button>)}</nav></div>
      {step === "range" && <>
      <Section title="ช่วงวันที่" description="เลือกช่วงวันที่ไม่เกิน 4 เดือน"><div className={s.rangeGrid}>
        <DatePicker label="ตั้งแต่วันที่" minDate={today} value={draft.startDate} onChange={value => change(old => ({ ...old, startDate: value, effectiveDate: value, shared: {}, overrides: {}, endDate: old.endDate < value ? value : old.endDate > maxScheduleEnd(value) ? maxScheduleEnd(value) : old.endDate, activeDate: value, selectedEmployee: "" }))}/>
        <DatePicker label="ถึงวันที่" minDate={draft.startDate < today ? today : draft.startDate} maxDate={maxScheduleEnd(draft.startDate)} value={draft.endDate} onChange={value => change(old => ({ ...old, endDate: value, effectiveDate: old.startDate, shared: {}, overrides: {}, activeDate: old.activeDate > value ? old.startDate : old.activeDate, selectedEmployee: "" }))}/>
      </div>{draft.startDate < today && <p className={s.rangeWarning} role="alert">กรุณาเลือกวันที่เริ่มต้นตั้งแต่วันนี้</p>}<RangeCalendar start={draft.startDate} end={draft.endDate}/></Section>
      </>}
      {step === "employees" && <>
      <Section title="พนักงาน"><div className={s.employeeFilters}>
        <label>สายงาน<select value={fieldId} onChange={event => { setFieldId(event.target.value); setDepartmentId(""); setDivisionId(""); setEmployeePage(1); }}><option value="">ทั้งหมด</option>{data.fields.map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
        <label>ภาค<select value={departmentId} onChange={event => { setDepartmentId(event.target.value); setDivisionId(""); setEmployeePage(1); }}><option value="">ทั้งหมด</option>{data.departments.filter(option => !fieldId || employees.some(employee => String(employee.field_id) === fieldId && employee.department_id === option.id)).map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
        <label>เขต<select value={divisionId} onChange={event => { setDivisionId(event.target.value); setEmployeePage(1); }}><option value="">ทั้งหมด</option>{data.divisions.filter(option => !departmentId || employees.some(employee => String(employee.department_id) === departmentId && employee.division_id === option.id)).map(option => <option key={option.id} value={option.id}>{option.name}</option>)}</select></label>
        <label className={s.employeeSearch}>ค้นหาพนักงาน<div className={s.searchBox}><input type="search" value={search} onChange={event => { setSearch(event.target.value); setEmployeePage(1); }} placeholder="รหัสหรือชื่อพนักงาน"/><span className={s.searchIcon}><Search size={17} aria-hidden="true"/></span></div></label>
      </div>
      <div className={s.employeeToolbar}><div className={s.employeeCount} role="status" aria-label={`เลือก ${selectedInResults} จาก ${visible.length} คนในผลค้นหา`}><Users size={17} aria-hidden="true"/><strong>{selectedInResults}/{visible.length}</strong></div></div>
      <div className={s.employeeTableWrap}><table className={s.employeeTable}><thead><tr><th className={s.checkColumn}><input type="checkbox" aria-label="เลือกพนักงานในหน้านี้" checked={pageSelected} ref={node => { if (node) node.indeterminate = !pageSelected && pageEmployees.some(employee => selected.includes(employee.employee_code)); }} onChange={toggleEmployeePage} disabled={!pageEmployees.length}/></th><th>พนักงาน</th><th className={s.orgColumn}>สายงาน</th><th className={s.orgColumn}>ภาค</th><th className={s.orgColumn}>เขต</th></tr></thead><tbody>{pageEmployees.map(employee => <tr key={employee.employee_code} data-selected={selected.includes(employee.employee_code)}><td><input id={`schedule-employee-${employee.employee_code}`} type="checkbox" aria-label={`เลือก ${employee.employee_code} ${employee.first_name} ${employee.last_name}`} checked={selected.includes(employee.employee_code)} onChange={() => toggleEmployee(employee.employee_code)}/></td><td><label htmlFor={`schedule-employee-${employee.employee_code}`} className={s.employeeIdentity}><UserRound size={17} aria-hidden="true"/><span><strong>{employee.employee_code}</strong><span>{employee.first_name} {employee.last_name}</span></span></label></td><td className={s.orgColumn}>{data.fields.find(item => item.id === employee.field_id)?.name ?? "—"}</td><td className={s.orgColumn}>{data.departments.find(item => item.id === employee.department_id)?.name ?? "—"}</td><td className={s.orgColumn}>{data.divisions.find(item => item.id === employee.division_id)?.name ?? "—"}</td></tr>)}{!pageEmployees.length && <tr><td colSpan={5} className={s.emptyEmployees}>ไม่พบพนักงาน</td></tr>}</tbody></table></div>
      <div className={s.employeePagination}><TablePagination total={employeeRows.length} page={safeEmployeePage} pageSize={employeePageSize} onPageChange={setEmployeePage} onPageSizeChange={size => { setEmployeePageSize(size); setEmployeePage(1); }} pageSizeOptions={[20, 50, 100]}/></div></Section>
      </>}
      {step === "effective" && <>
      <Section title="สร้างแผนอัตโนมัติ" description="ใช้แม่แบบตารางงานที่มีอยู่ หรือกำหนดการหมุนเวียนกะเอง">
        <div className={s.generatorPanel}>
        <div className={s.generatorBody}><DatePicker label="วันที่เริ่มมีผล" minDate={draft.startDate} maxDate={draft.endDate} value={effective} onChange={value=>{if(value<draft.startDate||value>draft.endDate)return;change(old=>({...old,effectiveDate:value,activeDate:value,shared:{},overrides:{}}));setPreview(null);setPicked([]);}}/></div>
        <div className={s.sourceTabs}><button type="button" aria-pressed={planSource === "design"} onClick={() => setPlanSource("design")}><LayoutTemplate size={15} aria-hidden="true"/>ใช้แม่แบบ</button><button type="button" aria-pressed={planSource === "rotation"} onClick={() => setPlanSource("rotation")}><Settings2 size={15} aria-hidden="true"/>กำหนดเอง</button></div>
        <div className={s.generatorBody} key={planSource}>
        {planSource === "design" ? <><div className={s.designSource}><TemplateSearch options={designs.filter(item => item.is_active)} value={designCode} onChange={setDesignCode} loading={designLoading} disabled={busy}/><button type="button" className={button.primary} disabled={!designCode || busy || designLoading || !designs.some(item => item.is_active && item.code === designCode)} onClick={() => void applyDesign()}><span aria-hidden="true"><CalendarPlus size={15}/></span><span>{hasDraft ? "สร้างแผนใหม่" : "สร้างแผนกะงาน"}</span></button></div>{designError && <DismissibleNotice role="alert" className={s.error} message={designError}>{designError}</DismissibleNotice>}{!designLoading && !designError && designs.filter(item => item.is_active).length === 0 && <p className={s.draftHint}>ยังไม่มีแม่แบบตารางงาน เลือก “กำหนดเอง” เพื่อจัดกะได้</p>}</> : <><div className={editor.fields}>
          <label>รูปแบบวัน<select value={pattern} onChange={event => setPattern(event.target.value as typeof pattern)}><option value="all">ทุกวัน</option><option value="weekdays">จันทร์–ศุกร์ (เสาร์–อาทิตย์เป็นวันหยุด)</option><option value="custom">เลือกวันเอง</option></select></label>
          <label>ประเภทแม่แบบ<select value={lengthFilter} onChange={event => { setLengthFilter(event.target.value as typeof lengthFilter); setRotationChoice(""); }}><option value="all">ทั้งหมด</option><option value="full">เต็มวัน (มากกว่า 6 ชั่วโมง)</option><option value="half">ครึ่งวัน (ไม่เกิน 6 ชั่วโมง)</option></select></label>
          <label>ประเภทกะงาน<select value={rotationType} onChange={e=>{setRotationType(e.target.value as typeof rotationType);setRotationChoice("");}}><option value="ALL">ทั้งหมด</option><option value="WORK">ทำงาน</option><option value="OFF">วันหยุด</option><option value="HOLIDAY">นักขัตฤกษ์</option></select></label>
          <label>แม่แบบกะงาน<select value={rotationChoice} onChange={event => setRotationChoice(event.target.value)}><option value="">เลือกแม่แบบ</option>{filteredTemplates.map(shift => <option key={shift.id} value={shift.id}>{shift.name} · {shift.start}–{shift.end}</option>)}</select></label>
          <div className={s.generatorAction}><button type="button" className={button.secondary} disabled={!rotationChoice} onClick={() => { setRotation(value => [...value, rotationChoice]); setRotationChoice(""); }}>เพิ่มในลำดับหมุนเวียน</button></div>
        </div>
        {pattern==="weekdays"&&<label>แม่แบบวันหยุดเสาร์–อาทิตย์<select required value={weekendTemplate} onChange={e=>setWeekendTemplate(e.target.value)}><option value="">เลือกแม่แบบวันหยุด</option>{data.shifts.filter(t=>t.is_active&&t.shift_type==="OFF").map(t=><option key={t.id} value={t.id}>{t.name} · {t.start}–{t.end}</option>)}</select></label>}
        {pattern === "custom" && <div className={s.customDays}>{days.map(value => <label key={value}><input type="checkbox" checked={customDays.includes(value)} onChange={() => setCustomDays(old => old.includes(value) ? old.filter(item => item !== value) : [...old, value])}/>{dayLabel(value)}</label>)}</div>}
        <div className={s.rotation}>{rotation.map((code, index) => <button type="button" key={`${index}-${code}`} onClick={() => setRotation(old => old.filter((_, i) => i !== index))}>{index + 1}. {data.shifts.find(shift => shift.id === code)?.name ?? code} ×</button>)}{rotation.length === 0 && <span>เพิ่มแม่แบบเพื่อสร้างแผน</span>}</div>
        <div className={s.generatorFooter}><button type="button" className={button.primary} disabled={busy || !rotation.length || (pattern === "custom" && !customDays.length) || (pattern==="weekdays"&&!weekendValid)} onClick={() => void applyPattern()}><span aria-hidden="true"><CalendarPlus size={15}/></span><span>{hasDraft ? "สร้างแผนใหม่" : "สร้างแผนกะงาน"}</span></button></div></>}
        </div>
        </div>
        <p className={`${s.draftHint} ${s.draftNotice}`}><Info size={14} aria-hidden="true"/>แผนกะงานเป็นฉบับร่าง ยังไม่ได้บันทึก</p>
        {error && <DismissibleNotice role="alert" className={s.error} message={error}>{error}</DismissibleNotice>}
      </Section>
      <Section title="ตัวอย่างแผนกะงาน">
        <p className={s.draftHint}>{dayLabel(effective)} – {dayLabel(draft.endDate)} · {days.length} วัน · {selected.length} พนักงาน</p>
        {!hasDraft && <p role="status" className={s.draftHint}>เลือกแม่แบบและสร้างแผนกะงานก่อน เพื่อแสดงเวลาและรายละเอียดกะงาน</p>}
        <RangeCalendar conflictDates={{...(editMode?conflictDates:{}),...Object.fromEntries([...overlapDates].map(d=>[d,-1]))}} nonWork={hasDraft ? calendarNonWork : undefined} copyMode={editMode&&calendarTool==="copy"&&Boolean(copySource)} modeControls={hasDraft ? <ScheduleModeToggle editing={editMode} onChange={value=>{setEditMode(value);if(!value){setPicked([]);setCalendarTool("");setCopySource(null);setCopyNotice("");}}}/> : undefined} onScopeChange={()=>{setPicked([]);setAddingShift(false);setCopyNotice("");}} renderToolbar={hasDraft ? (visibleDates)=>( <div className={s.calendarWorkspace}>
          {editMode&&<div className={s.workspaceToolbar}>
            <><div className={s.calendarTools} role="group" aria-label="เครื่องมือแก้ไขกะงาน">
              <button type="button" title="กำหนดกะ" aria-label="กำหนดกะ" aria-pressed={calendarTool==="assign"} disabled={busy} onClick={()=>{setCalendarTool(v=>v==="assign"?"":"assign");setCopySource(null);setCopyNotice("");setAssignIncluded(true);setAssignExpanded(true);setAddingShift(false);setAssignment("");}}><CalendarPlus size={17}/><span>กำหนดกะ</span></button>
              <button type="button" title="ปรับแต่ง" aria-label="ปรับแต่ง" aria-pressed={calendarTool==="custom"} disabled={busy} onClick={()=>{setCalendarTool(v=>v==="custom"?"":"custom");setCopySource(null);setCopyNotice("");setAddingShift(false);setAssignment("");}}><Settings2 size={17}/><span>ปรับแต่ง</span></button>
              <button type="button" title="คัดลอกกะ" aria-label="คัดลอกกะ" aria-pressed={calendarTool==="copy"} disabled={busy} onClick={()=>{setCalendarTool(v=>v==="copy"?"":"copy");setCopySource(null);setCopyNotice("");setAddingShift(false);}}><Copy size={17}/><span>คัดลอกกะ</span></button>
              <button type="button" title="ลบกะ" aria-label="ลบกะ" disabled={!picked.length||busy} onClick={async()=>{if(await askConfirm(`ลบกะงานทุกกะในวันที่เลือก ${picked.length} วัน สำหรับพนักงาน ${selected.length} คน? การเปลี่ยนแปลงจะมีผลเฉพาะแผนฉบับร่าง`,{title:"ลบกะงาน",tone:"danger",confirmLabel:"ลบกะงาน"}))editPicked(()=>[]);}}><Trash2 size={17}/><span>ลบกะ</span></button>
              <button type="button" title="คืนค่า" aria-label="คืนค่า" disabled={!picked.length||!original||busy} onClick={()=>editPicked((_,date)=>original?.shared[date]??[])}><RotateCcw size={17}/><span>คืนค่า</span></button>
              <div className={s.workspaceHistory}><button type="button" title="ย้อนกลับ" aria-label="ย้อนกลับ" disabled={!past.length||busy} onClick={()=>history(false)}><Undo2 size={17}/></button><button type="button" title="ทำซ้ำ" aria-label="ทำซ้ำ" disabled={!future.length||busy} onClick={()=>history(true)}><Redo2 size={17}/></button></div>
            </div></>
          </div>}
          {editMode&&<div className={s.calendarSelection}><label className={s.workspaceSelectAll}><input type="checkbox" aria-label="เลือกทั้งหมดในมุมมองนี้" checked={visibleDates.length>0&&visibleDates.every(d=>picked.includes(d))} ref={el=>{if(el)el.indeterminate=picked.length>0&&!visibleDates.every(d=>picked.includes(d));}} disabled={busy||!visibleDates.length} onChange={e=>{setPicked(e.target.checked?[...visibleDates]:[]);}}/><span aria-live="polite">{picked.length}/{visibleDates.length} วัน</span></label></div>}
          {editMode&&calendarTool==="copy"&&copyNotice&&createPortal(<div key={noticeSequence} className={feedback.toast} role="alert"><span>{copyNotice}</span><button type="button" aria-label="Dismiss notification" onClick={()=>setCopyNotice("")}><X size={16}/></button></div>,document.body)}
          {editMode&&calendarTool!==""&&<>
            {calendarTool==="copy" ? [...groups.entries()].map(([key,group])=>{const slot=group.slots[0],template=findShift(data,slot.templateCode);const base=String(slot.adjustment?.shift_name??template?.name??(slot.kind==="OFF"?"วันหยุด":slot.kind==="HOLIDAY"?"วันหยุดนักขัตฤกษ์":"กะงาน"));const peers=[...groups.entries()].filter(([,g])=>g.slots[0].kind===slot.kind&&String(g.slots[0].adjustment?.shift_name??findShift(data,g.slots[0].templateCode)?.name??(slot.kind==="OFF"?"วันหยุด":slot.kind==="HOLIDAY"?"วันหยุดนักขัตฤกษ์":"กะงาน"))===base);const name=peers.length>1?`${base} (v${peers.findIndex(([k])=>k===key)+1})`:base;return <div key={key} className={s.copySourceCard} data-selected={copySource?.key===key}><input type="checkbox" aria-label={`เลือกวันที่ ${name}`} checked={group.dates.size>0&&[...group.dates].every(d=>picked.includes(d))} ref={el=>{if(el)el.indeterminate=[...group.dates].some(d=>picked.includes(d))&&![...group.dates].every(d=>picked.includes(d));}} disabled={busy||!visibleDates.some(d=>group.dates.has(d))} onChange={event=>{const checked=event.target.checked;setPicked(old=>checked?[...new Set([...old,...visibleDates.filter(d=>group.dates.has(d))])]:old.filter(d=>!visibleDates.includes(d)||!group.dates.has(d)));}}/><span><strong>{name}</strong><small>{group.dates.size ? `${[...group.dates].sort().map(dayLabel).filter((_,index,all)=>index===0||index===all.length-1).join(" – ")} · ` : ""}{group.dates.size} วัน{slot.plannedStart||template?.start?` · ${slot.plannedStart||template?.start}–${slot.plannedEnd||template?.end||"—"}`:""}</small></span><button type="button" aria-label={`คัดลอก ${name}`} aria-pressed={copySource?.key===key} disabled={busy} onClick={()=>{setCopySource(copySource?.key===key?null:{key,slot:cloneSlot(slot)});setCopyNotice("");}}><Copy size={17} aria-hidden="true"/></button></div>;}) : [...groups.entries()].map(([key,group],index)=>group.slots[0].kind==="WORK"?<BulkAdjustCard commonFirst employeeCodes={selected} usedNames={usedShiftNames} key={key} index={index} days={[...group.dates].filter(d=>picked.includes(d)).sort()} allDates={[...group.dates].sort()} selectable={visibleDates.some(d=>group.dates.has(d))} onToggle={checked=>setPicked(old=>checked?[...new Set([...old,...visibleDates.filter(d=>group.dates.has(d))])]:old.filter(d=>!visibleDates.includes(d)||!group.dates.has(d)))} sourceSlots={group.slots} data={data} disabled={busy} onRemove={()=>setCalendarTool("")} apply={(_,patch)=>editPicked(slots=>slots.map(slot=>slotKey(slot)!==key?slot:{...slot,...(patch.templateCode&&patch.templateCode!==slot.templateCode?{plannedStart:undefined,plannedEnd:undefined,adjustment:undefined}:{}),...patch,adjustment:{...(patch.templateCode&&patch.templateCode!==slot.templateCode?{}:slot.adjustment),...patch.adjustment}}))}/>:<BulkDayOffCard data={data} key={key} slot={group.slots[0]} kind={group.slots[0].kind as "OFF" | "HOLIDAY"} dates={[...group.dates].filter(d=>picked.includes(d)).sort()} allDates={[...group.dates].sort()} selectable={visibleDates.some(d=>group.dates.has(d))} onToggle={checked=>setPicked(old=>checked?[...new Set([...old,...visibleDates.filter(d=>group.dates.has(d))])]:old.filter(d=>!visibleDates.includes(d)||!group.dates.has(d)))} disabled={busy} onApply={patch=>editPicked(slots=>slots.map(slot=>slotKey(slot)===key?{...slot,...patch}:slot))}/>)}
            {calendarTool==="assign"&&picked.length>0&&(!addingShift?<div role="button" tabIndex={0} className={s.addCalendarShiftFrame} onClick={()=>{setAddingShift(true);setAssignment("");setAssignIncluded(true);setAssignExpanded(true);}} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.currentTarget.click();}}}><CalendarPlus size={20} aria-hidden="true"/> เพิ่มกะงาน</div>:<section className={`${s.generatorPanel} ${s.bulkPanel}`}><header className={s.bulkHeader}><input className={s.shiftInclude} type="checkbox" aria-label="รวมกะงานนี้" checked={assignIncluded} onChange={e=>setAssignIncluded(e.target.checked)}/><span>{findShift(data,assignment)?.name||"เพิ่มกะงาน"}<small>{picked.length} วัน</small></span><button type="button" className={s.shiftExpand} aria-label="ขยายหรือย่อกะงาน" aria-expanded={assignExpanded} onClick={()=>setAssignExpanded(v=>!v)}>{assignExpanded?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</button></header><div hidden={!assignExpanded} className={s.calendarAssignment}><label>แม่แบบกะงาน<select disabled={!assignIncluded||busy} value={assignment} onChange={e=>setAssignment(e.target.value)}><option value="">เลือกกะงาน</option>{data.shifts.filter(x=>x.is_active&&(x.shift_type??'WORK')==='WORK').map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label><button type="button" className={button.secondary} onClick={()=>setAddingShift(false)}>ยกเลิก</button><button type="button" className={button.primary} disabled={!assignIncluded||!candidate||assignmentBlocked||busy} onClick={()=>{if(!candidate||assignmentBlocked)return;editPicked(slots=>appendCopiedShift(slots,candidate));setAddingShift(false);setAssignment("");}}>อัปเดต</button>{assignmentBlocked&&<small role="alert">ไม่สามารถเพิ่มกะที่ซ้อนกัน หรือเพิ่มในวันหยุดได้</small>}</div></section>)}
          </>}

        </div> ) : undefined} editDates={editMode?picked:undefined} onEditDate={hasDraft&&editMode?value=>{if(busy||!days.includes(value))return;if(calendarTool==="copy"&&copySource){pasteCopiedShift(value);return;}setPicked(v=>v.includes(value)?v.filter(d=>d!==value):[...v,value]);}:undefined} start={draft.startDate} end={draft.endDate} effective={hasDraft ? effective : undefined} details={hasDraft ? value => value < effective ? existing.filter(row=>row.work_date===value && selected.includes(row.employee_code)).map(row=>({name:`เดิม: ${row.shift_name??row.shift_type}`,kind:row.shift_type,employee:row.employee_code,start:row.planned_start_at?.slice(11,16),end:row.planned_end_at?.slice(11,16)})) : (selected.length?selected:[""]).flatMap(employee=>(draft.overrides[overrideKey(employee,value)]??draft.shared[value]??[]).map(slot=>{const template=findShift(data, slot.templateCode); return {...template,...slot.adjustment,name:String(slot.adjustment?.shift_name ?? (template?.name??(slot.kind==="WORK"?"ทำงาน":slot.kind==="OFF"?"วันหยุด":"นักขัตฤกษ์"))),kind:slot.kind,employee,checkinLocationName:((slot.checkinLocation===MULTI_GROUP_PREVIEW||isGroupLocation(slot.checkinLocation))?"ตามกลุ่มผู้ใช้":data.locations.find(l=>String(l.id)===slot.checkinLocation)?.name),checkoutLocationName:((slot.checkoutLocation===MULTI_GROUP_PREVIEW||isGroupLocation(slot.checkoutLocation))?"ตามกลุ่มผู้ใช้":data.locations.find(l=>String(l.id)===slot.checkoutLocation)?.name),crosses_midnight:slot.plannedStart||slot.plannedEnd?((slot.plannedEnd||template?.end||"")<=(slot.plannedStart||template?.start||"")):(template as TimelineInput|undefined)?.crosses_midnight,start:slot.plannedStart||template?.start,end:slot.plannedEnd||template?.end};})) : undefined} indicators={hasDraft ? value => {
          if (!rangeDays.includes(value)) return [];
          const segments: Segment[] = [];
          for (let back = 1; back >= 0; back--) {
            const source = rangeISO(new Date(rangeDate(value).getTime() - back * 86400000));
            const timelines = [...existing.filter(row => row.work_date === source && row.shift_type === "WORK" && selected.includes(row.employee_code)).map(row => buildShiftTimeline({start: row.planned_start_at?.slice(11,16), end: row.planned_end_at?.slice(11,16)})), ...(source < effective ? [] : (selected.length?selected:[""]).flatMap(code => draft.overrides[overrideKey(code,source)] ?? draft.shared[source] ?? []).filter(slot => slot.kind === "WORK").map(slot => {
                  const template = findShift(data, slot.templateCode);
                  return buildShiftTimeline({...template,...slot.adjustment,start: slot.plannedStart || template?.start, end: slot.plannedEnd || template?.end});
                }))];
            for (const timeline of timelines) segments.push(...clipSegments(timeline.segments.filter(segment => segment.kind === "work"), back * 1440));
          }
          const merged: Segment[] = [];
          for (const segment of segments.sort((a,b)=>a.from-b.from)) {
            const last = merged[merged.length-1];
            if (last && segment.from <= last.to) last.to = Math.max(last.to,segment.to);
            else merged.push({...segment});
          }
          return merged;
        } : undefined}/>
        {hasDraft && <div className={s.effectiveLegend}>{rangeDays.length > days.length && <span data-state="old">แผนเดิม {rangeDays.length-days.length} วัน</span>}<span data-state="effective">วันที่มีผล</span><span data-state="new">แผนใหม่ {days.length} วัน</span></div>}
        {existingBusy ? <p>กำลังโหลด...</p> : existingError ? <DismissibleNotice role="alert" message={existingError}>{existingError}</DismissibleNotice> : null}
      </Section></>}
      {step === "plan" && <>
      <div className={s.planFullWidth}><Section title="ปฏิทินกะงาน">
        <div className={s.matrixPanel}><div className={s.rangeControls}><div className={s.rangeControlGroup}><div className={s.rangeTabs} role="group" aria-label="มุมมองปฏิทิน">{(["day","week","month","year"] as const).map((view,index)=>{ const Icon=[Calendar1,CalendarRange,CalendarDays,Calendars][index]; return <button type="button" key={view} aria-label={["วัน","สัปดาห์","เดือน","ปี"][index]} aria-pressed={calendarView===view} className={calendarView===view?s.selectedView:""} onClick={()=>{setCalendarView(view);setEditorOpen(false);}}><Icon size={18}/></button>;})}</div><ScheduleModeToggle editing={planEditMode} onChange={value=>{setPlanEditMode(value);setPlanSelection([]);closePlanAction();setEditorOpen(false);}}/></div><div className={s.rangeNav}><button type="button" disabled={periodIndex<=0} onClick={()=>navigate(-1)} aria-label="ก่อนหน้า"><ChevronLeft size={16}/></button><div className={s.rangeNavTitle}><strong>{calendarView==="year"?anchor.getUTCFullYear()+543:calendarView==="month"?new Intl.DateTimeFormat("th-TH",{month:"long",year:"numeric",timeZone:"UTC"}).format(anchor):calendarView==="week"?`${columns[0].label} – ${columns[6].label}`:dayLabel(day)}</strong><span className={s.rangeNavCount}>{selected.length} พนักงาน</span></div><button type="button" disabled={periodIndex>=periods.length-1} onClick={()=>navigate(1)} aria-label="ถัดไป"><ChevronRight size={16}/></button></div></div>
        {planEditMode && <div className={s.calendarWorkspace}>
          <div className={s.workspaceToolbar}><div className={s.calendarTools} role="group" aria-label="เครื่องมือแก้ไขกะงาน">
            <button type="button" title="กำหนดกะ" aria-label="กำหนดกะ" aria-pressed={planAction==="add"} disabled={busy||existingBusy||Boolean(existingError)} onClick={()=>openPlanAction("add")}><CalendarPlus size={17}/></button>
            <button type="button" title="ปรับแต่ง (กะเหมือนกัน)" aria-label="ปรับแต่ง" aria-pressed={planAction==="custom"} disabled={busy||existingBusy||Boolean(existingError)} onClick={()=>openPlanAction("custom")}><Settings2 size={17}/></button>
            <button type="button" title="คัดลอกแผนทั้งวัน" aria-label="คัดลอกกะ" aria-pressed={planAction==="copy"} disabled={busy||existingBusy||Boolean(existingError)} onClick={()=>openPlanAction("copy")}><Copy size={17}/></button>
            <button type="button" title="สลับแผนสองรายการ" aria-label="สลับกะ" disabled={!planCanAct||planTargets.length!==2} onClick={async()=>{if(await askConfirm("สลับแผนทั้งวันของสองรายการที่เลือก?",{title:"สลับกะงาน",confirmLabel:"สลับ"})){const [a,b]=planTargets;applyPlanChanges({[a]:planSlotsFor(b),[b]:planSlotsFor(a)});}}}><ArrowLeftRight size={17}/></button>
            <button type="button" title="ลบกะ" aria-label="ลบกะ" disabled={!planCanAct} onClick={async()=>{if(await askConfirm(`ลบแผนฉบับร่าง ${planTargets.length} รายการ?`,{title:"ลบกะงาน",tone:"danger",confirmLabel:"ลบ"}))applyPlanChanges(Object.fromEntries(planTargets.map(key=>[key,[]])));}}><Trash2 size={17}/></button>
            <button type="button" title="คืนค่าแผนหลัก" aria-label="คืนค่า" disabled={!planCanAct||!planTargets.some(key=>key in draft.overrides)} onClick={()=>{applyPlanChanges(Object.fromEntries(planTargets.map(key=>[key,draft.shared[key.split("|")[1]]??[]])));}}><RotateCcw size={17}/></button>
            <div className={s.workspaceHistory}><button type="button" title="ย้อนกลับ" aria-label="ย้อนกลับ" disabled={busy||!past.length} onClick={()=>{closePlanAction();setEditorOpen(false);undo();}}><Undo2 size={17}/></button><button type="button" title="ทำซ้ำ" aria-label="ทำซ้ำ" disabled={busy||!future.length} onClick={()=>{closePlanAction();setEditorOpen(false);redoEdit();}}><Redo2 size={17}/></button></div>
          </div></div>
          <div className={s.calendarSelection}><label className={s.workspaceSelectAll}>{planCheckbox(visibleMatrixKeys,"เลือกทั้งหมดในหน้าปัจจุบัน")}<span aria-live="polite">{selectionCount(visibleMatrixKeys)}/{visibleMatrixKeys.length} รายการ</span></label></div>
          {!singlePlanKey&&planAction!==""&&[...planInlineGroups.entries()].map(([groupKey,group],index)=>{
            const keys=[...group.keys];const matching=keys.filter(key=>planTargets.includes(key));
            const datesOf=(items:string[])=>items.map(key=>key.split("|")[1]).sort();
            const common={allDates:datesOf(keys),selectable:keys.some(key=>visibleMatrixKeys.includes(key)&&!planProtected(key)),onToggle:(checked:boolean)=>planGroupToggle(keys,checked),disabled:busy||existingBusy||Boolean(existingError)};
            if(planAction==="copy")return <div key={groupKey} className={s.copySourceCard} data-selected={planCopySlot!==null&&slotKey(planCopySlot)===groupKey}>{planCheckbox(keys.filter(key=>visibleMatrixKeys.includes(key)&&!planProtected(key)),"เลือกเซลล์กะงาน")}<span><strong>{String(group.slot.adjustment?.shift_name??findShift(data,group.slot.templateCode)?.name??(group.slot.kind==="OFF"?"วันหยุด":group.slot.kind==="HOLIDAY"?"นักขัตฤกษ์":"กะงาน"))}</strong><small>{keys.length} รายการ</small></span><button type="button" aria-label="เลือกกะงานนี้เพื่อวางในเซลล์" aria-pressed={planCopySlot!==null&&slotKey(planCopySlot)===groupKey} onClick={()=>setPlanCopySlot(cloneSlot(group.slot))}><Copy size={17}/></button></div>;
            return group.slot.kind==="WORK"?<BulkAdjustCard employeeCodes={[...new Set(matching.map(k=>k.split("|")[0]))].filter(c=>selected.includes(c))} key={groupKey} {...common} index={index} days={datesOf(matching)} sourceSlots={[group.slot]} data={data} usedNames={usedShiftNames} onRemove={closePlanAction} apply={(_,patch)=>patchPlanGroup(groupKey,patch)}/>:<BulkDayOffCard data={data} key={groupKey} {...common} slot={group.slot} kind={group.slot.kind as "OFF"|"HOLIDAY"} dates={datesOf(matching)} onApply={patch=>patchPlanGroup(groupKey,patch)}/>;
          })}
          {!singlePlanKey&&planAction==="add"&&(!planAddingShift?<div role="button" tabIndex={0} className={s.addCalendarShiftFrame} onClick={()=>{setPlanAddingShift(true);setPlanEditSlots([blankSlot()]);}} onKeyDown={event=>{if(event.key==="Enter"||event.key===" "){event.preventDefault();event.currentTarget.click();}}}><CalendarPlus size={20} aria-hidden="true"/> เพิ่มกะงาน</div>:<section className={`${s.generatorPanel} ${s.bulkPanel}`}><div className={s.slotHead}><strong>เพิ่มกะงาน · {planTargets.length} รายการ</strong><button type="button" className={button.secondary} onClick={()=>setPlanAddingShift(false)}>ยกเลิก</button></div>
          {<ShiftSlots employeeCodes={[...new Set(planTargets.map(k=>k.split("|")[0]))]} dates={planTargets.map(k=>k.split("|")[1])} slots={planEditSlots} change={setPlanEditSlots} data={data} disabled={busy||existingBusy||Boolean(existingError)}/>}
          <div className={s.bulkFooterActions}><button type="button" className={button.primary} disabled={!planCanAct||!planEditSlots.length} onClick={submitPlanAction}><Check size={16}/> อัปเดต</button></div></section>)}
          {planActionError&&<p role="alert" className={`${s.error} ${s.planActionError}`}>{planActionError}<button type="button" onClick={()=>setPlanActionError("")} aria-label="Dismiss"><X size={14}/></button></p>}
        </div>}
        {existingBusy && <p>กำลังโหลดกะเดิม...</p>}{existingError && <DismissibleNotice role="alert" message={existingError}>{existingError}</DismissibleNotice>}
        <div className={s.matrixScroll}><table className={s.matrixTable} data-period={calendarView} data-copy-mode={planEditMode&&planAction==="copy"&&Boolean(planCopySlot)} style={{width: calendarView === "day" ? "100%" : `calc(var(--employee-width) + ${columns.length} * var(--matrix-date-width))`}}><thead><tr><th><div className={s.planHeaderSelect}>{planEditMode&&planCheckbox(visibleMatrixKeys,"เลือกทั้งหมดในหน้าปัจจุบัน")}<span>พนักงาน</span></div></th>{columns.map(col=><th key={col.key}><div className={s.planHeaderSelect}>{planEditMode&&planCheckbox(matrixKeys(matrixEmployees,col.dates),`เลือก ${col.label}`)}<button type="button" disabled={!col.dates.length} onClick={()=>calendarView==="year"?(change(old=>({...old,activeDate:col.dates[0]})),setCalendarView("month"),setEditorOpen(false)):undefined}>{col.label}</button></div></th>)}</tr></thead><tbody>{selected.slice((safeMatrixPage-1)*matrixSize,safeMatrixPage*matrixSize).map(code=><tr key={code}><th><div className={s.planHeaderSelect}>{planEditMode&&planCheckbox(matrixKeys([code],matrixDates),`เลือกพนักงาน ${code}`)}<span><strong>{code}</strong><small>{employees.find(e=>e.employee_code===code)?.first_name}</small></span></div></th>{columns.map(col=>{const planned=col.dates.flatMap(value=>(draft.overrides[overrideKey(code,value)]??draft.shared[value]??[]).map((slot,index)=>({slot,date:value,index}))); const prior=col.dates.flatMap(value=>existingByCell.get(overrideKey(code,value))??[]); return <td key={col.key} style={col.dates.some(d=>overlapCells.has(overrideKey(code,d)))?overlapStyle:undefined} data-selected={planEditMode?matrixKeys([code],col.dates).length>0&&matrixKeys([code],col.dates).every(key=>planSelection.includes(key)):editorOpen&&selectedEmployee===code&&col.dates.includes(day)}><button type="button" disabled={!col.dates.length} aria-pressed={planEditMode?matrixKeys([code],col.dates).length>0&&matrixKeys([code],col.dates).every(key=>planSelection.includes(key)):editorOpen&&selectedEmployee===code&&col.dates.includes(day)} onClick={()=>calendarView==="year"?(change(old=>({...old,activeDate:col.dates[0]})),setCalendarView("month"),setEditorOpen(false)):(planEditMode?(planAction==="copy"&&planCopySlot?pastePlanCopy(matrixKeys([code],col.dates)):togglePlanKeys(matrixKeys([code],col.dates))):selectCell(col.key,code))}>{!col.dates.length?"—":calendarView==="year"?<span>เดิม {prior.length} · ใหม่ {planned.length}</span>:<>{prior.map(row=><span className={s.matrixDraft} data-kind={row.shift_type} key={row.emp_shift_code} style={overlapSaved.has(row.emp_shift_code)?overlapStyle:{background:"#edf0f3",color:"#475569",border:"1px solid #cbd5e1"}}><small>กะเดิม {row.locked?" · ใช้แล้ว":""}</small>{row.shift_name??row.shift_type}<small>{row.planned_start_at?.slice(11,16)??"—"} – {row.planned_end_at?.slice(11,16)??"—"}</small></span>)}{planned.map(({slot,date,index},i)=>{const template=findShift(data, slot.templateCode);const conflict=draftConflict(code,date,slot,index);return <span className={s.matrixDraft} data-kind={slot.kind} key={i} style={conflict?{border:"1px solid #dc2626",background:"#fef2f2",color:"#991b1b"}:undefined}><small>{conflict?"กะใหม่ · เวลาซ้อนกัน":"กะใหม่"}</small>{String(slot.adjustment?.shift_name ?? (template?.name??(slot.kind==="WORK"?"ทำงาน":slot.kind==="OFF"?"วันหยุด":"นักขัตฤกษ์")))}{(slot.plannedStart||template?.start)&&(slot.plannedEnd||template?.end)&&<small>{(slot.plannedStart||template?.start||"").slice(0,5)} – {(slot.plannedEnd||template?.end||"").slice(0,5)}</small>}</span>;})}{!planned.length&&!prior.length&&<span>＋</span>}</>}</button></td>;})}</tr>)}</tbody></table></div><TablePagination total={selected.length} page={safeMatrixPage} pageSize={matrixSize} onPageChange={setMatrixPage} onPageSizeChange={size=>{setMatrixSize(size);setMatrixPage(1);}} pageSizeOptions={[10,20,50,100]}/></div>
        {editorOpen && selectedEmployee && !planEditMode && <><PreviewDayDetail value={day} employeeIdentity={{code:selectedEmployee,name:employees.find(e=>e.employee_code===selectedEmployee)?.first_name??""}} savedShifts={existingByCell.get(currentKey)??[]} close={()=>setEditorOpen(false)} shifts={slots.map(slot=>{const template=findShift(data,slot.templateCode);return {...template,...slot.adjustment,name:String(slot.adjustment?.shift_name??(template?.name??(slot.kind==="WORK"?"ทำงาน":slot.kind==="OFF"?"วันหยุด":"นักขัตฤกษ์"))),kind:slot.kind,employee:selectedEmployee,checkinLocationName:((slot.checkinLocation===MULTI_GROUP_PREVIEW||isGroupLocation(slot.checkinLocation))?"ตามกลุ่มผู้ใช้":data.locations.find(l=>String(l.id)===slot.checkinLocation)?.name),checkoutLocationName:((slot.checkoutLocation===MULTI_GROUP_PREVIEW||isGroupLocation(slot.checkoutLocation))?"ตามกลุ่มผู้ใช้":data.locations.find(l=>String(l.id)===slot.checkoutLocation)?.name),crosses_midnight:slot.plannedStart||slot.plannedEnd?((slot.plannedEnd||template?.end||"")<=(slot.plannedStart||template?.start||"")):(template as TimelineInput|undefined)?.crosses_midnight,start:slot.plannedStart||template?.start,end:slot.plannedEnd||template?.end};})}/><div className={s.selectionActions}>{(existingByCell.get(currentKey)??[]).map(row=><button key={row.emp_shift_code} type="button" className={button.secondary} onClick={()=>onOpenExisting(row.emp_shift_code)}>ดู / แก้ไขกะเดิม: {row.shift_name??row.shift_type}</button>)}{days.includes(day)&&!planProtected(currentKey)&&<button type="button" className={button.primary} onClick={()=>{setPlanEditMode(true);setPlanSelection([currentKey]);setEditorOpen(true);}}>ปรับกะใหม่</button>}</div></>}
        {singlePlanKey&&(()=>{const [code,value]=singlePlanKey.split("|");const items=planSlotsFor(singlePlanKey);const prior=existingByCell.get(singlePlanKey)??[];const disabled=busy||existingBusy||Boolean(existingError)||planProtected(singlePlanKey);
          // Draft changes are recorded separately from saved shifts. Conflicts remain visible until corrected.
          const update=(next:EmployeeScheduleSlot[])=>{if(disabled)return;record(old=>({...old,overrides:{...old.overrides,[singlePlanKey]:next.map(cloneSlot)}}));setPreview(null);setPlanActionError("");};
          const previewOf=(slot:EmployeeScheduleSlot)=>{const t=findShift(data,slot.templateCode);return {...t,...slot.adjustment,name:String(slot.adjustment?.shift_name??t?.name??"กะงานใหม่"),kind:slot.kind,shift_type:slot.kind,employee:code,start:slot.plannedStart||t?.start,end:slot.plannedEnd||t?.end,crosses_midnight:slot.plannedStart||slot.plannedEnd?((slot.plannedEnd||t?.end||"")<=(slot.plannedStart||t?.start||"")):t?.crosses_midnight,checkinLocationName:(slot.checkinLocation===MULTI_GROUP_PREVIEW||isGroupLocation(slot.checkinLocation))?"ตามกลุ่มผู้ใช้":data.locations.find(l=>String(l.id)===slot.checkinLocation)?.name,checkoutLocationName:(slot.checkoutLocation===MULTI_GROUP_PREVIEW||isGroupLocation(slot.checkoutLocation))?"ตามกลุ่มผู้ใช้":data.locations.find(l=>String(l.id)===slot.checkoutLocation)?.name};};
          return <section key={singlePlanKey} className={s.dayDetail}><div className={s.matrixEditorHeader}><strong>รายการกะงาน · {code} · {dayLabel(value)}</strong><button type="button" aria-label="ปิด" onClick={()=>{setPlanSelection([]);closePlanAction();}}>×</button></div>
          {prior.map(row=><details key={row.emp_shift_code} className={s.generatorPanel} style={overlapSaved.has(row.emp_shift_code)?overlapStyle:undefined}><summary style={{padding:"12px",cursor:"pointer"}}><strong>{row.shift_name??row.shift_type}</strong> · กะเดิม{row.locked?" · ใช้แล้ว":""} · {row.planned_start_at?.slice(11,16)??"—"} – {row.planned_end_at?.slice(11,16)??"—"}</summary><PreviewDayDetail value={value} shifts={[]} savedShifts={[row]}/><div className={s.selectionActions}><button type="button" className={button.secondary} onClick={()=>onOpenExisting(row.emp_shift_code)}>ดูรายละเอียดกะเดิม</button></div></details>)}
          {items.map((slot,index)=>{const t=findShift(data,slot.templateCode);const conflict=draftConflict(code,value,slot,index);return <details key={index} className={s.generatorPanel} style={conflict?overlapStyle:undefined}><summary style={{padding:"12px",cursor:"pointer"}}><strong>{String(slot.adjustment?.shift_name??t?.name??"กะงานใหม่")}</strong> · {(slot.plannedStart||t?.start||"—").slice(0,5)} – {(slot.plannedEnd||t?.end||"—").slice(0,5)}{conflict?" · เวลาทับซ้อน":""}</summary><PreviewDayDetail value={value} shifts={[previewOf(slot)]} savedShifts={[]}/><ShiftSlots employeeCodes={[code]} dates={[value]} slots={[slot]} change={next=>update(items.flatMap((old,i)=>i===index?next:[old]))} data={data} disabled={disabled} singleCard/><div className={s.selectionActions}><button type="button" disabled={disabled} className={button.secondary} onClick={()=>update(items.filter((_,i)=>i!==index))}><Trash2 size={16}/> ลบกะนี้</button></div></details>;})}
          <button type="button" className={s.addCalendarShiftFrame} disabled={disabled||items.length>=12||items.some(x=>x.kind!=="WORK")} onClick={()=>update([...items,blankSlot()])}><CalendarPlus size={20}/> เพิ่มกะงานหรือวันหยุด</button>
          <div className={s.selectionActions}><button type="button" className={button.secondary} disabled={disabled||!(singlePlanKey in draft.overrides)} onClick={()=>record(old=>{const overrides={...old.overrides};delete overrides[singlePlanKey];return {...old,overrides};})}>กลับไปใช้แผนหลัก</button></div></section>;
        })()}</Section></div>
      </>}
      {step === "review" && <>
      <Section title="สรุปก่อนบันทึก" icon={<ClipboardCheck size={18} aria-hidden="true"/>} description="ตรวจสอบพนักงาน วัน และกะงานทุกคนก่อนบันทึกพร้อมกัน"><EmployeeScheduleReview days={days} employeeCodes={selected} draft={draft} employees={employees} shifts={data.shifts} existing={existing} existingBusy={existingBusy} existingError={existingError} onOpenExisting={onOpenExisting}/></Section>
      <Section title="เหตุผล" icon={<Pencil size={18} aria-hidden="true"/>}><div className={editor.fields}><label className={editor.wide}>เหตุผลการเพิ่มกะงาน<textarea required minLength={8} maxLength={500} value={draft.reason} onChange={event => change(old => ({ ...old, reason: event.target.value }))}/></label></div></Section>
      {error && <DismissibleNotice role="alert" className={s.error} message={error}>{error}</DismissibleNotice>}
      {preview && preview.revision === draft.revision && <div className={s.preview} role="status"><button type="button" className={s.previewClose} aria-label="ปิดผลการตรวจสอบ" title="ปิด" onClick={()=>setPreview(null)}><X size={16} aria-hidden="true"/></button><strong>{preview.employee_count} คน · {preview.day_count} วัน · {preview.shift_count} กะงาน</strong>{preview.conflicts.length ? <><p>พบ {preview.conflicts.length} รายการที่เพิ่มไม่ได้ ต้องแก้ทั้งหมดก่อนบันทึก</p><ul>{preview.conflicts.map((item, index) => <li key={`${item.employee_code}-${item.work_date}-${index}`}>{item.employee_code} · {item.work_date}: {item.message}</li>)}</ul></> : <p>ตรวจสอบแล้ว ไม่มีรายการขัดแย้ง</p>}</div>}
      <div className={editor.actions}><button type="button" className={button.secondary} disabled={busy} onClick={() => { clear(); onBack(); }}>ยกเลิก</button><button type="button" className={button.secondary} disabled={!canPreview || busy} onClick={() => void doPreview()}>ตรวจสอบก่อนบันทึก</button><button type="submit" className={button.primary} disabled={!ready || busy}>บันทึกทั้งหมด</button></div>
      </>}
      {hasOverlap&&(step==="effective"||step==="plan"||step==="review")&&<p role="alert" style={{color:"#b91c1c"}}>พบเวลาทับซ้อน กรุณาแก้ไขช่องสีแดงก่อนดำเนินการต่อ</p>}
      <div className={s.stepFooter}><div><button type="button" aria-label={stepIndex === 0 ? "กลับ" : "ขั้นก่อนหน้า"} onClick={() => stepIndex === 0 ? (clear(), onBack()) : setStep(steps[stepIndex - 1].id)}><ChevronLeft size={16}/><span>{stepIndex === 0 ? "กลับ" : "ย้อนกลับ"}</span></button></div><span className={s.footerProgress}>ขั้นตอน {stepIndex + 1} / {steps.length}</span><div className={s.footerActions}>{step !== "review" && <button type="button" aria-label="ขั้นตอนถัดไป" disabled={nextDisabled || busy} onClick={() => {setEditorOpen(false);setStep(steps[stepIndex + 1].id);}}><span>ถัดไป</span><ChevronRight size={16}/></button>}</div></div>
    </form>
  </article>;
}

// ESS_GROUP_SHIFT_MODE_V1

// ESS_NAMED_GROUP_UI_V1

// ESS_WIZARD_LOCATION_SELECTION_V1

// ESS_MULTI_GROUP_PREVIEW_V1

// ESS_AUTO_GROUP_COMPACT_V2
