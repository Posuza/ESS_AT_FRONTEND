import { useEffect, useState, useRef, type ReactNode } from "react";
import { X, MapPin, Search, Save, History } from "lucide-react";
import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
import ReadinessSuccessModal from "@/components/Modal/ReadinessSuccessModal";
import DismissibleNotice from "@/components/Management/DismissibleNotice";
import shared from "./WorkPlaceLocation.module.css";
import ui from "./LocationAuthorizationPanel.module.css";
import fields from "./LocationAssignments.module.css";
import workspace from "@/components/Management/Workspace.module.css";
function PermissionDialog({title,children,onClose,busy=false}:{title:string;children:ReactNode;onClose:()=>void;busy?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close();};},[]);
 return <dialog ref={ref} className={`${shared.dialog} ${ui.dialog}`} aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
 <header className={shared.header}><h2>{title}</h2><button type="button" disabled={busy} onClick={onClose} aria-label="ปิด"><X size={20}/></button></header><div className={shared.body}>{children}</div></dialog>;
}
import api from "@/lib/api";
import Panel, { type RegularAssignment, type OutsidePermission } from "./LocationAuthorizationPanel";
import type { HRLocation } from "./WorkPlaceLocation";
const base="/hr/user-location-assignments";
type Employee={employee_code:string;first_name:string;last_name:string};
type HistoryEvent={log_code:number;entity_type:string;action:string;before:unknown;after:unknown;changed_by:string;changed_at:string};
type HistoryPage={items:HistoryEvent[];next_before_id:number|null};
type HistoryState=HistoryPage&{employee:string;kind:"REGULAR"|"UNASSIGNED";code?:string};
type Editor={kind:"regular"|"outside";employee:string;code?:string};
export default function DirectLocationWorkspace({locations,tabs,legacy}:{locations:HRLocation[];tabs:ReactNode;legacy:ReactNode}){
 const {askConfirm}=useAppDialogs("direct-location");
 const [notice,setNotice]=useState(""),[pickerSearch,setPickerSearch]=useState("");
 const [ready,setReady]=useState<boolean|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [employees,setEmployees]=useState<Employee[]>([]),[assignments,setAssignments]=useState<RegularAssignment[]>([]),[permissions,setPermissions]=useState<OutsidePermission[]>([]);
 const [editor,setEditor]=useState<Editor|null>(null),[selected,setSelected]=useState<string[]>([]),[expiry,setExpiry]=useState(""),[reason,setReason]=useState(""),[history,setHistory]=useState<HistoryState|null>(null);
 const load=async()=>{const [e,a,p]=await Promise.all([api.get<Employee[]>(base+"/employees"),api.get<RegularAssignment[]>(base+"/direct/assignments"),api.get<OutsidePermission[]>(base+"/direct/unassigned")]);setEmployees(e);setAssignments(a);setPermissions(p);};
 useEffect(()=>{let live=true;api.get<{ready:boolean}>(base+"/direct/status").then(async x=>{if(!live)return;setReady(x.ready);if(x.ready)await load();}).catch(e=>{if(live)setError(e instanceof Error?e.message:"โหลดข้อมูลไม่สำเร็จ");});return()=>{live=false};},[]);
 const run=async(fn:()=>Promise<unknown>)=>{if(busy)return;setBusy(true);setError("");try{await fn();await load();setEditor(null);setNotice("บันทึกข้อมูลเรียบร้อยแล้ว");}catch(e){setError(e instanceof Error?e.message:"บันทึกไม่สำเร็จ");}finally{setBusy(false);}};
 const fetchHistory=async(employee:string,kind:"REGULAR"|"UNASSIGNED",code?:string,before?:number)=>{
  const params=new URLSearchParams({entity_type:kind});
  if(code)params.set("entity_code",code);
  if(before!==undefined)params.set("before_id",String(before));
  try{const data=await api.get<HistoryPage>(base+"/direct/history/"+encodeURIComponent(employee)+"?"+params.toString());setHistory(old=>({...data,employee,kind,code,items:before!==undefined&&old&&old.employee===employee&&old.kind===kind&&old.code===code?[...old.items,...data.items]:data.items}));}catch(e){setError(e instanceof Error?e.message:"โหลดประวัติไม่สำเร็จ");}
 };
 const sites=locations.flatMap(l=>l.location_code?[{location_code:l.location_code,location_name:l.name,is_active:l.is_active}]:[]);
 if(ready===false)return <>{legacy}</>;
 if(ready===null)return <>{tabs}<p role="status">{error||"กำลังตรวจสอบข้อมูลสถานที่..."}</p></>;
 return <>{tabs}{error&&!editor&&<DismissibleNotice role="alert" className={workspace.error} message={error}>{error}</DismissibleNotice>}
 <ReadinessSuccessModal open={Boolean(notice)} title="บันทึกสำเร็จ" message={notice} onOk={()=>setNotice("")} onClose={()=>setNotice("")}/>
 <Panel employees={employees} locations={sites} assignments={assignments} permissions={permissions}
 onEditLocations={employee=>{setPickerSearch("");setSelected(assignments.filter(a=>a.employee_code===employee&&a.is_active).map(a=>a.location_code));setEditor({kind:"regular",employee});}}
 onAddPermission={()=>{setExpiry("");setReason("");setEditor({kind:"outside",employee:""});}}
 onEditPermission={code=>{const x=permissions.find(p=>p.unassigned_location_code===code);if(x){setExpiry(x.expires_at.replace(" ","T").slice(0,16));setReason(x.reason);setEditor({kind:"outside",employee:x.employee_code,code});}}}
 onCancelPermission={code=>{void (async()=>{if(await askConfirm("ต้องการยกเลิกสิทธิ์ลงเวลานอกพื้นที่ชั่วคราวหรือไม่?",{title:"ยืนยันการยกเลิกสิทธิ์",tone:"danger",confirmLabel:"ยืนยัน"}))await run(()=>api.post(base+"/direct/unassigned/"+encodeURIComponent(code)+"/cancel",{}));})();}}
 onHistory={(employee,kind,code)=>{setError("");void fetchHistory(employee,kind,code);}}/>
 {editor&&<PermissionDialog title={editor.kind==="regular"?"แก้ไขพื้นที่ประจำ":"อนุญาตนอกพื้นที่ชั่วคราว"} busy={busy} onClose={()=>setEditor(null)}><form onSubmit={e=>{e.preventDefault();void run(()=>editor.kind==="regular"?api.put(base+"/direct/assignments/"+encodeURIComponent(editor.employee),{location_codes:selected}):editor.code?api.put(base+"/direct/unassigned/"+encodeURIComponent(editor.code),{expires_at:expiry,reason}):api.post(base+"/direct/unassigned/"+encodeURIComponent(editor.employee),{expires_at:expiry,reason}));}}>
 
 {editor.kind==="regular"?<><div className={shared.locationSearchField}><label htmlFor="site-picker-search">ค้นหาสถานที่</label><div className={shared.locationSearchControl}><input id="site-picker-search" value={pickerSearch} onChange={e=>setPickerSearch(e.target.value)} placeholder="ค้นหาสถานที่"/><span className={ui.searchIcon}><Search size={18}/></span></div></div><div className={fields.picker}>{sites.filter(s=>s.location_name.toLowerCase().includes(pickerSearch.toLowerCase())).map(s=><label key={s.location_code}><input type="checkbox" checked={selected.includes(s.location_code)} disabled={busy||(!s.is_active&&!selected.includes(s.location_code))} onChange={e=>setSelected(old=>e.target.checked?[...old,s.location_code]:old.filter(x=>x!==s.location_code))}/><MapPin size={15}/><span>{s.location_name}</span></label>)}</div></>:<>
 <label className={fields.field}>พนักงาน<select required disabled={Boolean(editor.code)||busy} value={editor.employee} onChange={e=>setEditor({...editor,employee:e.target.value})}><option value="">เลือกพนักงาน</option>{employees.map(e=><option key={e.employee_code} value={e.employee_code}>{e.employee_code} · {e.first_name} {e.last_name}</option>)}</select></label>
 <label className={fields.field}>หมดอายุ (เวลาไทย)<input required type="datetime-local" value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>
 <label className={fields.field}>เหตุผล<textarea required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
 {error&&<p role="alert" className={workspace.error}>{error}</p>}<div className={ui.footer}><button className={shared.secondary} type="button" disabled={busy} onClick={()=>setEditor(null)}>ยกเลิก</button><button className={ui.primary} disabled={busy} type="submit"><Save size={16}/>{busy?"กำลังบันทึก...":"บันทึก"}</button></div></form></PermissionDialog>}
 {history&&<PermissionDialog title={"ประวัติการแก้ไข · "+history.employee} onClose={()=>setHistory(null)}>
 {history.items.length===0&&<p>ไม่พบประวัติการแก้ไข</p>}
 {history.items.map(x=><article key={x.log_code} className={ui.historyRecord}><strong>{{SET_LOCATIONS:"แก้ไขพื้นที่ประจำ",CREATE_OUTSIDE:"เพิ่มสิทธิ์ชั่วคราว",UPDATE_OUTSIDE:"แก้ไขสิทธิ์ชั่วคราว",CANCEL_OUTSIDE:"ยกเลิกสิทธิ์ชั่วคราว",MIGRATE_ASSIGNMENT:"ย้ายข้อมูลสิทธิ์เดิม",MIGRATE_HISTORY:"ประวัติเดิม"}[x.action as "SET_LOCATIONS"]??x.action}</strong><p>{x.changed_at.replace("T"," ")} · ผู้ดำเนินการ {x.changed_by}</p>
 <div className={ui.historyGrid}>{([["ก่อนแก้ไข",x.before],["หลังแก้ไข",x.after]] as const).map(([label,value])=><section key={label} className={ui.historyCard}><strong>{label}</strong>{Array.isArray(value)?<ul>{value.filter(v=>v&&typeof v==="object").map((v,i)=><li key={i}>{sites.find(s=>s.location_code===v.location_code)?.location_name??v.location_code??"—"} · {v.is_active?"ใช้งาน":"ยกเลิก"}</li>)}</ul>:value&&typeof value==="object"?<dl>{Object.entries(value).filter(([k])=>["location_code","expires_at","reason","is_active","effective_status","legacy_action"].includes(k)).map(([k,v])=><div key={k}><dt>{({location_code:"สถานที่",expires_at:"หมดอายุ",reason:"เหตุผล",is_active:"เปิดใช้งาน",effective_status:"สถานะ",legacy_action:"การดำเนินการเดิม"} as Record<string,string>)[k]}</dt><dd>{k==="location_code"?(sites.find(s=>s.location_code===v)?.location_name??String(v)):String(v??"—")}</dd></div>)}</dl>:<p>—</p>}<details><summary>รายละเอียดข้อมูล</summary><pre className={ui.raw}>{JSON.stringify(value,null,2)}</pre></details></section>)}</div></article>)}
 <div className={ui.footer}>{history.next_before_id!==null&&<button type="button" className={shared.secondary} onClick={()=>void fetchHistory(history.employee,history.kind,history.code,history.next_before_id!)}><History size={16}/> โหลดเพิ่มเติม</button>}<button type="button" className={ui.primary} onClick={()=>setHistory(null)}>ปิด</button></div></PermissionDialog>}</>;
}
