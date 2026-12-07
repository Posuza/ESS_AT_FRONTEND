import { useState } from "react";
import { BriefcaseBusiness, CalendarDays, CalendarOff, ChevronDown, ClipboardCheck, PartyPopper, Users } from "lucide-react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { faCircleUser } from "@fortawesome/free-solid-svg-icons";
import type { EmployeeScheduleDraft, EmployeeScheduleSlot } from "@/store/Slice/schedule/employeeScheduleDraft";
import type { Data } from "@/utils/schedules/planning.types";
import styles from "./EmployeeScheduleReview.module.css";

type Props = {
  days: string[];
  employeeCodes: string[];
  draft: Pick<EmployeeScheduleDraft, "shared" | "overrides">;
  employees: Data["employees"];
  shifts: Data["shifts"];
  existing: ExistingShift[];
  existingBusy: boolean;
  existingError: string;
  onOpenExisting: (code: string) => void;
};

type ExistingShift = {
  emp_shift_code: string;
  employee_code: string;
  work_date: string;
  shift_name: string | null;
  shift_type: string;
  planned_start_at: string | null;
  planned_end_at: string | null;
  locked: number;
};

const dayLabel = (value: string) => new Intl.DateTimeFormat("th-TH", {
  weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC",
}).format(new Date(`${value}T00:00:00Z`));

const effectiveSlots = (draft: Props["draft"], code: string, day: string) =>
  draft.overrides[`${code}|${day}`] ?? draft.shared[day] ?? [];

function ShiftBadge({ slot, shifts }: { slot: EmployeeScheduleSlot; shifts: Data["shifts"] }) {
  if (slot.kind !== "WORK") {
    const t=shifts.find(item=>item.id===slot.templateCode||item.code===slot.templateCode);
    const start=slot.plannedStart||t?.start,end=slot.plannedEnd||t?.end;
    const Icon=slot.kind==="OFF"?CalendarOff:PartyPopper;
    return <span className={styles.shiftBadge} data-kind={slot.kind}><Icon size={15} aria-hidden="true"/><strong>{String(slot.adjustment?.shift_name??t?.name??(slot.kind==="OFF"?"วันหยุด":"วันหยุดนักขัตฤกษ์"))}</strong>{start&&end&&<small>{start.slice(0,5)}–{end.slice(0,5)}{(end<=start)?" (+1)":""}</small>}</span>;
  }
  const template = shifts.find(item => item.id === slot.templateCode || item.code === slot.templateCode);
  const name = String(slot.adjustment?.shift_name ?? template?.name ?? "ยังไม่เลือกกะ");
  const start = slot.plannedStart || template?.start;
  const end = slot.plannedEnd || template?.end;
  return <span className={styles.shiftBadge} data-kind="WORK"><BriefcaseBusiness size={15} aria-hidden="true"/><strong>{name}</strong>{start && end && <small>{start.slice(0, 5)}–{end.slice(0, 5)}</small>}{slot.workMode === "WFH" && <small>WFH</small>}</span>;
}

export default function EmployeeScheduleReview({ days, employeeCodes, draft, employees, shifts, existing, existingBusy, existingError, onOpenExisting }: Props) {
  const [openDay, setOpenDay] = useState(days[0] ?? "");
  const names = new Map(employees.map(employee => [employee.employee_code, `${employee.first_name} ${employee.last_name}`.trim()]));
  const existingByCell = new Map<string, ExistingShift[]>();
  for (const row of existing) {
    const key = `${row.employee_code}|${row.work_date}`;
    existingByCell.set(key, [...(existingByCell.get(key) ?? []), row]);
  }
  const allSlots = days.flatMap(day => employeeCodes.flatMap(code => effectiveSlots(draft, code, day)));
  const workCount = allSlots.filter(slot => slot.kind === "WORK").length;
  const offCount = allSlots.filter(slot => slot.kind === "OFF" || slot.kind === "HOLIDAY").length;
  const metrics = [
    { label: "พนักงาน", value: employeeCodes.length, Icon: Users },
    { label: "วัน", value: days.length, Icon: CalendarDays },
    { label: "กะงานใหม่", value: workCount, Icon: BriefcaseBusiness },
    { label: "วันหยุดใหม่", value: offCount, Icon: CalendarOff },
  ];

  return <div className={styles.root}>
    <div className={styles.metrics}>{metrics.map(({ label, value, Icon }) => <div className={styles.metric} key={label}><span className={styles.metricIcon}><Icon size={19} aria-hidden="true"/></span><span><strong>{value}</strong><small>{label}</small></span></div>)}</div>
    <p className={styles.legend}><span><ClipboardCheck size={15} aria-hidden="true"/>แผนใหม่ที่จะบันทึก</span><span>เดิม = บันทึกในระบบแล้ว</span><span>ว่าง = ไม่มีแผนใหม่หรือกะเดิม</span></p>
    {existingBusy && <p className={styles.notice} role="status">กำลังโหลดกะงานเดิม...</p>}
    {existingError && <p className={styles.notice} role="alert">ตรวจสอบกะงานเดิมไม่ได้: {existingError}</p>}
    <div className={styles.days}>{days.map(day => {
      const rows = employeeCodes.map(code => ({ code, slots: effectiveSlots(draft, code, day), saved: existingByCell.get(`${code}|${day}`) ?? [] }));
      const slots = rows.flatMap(row => row.slots);
      const work = slots.filter(slot => slot.kind === "WORK").length;
      const off = slots.filter(slot => slot.kind === "OFF").length;
      const holiday = slots.filter(slot => slot.kind === "HOLIDAY").length;
      const saved = rows.reduce((count, row) => count + row.saved.length, 0);
      const empty = rows.filter(row => row.slots.length === 0 && row.saved.length === 0).length;
      const overview = [work && `${work} กะงานใหม่`, off && `${off} วันหยุดใหม่`, holiday && `${holiday} นักขัตฤกษ์ใหม่`, saved && `${saved} รายการเดิม`, empty && `${empty} ว่าง`].filter(Boolean).join(" · ");
      const expanded = openDay === day;
      return <article className={styles.day} data-open={expanded} key={day}>
        <button type="button" className={styles.dayHeader} aria-expanded={expanded} onClick={() => setOpenDay(current => current === day ? "" : day)}><span className={styles.dayIcon}><CalendarDays size={18} aria-hidden="true"/></span><span className={styles.dayTitle}><strong>{dayLabel(day)}</strong><small>{overview || "ว่าง"}</small></span><span className={styles.peopleCount}>{employeeCodes.length} คน</span><ChevronDown className={styles.chevron} size={18} aria-hidden="true"/></button>
        {expanded && <div className={styles.people}>{rows.map(({ code, slots: personSlots, saved: savedShifts }) => <div className={styles.person} key={code}><span className={styles.personName}><FontAwesomeIcon icon={faCircleUser} aria-hidden="true"/><span><strong>{code}</strong><small>{names.get(code) || "—"}</small></span></span><span className={styles.personShifts}>{personSlots.map((slot, slotIndex) => <span className={styles.planEntry} data-kind={slot.kind} key={slotIndex}><small>ใหม่</small><ShiftBadge slot={slot} shifts={shifts}/></span>)}{savedShifts.map(row => <button type="button" className={styles.savedShift} data-kind={row.shift_type} key={row.emp_shift_code} onClick={() => onOpenExisting(row.emp_shift_code)} title="ดูกะงานเดิม"><small>เดิม</small>{row.shift_type === "OFF" ? <CalendarOff size={15} aria-hidden="true"/> : row.shift_type === "HOLIDAY" ? <PartyPopper size={15} aria-hidden="true"/> : <BriefcaseBusiness size={15} aria-hidden="true"/>}<strong>{row.shift_name || (row.shift_type === "OFF" ? "วันหยุด" : row.shift_type === "HOLIDAY" ? "วันหยุดนักขัตฤกษ์" : "กะงาน")}</strong>{row.planned_start_at && row.planned_end_at && <span>{row.planned_start_at.slice(11, 16)}–{row.planned_end_at.slice(11, 16)}</span>}{row.locked ? <span>ใช้แล้ว</span> : <span>ดู / แก้ไข</span>}</button>)}{!personSlots.length && !savedShifts.length && <span className={styles.empty}>ว่าง · ไม่มีแผนใหม่หรือกะเดิม</span>}</span></div>)}</div>}
      </article>;
    })}</div>
  </div>;
}
