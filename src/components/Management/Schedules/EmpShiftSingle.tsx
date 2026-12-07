import { MultiGroupLocationPreview, MULTI_GROUP_PREVIEW } from './ConnectedLocationSelector';
import type { ReactNode } from "react";
import { IoChevronBackOutline } from "react-icons/io5";
import { Lock, Pencil, LogIn, LogOut } from "lucide-react";
import StatusBadge from "@/components/Management/StatusBadge";
import type { Shift } from "./EmployeeShiftWorkspace";
import { dateLabel, modeLabel, plannedLabel, shiftTypeLabel, stampLabel, usageLabel, usageState } from "./empShiftFormat";
import EmpShiftTimeline from "./EmployeeShiftTimelinePanel";
import { Section, LocationPreview } from "./EmployeeShiftEditorFields";
import editor from "./EmployeeShiftEditor.module.css";
import layout from "./PlanningLayout.module.css";
import s from "./EmployeeShiftWorkspace.module.css";

export function EmpShiftHeader({ title, subtitle, busy, onBack, children }: { title: string; subtitle: string; busy: boolean; onBack: () => void; children?: ReactNode }) {
  return <header className={layout.header}><button type="button" className={layout.back} onClick={onBack} disabled={busy} aria-label="กลับรายการกะงาน"><IoChevronBackOutline size={26}/></button><div className={`${layout.heading} ${s.heading}`}><h2>{title}</h2><p>{subtitle}</p></div>{children}</header>;
}
export function DetailSection({ title, rows }: { title: string; rows: [string, ReactNode][] }) {
  return <Section title={title}><dl className={editor.detailGrid}>{rows.map(([label,value]) => <div key={label}><dt>{label}</dt><dd>{value ?? "—"}</dd></div>)}</dl></Section>;
}
export default function EmpShiftSingle({ sites, shift, name, busy, editable, onBack, onEdit, children }: { sites:{id:number;name:string;is_active:boolean}[]; shift: Shift; name: string; busy: boolean; editable: boolean; onBack: () => void; onEdit: () => void; children: ReactNode }) {
  return <article className={layout.page} data-schedule-detail="true">
    <EmpShiftHeader title="รายละเอียดกะงานพนักงาน" subtitle={`#${shift.emp_shift_code}`} busy={busy} onBack={onBack}>{editable && <button className={s.primary} type="button" disabled={busy} onClick={onEdit}><Pencil size={16}/> แก้ไข</button>}</EmpShiftHeader>
    <div className={editor.sheet}><DetailSection title="ข้อมูลพนักงานและกะงาน" rows={[["พนักงาน", `${shift.employee_code} · ${name}`],["วันที่ทำงาน",dateLabel(shift.work_date)],["ชื่อกะงาน",shift.shift_name || "—"],["ประเภทกะ",shiftTypeLabel(shift.shift_type)],["รูปแบบงาน",modeLabel(shift.work_mode)],...(usageState(shift)==="nonwork" && !shift.locked && !shift.checkin_used_at && !shift.checkout_used_at ? [] : [["สถานะ",<span className={s.status}>{usageState(shift)!=="nonwork" && <StatusBadge value={shift.status} {...usageLabel(shift)}/>}{(shift.locked || shift.checkin_used_at || shift.checkout_used_at) && <span className={s.inline}><Lock size={14}/> ไม่สามารถแก้ไขได้</span>}</span>] as [string, ReactNode]])]} />
    <Section title="เวลาปฏิบัติงาน"><div><EmpShiftTimeline shift={shift}/></div><dl className={editor.detailGrid}>{[["เวลางาน",plannedLabel(shift)],["เริ่มงาน",stampLabel(shift.planned_start_at)],["สิ้นสุดงาน",stampLabel(shift.planned_end_at)],["เวลาพัก",shift.break_minutes!=null?`${shift.break_minutes} นาที`:"—"],["เริ่มพัก",stampLabel(shift.break_start_at)],["สิ้นสุดพัก",stampLabel(shift.break_end_at)],["รูปแบบ OT",({NONE:"ไม่มี OT",FIXED:"กำหนดเวลา",ADDITIONAL:"ตามจริง"} as Record<string,string>)[shift.overtime_mode??""]??"—"],["เริ่ม OT",stampLabel(shift.overtime_start_at)],["สิ้นสุด OT",stampLabel(shift.overtime_end_at)],["เวลาทำงาน",shift.work_minutes!=null?`${shift.work_minutes} นาที`:"—"]].map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl></Section>
    <div>{shift.shift_type==="WORK"&&(["checkin","checkout"] as const).map(kind=>{const incoming=kind==="checkin";const used=shift[`${kind}_used_at`];const Icon=incoming?LogIn:LogOut;return <Section key={kind} title={incoming?"เข้างาน":"ออกงาน"} icon={<Icon size={17}/>}><div className={s.punchSummary}><small>ลงเวลาจริง</small><strong data-used={Boolean(used)}>{used?stampLabel(used):"ยังไม่ลงเวลา"}</strong></div><dl className={editor.detailGrid}><div><dt>เปิดลงเวลา</dt><dd>{stampLabel(shift[`${kind}_open_at`])}</dd></div><div><dt>ปิดลงเวลา</dt><dd>{stampLabel(shift[`${kind}_close_at`])}</dd></div><div><dt>สถานที่ที่กำหนด</dt><dd>{shift[`${kind}_location_type`]==="GROUP_ASSIGNMENT"?"ตามกลุ่มผู้ใช้":shift[`${kind}_location_name`]||(shift[`${kind}_location_type`]==="UNSPECIFIED"?"ไม่ระบุสถานที่":shift[`${kind}_location_type`]||"—")}</dd></div><div><dt>ผ่อนผัน</dt><dd>{(incoming?shift.grace_in_minutes:shift.grace_out_minutes)??"—"} นาที</dd></div></dl>{String(shift[`${kind}_location_type`])===MULTI_GROUP_PREVIEW?<MultiGroupLocationPreview employeeCodes={[shift.employee_code]} dates={[shift.work_date]} sites={sites}/>:shift[`${kind}_location_type`]==="GROUP_ASSIGNMENT"?(shift[`${kind}_group_code`]?<MultiGroupLocationPreview employeeCodes={[shift.employee_code]} dates={[shift.work_date]} sites={sites} onlyGroup={shift[`${kind}_group_code`]}/>:<small>ไม่พบรหัสกลุ่มเดิม</small>):<LocationPreview id={shift[`${kind}_location_id`]}/>}</Section>;})}</div></div>
    {children}
  </article>;
}

// ESS_GROUP_SHIFT_MODE_V1

// ESS_NAMED_GROUP_UI_V1

// ESS_INDIVIDUAL_LOCATION_UI_V4
