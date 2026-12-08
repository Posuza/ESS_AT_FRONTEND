import type { FormEvent } from "react";
import { History, Save } from "lucide-react";
import type { Data } from "@/utils/schedules/planning.types";
import { bangkokToday, iso } from "@/utils/schedules/scheduleCalendar.utils";
import type { Form, Log, Shift } from "@/components/Management/Schedules/EmployeeShiftWorkspace";
import EmpShiftSingle, { EmpShiftHeader } from "@/components/Management/Schedules/EmpShiftSingle";
import EmployeeShiftAuditHistory from "@/components/Management/Schedules/EmployeeShiftAuditHistory";
import { EditorFields, Section, type Custom } from "@/components/Management/Schedules/EmployeeShiftEditorFields";
import { isPastShiftDate } from "@/components/Management/Schedules/empShiftFormat";
import layout from "@/components/Management/Schedules/PlanningLayout.module.css";
import editor from "@/components/Management/Schedules/EmployeeShiftEditor.module.css";
import s from "@/components/Management/Schedules/EmployeeShiftWorkspace.module.css";

type Props = {
  form: Form | null;
  selected: Shift | null;
  data: Data;
  name: (code: string) => string;
  logs: Log[];
  historyLoading: boolean;
  historyError: boolean;
  busy: boolean;
  readOnly: boolean;
  editable: boolean;
  onBackForm: () => void;
  onBackView: () => void;
  onEdit: () => void;
  onSave: (event: FormEvent) => void | Promise<void>;
  update: (key: Exclude<keyof Form, "custom">, value: string) => void;
  setCustom: (custom: Custom) => void;
  applyTemplate: () => void;
};

export default function EmployeeShiftPage({ form, selected, data, name, logs, historyLoading, historyError, busy, readOnly, editable, onBackForm, onBackView, onEdit, onSave, update, setCustom, applyTemplate }: Props) {
  if (!form) return selected && <EmpShiftSingle sites={data.locations} shift={selected} name={name(selected.employee_code)} busy={busy} editable={editable} onBack={onBackView} onEdit={onEdit}>
    <section className={layout.section}><h3 className={s.inline}><History size={16}/> ประวัติการแก้ไข</h3><div className={s.history}>
      {historyLoading ? <p role="status">กำลังโหลดประวัติ...</p> : historyError ? <p>ไม่สามารถโหลดประวัติได้</p> : !logs.length ? <p>ไม่พบประวัติ</p> : <EmployeeShiftAuditHistory logs={logs} actorName={name}/>}
    </div></section>
  </EmpShiftSingle>;
  return <article className={layout.page} data-schedule-detail="true">
    <EmpShiftHeader title={selected ? "แก้ไขกะงานพนักงาน" : "เพิ่มกะงานพนักงาน"} subtitle={selected ? `#${selected.emp_shift_code}` : "กำหนดพนักงาน วันที่ และแม่แบบกะ"} busy={busy} onBack={onBackForm}/>
    <form className={editor.sheet} onSubmit={onSave}>
      <Section title="ข้อมูลพนักงาน" description="พนักงานและวันที่ของกะงาน"><fieldset disabled={busy || readOnly} className={editor.fieldset}><div className={editor.fields}>
        <label>พนักงาน<select required disabled={Boolean(selected)} value={form.employee_code} onChange={event => update("employee_code", event.target.value)}><option value="">เลือกพนักงาน</option>{data.employees.map(employee => <option key={employee.employee_code} value={employee.employee_code}>{employee.employee_code} · {name(employee.employee_code)}</option>)}</select></label>
        {selected ? <label>วันที่ทำงาน<input type="date" value={form.work_date} disabled/></label> : <label>วันที่ทำงาน<input type="date" required min={iso(bangkokToday())} value={form.work_date} onChange={event => update("work_date", event.target.value)}/></label>}
        <label>รูปแบบงาน<select value={form.work_mode} onChange={event => update("work_mode", event.target.value)}><option value="ONSITE">ปฏิบัติงาน ณ สถานที่</option><option value="WFH">ทำงานจากที่บ้าน</option></select></label>
        <label>แม่แบบกะ (ไม่บังคับ)<select value={form.shift_template_code} onChange={event => update("shift_template_code", event.target.value)}><option value="">กำหนดเอง / ข้อมูลเดิม</option>{data.shifts.filter(template => template.is_active).map(template => <option key={template.id} value={template.id}>{template.name} · {template.start} – {template.end}</option>)}</select></label>
        <button className={s.secondary} type="button" disabled={!form.shift_template_code || !form.employee_code || !form.work_date || busy} onClick={applyTemplate}>นำข้อมูลแม่แบบมาใช้</button>
      </div></fieldset></Section>
      <EditorFields employeeCode={form.employee_code} value={form.custom} change={setCustom} day={form.work_date} disabled={busy || readOnly} locations={data.locations} checkin={form.checkin_location_id} checkout={form.checkout_location_id} setLocation={(kind, value) => update(`${kind}_location_id`, value)}/>
      <Section title="หมายเหตุการเปลี่ยนแปลง"><fieldset className={editor.fieldset} disabled={busy || readOnly}><div className={editor.fields}><label className={editor.wide}>เหตุผล<textarea required minLength={8} maxLength={500} value={form.reason} onChange={event => update("reason", event.target.value)} placeholder="ระบุเหตุผลอย่างน้อย 8 ตัวอักษร"/></label></div></fieldset></Section>
      <div className={editor.actions}><button className={s.secondary} type="button" onClick={onBackForm} disabled={busy}>ยกเลิก</button><button className={s.primary} type="submit" disabled={busy || readOnly || !form.work_date || isPastShiftDate(form.work_date) || Boolean(selected && !editable)}><Save size={16}/> {busy ? "กำลังบันทึก..." : "บันทึก"}</button></div>
    </form>
  </article>;
}
