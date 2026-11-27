import { Plus } from "lucide-react";
import StatusBadge from "@/components/Management/StatusBadge";
import type { SchedulesProps } from "../SchedulesController";
import { useSchedulesController } from "../SchedulesController";
import SchedulePanelHeader from "../SchedulePanelHeader";
import SingleScheduleOverride from "./SingleScheduleOverride";
import pageStyles from "./ScheduleOverridePage.module.css";

export default function ScheduleOverridePage(props: SchedulesProps) {
  const { section, data, currentUserCode, busy, teamMode, overrideForm, setOverrideForm, editingOverrideId, filteredOverrides, overrideDetailsChanged, sliceFiltered, controls, targetSummary, approvalLabel, auditMetaCell, auditMetaDetail, pages, show, info, dialog, openOverride, changeOverrideDetails, saveOverride, deleteOverride, modal, mobileItems, styles, modalStyles, RowActionsMenu, view, setView } = useSchedulesController({ ...props, section: "overrides" });
  if (view) return <SingleScheduleOverride title={view.title} rows={view.rows} onBack={() => setView(null)} />;
  return <section className={pageStyles.page} aria-label="ข้อยกเว้นรายวัน">
    <SchedulePanelHeader section="overrides" title="ข้อยกเว้นรายวัน" description="จัดการข้อยกเว้นและการอนุมัติ" />
    <div className={pageStyles.pageBody}>
        {section === "overrides" && <>
          {controls(<button type="button" className={modalStyles.createButton} aria-label="เพิ่มข้อยกเว้น" title="เพิ่มข้อยกเว้น" onClick={() => openOverride()}><Plus size={20} strokeWidth={2.2} aria-hidden="true" focusable="false" /></button>)}
          {mobileItems}
          <div className={`${styles.tableScroll} ${modalStyles.desktopTable}`}><table><thead><tr><th>รหัส</th><th>วันที่</th><th>ผู้รับตาราง</th><th>ตารางงาน</th><th>แผนใหม่</th><th>เหตุผล</th><th>ผู้ขอ / เมื่อ</th><th>สถานะอนุมัติ</th><th>จัดการ</th></tr></thead><tbody>
            {sliceFiltered(filteredOverrides).map(o => {
              const linked = data.assignments.find(a => a.id === o.schedule_assign_id);
              const shift = data.shifts.find(s => s.id === o.shift_id);
              return <tr key={o.id}><td>{o.id}</td><td>{o.work_date}</td><td>{linked ? targetSummary(linked) : `${o.scope} · ${o.target_id}`}</td><td>{data.schedules.find(s => s.id === linked?.schedule_id)?.name ?? "—"}</td><td>{o.day_type === "WORK" ? `ทำงาน · ${shift?.name ?? o.shift_id ?? "—"}${o.planned_start_time ? ` · ${o.planned_start_time}–${o.planned_end_time ?? "—"}` : ""}` : o.day_type === "HOLIDAY" ? "วันหยุดพิเศษ" : "หยุด"}</td><td>{o.reason}</td><td>{auditMetaCell(o.requested_by, o.requested_at)}</td><td><StatusBadge value={o.approval_status} label={approvalLabel(o.approval_status)} /></td><td><RowActionsMenu label={`จัดการข้อยกเว้น ${o.id}`}>
                <button type="button" onClick={() => show(`ข้อยกเว้น #${o.id}`, [info("วันที่",o.work_date),info("ผู้รับตาราง",linked ? targetSummary(linked) : `${o.scope} · ${o.target_id}`),info("รหัสการมอบหมาย",o.schedule_assign_id),info("ตารางงาน",data.schedules.find(s => s.id === linked?.schedule_id)?.name),info("ประเภทวัน",o.day_type),info("กะงาน",shift?.name),info("รูปแบบทำงาน",o.work_mode),info("เวลาเริ่ม",o.planned_start_time),info("เวลาสิ้นสุด",o.planned_end_time),info("เหตุผล",o.reason),info("สถานะ",approvalLabel(o.approval_status)),auditMetaDetail("ผู้ขอ / เมื่อ",o.requested_by,o.requested_at),auditMetaDetail("ผู้อนุมัติ / เมื่อ",o.approved_by,o.approved_at)])}>ดูรายละเอียด</button>
                {(!teamMode || (o.requested_by === currentUserCode && ["DRAFT", "PENDING_APPROVAL"].includes(o.approval_status))) && <button type="button" onClick={() => openOverride(o)}>แก้ไข</button>}
                {(!teamMode || (o.requested_by === currentUserCode && ["DRAFT", "PENDING_APPROVAL"].includes(o.approval_status))) && <button type="button" onClick={() => void deleteOverride(o)}>ลบ</button>}
              </RowActionsMenu></td></tr>;
            })}
            {filteredOverrides.length === 0 && <tr><td colSpan={9} className={styles.empty}>ไม่มีข้อยกเว้นที่ตรงกับตัวกรอง</td></tr>}
          </tbody></table></div>{pages}
          {dialog === "override" && modal(editingOverrideId === null ? "เพิ่มข้อยกเว้นรายวัน" : `แก้ไขข้อยกเว้น #${editingOverrideId}`, <>
            <div className={styles.filters}>
              <label><span>การมอบหมายตาราง</span><select value={overrideForm.schedule_assign_id} onChange={e => { const selected = data.assignments.find(a => String(a.id) === e.target.value); setOverrideForm(f => ({...f,schedule_assign_id:e.target.value,work_date:selected && (f.work_date < selected.from || (selected.to && f.work_date > selected.to)) ? selected.from : f.work_date,approval_status: editingOverrideId !== null ? "PENDING_APPROVAL" : f.approval_status})); }}><option value="">เลือกการมอบหมาย</option>{data.assignments.filter(a => a.is_active || String(a.id) === overrideForm.schedule_assign_id).map(a => <option key={a.id} value={a.id}>#{a.id} · {targetSummary(a)} · {data.schedules.find(s => s.id === a.schedule_id)?.name ?? a.schedule_id} ({a.from}–{a.to ?? "ไม่กำหนด"})</option>)}</select></label>
              <label><span>วันที่มีผล</span><input type="date" value={overrideForm.work_date} min={data.assignments.find(a => String(a.id) === overrideForm.schedule_assign_id)?.from} max={data.assignments.find(a => String(a.id) === overrideForm.schedule_assign_id)?.to ?? undefined} onChange={e => changeOverrideDetails({work_date:e.target.value})}/></label>
              <label><span>ประเภทวัน</span><select value={overrideForm.day_type} onChange={e => changeOverrideDetails({day_type:e.target.value,shift_id:"",planned_start_time:"",planned_end_time:""})}><option value="WORK">ทำงาน</option><option value="OFF">หยุด</option><option value="HOLIDAY">วันหยุดพิเศษ</option></select></label>
              {overrideForm.day_type === "WORK" && <><label><span>กะงาน</span><select value={overrideForm.shift_id} onChange={e => changeOverrideDetails({shift_id:e.target.value})}><option value="">เลือกกะ</option>{data.shifts.filter(s => s.is_active || s.id === Number(overrideForm.shift_id)).map(s => <option key={s.id} value={s.id}>{s.code && s.code!==s.name ? `${s.code} · ` : ""}{s.name} · {s.start}–{s.end}</option>)}</select></label><label><span>รูปแบบทำงาน</span><select value={overrideForm.work_mode} onChange={e => changeOverrideDetails({work_mode:e.target.value})}><option value="ONSITE">ที่ทำงาน</option><option value="WFH">ทำงานจากบ้าน</option></select></label><label><span>เวลาเริ่ม (ไม่บังคับ)</span><input type="time" value={overrideForm.planned_start_time} onChange={e => changeOverrideDetails({planned_start_time:e.target.value})}/></label><label><span>เวลาสิ้นสุด (ไม่บังคับ)</span><input type="time" value={overrideForm.planned_end_time} onChange={e => changeOverrideDetails({planned_end_time:e.target.value})}/></label></>}
              <label><span>ลำดับความสำคัญ</span><input type="number" step="1" value={overrideForm.priority} onChange={e => changeOverrideDetails({priority:e.target.value})}/></label>
              <label><span>เหตุผล (อย่างน้อย 8 ตัวอักษร)</span><input maxLength={255} value={overrideForm.reason} onChange={e => changeOverrideDetails({reason:e.target.value})} placeholder="เช่น เปลี่ยนวันหยุดเฉพาะวัน"/></label>
              {editingOverrideId !== null && !teamMode && <label><span>สถานะอนุมัติ</span><select value={overrideForm.approval_status} onChange={e => setOverrideForm(f => ({...f,approval_status:e.target.value}))}><option value="DRAFT">ฉบับร่าง</option><option value="PENDING_APPROVAL">รออนุมัติ</option><option value="APPROVED" disabled={overrideDetailsChanged}>อนุมัติแล้ว</option><option value="REJECTED">ไม่อนุมัติ</option><option value="CANCELLED">ยกเลิก</option></select></label>}
            </div>
            <p className={styles.hint}>{editingOverrideId === null ? "รายการใหม่จะรออนุมัติ และยังไม่เปลี่ยนแผนทำงานจนกว่าจะได้รับอนุมัติ" : "เมื่อแก้รายละเอียดที่อนุมัติแล้ว ระบบจะเปลี่ยนกลับเป็นรออนุมัติ ต้องบันทึกรายละเอียดก่อนจึงอนุมัติได้"}</p>
            <button type="button" className={styles.primary} disabled={busy || !overrideForm.schedule_assign_id || !overrideForm.work_date || !overrideForm.priority.trim() || !Number.isInteger(Number(overrideForm.priority)) || overrideForm.reason.trim().length < 8 || (overrideForm.day_type === "WORK" && !overrideForm.shift_id) || (overrideDetailsChanged && overrideForm.approval_status === "APPROVED")} onClick={() => void saveOverride()}>{busy ? "กำลังบันทึก..." : editingOverrideId === null ? "ส่งข้อยกเว้นเพื่ออนุมัติ" : "บันทึกการเปลี่ยนแปลง"}</button>
          </>)}
        </>}
    </div>
  </section>;
}
