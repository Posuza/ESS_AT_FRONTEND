import { useEffect, useRef, useState, type ReactNode } from "react";
import { Plus, Search, RefreshCw } from "lucide-react";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import StatusBadge from "@/components/Management/StatusBadge";
import TablePagination from "@/components/TablePagination";
import { SchedulePatternSummary } from "@/components/Management/Schedules/SchedulePatternSummary";
import type { Schedule as PatternSchedule } from "@/utils/schedules/scheduleCalendar.utils";
import api from "@/lib/api";
import ShiftFormModal, { type ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
import type { EditPayload } from "@/utils/schedules/planEdit.utils";
import { type build } from "@/utils/schedules/planBuilder.utils";
import { type Props, type Plan, type Design, fresh, errorText } from "@/utils/schedules/planning.types";
import SinglePlanPage from "@/pages/HR/Management/Schedules/Plan/SinglePlanPage";
import SingleSchedulePage, { type Summary as RosterSummary } from "@/pages/HR/Management/Schedules/Schedule/SingleSchedulePage";
import PlanningDetailDialog from "@/components/Management/Schedules/PlanningDetailDialog";
import s from "./PlanningLayout.module.css";
import c from "./PlanningWorkspace.module.css";

export default function PlanningWorkspace({kind,teamMode,data,currentUserCode,reload}:Props){
 const base=`/schedule-planning/${teamMode?"team":"hr"}`;
 const {askConfirm}=useAppDialogs("schedule-planning");
 const [designs,setDesigns]=useState<Design[]>([]),[plans,setPlans]=useState<Plan[]>([]),[shifts,setShifts]=useState(data.shifts);
 const [rosters,setRosters]=useState<RosterSummary[]>([]);
 const [rosterError,setRosterError]=useState("");
 const [rosterLoading,setRosterLoading]=useState(false),[rosterRetry,setRosterRetry]=useState(0);
 const [rosterFilter,setRosterFilter]=useState<"all"|"DRAFT"|"PUBLISHED">("all");
 const [activeFilter,setActiveFilter]=useState("all");
 const [rosterView,setRosterView]=useState<{id:number|null;mode:"edit"|"details"|"published"}|null>(null);
 const rosterEnabled=kind==="schedules"&&!teamMode;
 const [view,setView]=useState<"list"|"new"|"edit">("list");
 const [detail,setDetail]=useState<{kind:"designs";record:Design}|{kind:"schedules";record:Plan}|null>(null);
 const [selectedDesign,setSelectedDesign]=useState<Design|null>(null),[plan,setPlan]=useState<Plan>(fresh);
 const [busy,setBusy]=useState(false),[loading,setLoading]=useState(true),[error,setError]=useState(""),[query,setQuery]=useState("");
 const [page,setPage]=useState(1),[pageSize,setPageSize]=useState(20);
 const [shiftOpen,setShiftOpen]=useState(false),[shiftBusy,setShiftBusy]=useState(false),[shiftError,setShiftError]=useState("");
 const shiftCallback=useRef<((id:number)=>void)|null>(null);
 const loadPlans=()=>teamMode&&kind==="schedules"?api.get<Plan[]>(`${base}/schedules`):Promise.resolve([] as Plan[]);
 const refresh=async()=>{const [d,p]=await Promise.all([api.get<Design[]>(`${base}/designs`),loadPlans()]);setDesigns(d);setPlans(p);};
 useEffect(()=>{let live=true;setLoading(true);setError("");Promise.all([api.get<Design[]>(`${base}/designs`),teamMode&&kind==="schedules"?api.get<Plan[]>(`${base}/schedules`):Promise.resolve([] as Plan[])]).then(([d,p])=>{if(live){setDesigns(d);setPlans(p);}}).catch(e=>{if(live)setError(errorText(e));}).finally(()=>{if(live)setLoading(false);});return()=>{live=false;};},[base,kind,teamMode]);
 useEffect(()=>{if(!rosterEnabled||rosterView)return;let live=true;setRosterError("");setRosterLoading(true);api.get<RosterSummary[]>(`${base}/rosters`).then(v=>{if(live)setRosters(v);}).catch(e=>{if(live)setRosterError(errorText(e));}).finally(()=>{if(live)setRosterLoading(false);});return()=>{live=false;};},[base,rosterEnabled,rosterView,rosterRetry]);
 useEffect(()=>{setShifts(data.shifts);},[data.shifts]);
 const addShift=(callback:(id:number)=>void)=>{shiftCallback.current=callback;setShiftError("");setShiftOpen(true);};
 const saveShift=async(v:ShiftFormValues)=>{if(shiftBusy)return;setShiftBusy(true);setShiftError("");try{const sh=await api.post<{shift_id:number;shift_code:string;shift_name:string;start_time:string;end_time:string;is_active:boolean}>(teamMode?"/team-schedules/shifts":"/shifts",{...v,created_by:currentUserCode});if(!sh.shift_id)throw Error("Shift saved but ID was not returned. Reload shift list.");const next={id:sh.shift_id,code:sh.shift_code,name:sh.shift_name,start:sh.start_time,end:sh.end_time,is_active:sh.is_active};setShifts(old=>[...old.filter(x=>x.id!==next.id),next]);shiftCallback.current?.(next.id);setShiftOpen(false);try{await reload();}catch{/* new shift is already saved */}}catch(e){setShiftError(errorText(e));}finally{setShiftBusy(false);}};
 const close=()=>{setView("list");setError("");};
 const cancel=async()=>{if(await askConfirm("ต้องการทิ้งการเปลี่ยนแปลงที่ยังไม่ได้บันทึกหรือไม่?",{title:"ออกจากหน้านี้",appearance:"auth",confirmLabel:"ทิ้งการเปลี่ยนแปลง",cancelLabel:"แก้ไขต่อ"}))close();};
 const persist=async(fn:()=>Promise<unknown>)=>{setBusy(true);setError("");try{await fn();setView("list");await refresh();await reload();}catch(e){setError(errorText(e));throw e;}finally{setBusy(false);}};
 const saveDesign=async(p:ReturnType<typeof build>|EditPayload)=>{await persist(()=>selectedDesign?api.put(`${base}/designs/${selectedDesign.id}`,{...p,expected_version:selectedDesign.version}):api.post(`${base}/designs`,p));};
 const savePlan=async(p:Plan,reason:string)=>{try{await persist(()=>p.id?api.put(`${base}/schedules/${p.id}`,{...p,expected_version:p.version,reason}):api.post(`${base}/schedules`,{...p,reason}));}catch{/* error displayed */}};
 const matches=(r:{code:string;name:string})=>`${r.code} ${r.name}`.toLowerCase().includes(query.trim().toLowerCase());
 const create=()=>{if(rosterEnabled){setRosterView({id:null,mode:"edit"});return;}setSelectedDesign(null);setPlan(fresh());setView("new");setError("");};
 const scopeNames:Record<string,string>={EMPLOYEE:"พนักงาน",FIELD:"สายงาน",DEPARTMENT:"แผนก",DIVISION:"ฝ่าย"};
 const targetName=(p:Plan)=>{
   if(p.target_scope==="EMPLOYEE") {const e=data.employees.find(e=>e.employee_code===String(p.target_id));return e?`${e.first_name} ${e.last_name}`:String(p.target_id);}
   const collection=p.target_scope==="FIELD"?data.fields:p.target_scope==="DEPARTMENT"?data.departments:p.target_scope==="DIVISION"?data.divisions:[];
   return collection.find(e=>String(e.id)===String(p.target_id))?.name??String(p.target_id);
 };
 const periodLabel=(d:Design)=>{
   const labels:Record<string,string>={DAY:"รายวัน",WEEK:"รายสัปดาห์",MONTH:"รายเดือน",YEAR:"รายปี"};
   const units:Record<string,string>={DAY:"วัน",WEEK:"สัปดาห์",MONTH:"เดือน",YEAR:"ปี"};
   return d.design_type==="CUSTOM"?"กำหนดเอง":`${labels[d.period_type]??d.period_type}${d.period_count>1?` (${d.period_count} ${units[d.period_type]??""})`:""}`;
 };
 const dateLabel=(v:string)=>/^\d{4}-\d{2}-\d{2}$/.test(v)?`${v.slice(8,10)}/${v.slice(5,7)}/${v.slice(0,4)}`:v||"--:--:--";
 const pattern=(d:Design)=>d.period_type==="WEEK"&&d.period_count===1?<SchedulePatternSummary schedule={d as PatternSchedule} shifts={shifts}/>:<span className={c.secondary}>{d.items.filter(i=>i.is_current!==false&&i.lifecycle_status!=="RETIRED").length} รูปแบบวัน</span>;
 const legacyRows=kind==="designs"?designs.filter(matches).map(d=>({id:d.id,code:d.code,name:d.name,active:d.is_active,first:periodLabel(d),second:pattern(d),open:(v:"details"|"edit")=>{if(v==="details"){setDetail({kind:"designs",record:d});return;}setSelectedDesign(d);setView(v);setError("");}})):plans.filter(p=>matches(p)||targetName(p).toLowerCase().includes(query.trim().toLowerCase())).map(p=>({id:p.id,code:p.code,name:p.name,active:p.is_active,first:<div className={c.cellStack}><span>{targetName(p)}</span><small>{scopeNames[p.target_scope]??p.target_scope}</small></div>,second:<span className={c.dateRange}>{dateLabel(p.start)} – {dateLabel(p.end)}</span>,open:(v:"details"|"edit")=>{if(v==="details"){setDetail({kind:"schedules",record:p});return;}setPlan(p);setView(v);setError("");}}));
 type ListRow={id?:number;code:string;name:string;active:boolean;first:ReactNode;second:ReactNode;open:(v:"details"|"edit")=>void;rosterStatus?:string;readOnly?:boolean;legacy?:boolean};
 const rosterRows:ListRow[]=rosterEnabled?rosters.filter(matches).map(r=>({id:r.id,code:r.code,name:r.name,active:true,first:<div className={c.cellStack}><span>{r.member_count.toLocaleString()} คน</span><small>สมาชิกตารางงาน</small></div>,second:<span className={c.dateRange}>{dateLabel(r.start)} – {dateLabel(r.end)}</span>,rosterStatus:r.status,readOnly:r.status==="PUBLISHED",open:v=>setRosterView({id:r.id,mode:v})})):[];
 const listRows:ListRow[]=rosterEnabled?rosterRows.filter(r=>rosterFilter==="all"||r.rosterStatus===rosterFilter):legacyRows.filter(r=>activeFilter==="all"||r.active===(activeFilter==="active"));
 const safePage=Math.min(page,Math.max(1,Math.ceil(listRows.length/pageSize)));
 const visible=listRows.slice((safePage-1)*pageSize,safePage*pageSize);
 const statusBadge=(r:ListRow)=>r.rosterStatus?<StatusBadge value={r.rosterStatus} label={r.rosterStatus==="PUBLISHED"?"เผยแพร่แล้ว":"ฉบับร่าง"}/>:<StatusBadge value={r.active}/>;
 const actionMenu=(r:ListRow)=><RowActionsMenu label={`จัดการ ${r.code}`} compact><button type="button" onClick={()=>r.open("details")}>ดูรายละเอียด</button>{r.rosterStatus==="PUBLISHED"&&r.id!=null&&<button type="button" onClick={()=>setRosterView({id:r.id!,mode:"published"})}>เปิดปฏิทินพนักงาน</button>}{!r.readOnly&&<button type="button" onClick={()=>r.open("edit")}>แก้ไข</button>}</RowActionsMenu>;
 if(rosterEnabled&&rosterView&&(rosterView.mode==="edit"||rosterView.mode==="published"))return <article data-schedule-detail="true" data-ess-single-editor="true" className={`${s.page} ${c.root}`}><SingleSchedulePage key={`${rosterView.id??"new"}-${rosterView.mode}`} data={{...data,shifts}} designs={designs} initialId={rosterView.id} onBack={()=>setRosterView(null)}/></article>;
 return <article className={`${s.page} ${c.root}`} data-planning-list={view==="list"?"true":undefined}>
 {rosterEnabled&&rosterError&&<div className={c.error} role="alert">ไม่สามารถโหลดตารางงาน: {rosterError} <button type="button" className={c.retry} onClick={()=>setRosterRetry(v=>v+1)}><RefreshCw size={14}/> โหลดใหม่</button></div>}
 {error&&<p className={c.error} role="alert">{error}</p>}
 {view==="list"?<div className={c.list}>
   <div className={c.listControls}>
   {rosterEnabled?<div className={c.statusFilter}><span>สถานะ</span><div className={c.rosterFilters} role="group" aria-label="สถานะตารางงาน">{([{v:"all",label:"ทั้งหมด"},{v:"DRAFT",label:"ฉบับร่าง"},{v:"PUBLISHED",label:"เผยแพร่แล้ว"}] as const).map(({v,label})=><button type="button" key={v} aria-pressed={rosterFilter===v} onClick={()=>{setRosterFilter(v);setPage(1);}}><span>{label}</span></button>)}</div></div>:<div className={c.listStatus}><label>สถานะ<select value={activeFilter} onChange={e=>{setActiveFilter(e.target.value);setPage(1);}}><option value="all">ทั้งหมด</option><option value="active">ใช้งาน</option><option value="inactive">ปิดใช้งาน</option></select></label></div>}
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
         <tbody>{visible.map((r,i)=><tr key={`${r.rosterStatus?"roster":"legacy"}-${r.id??r.code}`}><td>{(safePage-1)*pageSize+i+1}</td><td className={c.code}>{r.code}</td><td className={c.name}>{r.name}{r.legacy&&<div className={c.secondary}>ตารางงานเดิม</div>}</td><td>{r.first}</td><td>{r.second}</td><td>{statusBadge(r)}</td><td>{actionMenu(r)}</td></tr>)}</tbody>
       </table>
       {!visible.length&&<p className={c.empty}>ไม่พบรายการ</p>}
     </div>
     <div className={c.mobileList}>
       {visible.map((r,i)=><div className={c.mobileCard} key={`${r.rosterStatus?"roster":"legacy"}-${r.id??r.code}`}>
         <div className={c.mobileHead}><div className={c.cellStack}><small>{(safePage-1)*pageSize+i+1}. #{r.code}</small><strong>{r.name}</strong>{r.legacy&&<small>ตารางงานเดิม</small>}</div>{statusBadge(r)}{actionMenu(r)}</div>
         <div className={c.mobileFields}><div><small>{kind==="designs"?"รูปแบบ":"ผู้รับมอบหมาย"}</small>{r.first}</div><div><small>{kind==="designs"?"รูปแบบวัน":"ช่วงวันที่มีผล"}</small>{r.second}</div></div>
       </div>)}
       {!visible.length&&<p className={c.empty}>ไม่พบรายการ</p>}
     </div>
     <TablePagination total={listRows.length} page={safePage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size=>{setPageSize(size);setPage(1);}}/>
   </>}
 </div>:kind==="designs"?<SinglePlanPage mode={view} busy={busy} onBack={()=>void cancel()} design={selectedDesign} shifts={shifts} codes={designs.map(d=>d.code)} onSave={saveDesign} onAddShift={addShift}/>:<SingleSchedulePage data={{...data,shifts}} designs={designs} onBack={()=>void cancel()} operational={{plan,busy,shifts,teamMode,base,onSave:savePlan,onAddShift:addShift}}/>}
 {rosterEnabled&&rosterView?.mode==="details"&&<SingleSchedulePage key={`details-${rosterView.id}`} data={{...data,shifts}} designs={designs} initialId={rosterView.id} readOnly onBack={()=>setRosterView(null)}/>}
 {detail?.kind==="designs"&&<PlanningDetailDialog detail={detail} data={data} shifts={shifts} designs={designs} onClose={()=>setDetail(null)}/>}
 {detail?.kind==="schedules"&&<SingleSchedulePage data={{...data,shifts}} designs={designs} onBack={()=>setDetail(null)} readOnly operational={{plan:detail.record,busy,shifts,teamMode,base,onSave:savePlan,onAddShift:addShift}}/>}
 {shiftOpen&&<div className={c.modal} role="dialog" aria-modal="true" aria-label="Add shift"><div className={c.modalBody}>{shiftError&&<p className={c.error} role="alert">{shiftError}</p>}<fieldset disabled={shiftBusy}><ShiftFormModal inline isOpen mode="create" onClose={()=>{if(!shiftBusy)setShiftOpen(false);}} onSubmit={v=>void saveShift(v)}/></fieldset>{shiftBusy&&<p>Saving shift…</p>}</div></div>}
 </article>;
}

