import { useState } from "react";
import { BsPersonCircle } from "react-icons/bs";
import { stampLabel } from "@/components/Management/Schedules/empShiftFormat";
import shared from "@/components/Management/Schedules/ScheduleAuditHistory.module.css";
import s from "@/components/Management/Schedules/EmployeeShiftAuditHistory.module.css";
import ui from "./LocationAuthorizationPanel.module.css";
export type HistoryEvent={log_code:number;entity_code?:string;entity_type:string;action:string;before:unknown;after:unknown;changed_by:string;changed_at:string};
type Snapshot=Record<string,unknown>;
const object=(v:unknown):v is Snapshot=>!!v&&typeof v==="object"&&!Array.isArray(v);
const actions:Record<string,string>={SET_LOCATIONS:"แก้ไขพื้นที่ประจำ",CREATE_OUTSIDE:"เพิ่มสิทธิ์ชั่วคราว",UPDATE_OUTSIDE:"แก้ไขสิทธิ์ชั่วคราว",CANCEL_OUTSIDE:"ยกเลิกสิทธิ์ชั่วคราว",CREATE_ASSIGNMENT:"สร้างสิทธิ์",UPDATE_ASSIGNMENT:"แก้ไขสิทธิ์",CANCEL_ASSIGNMENT:"ยกเลิกสิทธิ์",MIGRATE_ASSIGNMENT:"ข้อมูลสิทธิ์เดิม",MIGRATE_HISTORY:"ประวัติเดิม"};
const labels:Record<string,string>={locations:"พื้นที่ได้รับอนุญาต",is_active:"สถานะ",effective_from:"เริ่มอนุญาต",effective_to:"สิ้นสุดการอนุญาต",created_at:"สร้างเมื่อ",start_date:"เริ่มวันที่",end_date:"สิ้นสุดวันที่",status:"ประเภทสิทธิ์",reason:"เหตุผล"};
const statuses:Record<string,string>={ACTIVE:"ใช้งาน",CANCELLED:"ยกเลิก",EXPIRED:"หมดอายุ",NORMAL:"ปกติ",TEMPORARY:"ชั่วคราว",ABNORMAL:"ผิดปกติ",SPECIAL:"พิเศษ"};
function normalize(value:unknown):Snapshot|null{
 if(Array.isArray(value))return {locations:value.filter(object).filter(x=>x.is_active!==0&&x.is_active!==false).map(x=>String(x.location_code??"")).filter(Boolean).sort()};
 if(!object(value))return null;
 if("snapshot" in value)return normalize(value.snapshot);
 const out:Snapshot={};
 for(const k of ["is_active","effective_from","effective_to","start_date","end_date","status","reason"])if(k in value)out[k]=value[k];
 if("expires_at" in value && !("effective_to" in out))out.effective_to=value.expires_at;
 if("expires_at" in value && !("effective_from" in out) && "created_at" in value)out.effective_from=value.created_at;
 if(value.location_code)out.locations=[String(value.location_code)];
 else if(Array.isArray(value.location_codes))out.locations=value.location_codes.map(String).sort();
 return out;
}
function format(key:string,v:unknown,locationName:(code:string)=>string):string{
 if(v===null||v===undefined||v==="")return "—";
 if(key==="locations"&&Array.isArray(v))return v.map(x=>locationName(String(x))).join(" · ")||"ไม่มีพื้นที่";
 if(key==="is_active")return v===1||v===true||v==="1"?"ใช้งาน":v===0||v===false||v==="0"?"ยกเลิก":"ไม่ทราบสถานะ";
 if(key==="effective_from"||key==="effective_to"||key==="created_at"||key.endsWith("_date"))return stampLabel(String(v));
 return statuses[String(v)]??String(v);
}
export default function LocationPermissionHistory({logs,locationName,actorName}:{logs:HistoryEvent[];locationName:(code:string)=>string;actorName:(code:string)=>string}){
 const [opened,setOpened]=useState<Record<number,boolean>>({});
 if(!logs.length)return <p className={s.notice}>ไม่พบประวัติการแก้ไข</p>;
 return <ol className={`${shared.history} ${s.timeline} ${ui.locationHistoryTimeline}`}>{logs.map(log=>{
 const action=object(log.after)&&typeof log.after.legacy_action==="string"?log.after.legacy_action:log.action;
 const before=normalize(log.before),after=normalize(log.after);
 const created=action.startsWith("CREATE"),removed=action.startsWith("CANCEL")||action.startsWith("DELETE");
 const reason=object(log.after)&&typeof log.after.reason==="string"?log.after.reason:null;
 const keys=[...new Set([...Object.keys(before??{}),...Object.keys(after??{})])].filter(k=>JSON.stringify(before?.[k]??null)!==JSON.stringify(after?.[k]??null));
 const open=opened[log.log_code]??false;
 return <li key={log.log_code} className={`${created?shared.created:shared.updated} ${removed?s.removed:""}`}><div className={s.logEntry}>
 <div className={s.logSummary}><span className={shared.event}><time dateTime={log.changed_at}>{stampLabel(log.changed_at)}</time><span className={shared.badge}>{actions[action]??"การเปลี่ยนแปลงสิทธิ์"}</span></span></div>
 <div className={s.logBody}><div className={shared.person}><BsPersonCircle size={16} aria-hidden="true"/><strong>{actorName(log.changed_by)||log.changed_by||"—"}</strong></div></div>
 <button type="button" className={s.logToggle} aria-expanded={open} onClick={()=>setOpened(prev=>({...prev,[log.log_code]:!open}))}><span className={s.logCode}>#{log.log_code} · ดูรายละเอียดการเปลี่ยนแปลง</span><span className={`${s.chevron} ${open?s.chevronOpen:""}`} aria-hidden="true"/></button>
 {open&&<div className={s.changes}>{log.entity_code&&<div className={s.field}><span className={s.label}>รหัสสิทธิ์</span><span className={ui.historyEntityCode}>#{log.entity_code}</span></div>}{keys.length?keys.map(k=><div className={s.field} key={k}><span className={s.label}>{labels[k]??"ข้อมูลเพิ่มเติม"}</span>{before&&after?<div className={s.compare}><span className={s.oldValue}>{format(k,before[k],locationName)}</span><span className={s.changeArrow} aria-hidden="true">→</span><span className={s.newValue}>{format(k,after[k],locationName)}</span></div>:<span className={s.newValue}>{format(k,(after??before)?.[k],locationName)}</span>}</div>):<p className={s.notice}>ไม่พบรายละเอียดการเปลี่ยนแปลงในข้อมูลเดิม</p>}</div>}
 {reason&&!(open&&keys.includes("reason"))&&<div className={s.reason}><svg className={s.reasonIcon} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M10.6 2.6a2 2 0 0 1 2.8 0l8 8a2 2 0 0 1 0 2.8l-8 8a2 2 0 0 1-2.8 0l-8-8a2 2 0 0 1 0-2.8z"/><path d="M12 6.8v6.4" stroke="white" strokeWidth="2.2" strokeLinecap="round"/><circle cx="12" cy="16.8" r="1.2" fill="white"/></svg><div className={`${s.remarkField} ${ui.fullHistoryRemark}`} aria-label="หมายเหตุ">{reason}</div></div>}
 </div></li>;
 })}</ol>;
}
