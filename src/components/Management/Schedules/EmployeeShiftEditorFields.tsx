import ShiftClockSelect from "../Modal/ShiftClockSelect";
import ConnectedLocationSelector, { isGroupLocation, MULTI_GROUP_PREVIEW } from './ConnectedLocationSelector';
import { useEffect, useState, type ReactNode } from 'react';
import { Clock3, LogIn, LogOut, MapPin, CalendarDays } from 'lucide-react';
import MapDisplay from '@/components/Maps/MapDisplay';
import { siteLocationService } from '@/services/siteLocation.service';
import type { SiteLocation } from '@/types/admin/siteLocation';
import type { Shift } from './EmployeeShiftWorkspace';
import Timeline from './EmployeeShiftTimelinePanel';
import styles from './EmployeeShiftEditor.module.css';
export type Custom = {remark:string;shift_name:string;shift_type:string;planned_start_at:string;planned_end_at:string;break_minutes:number;break_start_at:string;break_end_at:string;overtime_mode:string;overtime_start_at:string;overtime_end_at:string;checkin_open_at:string;checkin_close_at:string;checkout_open_at:string;checkout_close_at:string;grace_in_minutes:number;grace_out_minutes:number};
const local=(v?:string|null)=>v?.replace(' ','T').slice(0,19)??'';
export function customFrom(r?:Partial<Shift>):Custom {return {remark:r?.remark??'',shift_name:r?.shift_name??'',shift_type:r?.shift_type??'WORK',planned_start_at:local(r?.planned_start_at),planned_end_at:local(r?.planned_end_at),break_minutes:r?.break_minutes??0,break_start_at:local(r?.break_start_at),break_end_at:local(r?.break_end_at),overtime_mode:r?.overtime_mode??'NONE',overtime_start_at:local(r?.overtime_start_at),overtime_end_at:local(r?.overtime_end_at),checkin_open_at:local(r?.checkin_open_at),checkin_close_at:local(r?.checkin_close_at),checkout_open_at:local(r?.checkout_open_at),checkout_close_at:local(r?.checkout_close_at),grace_in_minutes:r?.grace_in_minutes??0,grace_out_minutes:r?.grace_out_minutes??0};}
export function Section({title,description,children,icon}:{title:string;description?:string;children:ReactNode;icon?:ReactNode}){return <section className={styles.section}><div className={styles.heading}><h3>{icon}{title}</h3>{description&&<p>{description}</p>}</div><div className={styles.content}>{children}</div></section>}
export function LocationPreview({id}:{id:string|number|null|undefined}){const [state,setState]=useState<{id:string;site?:SiteLocation;error?:boolean}>({id:''});useEffect(()=>{let live=true;if(id && String(id)!==MULTI_GROUP_PREVIEW && !isGroupLocation(String(id)))siteLocationService.getSiteLocationById(Number(id)).then(site=>{if(live)setState({id:String(id),site});}).catch(()=>{if(live)setState({id:String(id),error:true});});return()=>{live=false};},[id]);if(String(id)===MULTI_GROUP_PREVIEW||isGroupLocation(String(id)))return <p className={styles.note}>ใช้สถานที่ที่ได้รับอนุญาตจากกลุ่มผู้ใช้โดยอัตโนมัติ</p>;if(!id)return <p className={styles.note}>ไม่ระบุสถานที่</p>;if(state.id!==String(id))return <p className={styles.note}>กำลังโหลดสถานที่...</p>;if(!state.site)return <p className={styles.note}>ไม่สามารถโหลดรายละเอียดสถานที่</p>;const l=state.site;return <div className={styles.location}><div className={styles.locationMeta}><strong><MapPin size={15}/> {l.location_name}</strong><span>รัศมี {l.radius_meter} ม. · ผ่อนผัน {l.grace_meter} ม.</span><small>ข้อมูลสถานที่ปัจจุบัน</small></div><MapDisplay key={String(id)} latitude={l.latitude} longitude={l.longitude} radiusMeter={l.radius_meter} graceMeter={l.grace_meter} statusColor={"#1e5079"} height={220} compact/></div>}
export function EditorFields({value,change,day,disabled,locations,checkin,checkout,setLocation,employeeCode}:{employeeCode:string;value:Custom;change:(v:Custom)=>void;day:string;disabled:boolean;locations:{id:number;name:string;is_active:boolean}[];checkin:string;checkout:string;setLocation:(kind:'checkin'|'checkout',v:string)=>void}){
 const set=(key:keyof Custom,v:string|number)=>change({...value,[key]:v});
 const [dayChoices,setDayChoices]=useState<Partial<Record<keyof Custom,{base:string;offset:number}>>>({});
 const stamp=(key:keyof Custom,label:string,required=false)=>{
   const raw=String(value[key]??"");
   const currentTime=raw.slice(11,16);
   const seconds=raw.slice(16,19)||":00";
   const base=Date.parse(day+"T00:00:00Z");
   const saved=raw.slice(0,10);
   const savedOffset=saved?Math.round((Date.parse(saved+"T00:00:00Z")-base)/86400000):0;
   const choice=dayChoices[key];
   const offset=Number.isFinite(savedOffset)&&saved?savedOffset:choice?.base===day?choice.offset:0;
   const dateFor=(n:number)=>new Date(base+n*86400000).toISOString().slice(0,10);
   const offsets=[...new Set([-1,0,1,2,offset])].sort((a,b)=>a-b);
   return <div className={styles.stampField}><span className={styles.fieldLabel}>{label}</span><div className={styles.stampControls} data-clock-only="true">
     <ShiftClockSelect showIcon style={{width:"100%",border:"1px solid #cbd8e7",background:"#fff",color:"#1b2b4a"}} value={currentTime} disabled={disabled} clearable={!required} aria-label={label+" เวลา"} placeholder="--:--" onChange={e=>{if(e.target.value&&Number.isFinite(base))set(key,dateFor(offset)+"T"+e.target.value+seconds);else if(!e.target.value)set(key,"");}}/>
     <select aria-label={label+" วันเทียบกับวันทำงาน"} title="วันเทียบกับวันทำงาน" value={offset} onChange={e=>{const n=Number(e.target.value);setDayChoices(prev=>({...prev,[key]:{base:day,offset:n}}));if(currentTime&&Number.isFinite(base))set(key,dateFor(n)+"T"+currentTime+seconds);}}>{offsets.map(n=><option key={n} value={n}>{n===0?"วันงาน":n===-1?"-1 วัน":n>0?"+"+n+" วัน":n+" วัน"}</option>)}</select>
   </div><input className={styles.timeValidation} type="text" required={required} value={currentTime} onChange={()=>{}} tabIndex={-1} aria-label={label+" เวลา (จำเป็น)"}/></div>;
 };
 const num=(key:keyof Custom,label:string)=><label>{label}<input type="number" min={0} max={1440} required value={Number(value[key])} onChange={e=>set(key,Number(e.target.value))}/></label>;
 const mins=(Date.parse(value.planned_end_at)-Date.parse(value.planned_start_at))/60000;
 const preview={...value,work_date:day,work_minutes:Number.isFinite(mins)?Math.max(0,Math.floor(mins)-value.break_minutes):0} as Shift;
 return <fieldset disabled={disabled} className={styles.fieldset}>
 <Section title="ข้อมูลกะงาน" icon={<CalendarDays size={18}/>} description="ปรับเฉพาะกะของพนักงาน ไม่เปลี่ยนแม่แบบ"><div className={styles.fields}><label>ประเภทกะ<select value={value.shift_type} onChange={e=>set('shift_type',e.target.value)}><option value="WORK">ทำงาน</option><option value="OFF">หยุด</option><option value="HOLIDAY">วันหยุดนักขัตฤกษ์</option><option value="OTHER">อื่น ๆ</option></select></label><label>ชื่อกะงาน<input required={value.shift_type==='WORK'} maxLength={150} value={value.shift_name} onChange={e=>set('shift_name',e.target.value)}/></label><label className={styles.spanTwo}>หมายเหตุ<textarea maxLength={1000} rows={2} value={value.remark} onChange={e=>set('remark',e.target.value)}/></label></div></Section>
 {value.shift_type==='WORK'&&<><Section title="เวลาทำงาน" icon={<Clock3 size={18}/>} description="เลือกวันที่ถัดไปสำหรับกะข้ามคืน"><Timeline shift={preview}/><div className={styles.fields}>{stamp('planned_start_at','เริ่มงาน',true)}{stamp('planned_end_at','สิ้นสุดงาน',true)}{num('break_minutes','เวลาพัก (นาที)')}{stamp('break_start_at','เริ่มพัก')}{stamp('break_end_at','สิ้นสุดพัก')}</div></Section>
 <Section title="OT ตามกะ"><div className={styles.fields}><label>รูปแบบ OT<select value={value.overtime_mode} onChange={e=>set('overtime_mode',e.target.value)}><option value="NONE">ไม่มี OT</option><option value="FIXED">กำหนดเวลา</option><option value="ADDITIONAL">ตามจริง</option></select></label>{value.overtime_mode==='FIXED'&&<>{stamp('overtime_start_at','เริ่ม OT',true)}{stamp('overtime_end_at','สิ้นสุด OT',true)}</>}</div></Section>
 {(['checkin','checkout'] as const).map(kind=>{const incoming=kind==='checkin',id=incoming?checkin:checkout;return <Section key={kind} title={incoming?'เข้างาน':'ออกงาน'} icon={incoming?<LogIn size={18}/>:<LogOut size={18}/>} description="ช่วงเวลาที่อนุญาตและสถานที่ลงเวลา"><div className={styles.fields}>{stamp(`${kind}_open_at`,'เปิดลงเวลา',true)}{stamp(`${kind}_close_at`,'ปิดลงเวลา',true)}{num(incoming?'grace_in_minutes':'grace_out_minutes','ผ่อนผัน (นาที)')}<div className={`${styles.spanTwo} ${styles.locationFields}`}><ConnectedLocationSelector label="สถานที่" value={id} onChange={v=>setLocation(kind,v)} sites={locations} employeeCodes={[employeeCode]} dates={[day]} disabled={disabled}/></div></div><LocationPreview id={id}/></Section>})}</>}
 </fieldset>;
}

// ESS_GROUP_SHIFT_MODE_V1

// ESS_NAMED_GROUP_UI_V1
