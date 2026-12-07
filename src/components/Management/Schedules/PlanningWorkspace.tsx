import SuccessModal from "@/components/Modal/SuccessModal";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Plus, Search, RefreshCw } from "lucide-react";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import StatusBadge from "@/components/Management/StatusBadge";
import TablePagination from "@/components/TablePagination";
import DatePicker from "@/components/DatePicker/DatePicker";
import { overlapsPlanningPeriod } from "@/utils/schedules/planningDateFilter";
import { SchedulePatternSummary, SchedulePatternLegend } from "@/components/Management/Schedules/SchedulePatternSummary";
import { designKind } from "@/utils/schedules/designType.utils";
import type { Schedule as PatternSchedule } from "@/utils/schedules/scheduleCalendar.utils";
import api from "@/lib/api";
import ShiftFormModal, { type ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
import type { EditPayload } from "@/utils/schedules/planEdit.utils";
import { type build } from "@/utils/schedules/planBuilder.utils";
import { type Props, type Design, errorText } from "@/utils/schedules/planning.types";
import SinglePlanPage from "@/pages/HR/Management/Schedules/Plan/SinglePlanPage";
import SingleSchedulePage from "@/pages/HR/Management/Schedules/Schedule/SingleSchedulePage";
import { useStore } from "@/store/store";
import RosterSmItem from "./RosterSmItem";
import PlanSmItem from "./PlanSmItem";
import DesignTypeLabel from "./DesignTypeLabel";
import { designTypeLabel } from "@/utils/schedules/designType.utils";
import PlanningDetailDialog from "@/components/Management/Schedules/PlanningDetailDialog";
import s from "./PlanningLayout.module.css";
import c from "./PlanningWorkspace.module.css";

export default function PlanningWorkspace({kind,teamMode,data,currentUserCode,reload}:Props){
 const base=`/schedule-planning/${teamMode?"team":"hr"}`;
 const {askConfirm}=useAppDialogs("schedule-planning");
 const designs=useStore(state=>state.scheduleTemplates);
 const storedShifts=useStore(state=>state.planningShifts);
 const shiftSource=useStore(state=>state.planningShiftSource);
 const shifts=shiftSource===data.shifts?storedShifts:data.shifts;
 const loadScheduleTemplates=useStore(state=>state.loadScheduleTemplates);
 const syncPlanningShifts=useStore(state=>state.syncPlanningShifts);
 const upsertPlanningShift=useStore(state=>state.upsertPlanningShift);
 const rosters=useStore(state=>state.rosterList);
 const rosterError=useStore(state=>state.rosterListError);
 const rosterLoading=useStore(state=>state.rosterListLoading);
 const loadRosterList=useStore(state=>state.loadRosterList);
 const [rosterRetry,setRosterRetry]=useState(0);
 const [rosterFilter,setRosterFilter]=useState<"all"|"DRAFT"|"PUBLISHED">("all");
 const [activeFilter,setActiveFilter]=useState("all");
 const [fromDate,setFromDate]=useState("");
 const [toDate,setToDate]=useState("");
 const inPeriod=(start:string|null|undefined,end:string|null|undefined)=>overlapsPlanningPeriod(start,end,fromDate,toDate);
 const [rosterView,setRosterView]=useState<{id:string|null;mode:"edit"|"details"|"published"}|null>(null);
 const rosterEnabled=kind==="schedules";
 const [view,setView]=useState<"list"|"new"|"edit">("list");
 const [detail,setDetail]=useState<{kind:"designs";record:Design}|null>(null);
 const [selectedDesign,setSelectedDesign]=useState<Design|null>(null);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[query,setQuery]=useState("");
 const [typeFilter,setTypeFilter]=useState("all");
 const [page,setPage]=useState(1),[pageSize,setPageSize]=useState(20);
 const [shiftOpen,setShiftOpen]=useState(false),[shiftBusy,setShiftBusy]=useState(false),[shiftError,setShiftError]=useState("");
 const shiftCallback=useRef<((id:string)=>void)|null>(null);
 const refresh=async()=>{await loadScheduleTemplates(base);};
 useEffect(()=>{const controller=new AbortController();setLoading(true);setError("");loadScheduleTemplates(base,controller.signal).catch(e=>{if(!controller.signal.aborted)setError(errorText(e));}).finally(()=>{if(!controller.signal.aborted)setLoading(false);});return()=>controller.abort();},[base,kind,teamMode,loadScheduleTemplates]);
 useEffect(()=>{if(!rosterEnabled||rosterView)return;const controller=new AbortController();void loadRosterList(controller.signal,teamMode);return()=>controller.abort();},[rosterEnabled,rosterView,rosterRetry,loadRosterList,teamMode]);
 useEffect(()=>{syncPlanningShifts(data.shifts);},[data.shifts,syncPlanningShifts]);
 const addShift=(callback:(id:string)=>void)=>{shiftCallback.current=callback;setShiftError("");setShiftOpen(true);};
 const saveShift=async(v:ShiftFormValues)=>{if(shiftBusy)return;setShiftBusy(true);setShiftError("");try{const sh=await api.post<{shift_code:string;shift_name:string;start_time:string;end_time:string;is_active:boolean;shift_type?:string;crosses_midnight?:boolean;break_minutes?:number;break_start_time?:string|null;break_end_time?:string|null}>(teamMode?"/team-schedules/shift-templates":"/shift-templates/",{...v,created_by:currentUserCode});if(!sh.shift_code)throw Error("Shift saved but ID was not returned. Reload shift list.");const next={id:sh.shift_code,code:sh.shift_code,name:sh.shift_name,start:sh.start_time,end:sh.end_time,is_active:sh.is_active,shift_type:sh.shift_type??v.shift_type??"WORK",crosses_midnight:sh.crosses_midnight,break_minutes:sh.break_minutes,break_start_time:sh.break_start_time,break_end_time:sh.break_end_time};upsertPlanningShift(next);if(next.shift_type==="WORK")shiftCallback.current?.(next.id);setShiftOpen(false);try{await reload();}catch{/* new shift is already saved */}}catch(e){setShiftError(errorText(e));}finally{setShiftBusy(false);}};
 const close=()=>{setView("list");setError("");};
 const cancel=async()=>{if(await askConfirm("ต้องการทิ้งการเปลี่ยนแปลงที่ยังไม่ได้บันทึกหรือไม่?",{title:"ออกจากหน้านี้",appearance:"auth",confirmLabel:"ทิ้งการเปลี่ยนแปลง",cancelLabel:"แก้ไขต่อ"}))close();};
 const persist=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError("");try{await fn();setView("list");await refresh();await reload();}catch(e){setError(errorText(e));throw e;}finally{setBusy(false);}};
 const [createdDesign,setCreatedDesign]=useState<{code:string;name:string}|null>(null);
 const saveDesign=async(p:ReturnType<typeof build>|EditPayload)=>{if(selectedDesign){if(!canModifyDesign(selectedDesign))throw Error("ไม่มีสิทธิ์แก้ไขแม่แบบนี้");await persist(()=>api.put(`${base}/designs/${selectedDesign.id}`,{...p,items:p.items.map(item=>{const matches=selectedDesign.items.filter(old=>old.match_type===item.match_type&&(old.specific_date??null)===(item.specific_date??null)&&(old.weekday??null)===(item.weekday??null)&&(old.cycle_week??null)===(item.cycle_week??null));return matches.length===1?{...item,schedule_template_item_code:matches[0].schedule_template_item_code}:item;}),expected_version:selectedDesign.version}));return;}setBusy(true);setError("");try{const saved=await api.post<{code:string;name:string}>(`${base}/designs`,p);setCreatedDesign(saved);setView("list");try{await refresh();await reload();}catch(e){setError(errorText(e));}}catch(e){setError(errorText(e));throw e;}finally{setBusy(false);}};
 const matches=(r:{code:string;name:string})=>`${r.code} ${r.name}`.toLowerCase().includes(query.trim().toLowerCase());
 const create=()=>{if(rosterEnabled){setRosterView({id:null,mode:"edit"});return;}setSelectedDesign(null);setView("new");setError("");};
 const dateLabel=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?`${v.slice(8,10)}/${v.slice(5,7)}/${v.slice(0,4)}`:v||"--:--:--";
 const pattern=(d:Design)=><SchedulePatternSummary key={`${d.id}-${d.version}`} schedule={d as PatternSchedule} shifts={shifts}/>;
 const canModifyDesign=(d:Design)=>!teamMode||Boolean(currentUserCode&&d.created_by===currentUserCode);
 const deleteDesign=async(d:Design)=>{if(busy||!canModifyDesign(d))return;if(!await askConfirm("ต้องการลบแม่แบบตารางงานนี้หรือไม่?",{title:"ลบแม่แบบ",appearance:"auth",confirmLabel:"ลบ",cancelLabel:"ยกเลิก"}))return;setBusy(true);setError("");try{await api.delete(`${base}/designs/${d.id}`,{expected_version:d.version});await refresh();await reload();}catch(e){setError(errorText(e));}finally{setBusy(false);}};
 const designRows=designs.filter(d=>(typeFilter==="all"||designKind(d)===typeFilter)&&matches(d)&&inPeriod(d.period_start,d.period_end)).map(d=>({id:d.id,code:d.code,name:d.name,active:d.is_active,first:<DesignTypeLabel design={d}/>,second:pattern(d),readOnly:!canModifyDesign(d),remove:()=>void deleteDesign(d),open:(v:"details"|"edit")=>{if(v==="details"){setDetail({kind:"designs",record:d});return;}if(!canModifyDesign(d))return;setSelectedDesign(d);setView(v);setError("");}}));
 type ListRow={id?:string;code:string;name:string;active:boolean;first:ReactNode;second:ReactNode;open:(v:"details"|"edit")=>void;rosterStatus?:string;memberCount?:number;start?:string;end?:string;readOnly?:boolean;remove?:()=>void};
 const rosterRows:ListRow[]=rosterEnabled?rosters.filter(r=>matches(r)&&inPeriod(r.start,r.end)).map(r=>({id:r.id,code:r.code,name:r.name,active:true,first:<div className={c.cellStack}><span>{r.member_count.toLocaleString()} คน</span><small>สมาชิกตารางงาน</small></div>,second:<span className={c.dateRange}>{dateLabel(r.start)} – {dateLabel(r.end)}</span>,rosterStatus:r.status,memberCount:r.member_count,start:r.start,end:r.end,readOnly:r.status==="PUBLISHED",open:v=>setRosterView({id:r.id,mode:v})})):[];
 const listRows:ListRow[]=rosterEnabled?rosterRows.filter(r=>rosterFilter==="all"||r.rosterStatus===rosterFilter):designRows.filter(r=>activeFilter==="all"||r.active===(activeFilter==="active"));
 const safePage=Math.min(page,Math.max(1,Math.ceil(listRows.length/pageSize)));
 const visible=listRows.slice((safePage-1)*pageSize,safePage*pageSize);
 const statusBadge=(r:ListRow)=>r.rosterStatus?<StatusBadge value={r.rosterStatus} label={r.rosterStatus==="PUBLISHED"?"เผยแพร่แล้ว":"ฉบับร่าง"}/>:<StatusBadge value={r.active}/>;
 const actionMenu=(r:ListRow)=><RowActionsMenu label={`จัดการ ${r.code}`} compact><button type="button" onClick={()=>r.open("details")}>ดูรายละเอียด</button>{r.rosterStatus==="PUBLISHED"&&r.id!=null&&<button type="button" onClick={()=>setRosterView({id:r.id!,mode:"published"})}>เปิดปฏิทินพนักงาน</button>}{!r.readOnly&&<button type="button" onClick={()=>r.open("edit")}>แก้ไข</button>}{!r.readOnly&&r.remove&&<button type="button" disabled={busy} onClick={r.remove}>ลบ</button>}</RowActionsMenu>;
 if(rosterEnabled&&rosterView&&(rosterView.mode==="edit"||rosterView.mode==="published"))return <article data-schedule-detail="true" data-ess-single-editor="true" className={`${s.page} ${c.root}`}><SingleSchedulePage key={`${rosterView.id??"new"}-${rosterView.mode}`} teamMode={teamMode} data={{...data,shifts}} designs={designs} initialId={rosterView.id} onBack={()=>setRosterView(null)}/></article>;
 return <article className={`${s.page} ${c.root}`} data-planning-list={view==="list"?"true":undefined} data-roster-list={rosterEnabled&&view==="list"?"true":undefined}>
 {rosterEnabled&&rosterError&&<div className={c.error} role="alert">ไม่สามารถโหลดตารางงาน: {rosterError} <button type="button" className={c.retry} onClick={()=>setRosterRetry(v=>v+1)}><RefreshCw size={14}/> โหลดใหม่</button></div>}
 {error&&<p className={c.error} role="alert">{error}</p>}
 {view==="list"?<div className={c.list}>
   <div className={c.listControls} data-period-filters="true" data-template-filters={kind==="designs"?"true":undefined}>
   <div className={c.dateFilter}>
     <DatePicker label="ตั้งแต่วันที่" value={fromDate} onChange={value=>{setFromDate(value);setPage(1);}} maxDate={toDate||undefined} allowClear placeholder="ไม่จำกัด"/>
   </div>
   <div className={c.dateFilter}>
     <DatePicker label="ถึงวันที่" value={toDate} onChange={value=>{setToDate(value);setPage(1);}} minDate={fromDate||undefined} align="end" allowClear placeholder="ไม่จำกัด"/>
   </div>
   {kind==="designs"&&<div className={c.listStatus}><label>รูปแบบ<select value={typeFilter} onChange={e=>{setTypeFilter(e.target.value);setPage(1);}}><option value="all">ทั้งหมด</option><option value="Daily">รายวัน</option><option value="Weekly">รายสัปดาห์</option><option value="Monthly">รายเดือน</option><option value="Yearly">รายปี</option><option value="Custom">กำหนดเอง</option></select></label></div>}
   <div className={c.listStatus}><label>สถานะ
     {rosterEnabled?<select value={rosterFilter} onChange={e=>{const value=e.target.value;if(value==="all"||value==="DRAFT"||value==="PUBLISHED"){setRosterFilter(value);setPage(1);}}}><option value="all">ทั้งหมด</option><option value="DRAFT">ฉบับร่าง</option><option value="PUBLISHED">เผยแพร่แล้ว</option></select>:<select value={activeFilter} onChange={e=>{setActiveFilter(e.target.value);setPage(1);}}><option value="all">ทั้งหมด</option><option value="active">ใช้งาน</option><option value="inactive">ปิดใช้งาน</option></select>}
   </label></div>
   <div className={c.listToolbar}>
     <label htmlFor={`planning-search-${kind}`}>ค้นหา</label>
     <div className={c.searchRow}>
       <form className={c.searchGroup} role="search" onSubmit={e=>{e.preventDefault();setPage(1);}}>
         <input id={`planning-search-${kind}`} type="search" placeholder="รหัสหรือชื่อ" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/>
         <button className={c.searchButton} type="submit" aria-label="ค้นหา"><Search size={19} aria-hidden="true"/></button>
       </form>
       <button className={c.addButton} type="button" aria-label={kind==="designs"?"เพิ่มแม่แบบตารางงาน":"เพิ่มตารางงาน"} title={kind==="designs"?"เพิ่มแม่แบบตารางงาน":"เพิ่มตารางงาน"} onClick={create} disabled={loading||rosterEnabled&&rosterLoading}><Plus size={20} aria-hidden="true"/></button>
     </div>
   </div>
   </div>
   {(loading||rosterEnabled&&rosterLoading)?<p role="status">กำลังโหลดข้อมูล...</p>:<>
     <div className={c.listTableWrap}>
       <table className={c.listTable}>
         <thead><tr><th>ลำดับ</th><th>รหัส</th><th>ชื่อ{kind==="designs"?"แม่แบบ":"ตารางงาน"}</th><th>{kind==="designs"?"รูปแบบ":"ผู้รับมอบหมาย"}</th><th>{kind==="designs"?"รูปแบบวัน":"ช่วงวันที่มีผล"}</th><th>สถานะ</th><th>จัดการ</th></tr></thead>
         <tbody>{visible.map((r,i)=><tr key={`${r.rosterStatus?"roster":"legacy"}-${r.id??r.code}`}><td>{(safePage-1)*pageSize+i+1}</td><td className={c.code}><span style={{ display: "inline-block", fontSize: "0.8em", fontWeight: 500, lineHeight: 1.35, padding: "3px 7px", borderRadius: "5px", backgroundColor: "#e8eff6", color: "#31536f", whiteSpace: "nowrap", fontVariantNumeric: "tabular-nums" }}>{r.code ? `#${String(r.code).replace(/^#+/, "")}` : "—"}</span></td><td className={c.name}>{r.name}</td><td>{r.first}</td><td>{r.second}</td><td>{statusBadge(r)}</td><td>{actionMenu(r)}</td></tr>)}</tbody>
       </table>
       {!visible.length&&<p className={c.empty}>ไม่พบรายการ</p>}
     </div>
     <div className={c.mobileList}>
       {visible.map((r,i)=>{
         const roster=r.rosterStatus?rosters.find(item=>item.id===r.id):undefined;
         if(roster)return <RosterSmItem key={`roster-${roster.id}`} teamMode={teamMode} roster={roster} index={(safePage-1)*pageSize+i+1} data={data} designs={designs} onDetails={()=>r.open("details")} onEdit={()=>r.open("edit")} onPublished={()=>setRosterView({id:roster.id,mode:"published"})}/>;
         const design=kind==="designs"?designs.find(item=>item.id===r.id):undefined;
         if(design)return <PlanSmItem key={`design-${design.id}`} design={design} index={(safePage-1)*pageSize+i+1} periodLabel={designTypeLabel(design)} pattern={r.second} onDetails={()=>r.open("details")} onEdit={r.readOnly?undefined:()=>r.open("edit")} onDelete={r.readOnly?undefined:r.remove}/>;
         return null;
       })}
       {!visible.length&&<p className={c.empty}>ไม่พบรายการ</p>}
     </div>
     <TablePagination total={listRows.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1);}}/>
     {kind==="designs"&&visible.length>0&&<SchedulePatternLegend/>}
   </>}
 </div>:kind==="designs"?<SinglePlanPage mode={view} busy={busy} onBack={()=>void cancel()} design={selectedDesign} shifts={shifts} codes={designs.map(d=>d.code)} existingNames={designs.filter(d=>d.id!==selectedDesign?.id).map(d=>d.name)} onSave={saveDesign} onAddShift={teamMode?undefined:addShift}/>:null}
 {rosterEnabled&&rosterView?.mode==="details"&&<SingleSchedulePage key={`details-${rosterView.id}`} teamMode={teamMode} data={{...data,shifts}} designs={designs} initialId={rosterView.id} readOnly onBack={()=>setRosterView(null)}/>}
 {detail?.kind==="designs"&&<PlanningDetailDialog detail={detail} data={data} shifts={shifts} designs={designs} onClose={()=>setDetail(null)}/>}
 <SuccessModal open={createdDesign!==null} title="สร้างแม่แบบตารางงานสำเร็จ" message={createdDesign?`#${createdDesign.code} — ${createdDesign.name}`:""} onOk={()=>setCreatedDesign(null)} onClose={()=>setCreatedDesign(null)}/>
 {shiftOpen&&<div className={c.modal} role="dialog" aria-modal="true" aria-label="Add shift"><div className={c.modalBody}>{shiftError&&<p className={c.error} role="alert">{shiftError}</p>}<fieldset disabled={shiftBusy}><ShiftFormModal inline isOpen templateMode mode="create" onClose={()=>{if(!shiftBusy)setShiftOpen(false);}} onSubmit={v=>void saveShift(v)}/></fieldset>{shiftBusy&&<p>Saving shift…</p>}</div></div>}
 </article>;
}

