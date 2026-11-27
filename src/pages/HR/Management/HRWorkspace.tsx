import PlanPage from "./Schedules/Plan/PlanPage";
import SchedulePage from "./Schedules/Schedule/SchedulePage";
import ShiftPage from "./Schedules/Shift/ShiftPage";
import TeamShiftPage from "@/pages/Organization/Management/Schedules/Shift/ShiftPage";
import { useCallback, useEffect, useMemo, useState } from "react";
import { CalendarDays, ClipboardList, Clock3, FileText, History, MapPin, Users, ShieldCheck, ScrollText, KeyRound } from "lucide-react";
import Header from "@/layout/Header";
import BackButton from "@/components/BackButton";
import api from "@/lib/api";
import styles from "@/components/Management/Workspace.module.css";
import AttendancePanel from "./Attendance/AttendancePanel";
import type { HRAttendanceTarget } from "./Attendance/attendanceNavigation";
import EmployeesPanel from "./Employees/EmployeesPanel";
import WorkPlaceLocation from "./WorkPlaceLocation/WorkPlaceLocation";
import SingleWorkPlaceLocation from "@/pages/Organization/Management/WorkPlaceLocation/SingleWorkPlaceLocation";
import Policies from "./Governance/Policies";
import Authorities from "./Governance/Authorities";
import Actions from "./Governance/Actions";
import PolicyAssignments from "./Governance/PolicyAssignments";
import ActionLogs from "./Governance/ActionLogs";
import TablePagination from "@/components/TablePagination";

type IdName = { id: number; name: string };
type EmployeeDetail = { employee_code: string; role_name: string | null; field_id: number; position_id: number; birth_date: string | null; start_date: string | null; leave_date: string | null };
type Employee = { employee_code: string; first_name: string; last_name: string; field_id: number | null; department_id: number | null; division_id: number | null; position_id: number | null; phone_number: string | null; email: string | null; is_active: boolean };
type Shift = IdName & { start: string; end: string; is_active: boolean; code: string; crosses_midnight?: boolean; break_minutes?: number; break_start_time?: string | null; break_end_time?: string | null; work_minutes?: number; grace_in_minutes?: number; grace_out_minutes?: number; checkin_open_before_minutes?: number; checkin_open_after_minutes?: number; checkout_open_before_minutes?: number; checkout_open_after_minutes?: number; overtime_mode?: string; overtime_start_time?: string | null; overtime_end_time?: string | null; effective_from?: string; effective_to?: string | null; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type ScheduleItem = { id?: number; sequence_no: number; match_type: "DATE" | "WEEKDAY" | "CYCLE_DAY"; specific_date: string | null; cycle_week: number | null; weekday: number | null; type: string; shift_id: number | null; work_mode: string | null; reason?: string | null; created_at?: string; updated_at?: string };
type Schedule = IdName & { operational?: boolean; code: string; period_type: "DAY" | "WEEK" | "MONTH" | "YEAR"; period_count: number; design_type: "FIXED" | "CUSTOM"; period_start: string | null; period_end: string | null; repeat_enabled: boolean; repeat_type: string | null; repeat_interval: number; lifecycle_status: string; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string; items: ScheduleItem[] };
type Assignment = { id: number; scope: string; target_id: string; schedule_id: number; from: string; to: string | null; is_active: boolean; checkin_location_type?: string; checkin_location_id?: number | null; checkout_location_type?: string; checkout_location_id?: number | null; reason?: string | null; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type ScheduleOverride = { id: number; schedule_assign_id: number; work_date: string; scope: string; target_id: string; day_type: "WORK" | "OFF" | "HOLIDAY"; shift_id: number | null; work_mode: string | null; planned_start_time: string | null; planned_end_time: string | null; priority: number; reason: string; approval_status: string; is_active: boolean; requested_by: string; requested_at: string | null; approved_by: string | null; approved_at: string | null };
type HRLocation = { id: number; contract_code: string; name: string; latitude: number; longitude: number; radius_meter: number; grace_meter: number; location_detail: string | null; remark?: string | null; radius_status?: string | null; radius_status_color?: string | null; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type Dataset = {
  locations: HRLocation[];
  employees: Employee[]; fields: IdName[]; departments: (IdName & { field_id: number })[]; divisions: (IdName & { department_id: number })[]; positions: IdName[];
  shifts: Shift[]; schedules: Schedule[]; assignments: Assignment[]; overrides: ScheduleOverride[];
  policies: { code: string; name: string; category: string; status: string }[];
};
export type HRWorkspaceSection = "attendance" | "employees" | "shifts" | "designs" | "schedules" | "schedule_items" | "assignments" | "overrides" | "locations" | "policies" | "authorities" | "actions" | "policy_assignments" | "action_logs";
type Section = HRWorkspaceSection;
const sections: { id: Section; text: string; icon: typeof Users }[] = [
  { id: "attendance", text: "รายงานการลงเวลา", icon: ClipboardList },
  { id: "employees", text: "พนักงาน", icon: Users },
  { id: "shifts", text: "กะงาน", icon: Clock3 },
  { id: "designs", text: "แม่แบบตารางงาน", icon: FileText },
  { id: "schedules", text: "ตารางงาน", icon: CalendarDays },
  { id: "locations", text: "สถานที่", icon: MapPin },
  { id: "authorities", text: "ขอบเขตอำนาจ", icon: ShieldCheck },
  { id: "policies", text: "นโยบาย", icon: FileText },
  { id: "policy_assignments", text: "มอบหมายนโยบาย", icon: ScrollText },
  { id: "actions", text: "ทะเบียน Action", icon: KeyRound },
  { id: "action_logs", text: "ประวัติการดำเนินการ", icon: History },
];
type GroupId = "attendance" | "employees" | "scheduling" | "rosters" | "locations" | "governance" | "audit";
const workGroups: { id: GroupId; text: string; icon: typeof Users; sections: Section[] }[] = [
  { id: "attendance", text: "การลงเวลา", icon: ClipboardList, sections: ["attendance"] },
  { id: "employees", text: "พนักงาน", icon: Users, sections: ["employees"] },
  { id: "scheduling", text: "กะและตาราง", icon: CalendarDays, sections: ["shifts", "designs", "schedules"] },
  { id: "locations", text: "สถานที่", icon: MapPin, sections: ["locations"] },
  { id: "governance", text: "นโยบาย / สิทธิ์", icon: ShieldCheck, sections: ["authorities", "policies", "policy_assignments", "actions", "action_logs"] },
  { id: "audit", text: "ประวัติระบบ", icon: History, sections: [] },
];
const groupForSection = (value: Section, teamMode: boolean): GroupId =>
  value === "attendance" ? "attendance" :
  value === "employees" ? "employees" :
  value === "locations" ? "locations" :
  ["shifts", "designs"].includes(value) ? "scheduling" :
  ["schedules", "schedule_items", "assignments", "overrides"].includes(value) ? (teamMode ? "scheduling" : "rosters") : "governance";
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
const emptyDays = () => Array.from({ length: 7 }, (_, i) => ({ weekday: i + 1, day_type: "WORK", shift_id: "", work_mode: "ONSITE" }));


export default function HRWorkspace({ empCode, displayName, onBack, onGoShifts, onGoActionLogs, onOpenAttendanceRecord, initialSection = "employees", teamMode = false }: { empCode: string; displayName: string; onBack: () => void; onGoShifts: () => void; onGoAttendanceRecords: () => void; onGoActionLogs?: () => void; onOpenAttendanceRecord?: (target: HRAttendanceTarget) => void; initialSection?: HRWorkspaceSection; teamMode?: boolean }) {
  const [data, setData] = useState<Dataset | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(true);
  const [locationEditor, setLocationEditor] = useState<HRLocation | "new" | null>(null);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [changeReason, setChangeReason] = useState("");
  const [section, setSection] = useState<Section>(["schedule_items", "assignments", "overrides"].includes(initialSection) ? "schedules" : initialSection);
  const group = groupForSection(section, teamMode);
  const schedulingGroup = group === "scheduling" || group === "rosters";
  const SchedulingPage = teamMode ? TeamShiftPage : ShiftPage;
  const [query, setQuery] = useState("");
  const [field, setField] = useState("");
  const [department, setDepartment] = useState("");
  const [division, setDivision] = useState("");
  const [position, setPosition] = useState("");
  const [editing, setEditing] = useState<Employee | null>(null);
  const [employeeViewOnly, setEmployeeViewOnly] = useState(false);
  const [employeeDetail, setEmployeeDetail] = useState<EmployeeDetail | null>(null);
  const [showDeactivation, setShowDeactivation] = useState(false);
  const [deactivationReason, setDeactivationReason] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [scheduleForm, setScheduleForm] = useState({ schedule_code: "", schedule_name: "", period_type: "WEEK", period_count: "1", design_type: "FIXED", period_start: "", period_end: "", repeat_enabled: true, repeat_interval: "1" });
  const [days, setDays] = useState(emptyDays);
  const [assignment, setAssignment] = useState({ target_scope: "EMPLOYEE", target_id: "", schedule_id: "", effective_from: today(), effective_to: "", checkin_location_type: "UNREGISTERED", checkout_location_type: "UNREGISTERED", checkin_location_id: "", checkout_location_id: "", reason: "" });
  const reload = useCallback(async () => {
    setWorkspaceLoading(true);
    try { setData(await api.get<Dataset>(teamMode ? "/team-schedules/workspace" : "/hr/workspace")); setError(""); }
    catch (e) { setError(e instanceof Error ? e.message : "โหลดข้อมูล HR ไม่สำเร็จ"); }
    finally { setWorkspaceLoading(false); }
  }, [teamMode]);
  useEffect(() => { if (group !== "attendance") void reload(); }, [group, reload]);
  const employees = useMemo(() => (data?.employees ?? []).filter(e => {
    const term = query.trim().toLowerCase();
    return (!field || e.field_id === Number(field)) &&
      (!department || e.department_id === Number(department)) &&
      (!division || e.division_id === Number(division)) &&
      (!position || e.position_id === Number(position)) &&
      (!term || `${e.employee_code} ${e.first_name} ${e.last_name}`.toLowerCase().includes(term));
  }), [data, query, field, department, division, position]);
  const sectionTitle = sections.find(item => item.id === section)?.text;
  const tableTotal = section === "employees" ? employees.length :
    section === "shifts" ? data?.shifts.length ?? 0 :
    section === "schedules" ? data?.schedules.length ?? 0 :
    section === "assignments" ? data?.assignments.length ?? 0 :
    section === "overrides" ? data?.overrides.length ?? 0 :
    section === "locations" ? data?.locations.length ?? 0 : 0;
  const safePage = Math.min(page, Math.max(1, Math.ceil(tableTotal / pageSize)));
  const sliceRows = <T,>(items: T[]): T[] => items.slice((safePage - 1) * pageSize, safePage * pageSize);
  useEffect(() => { setPage(1); }, [section, query, field, department, division, position]);
  const pagination = <TablePagination total={tableTotal} page={safePage} pageSize={pageSize}
    onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} />;
  const openEmployee = async (employee: Employee, mode: "view" | "edit") => {
    setEmployeeViewOnly(mode === "view");
    setError(""); setEditing({ ...employee }); setEmployeeDetail(null);
    setShowDeactivation(false); setDeactivationReason("");
    try {
      const detail = await api.get<EmployeeDetail>(`/hr/employees/${encodeURIComponent(employee.employee_code)}`);
      setEmployeeDetail(detail);
    } catch (e) { setError(e instanceof Error ? e.message : "โหลดรายละเอียดพนักงานไม่สำเร็จ"); }
  };
  const saveEmployee = async () => {
    if (!editing) return;
    setBusy(true); setError("");
    try {
      await api.patch(`/hr/employees/${encodeURIComponent(editing.employee_code)}`, {
        first_name: editing.first_name.trim(), last_name: editing.last_name.trim(),
        department_id: editing.department_id, division_id: editing.division_id,
        phone_number: editing.phone_number || null, email: editing.email || null,
      });
      setEditing(null); setStatus("บันทึกข้อมูลพนักงานเรียบร้อย"); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : "บันทึกไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const deactivateEmployee = async () => {
    if (!editing || !editing.is_active || busy) return;
    if (deactivationReason.trim().length < 8) { setError("กรุณาระบุเหตุผลอย่างน้อย 8 ตัวอักษร"); return; }
    setBusy(true); setError("");
    try {
      await api.patch(`/hr/employees/${encodeURIComponent(editing.employee_code)}/status`, { is_active: false, reason: deactivationReason.trim() });
      setEditing(null); setStatus("ปิดใช้งานพนักงานแล้ว"); await reload();
    } catch (e) { setError(e instanceof Error ? e.message : "ไม่สามารถเปลี่ยนสถานะได้"); }
    finally { setBusy(false); }
  };
  // The shared Shift controller still expects these callbacks; scheduling is now handled by PlanningPage.
  const saveSchedule = async () => { setError("กรุณาจัดการตารางงานในเมนู Schedules"); };
  const saveAssignment = saveSchedule;
  if (group === "attendance") return <AttendancePanel
    empCode={empCode}
    displayName={displayName}
    onBack={onBack}
    onOpenRecord={onOpenAttendanceRecord}
    embedded={false}
  />;

  return <main className={`${styles.page} ${styles.hrWorkspace}`}>
    <Header empCode={empCode} displayName={displayName} centerUserCard />
    <div className={styles.shell}>
      {group !== "locations" && <div className={styles.heading}>
        <h1>{group === "employees" ? "จัดการพนักงาน" : group === "scheduling" ? (teamMode ? "กะงานและตารางงาน" : "กะงานและแม่แบบ") : group === "rosters" ? "ตารางงานพนักงาน" : "นโยบายและสิทธิ์"}</h1>
      </div>}
      {group !== "audit" && group !== "locations" && group !== "rosters" && <nav className={`${styles.subTabs} ${group === "scheduling" ? styles.scheduleTabs : ""}`} aria-label="หน้าจัดการย่อย">
        {sections.filter(item => workGroups.find(g => g.id === group)?.sections.includes(item.id) && (teamMode || item.id !== "schedules")).map(item => {
          const Icon = item.icon;
          return <button key={item.id} type="button" className={`${styles.subTab} ${section === item.id ? styles.subTabActive : ""}`} aria-pressed={section === item.id} onClick={() => {
            setSection(item.id); setError(""); setStatus("");
          }}><Icon size={16} aria-hidden="true" />{item.text}</button>;
        })}
      </nav>}
      {error && <p className={styles.error} role="alert">{error}</p>}{status && <p className={styles.success} role="status">{status}</p>}
      {group === "audit" && onGoActionLogs && <section className={styles.panel} aria-label="ประวัติการดำเนินการ">
        <div className={styles.sectionHead}><div><h2>ประวัติการดำเนินการ</h2><p>เปิดรายการตรวจสอบของผู้ดูแลระบบ</p></div></div>
        <button type="button" className={styles.primary} onClick={onGoActionLogs}>เปิดบันทึกการดำเนินการ</button>
      </section>}
      {!data && !error && group !== "audit" && (section === "locations"
        ? <WorkPlaceLocation locations={[]} loading onCreate={() => setLocationEditor("new")} onEdit={setLocationEditor} />
        : <p>กำลังโหลดข้อมูล...</p>)}
      {data && group !== "audit" && <section
        className={`${styles.panel} ${(["shifts", "designs", "schedules", "schedule_items", "assignments", "overrides"] as Section[]).includes(section) ? styles.scheduleFlatPanel : ""}`}
        aria-label={sectionTitle}
        style={section === "employees" || section === "locations" ? {
          background: "transparent",
          border: "none",
          borderRadius: 0,
          boxShadow: "none",
          padding: 0,
        } : undefined}
      >
        {section === "employees" && <EmployeesPanel
          employees={sliceRows(employees)} startIndex={(safePage - 1) * pageSize} pagination={pagination} total={employees.length} fields={data.fields} departments={data.departments} divisions={data.divisions} positions={data.positions}
          query={query} setQuery={setQuery} field={field} setField={value => { setField(value); setDepartment(""); setDivision(""); }}
          department={department} setDepartment={value => { setDepartment(value); setDivision(""); }} division={division} setDivision={setDivision} position={position} setPosition={setPosition}
          openEmployee={openEmployee}
        />}
        {section === "designs" && <PlanPage key={`designs-${teamMode}`} teamMode={teamMode} data={data} currentUserCode={empCode} reload={reload}/>}
        {section === "schedules" && <SchedulePage key={`schedules-${teamMode}`} teamMode={teamMode} data={data} currentUserCode={empCode} reload={reload}/>}
        {section === "shifts" &&
          <SchedulingPage currentUserCode={empCode} section="shifts" teamMode={teamMode}
            data={data} sliceRows={sliceRows} pagination={pagination} onGoShifts={onGoShifts} scheduleForm={scheduleForm} setScheduleForm={setScheduleForm}
            days={days} setDays={setDays} busy={busy} saveSchedule={saveSchedule}
            changeReason={changeReason} setChangeReason={setChangeReason} setBusy={setBusy} setError={setError} error={error}
            reload={reload} assignment={assignment} setAssignment={setAssignment} saveAssignment={saveAssignment}
          />}
        {section === "locations" && (locationEditor
          ? <SingleWorkPlaceLocation
              key={locationEditor === "new" ? "new" : locationEditor.id}
              location={locationEditor === "new" ? undefined : locationEditor}
              onBack={() => setLocationEditor(null)}
              onSaved={async () => { await reload(); setLocationEditor(null); setStatus("บันทึกสถานที่แล้ว"); }}
            />
          : <WorkPlaceLocation locations={data.locations} loading={workspaceLoading} onCreate={() => { setStatus(""); setLocationEditor("new"); }} onEdit={location => { setStatus(""); setLocationEditor(location); }} />)}
        {section === "policies" && <Policies />}
        {section === "authorities" && <Authorities />}
        {section === "actions" && <Actions />}
        {section === "policy_assignments" && <PolicyAssignments />}
        {section === "action_logs" && <ActionLogs onOpenAdminLogs={onGoActionLogs} />}
      </section>}
      {!locationEditor && <div className={`${styles.backFooter} ${
        schedulingGroup ? styles.scheduleBackFooter : ""
      }`}>
        <BackButton onClick={onBack} />
      </div>}
    </div>
    {editing && <div className={styles.backdrop} onMouseDown={() => setEditing(null)}><section className={styles.modal} role="dialog" aria-modal="true" aria-label={employeeViewOnly ? "ดูพนักงาน" : "แก้ไขพนักงาน"} onMouseDown={e => e.stopPropagation()}><div className={styles.modalHead}><h2>{employeeViewOnly ? "ข้อมูลพนักงาน" : "แก้ไขพนักงาน"} {editing.employee_code}</h2><button type="button" aria-label="ปิดหน้าต่าง" onClick={() => setEditing(null)}>×</button></div><fieldset className={styles.filters} disabled={employeeViewOnly}>
      <label><span>ชื่อ</span><input value={editing.first_name} onChange={e => setEditing(x => x && {...x,first_name:e.target.value})}/></label>
      <label><span>นามสกุล</span><input value={editing.last_name} onChange={e => setEditing(x => x && {...x,last_name:e.target.value})}/></label>
      <label><span>ภาค</span><select value={editing.department_id ?? ""} onChange={e => { const id=Number(e.target.value); setEditing(x => x && {...x,department_id:id,division_id:data?.divisions.find(d=>d.department_id===id)?.id ?? x.division_id}); }} ><option value="">เลือกภาค</option>{data?.departments.filter(d => d.field_id === editing.field_id).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label><span>เขต / ฝ่าย</span><select value={editing.division_id ?? ""} onChange={e => setEditing(x => x && {...x,division_id:Number(e.target.value)})}><option value="">เลือกเขต / ฝ่าย</option>{data?.divisions.filter(d=>d.department_id===editing.department_id).map(d => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
      <label><span>อีเมล</span><input type="email" value={editing.email ?? ""} onChange={e => setEditing(x => x && {...x,email:e.target.value})}/></label>
      <label><span>โทรศัพท์</span><input value={editing.phone_number ?? ""} onChange={e => setEditing(x => x && {...x,phone_number:e.target.value})}/></label>
    </fieldset>{employeeDetail && <div className={styles.hint} role="group" aria-label="ข้อมูลเพิ่มเติม">
      <p>บทบาท: {employeeDetail.role_name || "—"} · สายงาน: {data?.fields.find(item => item.id === employeeDetail.field_id)?.name || "—"} · ตำแหน่ง: {data?.positions.find(item => item.id === employeeDetail.position_id)?.name || "—"}</p>
      <p>วันเริ่มงาน: {employeeDetail.start_date || "—"} · วันสิ้นสุดงาน: {employeeDetail.leave_date || "—"}</p>
    </div>}<p className={styles.hint}>สถานะ: {editing.is_active ? "ใช้งาน" : "ไม่ใช้งาน"} · ไม่สามารถแก้ไขบทบาท รหัสผ่าน หรือสิทธิ์จากหน้านี้ได้ การบันทึกต้องมี employee.update ที่เปิดใช้งานและได้รับอนุญาตตามนโยบาย</p>{!employeeViewOnly && <button disabled={busy || !editing.first_name.trim() || !editing.last_name.trim() || !editing.department_id || !editing.division_id} className={styles.primary} onClick={() => void saveEmployee()}>บันทึกข้อมูล</button>}{!employeeViewOnly && editing.is_active && <div>
      <button type="button" disabled={busy} className={styles.link} onClick={() => { setShowDeactivation(v => !v); setError(""); }}>ปิดใช้งานพนักงาน</button>
      {showDeactivation && <div className={styles.filters}>
        <label><span>เหตุผลที่ปิดใช้งาน (อย่างน้อย 8 ตัวอักษร)</span><textarea rows={3} maxLength={500} value={deactivationReason} onChange={e=>setDeactivationReason(e.target.value)} placeholder="เช่น พนักงานสิ้นสุดการทำงาน" /><small>{deactivationReason.trim().length < 8 ? `กรุณาเพิ่มอีก ${8 - deactivationReason.trim().length} ตัวอักษร` : "พร้อมยืนยัน"}</small></label>
        <button type="button" disabled={busy || deactivationReason.trim().length < 8} className={styles.primary} onClick={() => void deactivateEmployee()}>ยืนยันปิดใช้งาน {editing.employee_code}</button>
      </div>}
    </div>}{error && <p className={styles.error} role="alert">{error}</p>}</section></div>}
  </main>;
}
