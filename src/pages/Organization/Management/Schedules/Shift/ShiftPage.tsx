import { Plus } from "lucide-react";
import ShiftDetailDialog, { type ShiftDetailRecord } from "@/components/Management/Modal/ShiftDetailDialog";
import { useState } from "react";
import { shiftWorkRange, shiftBreakRange, shiftOvertimeRange, shiftOvertimeHint, shiftTypeLabel } from "@/components/Management/shiftTableFormat";
import ShiftDaySpan from "@/components/Management/ShiftDaySpan";
import StatusBadge from "@/components/Management/StatusBadge";
import type { SchedulesProps } from "../SchedulesController";
import { useSchedulesController } from "../SchedulesController";
import SingleShift from "./SingleShift";
import pageStyles from "./ShiftPage.module.css";

export default function ShiftPage(props: SchedulesProps) {
  const { section, currentUserCode, teamMode, filteredShifts, sliceFiltered, controls, pages, shiftModalOpen, setShiftModalOpen, shiftEditingId, shiftInitialValues, shiftBusy, openShiftCreate, openShiftEdit, submitShift, mobileItems, styles, modalStyles, RowActionsMenu, ShiftFormModal, view, setView, safePage, pageSize } = useSchedulesController({ ...props, section: "shifts" });
  const [detailShift, setDetailShift] = useState<ShiftDetailRecord | null>(null);
  if (view) return <SingleShift title={view.title} rows={view.rows} onBack={() => setView(null)} />;
  return <section className={pageStyles.page} aria-label="กะงาน">
    <div className={pageStyles.pageBody}>
        {section === "shifts" && <>
          {controls(<button type="button" className={modalStyles.createButton} aria-label="เพิ่มกะงาน" title="เพิ่มกะงาน" onClick={openShiftCreate} disabled={shiftBusy}><Plus size={20} strokeWidth={2.2} aria-hidden="true" focusable="false" /></button>)}
          {mobileItems}
          <div className={`${styles.tableScroll} ${modalStyles.desktopTable}`}>
            <table><thead><tr><th scope="col">ลำดับ</th><th scope="col">รหัสกะ</th><th scope="col">ชื่อกะ</th><th scope="col" style={{ whiteSpace: "nowrap" }}>เวลาทำงาน (เข้า | ออก)</th><th scope="col">พัก</th><th scope="col">OT</th><th scope="col" style={{ whiteSpace: "nowrap" }}>ประเภทกะ</th><th scope="col">Shift Timeline</th><th scope="col">สถานะ</th><th scope="col">จัดการ</th></tr></thead><tbody>
              {sliceFiltered(filteredShifts).map((shift, index) => <tr key={shift.id}><td>{(safePage - 1) * pageSize + index + 1}</td><td>{shift.code}</td><td>{shift.name}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shiftWorkRange(shift)}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{shiftBreakRange(shift)}</td><td style={{ whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }} title={shiftOvertimeHint(shift)}>{shiftOvertimeRange(shift)}</td><td style={{ whiteSpace: "nowrap" }}>{shiftTypeLabel(shift)}</td><td><ShiftDaySpan start={shift.start} end={shift.end} crossesMidnight={shift.crosses_midnight} /></td><td><StatusBadge value={shift.is_active} /></td><td><RowActionsMenu label="เปิดเมนูจัดการรายการ"><button type="button" onClick={() => setDetailShift(shift)}>ดูรายละเอียด</button>{(!teamMode || shift.created_by === currentUserCode) && <button type="button" disabled={shiftBusy} onClick={() => void openShiftEdit(shift.id)}>แก้ไข</button>}<button type="button" disabled title="ยังไม่มี endpoint แยกสำหรับเปลี่ยนสถานะกะงาน">เปลี่ยนสถานะ</button></RowActionsMenu></td></tr>)}
            </tbody></table>
          </div>
          {pages}
          <ShiftFormModal
            isOpen={shiftModalOpen}
            mode={shiftEditingId === null ? "create" : "edit"}
            initialValues={shiftInitialValues}
            onClose={() => { if (!shiftBusy) setShiftModalOpen(false); }}
            onSubmit={values => { void submitShift(values); }}
          />
        </>}
    </div>
    {detailShift && <ShiftDetailDialog shift={detailShift} onClose={() => setDetailShift(null)} />}
  </section>;
}
