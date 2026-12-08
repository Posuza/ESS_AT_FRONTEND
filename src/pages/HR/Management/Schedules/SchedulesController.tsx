import { showGlobalApiNotice } from "@/lib/authSession";
import { useState, type ReactNode } from "react";
import { Search } from "lucide-react";
import DatePicker from "@/components/DatePicker/DatePicker";
import TablePagination from "@/components/TablePagination";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import type { ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import api from "@/lib/api";
import { shiftService } from "@/services/shift.service";
import modalStyles from "./SchedulesController.module.css";
type IdName = {id:string;name:string};
export type ShiftListRecord = IdName & { shift_type?: ShiftFormValues["shift_type"]; start: string; end: string; is_active: boolean; code: string; crosses_midnight?: boolean; break_minutes?: number; break_start_time?: string | null; break_end_time?: string | null; work_minutes?: number; grace_in_minutes?: number; grace_out_minutes?: number; checkin_open_before_minutes?: number; checkin_open_after_minutes?: number; checkout_open_before_minutes?: number; checkout_open_after_minutes?: number; overtime_mode?: string; overtime_start_time?: string | null; overtime_end_time?: string | null; effective_from?: string; effective_to?: string | null; created_by?: string; updated_by?: string | null; created_at?: string; updated_at?: string };

export type SchedulesProps={teamMode?:boolean;section:"shifts";templateMode?:boolean;data:{shifts:ShiftListRecord[]};currentUserCode:string;error:string;setError:(v:string)=>void;reload:()=>Promise<void>};
const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Bangkok'});
export function useSchedulesController({section,data,currentUserCode,error,setError,reload,teamMode=false,templateMode=false}:SchedulesProps){
 const [typeFilter,setTypeFilter]=useState("all");
 const [search,setSearch]=useState("");const [statusFilter,setStatusFilter]=useState("all");
 const [createdFrom,setCreatedFrom]=useState("");const [createdTo,setCreatedTo]=useState("");
 const [page,setPage]=useState(1);const [pageSize,setPageSize]=useState(20);
 const [view,setView]=useState<{title:string;rows:[string,string][]}|null>(null);
 const basefilteredShifts=data.shifts.filter(s=>(!templateMode || typeFilter === "all" || (s.shift_type ?? "WORK") === typeFilter) && (statusFilter==="all"||s.is_active===(statusFilter==="active"))&&`${s.id} ${s.code} ${s.name} ${s.start} ${s.end}`.toLowerCase().includes(search.trim().toLowerCase()));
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


 const safePage=Math.min(page,Math.max(1,Math.ceil(filteredShifts.length/pageSize)));
 const sliceFiltered=<T,>(rows:T[])=>rows.slice((safePage-1)*pageSize,safePage*pageSize);
  const controls = (action: ReactNode) => <div className={`${modalStyles.tableFilters} ${modalStyles.withDates} ${modalStyles.createdDateFilters}`} data-template-filters={templateMode ? "true" : undefined}>
    {templateMode && <label><span>ประเภทกะ</span><select value={typeFilter} onChange={e=>{setTypeFilter(e.target.value);setPage(1);}}><option value="all">ทุกประเภท</option><option value="WORK">วันทำงาน</option><option value="OFF">วันหยุด</option><option value="HOLIDAY">นักขัตฤกษ์</option><option value="OTHER">อื่น ๆ</option></select></label>}
    <label><span>สถานะ</span><select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}><option value="all">ทุกสถานะ</option><option value="active">ใช้งาน</option><option value="inactive">ปิดใช้งาน</option></select></label>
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

    <div className={modalStyles.searchGroup}>
      <label className={modalStyles.searchField}><span>ค้นหา</span><span className={modalStyles.searchBox}><input type="search" value={search} placeholder="รหัสหรือชื่อ" onChange={e => { setSearch(e.target.value); setPage(1); }} /><span className={modalStyles.searchIcon} aria-hidden="true"><Search size={19} /></span></span></label>
      {action && <div className={modalStyles.createAction}>{action}</div>}
    </div>
  </div>;

 const pages=<TablePagination total={filteredShifts.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={n=>{setPageSize(n);setPage(1);}}/>;
  const [shiftModalOpen, setShiftModalOpen] = useState(false);
  const [shiftEditingId, setShiftEditingId] = useState<string | null>(null);
  const [shiftInitialValues, setShiftInitialValues] = useState<Partial<ShiftFormValues> | undefined>();
  const [shiftBusy, setShiftBusy] = useState(false);
  const [shiftInlineEdit, setShiftInlineEdit] = useState(false);
  const openShiftCreate = () => {
    if (shiftBusy) return;
    setShiftEditingId(null);
    setShiftInitialValues(undefined);
    setShiftModalOpen(true);
  };
  const openShiftEdit = async (id: string, inline = false) => {
    if (shiftBusy || !templateMode || (teamMode && !data.shifts.some(row => row.id === id && row.created_by === currentUserCode))) return;
    setShiftBusy(true);
    setError("");
    try {
      const item = await api.get<ShiftFormValues>(`${teamMode ? "/team-schedules/shift-templates" : "/shift-templates"}/${id}`);
      setShiftEditingId(id);
      setShiftInitialValues(item as Partial<ShiftFormValues>);
      setShiftInlineEdit(inline);
      setShiftModalOpen(!inline);
      if (inline) setView({ title: `${templateMode ? "แม่แบบกะ" : "กะงาน"} #${id}`, rows: [] });
    } catch (error) {
      setError(error instanceof Error ? error.message : "ไม่สามารถโหลดรายละเอียดกะงานได้");
    } finally {
      setShiftBusy(false);
    }
  };
  const [createdShift, setCreatedShift] = useState<{shift_code:string;shift_name:string} | null>(null);
  const submitShift = async (values: ShiftFormValues) => {
    if (shiftBusy) return;
    if (templateMode && teamMode && shiftEditingId !== null && !data.shifts.some(row => row.id === shiftEditingId && row.created_by === currentUserCode)) { setError("แก้ไขได้เฉพาะแม่แบบที่สร้างเอง"); return; }
    if (!templateMode && shiftEditingId !== null) { setError("กะงานที่บันทึกแล้วไม่สามารถแก้ไขได้"); return; }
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
      let created: {shift_code:string;shift_name:string} | undefined;
      if (templateMode) {
        const { template_id: sourceTemplateId, ...templatePayload } = payload;
        void sourceTemplateId;
        const path = teamMode ? "/team-schedules/shift-templates" : "/shift-templates";
        if (shiftEditingId === null) created = await api.post<{shift_code:string;shift_name:string}>(teamMode ? path : `${path}/`, templatePayload);
        else await api.patch(`${path}/${shiftEditingId}`, templatePayload);
      } else if (shiftEditingId === null) {
        const { shift_type: ignoredType, ...legacyPayload } = payload; void ignoredType;
        if (teamMode) created = await api.post<{shift_code:string;shift_name:string}>(`/team-schedules/shifts`, legacyPayload);
        else created = await shiftService.createShift(legacyPayload);
      }
      if (created) setCreatedShift(created);
      else if (shiftEditingId !== null) void showGlobalApiNotice("บันทึกสำเร็จ","แก้ไขแม่แบบกะเรียบร้อยแล้ว","success");
      setShiftModalOpen(false);
      if (shiftInlineEdit) setView(null);
      setShiftInlineEdit(false);
      setShiftEditingId(null);
      setShiftInitialValues(undefined);
      await reload();
    } catch (error) {
      setError(error instanceof Error ? error.message : "บันทึกกะงานไม่สำเร็จ");
    } finally {
      setShiftBusy(false);
    }
  };

  const manageTemplate = async (id:string, action:"activate"|"deactivate"|"delete") => {
    if(shiftBusy || !templateMode || (teamMode && !data.shifts.some(row=>row.id===id && row.created_by===currentUserCode && Boolean(currentUserCode)))) return;
    setShiftBusy(true);setError("");try{await api.patch(`/schedule-planning/${teamMode?"team":"hr"}/shift-template-actions/${id}/${action}`);void showGlobalApiNotice(action==="delete"?"ลบสำเร็จ":"บันทึกสำเร็จ",action==="delete"?"ลบแม่แบบกะเรียบร้อยแล้ว":"เปลี่ยนสถานะแม่แบบกะเรียบร้อยแล้ว","success");await reload();}catch(e){setError(e instanceof Error?e.message:"จัดการแม่แบบไม่สำเร็จ");}finally{setShiftBusy(false);}
  };
  const setShiftActive = async (id: string, active: boolean) => {
    if (shiftBusy || templateMode) return;
    setShiftBusy(true); setError("");
    try {
      await api.patch(`${teamMode ? "/team-schedules/shifts" : "/shifts"}/${id}/${active ? "activate" : "deactivate"}`, { updated_by: currentUserCode.trim() });
      await reload();
    } catch (e) { setError(e instanceof Error ? e.message : "เปลี่ยนสถานะไม่สำเร็จ"); }
    finally { setShiftBusy(false); }
  };
 return {createdShift,setCreatedShift,setShiftActive,manageTemplate,section,currentUserCode,teamMode,filteredShifts,sliceFiltered,controls,pages,shiftModalOpen,setShiftModalOpen,shiftEditingId,setShiftEditingId,shiftInitialValues,setShiftInitialValues,shiftBusy,shiftInlineEdit,setShiftInlineEdit,error,setError,openShiftCreate,openShiftEdit,submitShift,modalStyles,RowActionsMenu,view,setView,safePage,pageSize};
}
