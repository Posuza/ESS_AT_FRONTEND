import { showGlobalApiNotice } from "@/lib/authSession";
import DismissibleNotice from "@/components/Management/DismissibleNotice";
import { shiftLocationPayload, groupLocationValue, MULTI_GROUP_PREVIEW } from "./ConnectedLocationSelector";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Clock3, RefreshCw, X } from "lucide-react";
import api from "@/lib/api";
import type { Data } from "@/utils/schedules/planning.types";
import { columnsFor, type Period } from "./empShiftCalendarUtils";
import { bangkokToday, iso } from "@/utils/schedules/scheduleCalendar.utils";
import type { ShiftFilters } from "./EmpShiftFilters";
import EmployeeSchedulePage from "@/pages/HR/Management/Schedules/Schedule/EmployeeSchedulePage";
import EmployeeShiftListPage from "@/pages/HR/Management/Schedules/Schedule/EmployeeShiftListPage";
import EmployeeShiftPage from "@/pages/HR/Management/Schedules/Schedule/EmployeeShiftPage";
import { canEditShift, canAddShift, isPastShiftDate, isDayOff, usageState } from "./empShiftFormat";
import c from "./PlanningWorkspace.module.css";
import s from "./EmployeeShiftWorkspace.module.css";
import { customFrom, type Custom } from "./EmployeeShiftEditorFields";

export type Shift = {
  edit_version?: string; emp_shift_code: string; employee_code: string; work_date: string; shift_name: string | null; remark?: string | null; shift_type: string; work_mode: string | null;
  planned_start_at: string | null; planned_end_at: string | null; checkin_used_at: string | null; checkout_used_at: string | null;
  checkin_location_id: number | null; checkout_location_id: number | null; status: string; locked: number;
  grace_in_minutes?: number; grace_out_minutes?: number; break_minutes?: number; work_minutes?: number; break_start_at?: string | null; break_end_at?: string | null; overtime_start_at?: string | null; overtime_end_at?: string | null; overtime_mode?: string | null; checkin_open_at?: string | null; checkin_close_at?: string | null; checkout_open_at?: string | null; checkout_close_at?: string | null;
  checkin_group_code?: string | null; checkout_group_code?: string | null; checkin_location_name?: string | null; checkout_location_name?: string | null; checkin_location_type?: string | null; checkout_location_type?: string | null;
};
export type CalendarResult = { total:number; shifts:number; empty:number; page:number; previous_date:string|null; next_date:string|null; employees:{code:string;name:string;is_active:number}[]; rows:Shift[]; options:Record<string,{id:number;name:string}[]>; effective_filters?:Record<string,number> };
export type Log = { emp_shift_log_code: string; action: string; changed_at: string; changed_by: string | null; change_reason: string | null; before_data: string | null; after_data: string | null };
export type Form = { custom: Custom; applied_template_code?: string; employee_code: string; work_date: string; shift_template_code: string; work_mode: string; checkin_location_id: string; checkout_location_id: string; reason: string; expected_version: string | null };
const blank = (): Form => ({ custom: customFrom(), employee_code: "", work_date: "", shift_template_code: "", work_mode: "ONSITE", checkin_location_id: "", checkout_location_id: "", reason: "", expected_version: null });
const msg = (e: unknown) => e instanceof Error ? e.message : String(e);
const editForm = (r: Shift, code: string): Form => ({ ...blank(), custom: customFrom(r), employee_code: r.employee_code, work_date: r.work_date, work_mode: r.work_mode ?? "ONSITE", checkin_location_id: String(r.checkin_location_type) === MULTI_GROUP_PREVIEW ? MULTI_GROUP_PREVIEW : r.checkin_location_type === "GROUP_ASSIGNMENT" ? groupLocationValue(r.checkin_group_code) : String(r.checkin_location_id ?? ""), checkout_location_id: String(r.checkout_location_type) === MULTI_GROUP_PREVIEW ? MULTI_GROUP_PREVIEW : r.checkout_location_type === "GROUP_ASSIGNMENT" ? groupLocationValue(r.checkout_group_code) : String(r.checkout_location_id ?? ""), expected_version: code });

export default function EmployeeShiftWorkspace(props: { teamMode: boolean; data: Data; readOnly?: boolean }) {
  return <ScopedWorkspace key={props.teamMode ? "team" : "hr"} {...props}/>;
}
function ScopedWorkspace({ teamMode, data, readOnly = false }: { teamMode: boolean; data: Data; readOnly?: boolean }) {
  const base = `/schedule-planning/${teamMode ? "team" : "hr"}/employee-shifts`;
  const [rows, setRows] = useState<Shift[]>([]), [error, setError] = useState(""), [busy, setBusy] = useState(false), [loading, setLoading] = useState(true);
  const [preferOwnDepartment, setPreferOwnDepartment] = useState(teamMode);
  const [filters, setFilters] = useState<ShiftFilters>({ from: "", to: "", status: "all", search: "" });
  const [period,setPeriod] = useState<Period>("week"), [anchor,setAnchor] = useState(()=>iso(bangkokToday()));
  const [employeePage,setEmployeePage] = useState(1), [employeeSize,setEmployeeSize] = useState(10);
  const [selected, setSelected] = useState<Shift | null>(null), [logs, setLogs] = useState<Log[]>([]), [form, setForm] = useState<Form | null>(null);
  const [historyError,setHistoryError] = useState(false), [historyLoading,setHistoryLoading] = useState(false);
  const openRequest = useRef(0);
  const [createChoice, setCreateChoice] = useState(false), [scheduleCreate, setScheduleCreate] = useState(false);
  const choiceDialogRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (!createChoice) return; const close = (event: KeyboardEvent) => { if (event.key === "Escape") setCreateChoice(false); }; window.addEventListener("keydown", close); return () => window.removeEventListener("keydown", close); }, [createChoice]);
  useEffect(() => { if (createChoice) choiceDialogRef.current?.focus(); }, [createChoice]);
  const [result,setResult] = useState<CalendarResult|null>(null);
  const [refresh,setRefresh] = useState(0);
  const [debouncedSearch,setDebouncedSearch] = useState(filters.search);
  useEffect(()=>{const timer=setTimeout(()=>setDebouncedSearch(filters.search),300);return ()=>clearTimeout(timer);},[filters.search]);
  const cols=useMemo(()=>columnsFor(anchor,period),[anchor,period]);
  const start=cols[0].from,end=cols[cols.length-1].to;
  const load = async () => { setRefresh(v=>v+1); };
  useEffect(()=>{let live=true;setLoading(true);setError("");
    api.get<CalendarResult>(`/schedule-planning/${teamMode?"team":"hr"}/employee-shift-calendar`,{start,end,page:employeePage,size:employeeSize,status:filters.status,search:debouncedSearch,prefer_own_department:preferOwnDepartment,...Object.fromEntries(["field_id","department_id","division_id","route_id"].filter(k=>filters[k as keyof ShiftFilters]).map(k=>[k,filters[k as keyof ShiftFilters]]))}).then(r=>{if(live){setResult(r);setRows(r.rows);}}).catch(e=>{if(live){setError(msg(e));setResult(null);setRows([]);}}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};
  },[teamMode,start,end,employeePage,employeeSize,filters.status,filters.field_id,filters.department_id,filters.division_id,filters.route_id,debouncedSearch,refresh,preferOwnDepartment]);
  const employeeNames = useMemo(()=>new Map(data.employees.map(e=>[e.employee_code,`${e.first_name ?? ""} ${e.last_name ?? ""}`.trim() || e.employee_code])),[data.employees]);
  const name = (code: string) => employeeNames.get(code) ?? code;
  const common = rows.filter(r=>filters.status==="all" ? r.status==="ACTIVE" : usageState(r)===filters.status);
  const calendarEmployees = result?.employees ?? [];
  const create = (employee="",day="") => { if (readOnly) return; if (day && isPastShiftDate(day)) day = iso(bangkokToday()); if (employee && !canAddShift(rows,employee,day)) return; setSelected(null); setError(""); setForm({...blank(),employee_code:employee,work_date:day}); };
  const open = async (r: Shift, editing = false) => {
    const request = ++openRequest.current;
    setSelected(r); setForm(null); setLogs([]); setBusy(true); setError(""); setHistoryError(false); setHistoryLoading(false);
    const code = encodeURIComponent(r.emp_shift_code);
    try {
      const fresh = await api.get<Shift>(`${base}/${code}`);
      if (request !== openRequest.current) return;
      setSelected(fresh);
      if (editing && !readOnly && canEditShift(fresh) && fresh.edit_version) setForm(editForm(fresh, fresh.edit_version));
      setHistoryLoading(true);
      void api.get<Log[]>(`${base}/${code}/history`).then(history => {
        if (request === openRequest.current) setLogs(history);
      }).catch(() => {
        if (request === openRequest.current) setHistoryError(true);
      }).finally(() => {
        if (request === openRequest.current) setHistoryLoading(false);
      });
    } catch (e) { if (request === openRequest.current) setError(msg(e)); }
    finally { if (request === openRequest.current) setBusy(false); }
  };
  const version = selected?.edit_version;
  const editable = Boolean(selected && canEditShift(selected) && !readOnly && version);
  const edit = () => { if (selected && editable && version) { setError(""); setForm(editForm(selected, version)); } };
  const back = () => { ++openRequest.current; setSelected(null); setForm(null); setError(""); setHistoryLoading(false); void load(); };
  const save = async (e: FormEvent) => {
    e.preventDefault(); if (!form || !form.work_date || busy || readOnly || (selected && !editable)) return;
    if (isPastShiftDate(form.work_date)) { setError("ไม่สามารถแก้ไขหรือเพิ่มกะงานย้อนหลังได้"); return; }
    const others = rows.filter(r => r.emp_shift_code !== selected?.emp_shift_code && r.status === "ACTIVE" && r.employee_code === form.employee_code && r.work_date === form.work_date);
    if (others.some(r => isDayOff(r.shift_type)) || (isDayOff(form.custom.shift_type) && others.length > 0)) { setError("วันหยุดไม่สามารถกำหนดร่วมกับกะงานอื่นในวันเดียวกันได้"); return; }
    setBusy(true); setError("");
    try { const payload = { ...form, shift_template_code: form.applied_template_code || null, custom: Object.fromEntries(Object.entries(form.custom).map(([k,v])=>[k,k.endsWith("_at")&&!v?null:v])), checkin_location_type: shiftLocationPayload(form.checkin_location_id).type, checkin_location_id: shiftLocationPayload(form.checkin_location_id).id, checkin_group_code: shiftLocationPayload(form.checkin_location_id).group, checkout_location_type: shiftLocationPayload(form.checkout_location_id).type, checkout_location_id: shiftLocationPayload(form.checkout_location_id).id, checkout_group_code: shiftLocationPayload(form.checkout_location_id).group };
      if (selected) await api.patch(`${base}/${encodeURIComponent(selected.emp_shift_code)}`, payload); else await api.post(base, payload);
      setSelected(null); setForm(null); void showGlobalApiNotice("บันทึกสำเร็จ","บันทึกกะงานเรียบร้อยแล้ว","success"); await load();
    } catch (e) { setError(msg(e)); } finally { setBusy(false); }
  };
  const pasteShift = async (source:Shift,employee:string,day:string) => {
    if(readOnly||busy||loading||isPastShiftDate(day)||filters.status!=="all") throw new Error("ไม่สามารถคัดลอกกะงานได้");
    await api.post(`${base}/${encodeURIComponent(source.emp_shift_code)}/copy`,{employee_code:employee,work_date:day});
    await load();
  };
  const cancelFromDay = async (r: Shift, reason: string) => {
    if (readOnly || busy || !(canEditShift(r) || (r.status==="CANCELLED" && !r.locked && !isPastShiftDate(r.work_date))) || !reason.trim()) throw new Error("ไม่สามารถลบกะงานได้");
    const code=encodeURIComponent(r.emp_shift_code);
    const fresh=await api.get<Shift>(`${base}/${code}`);
    if (Object.entries(fresh).some(([key,value])=>Object.prototype.hasOwnProperty.call(r,key)&&value!==(r as unknown as Record<string,unknown>)[key])) throw new Error("กะงานมีการเปลี่ยนแปลง กรุณาปิดและเปิดใหม่");
    const version=fresh.edit_version;
    if (!version || !(canEditShift(fresh) || (fresh.status==="CANCELLED" && !fresh.locked && !isPastShiftDate(fresh.work_date)))) throw new Error("กะงานถูกล็อกหรือมีการเปลี่ยนแปลงแล้ว");
    await api.post(`${base}/${code}/delete`,{reason:reason.trim(),expected_version:version});
    setRows(prev=>prev.filter(item=>item.emp_shift_code!==r.emp_shift_code));
    void showGlobalApiNotice("ลบสำเร็จ","ลบกะงานเรียบร้อยแล้ว","success");
    await load();
  };
  const update = (key: Exclude<keyof Form,"custom">, value: string) => setForm(f => f ? { ...f, [key]: value } : f);
  const applyTemplate = async () => {
    if (!form?.employee_code || !form.work_date || !form.shift_template_code || busy || readOnly) return;
    setBusy(true);setError("");
    try { const values=await api.get<Partial<Shift>>(`/schedule-planning/${teamMode?"team":"hr"}/employee-shift-template-preview`,{employee_code:form.employee_code,work_date:form.work_date,shift_template_code:form.shift_template_code});setForm(f=>f?{...f,custom:customFrom(values),applied_template_code:form.shift_template_code, checkin_location_id: String(values.checkin_location_type)===MULTI_GROUP_PREVIEW ? MULTI_GROUP_PREVIEW : values.checkin_location_type==="GROUP_ASSIGNMENT" ? groupLocationValue(values.checkin_group_code) : String(values.checkin_location_id??""), checkout_location_id: String(values.checkout_location_type)===MULTI_GROUP_PREVIEW ? MULTI_GROUP_PREVIEW : values.checkout_location_type==="GROUP_ASSIGNMENT" ? groupLocationValue(values.checkout_group_code) : String(values.checkout_location_id??"")}:f); }
    catch(e){setError(msg(e));}finally{setBusy(false);}
  };
  return <section className={`${c.root} ${s.root}`} data-planning-list="true">
    {error && <><DismissibleNotice as="div" className={c.error} message={error}>{error}</DismissibleNotice>{!form && <button className={s.secondary} type="button" disabled={busy || loading} onClick={() => selected ? void open(selected) : void load()}><RefreshCw size={14}/> โหลดใหม่</button>}</>}
    {form || selected ? <EmployeeShiftPage form={form} selected={selected} data={data} name={name} logs={logs} historyLoading={historyLoading} historyError={historyError} busy={busy} readOnly={readOnly} editable={editable} onBackForm={() => { setForm(null); setError(""); }} onBackView={back} onEdit={edit} onSave={save} update={update} setCustom={custom => setForm(current => current ? { ...current, custom } : current)} applyTemplate={() => void applyTemplate()}/>
    : scheduleCreate ? <EmployeeSchedulePage teamMode={teamMode} data={data} initialDate={anchor} onBack={() => setScheduleCreate(false)} onSaved={() => { setScheduleCreate(false); void showGlobalApiNotice("บันทึกสำเร็จ","บันทึกตารางกะงานเรียบร้อยแล้ว","success"); void load(); }} onOpenExisting={code => { const item = rows.find(row => row.emp_shift_code === code); void open(item ?? { emp_shift_code: code } as Shift); }}/>
    : <><EmployeeShiftListPage filters={{...filters,field_id:filters.field_id ?? String(result?.effective_filters?.field_id ?? ""),department_id:filters.department_id ?? String(result?.effective_filters?.department_id ?? "")}} onFiltersChange={value => { if (value.field_id !== (filters.field_id ?? String(result?.effective_filters?.field_id ?? "")) || value.department_id !== (filters.department_id ?? String(result?.effective_filters?.department_id ?? ""))) setPreferOwnDepartment(false); setFilters(value); setEmployeePage(1); }} result={result} loading={loading} onCreateChoice={readOnly || !!error ? undefined : () => setCreateChoice(true)} calendar={{
      onPaste: pasteShift, server: result, rows: common, allRows: rows, employees: calendarEmployees,
      anchor, period, onPeriod: value => { setPeriod(value); setEmployeePage(1); }, onAnchor: value => { setAnchor(value); setEmployeePage(1); },
      page: employeePage, size: employeeSize, onPage: setEmployeePage, onSize: value => { setEmployeeSize(value); setEmployeePage(1); },
      onOpen: (shift, editing) => void open(shift, editing), onCancel: cancelFromDay,
      loadDeletions: (employee, day) => api.get<Log[]>(`/schedule-planning/${teamMode ? "team" : "hr"}/employee-shift-deletions`, { employee_code: employee, work_date: day }),
      readOnly: readOnly || !!error || loading || filters.search !== debouncedSearch,
      onCreate: readOnly || !!error || loading || filters.search !== debouncedSearch || filters.status !== "all" ? undefined : create,
      showEmpty: filters.status === "all", emptyEmployeeCodes: calendarEmployees.filter(employee => employee.is_active).map(employee => employee.code),
    }}/>
    {createChoice && createPortal(<div className={s.createChoiceBackdrop} onMouseDown={event => { if (event.target === event.currentTarget) setCreateChoice(false); }}><div ref={choiceDialogRef} tabIndex={-1} className={s.createChoiceDialog} role="dialog" aria-modal="true" aria-labelledby="shift-create-choice-title"><div className={s.createChoiceHead}><h2 id="shift-create-choice-title">เพิ่มกะงาน</h2><button type="button" aria-label="ปิด" onClick={() => setCreateChoice(false)}><X size={20} aria-hidden="true"/></button></div><p>เลือกประเภทที่ต้องการเพิ่ม</p><div className={s.createChoiceActions}><button type="button" onClick={() => { setCreateChoice(false); create("", anchor); }}><Clock3 size={22} aria-hidden="true"/><span><strong>กะงาน</strong><small>พนักงานหนึ่งคนในหนึ่งวัน</small></span></button><button type="button" onClick={() => { setCreateChoice(false); setScheduleCreate(true); }}><CalendarDays size={22} aria-hidden="true"/><span><strong>ตารางกะงาน</strong><small>หลายคน หลายวัน และหลายกะ</small></span></button></div></div></div>, document.body)}</>}
  </section>;
}

// ESS_GROUP_SHIFT_MODE_V1

// ESS_NAMED_GROUP_UI_V1
