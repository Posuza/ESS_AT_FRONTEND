import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";

import {
  Children as EditorChildren,
  Fragment as EditorFragment,
  cloneElement as editorCloneElement,
  isValidElement as editorIsValidElement,
  type ReactElement as EditorReactElement,
} from "react";

import { Save as EditorSaveIcon } from "lucide-react";

import { IoChevronBackOutline as InlineBackIcon } from "react-icons/io5";
import DatePicker from "@/components/DatePicker/DatePicker";
import { Search } from "lucide-react";
import { useEffect, useState, type Dispatch, type SetStateAction, type ReactNode } from "react";
import api from "@/lib/api";
import { shiftService } from "@/services/shift.service";
import ShiftFormModal, { type ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import styles from "@/components/Management/Workspace.module.css";
import modalStyles from "./SchedulesController.module.css";
import TablePagination from "@/components/TablePagination";
import RowActionsMenu from "@/components/Management/RowActionsMenu";

type IdName = { id: number; name: string };
type Shift = IdName & { start: string; end: string; is_active: boolean; code: string; crosses_midnight?: boolean; break_minutes?: number; break_start_time?: string | null; break_end_time?: string | null; work_minutes?: number; grace_in_minutes?: number; grace_out_minutes?: number; checkin_open_before_minutes?: number; checkin_open_after_minutes?: number; checkout_open_before_minutes?: number; checkout_open_after_minutes?: number; overtime_mode?: string; overtime_start_time?: string | null; overtime_end_time?: string | null; effective_from?: string; effective_to?: string | null; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type ScheduleItem = { is_current?: boolean; lifecycle_status?: string; id?: number; sequence_no: number; match_type: "DATE" | "WEEKDAY" | "CYCLE_DAY"; specific_date: string | null; cycle_week: number | null; weekday: number | null; type: string; shift_id: number | null; work_mode: string | null; reason?: string | null; created_at?: string; updated_at?: string };
type Schedule = IdName & { code: string; period_type: "DAY" | "WEEK" | "MONTH" | "YEAR"; period_count: number; design_type: "FIXED" | "CUSTOM"; period_start: string | null; period_end: string | null; repeat_enabled: boolean; repeat_type: string | null; repeat_interval: number; lifecycle_status: string; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string; items: ScheduleItem[] };
type Assignment = { id: number; scope: string; target_id: string; schedule_id: number; from: string; to: string | null; is_active: boolean; checkin_location_type?: string; checkin_location_id?: number | null; checkout_location_type?: string; checkout_location_id?: number | null; reason?: string | null; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type ScheduleOverride = { id: number; schedule_assign_id: number; work_date: string; scope: string; target_id: string; day_type: "WORK" | "OFF" | "HOLIDAY"; shift_id: number | null; work_mode: string | null; planned_start_time: string | null; planned_end_time: string | null; priority: number; reason: string; approval_status: string; is_active: boolean; requested_by: string; requested_at: string | null; approved_by: string | null; approved_at: string | null };
type HRLocation = { id: number; contract_code: string; name: string; latitude: number; longitude: number; radius_meter: number; grace_meter: number; location_detail: string | null; is_active: boolean; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };
type Employee = { employee_code: string; first_name: string; last_name: string };
type Dataset = { locations: HRLocation[]; employees: Employee[]; departments: IdName[]; divisions: IdName[]; shifts: Shift[]; schedules: Schedule[]; assignments: Assignment[]; overrides: ScheduleOverride[] };
type Day = { weekday: number; day_type: string; shift_id: string; work_mode: string };
type ScheduleForm = { schedule_code: string; schedule_name: string; period_type: string; period_count: string; design_type: string; period_start: string; period_end: string; repeat_enabled: boolean; repeat_interval: string };
type AssignmentForm = { target_scope: string; target_id: string; schedule_id: string; effective_from: string; effective_to: string; checkin_location_type: string; checkout_location_type: string; checkin_location_id: string; checkout_location_id: string; reason: string };
export type ItemForm = { schedule_id: string; match_type: ScheduleItem["match_type"]; specific_date: string; cycle_week: string; weekday: string; day_type: string; shift_id: string; work_mode: string; reason: string };
const emptyItemForm = (): ItemForm => ({ schedule_id: "", match_type: "DATE", specific_date: today(), cycle_week: "1", weekday: "1", day_type: "WORK", shift_id: "", work_mode: "ONSITE", reason: "" });
type OverrideForm = { schedule_assign_id: string; work_date: string; day_type: string; shift_id: string; work_mode: string; planned_start_time: string; planned_end_time: string; priority: string; reason: string; approval_status: string };
const emptyOverrideForm = (): OverrideForm => ({ schedule_assign_id: "", work_date: today(), day_type: "OFF", shift_id: "", work_mode: "ONSITE", planned_start_time: "", planned_end_time: "", priority: "0", reason: "", approval_status: "PENDING_APPROVAL" });
export type ScheduleSection = "shifts" | "schedules" | "schedule_items" | "assignments" | "overrides";
export type SchedulesProps = {
  teamMode?: boolean;
  pagination: ReactNode;
  sliceRows: <T,>(rows: T[]) => T[];
  section: ScheduleSection;
  data: Dataset;
  onGoShifts: () => void; // Retained for compatibility; shift editing is now inline.
  currentUserCode: string;
  scheduleForm: ScheduleForm;
  setScheduleForm: Dispatch<SetStateAction<ScheduleForm>>;
  days: Day[];
  setDays: Dispatch<SetStateAction<Day[]>>;
  busy: boolean;
  saveSchedule: () => Promise<void>;
  changeReason: string;
  setChangeReason: Dispatch<SetStateAction<string>>;
  setBusy: Dispatch<SetStateAction<boolean>>;
  setError: Dispatch<SetStateAction<string>>;
  error: string;
  reload: () => Promise<void>;
  assignment: AssignmentForm;
  setAssignment: Dispatch<SetStateAction<AssignmentForm>>;
  saveAssignment: () => Promise<void>;
};
const weekdays = ["จันทร์", "อังคาร", "พุธ", "พฤหัส", "ศุกร์", "เสาร์", "อาทิตย์"];
const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };
export function useSchedulesController(props: SchedulesProps) {
  const { askConfirm } = useAppDialogs(props.section);
  const { section, data, currentUserCode, scheduleForm, setScheduleForm, days, setDays, busy, saveSchedule,
    changeReason, setChangeReason, setBusy, setError, error, reload, assignment, setAssignment, saveAssignment, teamMode = false } = props;
  const scheduleApi = teamMode ? "/team-schedules" : "/attendance-schedules";
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [createdFrom, setCreatedFrom] = useState("");
  const [createdTo, setCreatedTo] = useState("");

  const [fromFilter, setFromFilter] = useState("");
  const [toFilter, setToFilter] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [view, setView] = useState<{ title: string; rows: [string, string][] } | null>(null);
  const [selectedScheduleId, setSelectedScheduleId] = useState<number | null>(null);
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<number | null>(null);
  const [editingItemId, setEditingItemId] = useState<number | null>(null);
  const [itemForm, setItemForm] = useState<ItemForm>(emptyItemForm);
  const selectedItemSchedule = data.schedules.find(s => String(s.id) === itemForm.schedule_id);
  const [overrideForm, setOverrideForm] = useState<OverrideForm>(emptyOverrideForm);
  const [editingOverrideId, setEditingOverrideId] = useState<number | null>(null);
  useEffect(() => { setSearch(""); setStatusFilter("all"); setCreatedFrom(""); setCreatedTo(""); setFromFilter(""); setToFilter(""); setPage(1); setView(null); setSelectedScheduleId(null); setSelectedAssignmentId(null); }, [section]);
  const matches = (active: boolean, text: string) =>
    (statusFilter === "all" || active === (statusFilter === "active")) &&
    text.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase());
  const basefilteredShifts = data.shifts.filter(s => matches(s.is_active, `${s.id} ${s.code} ${s.name} ${s.start} ${s.end}`));
  const basefilteredSchedules = data.schedules.filter(s => matches(s.is_active, `${s.code} ${s.name} ${s.items.map(d => data.shifts.find(x => x.id === d.shift_id)?.name ?? "").join(" ")}`));
  // Derived from the same permission-checked /hr/workspace schedules; do not fetch raw DB data.
  const allScheduleItems = data.schedules.flatMap(schedule => schedule.items.map(item => ({
    ...item, schedule_id: schedule.id, schedule_code: schedule.code,
    schedule_name: schedule.name, schedule_active: schedule.is_active,
  })));
  const basefilteredItems = allScheduleItems.filter(item => matches(item.schedule_active,
    `${item.id ?? ""} ${item.schedule_code} ${item.schedule_name} ${item.specific_date ?? ""} ${item.weekday ? weekdays[item.weekday-1] : ""} ${item.type} ${item.work_mode ?? ""} ${item.reason ?? ""} ${data.shifts.find(shift=>shift.id===item.shift_id)?.name ?? ""}`));
  const basefilteredAssignments = data.assignments.filter(a => matches(a.is_active, `${a.id} ${a.scope} ${a.target_id} ${data.schedules.find(s => s.id === a.schedule_id)?.name ?? ""}`) &&
    (!fromFilter || !a.to || a.to >= fromFilter) && (!toFilter || a.from <= toFilter));
  const basefilteredOverrides = data.overrides.filter(o =>
    (statusFilter === "all" || o.approval_status === statusFilter) &&
    `${o.id} ${o.work_date} ${o.scope} ${o.target_id} ${o.reason} ${o.approval_status} ${data.assignments.find(a => a.id === o.schedule_assign_id)?.schedule_id ?? ""}`
      .toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()));

  const matchesCreatedDate = (
    value?: string | null
  ): boolean => {
    if (!createdFrom && !createdTo) return true;
    if (!value) return false;

    const date = value.slice(0, 10);

    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return false;
    }

    return (
      (!createdFrom || date >= createdFrom) &&
      (!createdTo || date <= createdTo)
    );
  };

  const filteredShifts = basefilteredShifts.filter(
    row => matchesCreatedDate(row.created_at)
  );

  const filteredSchedules = basefilteredSchedules;

  const filteredItems = basefilteredItems.filter(
    row => matchesCreatedDate(row.created_at)
  );

  const filteredAssignments = basefilteredAssignments;

  const filteredOverrides = basefilteredOverrides.filter(
    row => matchesCreatedDate(row.requested_at)
  );

  const editingOverride = data.overrides.find(o => o.id === editingOverrideId);
  const overrideDetailsChanged = !!editingOverride && (
    Number(overrideForm.schedule_assign_id) !== editingOverride.schedule_assign_id ||
    overrideForm.work_date !== editingOverride.work_date ||
    overrideForm.day_type !== editingOverride.day_type ||
    (overrideForm.day_type === "WORK" ? Number(overrideForm.shift_id) : null) !== editingOverride.shift_id ||
    (overrideForm.day_type === "WORK" ? overrideForm.work_mode : null) !== editingOverride.work_mode ||
    (overrideForm.day_type === "WORK" ? overrideForm.planned_start_time || null : null) !== editingOverride.planned_start_time ||
    (overrideForm.day_type === "WORK" ? overrideForm.planned_end_time || null : null) !== editingOverride.planned_end_time ||
    Number(overrideForm.priority) !== editingOverride.priority ||
    overrideForm.reason.trim() !== editingOverride.reason
  );
  const filteredRows = section === "shifts" ? filteredShifts : section === "schedules" ? filteredSchedules : section === "schedule_items" ? filteredItems : section === "assignments" ? filteredAssignments : filteredOverrides;
  const pageCount = Math.max(1, Math.ceil(filteredRows.length / pageSize));
  const safePage = Math.min(page, pageCount);
  const sliceFiltered = <T,>(rows: T[]) => rows.slice((safePage - 1) * pageSize, safePage * pageSize);
  const controls = (action: ReactNode) => <div className={`${modalStyles.tableFilters} ${modalStyles.withDates} ${modalStyles.createdDateFilters}`}>
    <label><span>สถานะ</span><select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}><option value="all">ทุกสถานะ</option>{section === "overrides" ? <><option value="DRAFT">ฉบับร่าง</option><option value="PENDING_APPROVAL">รออนุมัติ</option><option value="APPROVED">อนุมัติแล้ว</option><option value="REJECTED">ไม่อนุมัติ</option><option value="CANCELLED">ยกเลิก</option></> : <><option value="active">ใช้งาน</option><option value="inactive">ปิดใช้งาน</option></>}</select></label>
    {section === "assignments" && <>
      <div className={modalStyles.createdDateField}><DatePicker label="วันที่มีผล (จาก)" value={fromFilter} placeholder="เลือกวันที่" allowClear maxDate={toFilter || undefined} onChange={value => {setFromFilter(value);setPage(1);}}/></div>
      <div className={modalStyles.createdDateField}><DatePicker label="วันที่มีผล (ถึง)" value={toFilter} placeholder="เลือกวันที่" allowClear align="end" onChange={value => {setToFilter(value);if(value && fromFilter>value)setFromFilter("");setPage(1);}}/></div>
    </>}
    {section !== "schedules" && section !== "assignments" && <>
    <div className={modalStyles.createdDateField}>
      <DatePicker
        label="สร้างจากวันที่"
        value={createdFrom}
        placeholder="เลือกวันที่"
        allowClear
        maxDate={createdTo || today()}
        onChange={value => {
          setCreatedFrom(value);
          setPage(1);
        }}
      />
    </div>

    <div className={modalStyles.createdDateField}>
      <DatePicker
        label="สร้างถึงวันที่"
        value={createdTo}
        placeholder="เลือกวันที่"
        allowClear
        maxDate={today()}
        align="end"
        onChange={value => {
          setCreatedTo(value);

          if (value && createdFrom > value) {
            setCreatedFrom("");
          }

          setPage(1);
        }}
      />
    </div>
    </>}

    <div className={modalStyles.searchGroup}>
      <label className={modalStyles.searchField}><span>ค้นหา</span><span className={modalStyles.searchBox}><input type="search" value={search} placeholder={section === "assignments" ? "รหัส พนักงาน หรือตาราง" : section === "overrides" ? "วันที่ พนักงาน หรือเหตุผล" : "รหัสหรือชื่อ"} onChange={e => { setSearch(e.target.value); setPage(1); }} /><span className={modalStyles.searchIcon} aria-hidden="true"><Search size={19} /></span></span></label>
      <div className={modalStyles.createAction}>{action}</div>
    </div>
  </div>;
  const shortDay = ["จ.", "อ.", "พ.", "พฤ.", "ศ.", "ส.", "อา."];
  const weekSummary = (s: Schedule) => s.items.filter(d=>d.type === "WORK")
    .map(d => `${d.specific_date ?? (d.cycle_week ? `${s.period_type === "MONTH" ? "ครั้งที่" : "W"}${d.cycle_week} ` : "") + (d.weekday ? shortDay[d.weekday - 1] : "")}: ${data.shifts.find(x=>x.id === d.shift_id)?.name ?? "ไม่ระบุกะ"}`)
    .join(" · ") || "ไม่มีวันทำงาน";
  const targetSummary = (a: Assignment) => {
    if (a.scope === "EMPLOYEE") {
      const e = data.employees.find(e=>e.employee_code === a.target_id);
      return `${e ? `${e.first_name} ${e.last_name} · ` : ""}${a.target_id}`;
    }
    const group = (a.scope === "DEPARTMENT" ? data.departments : a.scope === "DIVISION" ? data.divisions : []).find(x=>String(x.id)===String(a.target_id));
    return `${a.scope === "DEPARTMENT" ? "แผนก" : a.scope === "DIVISION" ? "ฝ่าย" : a.scope} · ${group?.name ?? a.target_id}`;
  };
  const shiftMode = (shift: Shift) => (shift.crosses_midnight ?? (shift.end < shift.start)) ? "ข้ามวัน" : "วันเดียว";
  const locName = (id?: number | null, kind?: string) => kind === "UNREGISTERED" ? "พื้นที่ไม่ลงทะเบียน" : kind === "REGISTERED" ? `${data.locations.find(l => l.id === id)?.name ?? "ไม่พบสถานที่"} (#${id ?? "—"})` : "ไม่ได้กำหนด";
  const approvalLabel = (value: string) => ({ PENDING_APPROVAL: "รออนุมัติ", APPROVED: "อนุมัติแล้ว", REJECTED: "ไม่อนุมัติ", CANCELLED: "ยกเลิก", DRAFT: "ฉบับร่าง" } as Record<string, string>)[value] ?? value;
  const when = (value?: string | null) => value ? value.replace("T", " ").slice(0, 19) : "—";
  const auditMetaCell = (person?: string | null, date?: string | null) => <span className={modalStyles.auditMetaCell}><strong>{person?.trim() || "—"}</strong><small>{when(date)}</small></span>;
  const auditMetaDetail = (kind: string, person?: string | null, date?: string | null) => info(kind, `${person?.trim() || "—"} · ${when(date)}`);

  const dayLabel = (d: ScheduleItem) => {
    if (d.type === "OFF") return `หยุดประจำสัปดาห์${d.reason ? ` · ${d.reason}` : ""}`;
    if (d.type === "HOLIDAY") return `วันหยุด${d.reason ? ` · ${d.reason}` : ""}`;
    const shift = data.shifts.find(x => x.id === d.shift_id);
    return `ทำงาน · ${shift?.name ?? "ไม่พบกะ"} (#${d.shift_id ?? "—"}) · ${shift ? `${shift.start}–${shift.end}` : "—"} · ${d.work_mode === "WFH" ? "ทำงานจากบ้าน" : d.work_mode === "ONSITE" ? "ที่ทำงาน" : d.work_mode ?? "—"}${d.reason ? ` · ${d.reason}` : ""}`;
  };
  const pages = <TablePagination total={filteredRows.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={n => {setPageSize(n); setPage(1);}} />;
  const show = (title: string, rows: [string, string][]) => { setDialog(null); setView({title, rows}); };
  const info = (label: string, value: unknown): [string, string] => [label, value === null || value === undefined || value === "" ? "—" : String(value)];
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftEditingId, setShiftEditingId] = useState<number | null>(null);
  const [shiftInitialValues, setShiftInitialValues] = useState<Partial<ShiftFormValues> | undefined>();
  const [shiftBusy, setShiftBusy] = useState(false);
  const [shiftInlineEdit, setShiftInlineEdit] = useState(false);
  const openShiftCreate = () => {
    if (shiftBusy) return;
    setShiftEditingId(null);
    setShiftInitialValues(undefined);
    setShiftModalOpen(true);
  };
  const openShiftEdit = async (id: number, inline = false) => {
    if (shiftBusy) return;
    setShiftBusy(true);
    setError("");
    try {
      const item = await shiftService.getShiftById(id);
      setShiftEditingId(id);
      setShiftInitialValues(item as Partial<ShiftFormValues>);
      setShiftInlineEdit(inline);
      setShiftModalOpen(!inline);
      if (inline) setView({ title: `กะงาน #${id}`, rows: [] });
    } catch (error) {
      setError(error instanceof Error ? error.message : "ไม่สามารถโหลดรายละเอียดกะงานได้");
    } finally {
      setShiftBusy(false);
    }
  };
  const submitShift = async (values: ShiftFormValues) => {
    if (shiftBusy) return;
    if (!currentUserCode.trim()) {
      setError("ไม่พบรหัสพนักงานผู้ดำเนินการ กรุณาเข้าสู่ระบบใหม่");
      return;
    }
    setShiftBusy(true);
    setError("");
    try {
      const payload = {
        ...values,
        effective_to: values.effective_to || null,
        ...(shiftEditingId === null
          ? { created_by: currentUserCode.trim() }
          : { updated_by: currentUserCode.trim() }),
      };
      if (shiftEditingId === null) {
        if (teamMode) await api.post(`${scheduleApi}/shifts`, payload);
        else await shiftService.createShift(payload);
      } else {
        if (teamMode) await api.patch(`${scheduleApi}/shifts/${shiftEditingId}`, payload);
        else await shiftService.updateShift(shiftEditingId, payload);
      }
      await reload();
      setShiftModalOpen(false);
      if (shiftInlineEdit) setView(null);
      setShiftInlineEdit(false);
      setShiftEditingId(null);
      setShiftInitialValues(undefined);
    } catch (error) {
      setError(error instanceof Error ? error.message : "บันทึกกะงานไม่สำเร็จ");
    } finally {
      setShiftBusy(false);
    }
  };
  const [dialog, setDialog] = useState<null | "schedule" | "scheduleStatus" | "scheduleItem" | "assignment" | "assignmentEnd" | "override" | "location">(null);
  useEffect(() => { setChangeReason(""); }, [selectedScheduleId, selectedAssignmentId, setChangeReason]);
  const openItem = (item?: ScheduleItem & { schedule_id: number }) => {
    setEditingItemId(item?.id ?? null);
    setItemForm(item ? { schedule_id: String(item.schedule_id), match_type: item.match_type, specific_date: item.specific_date ?? today(), cycle_week: String(item.cycle_week ?? 1), weekday: String(item.weekday ?? 1), day_type: item.type, shift_id: String(item.shift_id ?? ""), work_mode: item.work_mode ?? "ONSITE", reason: item.reason ?? "" } : emptyItemForm());
    setError(""); setDialog("scheduleItem");
  };
  const saveItem = async () => {
    if (busy) return;
    setBusy(true); setError("");
    const payload = { match_type: itemForm.match_type, specific_date: itemForm.match_type === "DATE" ? itemForm.specific_date : null,
      cycle_week: itemForm.match_type === "CYCLE_DAY" ? Number(itemForm.cycle_week) : null,
      weekday: itemForm.match_type === "DATE" ? null : Number(itemForm.weekday), day_type: itemForm.day_type,
      shift_id: itemForm.day_type === "WORK" ? Number(itemForm.shift_id) : null,
      work_mode: itemForm.day_type === "WORK" ? itemForm.work_mode : null, reason: itemForm.reason.trim() || null };
    try {
      if (editingItemId !== null) await api.patch(`${scheduleApi}/items/${editingItemId}`, payload);
      else await api.post(`${scheduleApi}/${itemForm.schedule_id}/items`, payload);
      await reload(); setDialog(null);
    } catch (error) { setError(error instanceof Error ? error.message : "บันทึกรายการไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const retireItem = async (item: ScheduleItem) => {
    if (item.id == null || busy) return;
    if (!await askConfirm("นำรายการนี้ออกจากตารางงาน? การลงเวลาที่บันทึกแล้วจะไม่ถูกลบ", { title: "นำรายการออกจากตารางงาน", tone: "danger", confirmLabel: "นำรายการออก" })) return;
    setBusy(true); setError("");
    try { await api.delete(`${scheduleApi}/items/${item.id}`); await reload(); }
    catch (error) { setError(error instanceof Error ? error.message : "นำรายการออกไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const openOverride = (item?: ScheduleOverride) => {
    setEditingOverrideId(item?.id ?? null);
    setOverrideForm(item ? {
      schedule_assign_id: String(item.schedule_assign_id), work_date: item.work_date,
      day_type: item.day_type, shift_id: String(item.shift_id ?? ""), work_mode: item.work_mode ?? "ONSITE",
      planned_start_time: item.planned_start_time ?? "", planned_end_time: item.planned_end_time ?? "",
      priority: String(item.priority), reason: item.reason, approval_status: item.approval_status,
    } : emptyOverrideForm());
    setError(""); setDialog("override");
  };
  const changeOverrideDetails = (changes: Partial<OverrideForm>) => setOverrideForm(form => ({
    ...form, ...changes,
    approval_status: editingOverrideId !== null && form.approval_status !== "PENDING_APPROVAL" ? "PENDING_APPROVAL" : form.approval_status,
  }));
  const saveOverride = async () => {
    if (busy || !overrideForm.schedule_assign_id || overrideForm.reason.trim().length < 8) return;
    setBusy(true); setError("");
    try {
      const payload = {
        schedule_assign_id: Number(overrideForm.schedule_assign_id), work_date: overrideForm.work_date,
        day_type: overrideForm.day_type,
        shift_id: overrideForm.day_type === "WORK" ? Number(overrideForm.shift_id) : null,
        work_mode: overrideForm.day_type === "WORK" ? overrideForm.work_mode : null,
        planned_start_time: overrideForm.day_type === "WORK" ? overrideForm.planned_start_time || null : null,
        planned_end_time: overrideForm.day_type === "WORK" ? overrideForm.planned_end_time || null : null,
        priority: Number(overrideForm.priority),
        reason: overrideForm.reason.trim(),
      };
      if (editingOverrideId === null) await api.post(`${scheduleApi}/overrides`, payload);
      else await api.patch(`${scheduleApi}/overrides/${editingOverrideId}`, {...payload, approval_status: teamMode ? "PENDING_APPROVAL" : overrideForm.approval_status});
      await reload();
      setDialog(null);
      setEditingOverrideId(null);
      setOverrideForm(emptyOverrideForm());
    } catch (error) { setError(error instanceof Error ? error.message : "บันทึกข้อยกเว้นไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  const deleteOverride = async (item: ScheduleOverride) => {
    if (busy) return;
    if (!await askConfirm(`ลบข้อยกเว้นวันที่ ${item.work_date} สำหรับ ${item.target_id}? ${item.approval_status === "APPROVED" ? "แผนทำงานของวันนั้นจะกลับไปใช้ตารางเดิม " : ""}รายการจะถูกเก็บไว้ในประวัติระบบ`, { title: "ลบข้อยกเว้นตารางงาน", tone: "danger", confirmLabel: "ลบข้อยกเว้น" })) return;
    setBusy(true); setError("");
    try {
      await api.delete(`${scheduleApi}/overrides/${item.id}`);
      await reload();
    } catch (error) { setError(error instanceof Error ? error.message : "ลบข้อยกเว้นไม่สำเร็จ"); }
    finally { setBusy(false); }
  };
  useEffect(() => { setDialog(null); }, [section]);
  useEffect(() => {
    if (!dialog) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !busy) { setDialog(null); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [dialog, busy]);
  const closeDialog = () => { if (!busy) { setDialog(null); setView(null); } };
  /* ESS_INLINE_EDITOR_ROUTING */

  const modal = (title: string, content: ReactNode) => {
    const inline =
      dialog === "schedule" ||
      dialog === "scheduleItem" ||
      dialog === "assignment" ||
      dialog === "override";

    if (inline) {
      return (
        <article
          className={modalStyles.inlineSchedulePage}
          data-schedule-detail="true"
        >
          <header className={modalStyles.inlineScheduleHeader}>
            <button
              type="button"
              className={modalStyles.inlineScheduleBack}
              onClick={closeDialog}
              disabled={busy}
              aria-label="ย้อนกลับ"
            >
              <InlineBackIcon size={24} />
            </button>

            <div>
              <h2>{title}</h2>
              <p>จัดการข้อมูล</p>
            </div>
          </header>

          <section className={modalStyles.inlineScheduleBody}>
            {error && (
              <p role="alert" className={modalStyles.inlineScheduleError}>
                {error}
              </p>
            )}
            <ScheduleEditorForm
              content={content}
              title={title}
              theme={modalStyles}
              primaryClass={styles.primary}
              onCancel={closeDialog}
              busy={busy}
            />
          </section>
        </article>
      );
    }

    return (
    <div className={modalStyles.backdrop} onMouseDown={closeDialog}>
      <section className={`${modalStyles.dialog} ${dialog === "scheduleStatus" || dialog === "assignmentEnd" ? modalStyles.statusDialog : modalStyles.editDialog}`} role="dialog" aria-modal="true" aria-label={title} onMouseDown={event => event.stopPropagation()}>
        <header className={modalStyles.header}>
          <div className={modalStyles.dialogHeading}><span className={modalStyles.dialogKind}>{dialog === "scheduleStatus" || dialog === "assignmentEnd" ? "เปลี่ยนสถานะ · ต้องระบุเหตุผล" : "ข้อมูล"}</span><h2>{title}</h2></div>
          <button type="button" onClick={closeDialog} disabled={busy} aria-label="ปิดหน้าต่าง">×</button>
        </header>
        <div className={modalStyles.body}>{error && <p className={styles.error} role="alert">{error}</p>}{content}</div>
      </section>
    </div>
  )
  };

  return {
    section, data, currentUserCode, scheduleForm, setScheduleForm, days, setDays, busy, saveSchedule, changeReason, setChangeReason, setBusy, setError, error, reload, assignment, setAssignment, saveAssignment, teamMode, scheduleApi, search, setSearch, statusFilter, setStatusFilter, fromFilter, setFromFilter, toFilter, setToFilter, page, setPage, pageSize, setPageSize, view, setView, selectedScheduleId, setSelectedScheduleId, selectedAssignmentId, setSelectedAssignmentId, editingItemId, setEditingItemId, itemForm, setItemForm, selectedItemSchedule, overrideForm, setOverrideForm, editingOverrideId, setEditingOverrideId, filteredShifts, filteredSchedules, allScheduleItems, filteredItems, filteredAssignments, filteredOverrides, editingOverride, overrideDetailsChanged, filteredRows, pageCount, safePage, sliceFiltered, controls, shortDay, weekSummary, targetSummary, shiftMode, locName, approvalLabel, when, auditMetaCell, auditMetaDetail, dayLabel, pages, show, info, shiftModalOpen, setShiftModalOpen, shiftEditingId, setShiftEditingId, shiftInitialValues, setShiftInitialValues, shiftBusy, setShiftBusy, shiftInlineEdit, setShiftInlineEdit, openShiftCreate, openShiftEdit, submitShift, dialog, setDialog, openItem, saveItem, retireItem, openOverride, changeOverrideDetails, saveOverride, deleteOverride, closeDialog, modal, styles, modalStyles, RowActionsMenu, ShiftFormModal, api, weekdays, today
  };
}

/* ESS_SINGLE_EDITOR_DESIGN_V2 */

function ScheduleEditorForm({
  content,
  title,
  onCancel,
  busy,
  theme,
  primaryClass,
}: {
  content: ReactNode;
  title: string;
  onCancel: () => void;
  busy: boolean;
  theme: Record<string, string>;
  primaryClass: string;
}) {
  let saveButton: EditorReactElement | null = null;

  function renderFields(nodes: ReactNode): ReactNode {
    return EditorChildren.map(nodes, node => {
      if (!editorIsValidElement(node)) return node;

      const element = node as EditorReactElement<{
        children?: ReactNode;
        className?: string;
      }>;

      if (
        element.type === "button" &&
        element.props.className?.split(/\s+/).includes(primaryClass) &&
        saveButton === null
      ) {
        saveButton = element;
        return null;
      }

      if (element.type === EditorFragment) {
        return editorCloneElement(
          element,
          undefined,
          renderFields(element.props.children)
        );
      }

      return node;
    });
  }

  const isCreate = /^(เพิ่ม|สร้าง)/.test(title);
  const fields = renderFields(content);
  const action = saveButton as EditorReactElement<{
    children?: ReactNode;
    className?: string;
  }> | null;


  // ESS_SINGLE_EDITOR_DESIGN_V4

  const groups: Record<string, ReactNode[]> = {};

  function collectFields(nodes: ReactNode) {
    EditorChildren.forEach(nodes, node => {
      if (!editorIsValidElement(node)) {
        if (node !== null && node !== undefined &&
            typeof node !== "boolean") {
          (groups["ข้อมูลทั่วไป"] ??= []).push(node);
        }
        return;
      }

      const el = node as EditorReactElement<{
        children?: ReactNode;
        className?: string;
      }>;

      if (el.type === EditorFragment) {
        collectFields(el.props.children);
        return;
      }

      if (el.type === "div" &&
          el.props.className?.includes("filters")) {
        collectFields(el.props.children);
        return;
      }

      let group = "ข้อมูลทั่วไป";

      if (el.type === "label") {
        const children = EditorChildren.toArray(
          el.props.children
        );

        const label = children.find(child =>
          editorIsValidElement(child) &&
          child.type === "span"
        ) as EditorReactElement<{
          children?: ReactNode
        }> | undefined;

        const text = label
          ? EditorChildren.toArray(label.props.children)
              .filter(child => typeof child === "string")
              .join("")
          : "";

        if (/หมายเหตุ|เหตุผล/.test(text)) {
          group = "หมายเหตุและเหตุผล";
        } else if (/สถานะอนุมัติ|ลำดับความสำคัญ/.test(text)) {
          group = "การอนุมัติและเงื่อนไข";
        } else if (/พื้นที่|สถานที่เข้า|สถานที่ออก/.test(text)) {
          group = "สถานที่ลงเวลา";
        } else if (/กะงาน|รูปแบบทำงาน|เวลาเริ่ม|เวลาสิ้นสุด/.test(text)) {
          group = "กะงานและรูปแบบทำงาน";
        } else if (/ขอบเขต|จำนวนช่วง|วันที่เริ่ม|วันที่สิ้นสุด|ทำซ้ำ|เริ่มมีผล|สิ้นสุด/.test(text)) {
          group = "ช่วงเวลาและการทำซ้ำ";
        }
      } else if (el.props.className?.includes("days")) {
        group = "รูปแบบวันและกะงาน";
      } else if (el.type === "p") {
        group = "ข้อมูลเพิ่มเติม";
      }

      (groups[group] ??= []).push(node);
    });
  }

  collectFields(fields);

  const groupOrder = [
    "ข้อมูลทั่วไป",
    "ช่วงเวลาและการทำซ้ำ",
    "กะงานและรูปแบบทำงาน",
    "รูปแบบวันและกะงาน",
    "สถานที่ลงเวลา",
    "การอนุมัติและเงื่อนไข",
    "หมายเหตุและเหตุผล",
    "ข้อมูลเพิ่มเติม"
  ];

  return (
    <>
      {groupOrder.filter(group => groups[group]?.length).map(group => (
        <section key={group} className={theme.singleFormSection}>
          <h3 className={theme.singleFormHeading}>{group}</h3>
          <div
            className={theme.singleFormFields}
            data-field-group={group}
          >
            {groups[group]}
          </div>
        </section>
      ))}

      {action && (
        <footer className={theme.singleFormActions}>
          {editorCloneElement(
            action,
            {
              className: theme.singleSaveButton,
            },
            <>
              <EditorSaveIcon size={17} aria-hidden="true" />
              {typeof action.props.children === "string" &&
                /กำลัง|อนุมัติ/.test(action.props.children)
                ? action.props.children
                : isCreate ? "เพิ่มรายการ" : "บันทึกการแก้ไข"}
            </>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={theme.singleCancelButton}
          >
            ยกเลิก
          </button>
        </footer>
      )}

      {!action && (
        <footer className={theme.singleFormActions}>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={theme.singleCancelButton}
          >
            ยกเลิก
          </button>
        </footer>
      )}
    </>
  );
}


// ESS_SINGLE_EDITOR_DESIGN_V3
