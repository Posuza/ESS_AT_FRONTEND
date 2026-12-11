import { useEffect, useState, useRef, type ReactNode } from "react";
import { X, Search, Save, History } from "lucide-react";
import DatePicker from "@/components/DatePicker/DatePicker";
import ShiftClockSelect from "@/components/Management/Modal/ShiftClockSelect";
import { IoMdPin } from "react-icons/io";
import ReadinessSuccessModal from "@/components/Modal/ReadinessSuccessModal";
import DismissibleNotice from "@/components/Management/DismissibleNotice";
import shared from "./WorkPlaceLocation.module.css";
import ui from "./LocationAuthorizationPanel.module.css";
import fields from "./LocationAssignments.module.css";
import workspace from "@/components/Management/Workspace.module.css";
function PermissionDialog({title,children,onClose,busy=false,fixedPicker=false,compact=false}:{title:string;children:ReactNode;onClose:()=>void;busy?:boolean;fixedPicker?:boolean;compact?:boolean}){
 const ref=useRef<HTMLDialogElement>(null);
 useEffect(()=>{const d=ref.current;if(d&&!d.open)d.showModal();return()=>{if(d?.open)d.close();};},[]);
 return <dialog ref={ref} className={`${shared.dialog} ${ui.dialog} ${fixedPicker?ui.fixedPickerDialog:""} ${compact?ui.compactDialog:""}`} aria-label={title} onCancel={e=>{e.preventDefault();if(!busy)onClose();}}>
 <header className={`${shared.header} ${ui.dialogHeader}`}><h2>{title}</h2><button className={ui.dialogClose} type="button" disabled={busy} onClick={onClose} aria-label="ปิด"><X size={20}/></button></header><div className={`${shared.body} ${ui.dialogBody}`}>{children}</div></dialog>;
}
import api from "@/lib/api";
import Panel, { type RegularAssignment, type OutsidePermission } from "./LocationAuthorizationPanel";
import type { HRLocation } from "./WorkPlaceLocation";
const base="/hr/user-location-assignments";
type Employee={employee_code:string;first_name:string;last_name:string};
import LocationPermissionHistory, { type HistoryEvent } from "./LocationPermissionHistory";
type HistoryPage={items:HistoryEvent[];next_before_id:number|null};
type HistoryState=HistoryPage&{employee:string;kind:"REGULAR"|"UNASSIGNED";code?:string};
type Editor={kind:"regular"|"outside";employee:string;code?:string};
export default function DirectLocationWorkspace({locations,tabs,legacy}:{locations:HRLocation[];tabs:ReactNode;legacy:ReactNode}){
 const [confirmRevoke,setConfirmRevoke]=useState(false);
 const [notice,setNotice]=useState(""),[pickerSearch,setPickerSearch]=useState("");
 const [ready,setReady]=useState<boolean|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [employees,setEmployees]=useState<Employee[]>([]),[assignments,setAssignments]=useState<RegularAssignment[]>([]),[permissions,setPermissions]=useState<OutsidePermission[]>([]);
 const [editor,setEditor]=useState<Editor|null>(null),[selected,setSelected]=useState<string[]>([]),[expiry,setExpiry]=useState(""),[effectiveFrom,setEffectiveFrom]=useState(""),[reason,setReason]=useState(""),[history,setHistory]=useState<HistoryState|null>(null);
 const bangkokMinute=()=>new Date(Date.now()+7*3600000).toISOString().slice(0,16);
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
 onAddPermission={()=>{setConfirmRevoke(false);setError("");setEffectiveFrom(bangkokMinute());setExpiry("");setReason("");setEditor({kind:"outside",employee:""});}}
 onEditPermission={code=>{setConfirmRevoke(false);setError("");const x=permissions.find(p=>p.unassigned_location_code===code);if(x){setEffectiveFrom(x.effective_from.replace(" ","T"));setExpiry(x.effective_to.replace(" ","T"));setReason(x.reason);setEditor({kind:"outside",employee:x.employee_code,code});}}}
 onHistory={(employee,kind,code)=>{setError("");void fetchHistory(employee,kind,code);}}/>
 {editor&&<PermissionDialog title={editor.kind==="regular"?"แก้ไขพื้นที่ประจำ":editor.code?"แก้ไขสิทธิ์นอกพื้นที่ชั่วคราว":"อนุญาตนอกพื้นที่ชั่วคราว"} busy={busy} fixedPicker={editor.kind==="regular"} compact={editor.kind==="outside"} onClose={()=>setEditor(null)}><form className={editor.kind==="regular"?ui.fixedPickerForm:ui.outsideForm} onSubmit={e=>{e.preventDefault();if(editor.kind==="outside"&&(!editor.employee||!effectiveFrom||!expiry||new Date(expiry)<=new Date(effectiveFrom)||!reason.trim())){setError("กรุณาระบุพนักงาน ช่วงเวลา และเหตุผลให้ครบถ้วน");return;}void run(()=>editor.kind==="regular"?api.put(base+"/direct/assignments/"+encodeURIComponent(editor.employee),{location_codes:selected}):editor.code?api.put(base+"/direct/unassigned/"+encodeURIComponent(editor.code),{effective_from:effectiveFrom,effective_to:expiry,reason}):api.post(base+"/direct/unassigned/"+encodeURIComponent(editor.employee),{effective_from:effectiveFrom,effective_to:expiry,reason}));}}>
 
 {editor.kind==="regular"?<><div className={shared.locationSearchField}><label htmlFor="site-picker-search">ค้นหาสถานที่</label><div className={shared.locationSearchControl}><input id="site-picker-search" value={pickerSearch} onChange={e=>setPickerSearch(e.target.value)} placeholder="ค้นหาสถานที่"/><span className={ui.searchIcon}><Search size={18}/></span></div></div><div className={ui.pickerTableWrap}><table className={ui.pickerTable}><thead><tr><th scope="col" className={ui.checkCell}>เลือก</th><th scope="col">สถานที่</th></tr></thead><tbody>{sites.filter(s=>s.location_name.toLowerCase().includes(pickerSearch.trim().toLowerCase())).sort((a,b)=>Number(selected.includes(b.location_code))-Number(selected.includes(a.location_code))||a.location_name.localeCompare(b.location_name,"th")).map(s=><tr key={s.location_code} data-selected={selected.includes(s.location_code)}><td className={ui.checkCell}><input id={"site-option-"+s.location_code} type="checkbox" aria-label={s.location_name} checked={selected.includes(s.location_code)} disabled={busy||(!s.is_active&&!selected.includes(s.location_code))} onChange={e=>setSelected(old=>e.target.checked?[...old,s.location_code]:old.filter(x=>x!==s.location_code))}/></td><td><label htmlFor={"site-option-"+s.location_code} className={ui.pickerLocation}><IoMdPin size={14} aria-hidden="true"/><span>{s.location_name}{!s.is_active&&<small className={ui.pickerInactive}> (ปิดใช้งาน)</small>}</span></label></td></tr>)}{!sites.some(s=>s.location_name.toLowerCase().includes(pickerSearch.trim().toLowerCase()))&&<tr><td colSpan={2} className={ui.empty}>ไม่พบสถานที่</td></tr>}</tbody></table></div></>:<>
 <label className={fields.field}>พนักงาน<select required disabled={Boolean(editor.code)||busy} value={editor.employee} onChange={e=>setEditor({...editor,employee:e.target.value})}><option value="">เลือกพนักงาน</option>{employees.map(e=><option key={e.employee_code} value={e.employee_code}>{e.employee_code} · {e.first_name} {e.last_name}</option>)}</select></label>
 <div className={ui.periodField}><span>เริ่มอนุญาต (เวลาไทย)</span><div className={ui.periodInputs}>
 {editor.code&&permissions.find(p=>p.unassigned_location_code===editor.code)?.effective_status==="ACTIVE"?<div className={ui.lockedDate}>{effectiveFrom.slice(0,10).split("-").reverse().join("/").replace(/(\d{4})$/,y=>String(Number(y)+543))}</div>:<DatePicker label="วันที่เริ่มอนุญาต" hideLabel value={effectiveFrom.slice(0,10)} minDate={bangkokMinute().slice(0,10)} onChange={date=>setEffectiveFrom(date+"T"+(effectiveFrom.slice(11)||"00:00"))}/>}
 <ShiftClockSelect value={effectiveFrom.slice(11,16)} onChange={e=>setEffectiveFrom((effectiveFrom.slice(0,10)||bangkokMinute().slice(0,10))+"T"+e.target.value)} disabled={busy||Boolean(editor.code&&permissions.find(p=>p.unassigned_location_code===editor.code)?.effective_status==="ACTIVE")} aria-label="เวลาเริ่มอนุญาต" showIcon style={{border:"1px solid #cbd5e1",background:"#fff"}}/>
 </div></div>
 <div className={ui.periodField}><span>สิ้นสุดการอนุญาต (เวลาไทย)</span><div className={ui.periodInputs}>
 <DatePicker label="วันที่สิ้นสุดการอนุญาต" hideLabel value={expiry.slice(0,10)} minDate={effectiveFrom.slice(0,10)||bangkokMinute().slice(0,10)} onChange={date=>setExpiry(date+"T"+(expiry.slice(11)||"18:00"))}/>
 <ShiftClockSelect value={expiry.slice(11,16)} onChange={e=>setExpiry((expiry.slice(0,10)||effectiveFrom.slice(0,10)||bangkokMinute().slice(0,10))+"T"+e.target.value)} disabled={busy} aria-label="เวลาสิ้นสุดการอนุญาต" showIcon style={{border:"1px solid #cbd5e1",background:"#fff"}}/>
 </div></div>
 <label className={fields.field}>เหตุผล<textarea required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
 {editor.kind==="outside"&&editor.code&&<div className={ui.revokeArea}>{confirmRevoke?<><p role="alert">ยืนยันการยกเลิกสิทธิ์นี้หรือไม่?</p><div className={ui.revokeActions}><button type="button" disabled={busy} onClick={()=>setConfirmRevoke(false)}>ไม่ยกเลิก</button><button type="button" disabled={busy} className={ui.revokeLink} onClick={()=>void run(()=>api.post(base+"/direct/unassigned/"+encodeURIComponent(editor.code!)+"/cancel",{}))}>ยืนยันยกเลิกสิทธิ์</button></div></>:<button type="button" disabled={busy} className={ui.revokeLink} onClick={()=>setConfirmRevoke(true)}>ยกเลิกสิทธิ์</button>}</div>}
 {error&&<p role="alert" className={workspace.error}>{error}</p>}<div className={ui.footer}><button className={shared.secondary} type="button" disabled={busy} onClick={()=>setEditor(null)}>ยกเลิก</button><button className={ui.primary} disabled={busy||(editor.kind==="outside"&&confirmRevoke)} type="submit"><Save size={16}/>{busy?"กำลังบันทึก...":"บันทึก"}</button></div></form></PermissionDialog>}
 {history&&<PermissionDialog title={"ประวัติการแก้ไข · "+history.employee} onClose={()=>setHistory(null)}>
 <LocationPermissionHistory logs={history.items} locationName={code=>sites.find(s=>s.location_code===code)?.location_name??code} actorName={code=>{const e=employees.find(x=>x.employee_code===code);return e?`${code} · ${e.first_name??""} ${e.last_name??""}`:code;}}/>
 {history.next_before_id!==null&&<div className={ui.footer}><button type="button" className={shared.secondary} onClick={()=>void fetchHistory(history.employee,history.kind,history.code,history.next_before_id!)}><History size={16}/> โหลดเพิ่มเติม</button></div>}</PermissionDialog>}</>;
}
