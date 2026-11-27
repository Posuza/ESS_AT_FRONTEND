import { Plus } from "lucide-react";
import type { ItemForm, SchedulesProps } from "../SchedulesController";
import { useSchedulesController } from "../SchedulesController";
import SchedulePanelHeader from "../SchedulePanelHeader";
import SingleScheduleItem from "./SingleScheduleItem";
import pageStyles from "./ScheduleItemPage.module.css";

export default function ScheduleItemPage(props: SchedulesProps) {
  const { section, data, currentUserCode, busy, teamMode, editingItemId, itemForm, setItemForm, selectedItemSchedule, filteredItems, sliceFiltered, controls, when, pages, show, info, dialog, openItem, saveItem, retireItem, modal, mobileItems, styles, modalStyles, RowActionsMenu, weekdays, view, setView } = useSchedulesController({ ...props, section: "schedule_items" });
  if (view) return <SingleScheduleItem title={view.title} rows={view.rows} onBack={() => setView(null)} />;
  return <section className={pageStyles.page} aria-label="รายการในตาราง">
    <SchedulePanelHeader section="schedule_items" title="รายการในตาราง" description="กำหนดวันทำงานและกะ" />
    <div className={pageStyles.pageBody}>
        {section === "schedule_items" && <>
          {controls(<button type="button" className={modalStyles.createButton} aria-label="เพิ่มวันในตาราง" title="เพิ่มวันในตาราง" onClick={() => openItem()}><Plus size={20} strokeWidth={2.2} aria-hidden="true" focusable="false" /></button>)}
          {mobileItems}
          <div className={`${styles.tableScroll} ${modalStyles.desktopTable}`}><table><thead><tr>
            <th>รหัสวัน</th><th>ตารางงาน</th><th>วัน</th><th>ประเภทวัน</th><th>กะงาน / เวลา</th><th>รูปแบบทำงาน</th><th>เหตุผล / หมายเหตุ</th><th>สร้างเมื่อ / แก้ไขเมื่อ</th><th>จัดการ</th>
          </tr></thead><tbody>
            {sliceFiltered(filteredItems).map(day => {
              const shift = data.shifts.find(s=>s.id === day.shift_id);
              const dayName = day.specific_date ?? `${day.cycle_week ? `${data.schedules.find(s => s.id === day.schedule_id)?.period_type === "MONTH" ? "ครั้งที่" : "สัปดาห์"} ${day.cycle_week} · ` : ""}${day.weekday ? weekdays[day.weekday-1] : "—"}`;
              return <tr key={day.id ?? `${day.schedule_id}-${day.sequence_no}`}>
                <td>{day.id ?? "—"}</td>
                <td>{day.schedule_code} · {day.schedule_name}</td>
                <td>{dayName}</td>
                <td>{day.type === "WORK" ? "ทำงาน" : day.type === "OFF" ? "วันหยุดประจำสัปดาห์" : day.type === "HOLIDAY" ? "วันหยุดพิเศษ" : day.type}</td>
                <td>{shift ? `${shift.name} (#${shift.id}) · ${shift.start}–${shift.end}` : "—"}</td>
                <td>{day.work_mode === "WFH" ? "ทำงานจากบ้าน" : day.work_mode === "ONSITE" ? "ที่ทำงาน" : "—"}</td>
                <td>{day.reason || "—"}</td>
                <td><span className={modalStyles.auditMetaCell}><strong>{when(day.created_at)}</strong><small>แก้ไข: {when(day.updated_at)}</small></span></td>
                <td><RowActionsMenu label={`จัดการ ${day.schedule_code} ${dayName}`}>
                  <button type="button" onClick={()=> show(`วันในตาราง ${day.schedule_code} · ${dayName}`, [
                    info("รหัสรายการ (schedule_item_id)",day.id),info("รหัสตาราง (schedule_id)",day.schedule_id),info("รหัสตาราง",day.schedule_code),info("ชื่อตาราง",day.schedule_name),
                    info("ตัวเลือก",day.match_type),info("วันที่",day.specific_date),info("สัปดาห์ในรอบ",day.cycle_week),info("วัน",dayName),info("ประเภทวัน (day_type)",day.type),info("รหัสกะ (shift_id)",day.shift_id),
                    info("ชื่อกะและเวลา",shift ? `${shift.name} · ${shift.start}–${shift.end}` : null),info("รูปแบบทำงาน (work_mode)",day.work_mode),
                    info("หมายเหตุ (reason)",day.reason),info("สร้างเมื่อ",when(day.created_at)),info("แก้ไขเมื่อ",when(day.updated_at)),
                    info("สถานะตารางแม่",day.schedule_active ? "ใช้งาน" : "ปิดใช้งาน")])}>ดูรายละเอียด</button>
                  {(!teamMode || data.schedules.find(s => s.id === day.schedule_id)?.created_by === currentUserCode) && <button type="button" onClick={() => openItem(day)}>แก้ไข</button>}
                  {(!teamMode || data.schedules.find(s => s.id === day.schedule_id)?.created_by === currentUserCode) && <button type="button" onClick={() => void retireItem(day)}>นำออก</button>}
                </RowActionsMenu></td>
              </tr>;
            })}
          </tbody></table></div>
          {pages}
          {dialog === "scheduleItem" && modal(editingItemId === null ? "เพิ่มวันในตารางงาน" : "แก้ไขวันในตารางงาน", <>
            <div className={styles.filters}>
              <label><span>ตารางงาน</span><select value={itemForm.schedule_id} disabled={editingItemId !== null} onChange={e => setItemForm(f => ({...f,schedule_id:e.target.value}))}><option value="">เลือกตารางงาน</option>{data.schedules.filter(s => s.is_active && (!teamMode || s.created_by === currentUserCode)).map(s => <option key={s.id} value={s.id}>{s.code} · {s.name}</option>)}</select></label>
              <label><span>ใช้กับ</span><select value={itemForm.match_type} onChange={e => setItemForm(f => ({...f,match_type:e.target.value as ItemForm["match_type"]}))}><option value="DATE">วันที่เจาะจง</option><option value="WEEKDAY">วันประจำสัปดาห์</option><option value="CYCLE_DAY">{selectedItemSchedule?.period_type === "MONTH" ? "วันครั้งที่ในเดือน" : "วันในรอบหลายสัปดาห์"}</option></select></label>
              {itemForm.match_type === "DATE" ? <label><span>วันที่</span><input type="date" value={itemForm.specific_date} onChange={e => setItemForm(f => ({...f,specific_date:e.target.value}))}/></label> : <label><span>วันในสัปดาห์</span><select value={itemForm.weekday} onChange={e => setItemForm(f => ({...f,weekday:e.target.value}))}>{weekdays.map((name,i) => <option key={name} value={i+1}>{name}</option>)}</select></label>}
              {itemForm.match_type === "CYCLE_DAY" && <label><span>{selectedItemSchedule?.period_type === "MONTH" ? "ครั้งที่ของวันในเดือน (1–5)" : "สัปดาห์ที่ในรอบ"}</span><input type="number" min="1" max={selectedItemSchedule?.period_type === "MONTH" ? 5 : selectedItemSchedule?.period_count ?? 100} value={itemForm.cycle_week} onChange={e => setItemForm(f => ({...f,cycle_week:e.target.value}))}/></label>}
              <label><span>ประเภทวัน</span><select value={itemForm.day_type} onChange={e => setItemForm(f => ({...f,day_type:e.target.value}))}><option value="WORK">ทำงาน</option><option value="OFF">หยุด</option><option value="HOLIDAY">วันหยุดพิเศษ</option></select></label>
              {itemForm.day_type === "WORK" && <><label><span>กะงาน</span><select value={itemForm.shift_id} onChange={e => setItemForm(f => ({...f,shift_id:e.target.value}))}><option value="">เลือกกะ</option>{data.shifts.filter(s => s.is_active).map(s => <option key={s.id} value={s.id}>{s.code && s.code!==s.name ? `${s.code} · ` : ""}{s.name} · {s.start}–{s.end}</option>)}</select></label><label><span>รูปแบบทำงาน</span><select value={itemForm.work_mode} onChange={e => setItemForm(f => ({...f,work_mode:e.target.value}))}><option value="ONSITE">ที่ทำงาน</option><option value="WFH">ทำงานจากบ้าน</option></select></label></>}
              <label><span>หมายเหตุ (ไม่บังคับ)</span><input maxLength={255} value={itemForm.reason} onChange={e => setItemForm(f => ({...f,reason:e.target.value}))}/></label>
            </div>
            <button type="button" className={styles.primary} disabled={busy || !itemForm.schedule_id || (itemForm.match_type === "DATE" && !itemForm.specific_date) || (itemForm.day_type === "WORK" && !itemForm.shift_id)} onClick={() => void saveItem()}>บันทึกรายการ</button>
          </>)}
        </>}
    </div>
  </section>;
}
