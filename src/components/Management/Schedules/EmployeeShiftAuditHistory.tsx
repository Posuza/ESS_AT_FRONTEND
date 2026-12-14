import { displayAttendanceCode } from "@/utils/attendanceCode";
import { useState } from "react";
import { BsPersonCircle } from "react-icons/bs";
import type { Log } from "./EmployeeShiftWorkspace";
import { dateLabel, stampLabel, shiftTypeLabel, modeLabel } from "./empShiftFormat";
import shared from "./ScheduleAuditHistory.module.css";
import s from "./EmployeeShiftAuditHistory.module.css";

type Snapshot = Record<string, unknown>;
const isObject = (v: unknown): v is Snapshot => !!v && typeof v === "object" && !Array.isArray(v);
function parse(value: string | null): Snapshot | null {
  if (!value) return null;
  try { const data: unknown = JSON.parse(value); if (!isObject(data)) return null;
    return isObject(data.emp_shift) ? {...data.emp_shift, ...Object.fromEntries(Object.entries(data).filter(([k])=>k!=="emp_shift"))} : data;
  } catch { return null; }
}
const labels: Record<string,string> = {emp_shift_code:"รหัสกะงาน", employee_code:"รหัสพนักงาน", work_date:"วันที่ทำงาน", shift_name:"ชื่อกะงาน", shift_type:"ประเภทกะ", work_mode:"รูปแบบงาน", planned_start_at:"เริ่มงาน", planned_end_at:"สิ้นสุดงาน", work_minutes:"เวลาทำงาน (นาที)", break_minutes:"เวลาพัก (นาที)", break_start_at:"เริ่มพัก", break_end_at:"สิ้นสุดพัก", overtime_mode:"รูปแบบ OT", overtime_start_at:"เริ่ม OT", overtime_end_at:"สิ้นสุด OT", checkin_open_at:"เปิดลงเวลาเข้า", checkin_close_at:"ปิดลงเวลาเข้า", checkout_open_at:"เปิดลงเวลาออก", checkout_close_at:"ปิดลงเวลาออก", grace_in_minutes:"ผ่อนผันเข้า (นาที)", grace_out_minutes:"ผ่อนผันออก (นาที)", checkin_location_type:"ประเภทสถานที่เข้า", checkout_location_type:"ประเภทสถานที่ออก", checkin_location_name:"สถานที่เข้างาน", checkout_location_name:"สถานที่ออกงาน", checkin_location_id:"รหัสสถานที่เข้า", checkout_location_id:"รหัสสถานที่ออก", status:"สถานะ", checkin_used_at:"ลงเวลาเข้า", checkout_used_at:"ลงเวลาออก", locked:"ล็อก", shift_template_code:"แม่แบบกะ", location_rules_snapshot:"กฎสถานที่"};
const actions: Record<string,string> = {CREATE:"ผู้สร้าง",CREATED:"ผู้สร้าง",UPDATE:"ผู้แก้ไข",UPDATED:"ผู้แก้ไข",DELETE:"ผู้ลบ",DELETED:"ผู้ลบ",CANCEL:"ผู้ยกเลิก",CANCELLED:"ผู้ยกเลิก",LEGACY_DAY_MIGRATED:"ย้ายข้อมูลเดิม"};
const values: Record<string,string> = {ACTIVE:"ใช้งาน",CANCELLED:"ยกเลิก",NONE:"ไม่มี",FIXED:"กำหนดเวลา",ADDITIONAL:"ตามจริง",REGISTERED:"ระบุสถานที่",UNREGISTERED:"ไม่ระบุสถานที่",UNSPECIFIED:"ไม่ระบุสถานที่"};
function format(key:string, value:unknown):string {
  if(value===null||value===undefined||value==="") return "—";
  if(key==="locked") return value===1||value===true ? "ล็อกแล้ว":"ไม่ล็อก";
  if(typeof value==="string") { if(key==="work_date")return dateLabel(value); if(key.endsWith("_at"))return stampLabel(value); if(key==="shift_type")return shiftTypeLabel(value); if(key==="work_mode")return modeLabel(value); return values[value]??value; }
  if(isObject(value)) return Object.entries(value).map(([k,v])=>`${labels[k]??k}: ${format(k,v)}`).join(" · ")||"—";
  if(Array.isArray(value))return value.map(v=>format(key,v)).join(" · ")||"—";
  return String(value);
}
const metadata = new Set(["created_at","created_by","updated_at","updated_by","locked"]);
function ChangeDetails({log}:{log:Log}) {
  const before=parse(log.before_data), after=parse(log.after_data);
  const both=!!before&&!!after;
  const snapshot=after??before;
  const keys=Array.from(new Set([...Object.keys(before??{}),...Object.keys(after??{})])).filter(k=>!metadata.has(k));
  const changed=keys.filter(k=>both ? JSON.stringify(before?.[k]??null)!==JSON.stringify(after?.[k]??null) : snapshot?.[k]!=null && snapshot[k]!=="");
  return <div className={s.changes}>
    {((log.before_data&&!before)||(log.after_data&&!after))&&<p className={s.notice}>ไม่สามารถอ่านข้อมูลประวัติบางส่วนได้</p>}
    {changed.length===0?<p className={s.notice}>ไม่พบข้อมูลที่เปลี่ยนแปลง</p>:changed.map(k=><div className={s.field} key={k}>
      <span className={s.label}>{labels[k]??k}</span>
      {both?<div className={s.compare}><span className={s.oldValue}>{format(k,before?.[k])}</span><span aria-hidden="true" className={s.changeArrow}>→</span><span className={s.newValue}>{format(k,after?.[k])}</span></div>:<span className={s.newValue}>{format(k,snapshot?.[k])}</span>}
    </div>)}
  </div>;
}
export default function EmployeeShiftAuditHistory({logs,actorName}:{logs:Log[];actorName?:(code:string)=>string}) {
  const [opened, setOpened] = useState<Record<string, boolean>>({});
  return <ol className={`${shared.history} ${s.timeline}`}>{logs.map(log=>{const action=log.action.trim().toUpperCase(),created=action==="CREATED"||action==="CREATE",removed=["DELETE","DELETED","CANCEL","CANCELLED"].includes(action);const open=opened[log.emp_shift_log_code]??false;return <li key={log.emp_shift_log_code} className={`${created?shared.created:shared.updated} ${removed?s.removed:""}`}><div className={s.logEntry}><div className={s.logSummary}><span className={shared.event}><time>{stampLabel(log.changed_at)}</time><span className={shared.badge}>{actions[action]??log.action}</span></span></div><div className={s.logBody}><div className={shared.person}><BsPersonCircle size={16} aria-hidden="true"/><strong>{log.changed_by?(actorName?.(log.changed_by)||log.changed_by):"—"}</strong></div></div><button type="button" className={s.logToggle} aria-expanded={open} onClick={()=>setOpened(prev=>({...prev,[log.emp_shift_log_code]:!open}))}><span className={s.logCode}>#{displayAttendanceCode(log.emp_shift_log_code)}</span><span className={`${s.chevron} ${open?s.chevronOpen:""}`} aria-hidden="true"/></button>{open&&<ChangeDetails log={log}/>} {log.change_reason&&<div className={s.reason}><svg className={s.reasonIcon} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false"><path d="M10.6 2.6a2 2 0 0 1 2.8 0l8 8a2 2 0 0 1 0 2.8l-8 8a2 2 0 0 1-2.8 0l-8-8a2 2 0 0 1 0-2.8z"/><path d="M12 6.8v6.4" stroke="white" strokeWidth="2.2" strokeLinecap="round"/><circle cx="12" cy="16.8" r="1.2" fill="white"/></svg><textarea className={s.remarkField} aria-label="หมายเหตุ" value={log.change_reason} readOnly rows={Math.max(1,Math.min(5,Math.ceil(log.change_reason.length/70)+log.change_reason.split("\n").length-1))}/></div>}</div></li>;})}</ol>;
}

// ESS_CANONICAL_AUDIT_LABELS_V1
