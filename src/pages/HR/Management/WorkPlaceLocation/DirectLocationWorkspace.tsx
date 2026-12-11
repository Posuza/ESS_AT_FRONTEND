import { useEffect, useState, type ReactNode } from "react";
import api from "@/lib/api";
import Panel, { type RegularAssignment, type OutsidePermission } from "./LocationAuthorizationPanel";
import type { HRLocation } from "./WorkPlaceLocation";
const base="/hr/user-location-assignments";
type Employee={employee_code:string;first_name:string;last_name:string};
type Editor={kind:"regular"|"outside";employee:string;code?:string};
export default function DirectLocationWorkspace({locations,tabs,legacy}:{locations:HRLocation[];tabs:ReactNode;legacy:ReactNode}){
 const [ready,setReady]=useState<boolean|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [employees,setEmployees]=useState<Employee[]>([]),[assignments,setAssignments]=useState<RegularAssignment[]>([]),[permissions,setPermissions]=useState<OutsidePermission[]>([]);
 const [editor,setEditor]=useState<Editor|null>(null),[selected,setSelected]=useState<string[]>([]),[expiry,setExpiry]=useState(""),[reason,setReason]=useState(""),[history,setHistory]=useState<unknown[]|null>(null);
 const load=async()=>{const [e,a,p]=await Promise.all([api.get<Employee[]>(base+"/employees"),api.get<RegularAssignment[]>(base+"/direct/assignments"),api.get<OutsidePermission[]>(base+"/direct/unassigned")]);setEmployees(e);setAssignments(a);setPermissions(p);};
 useEffect(()=>{let live=true;api.get<{ready:boolean}>(base+"/direct/status").then(async x=>{if(!live)return;setReady(x.ready);if(x.ready)await load();}).catch(e=>{if(live)setError(e instanceof Error?e.message:"โหลดข้อมูลไม่สำเร็จ");});return()=>{live=false};},[]);
 const run=async(fn:()=>Promise<unknown>)=>{if(busy)return;setBusy(true);setError("");try{await fn();await load();setEditor(null);}catch(e){setError(e instanceof Error?e.message:"บันทึกไม่สำเร็จ");}finally{setBusy(false);}};
 const sites=locations.flatMap(l=>l.location_code?[{location_code:l.location_code,location_name:l.name,is_active:l.is_active}]:[]);
 if(ready===false)return <>{legacy}</>;
 if(ready===null)return <>{tabs}<p role="status">{error||"กำลังตรวจสอบข้อมูลสถานที่..."}</p></>;
 return <>{tabs}{error&&<p role="alert">{error}</p>}
 <Panel employees={employees} locations={sites} assignments={assignments} permissions={permissions}
 onEditLocations={employee=>{setSelected(assignments.filter(a=>a.employee_code===employee&&a.is_active).map(a=>a.location_code));setEditor({kind:"regular",employee});}}
 onAddPermission={()=>{setExpiry("");setReason("");setEditor({kind:"outside",employee:""});}}
 onEditPermission={code=>{const x=permissions.find(p=>p.unassigned_location_code===code);if(x){setExpiry(x.expires_at.replace(" ","T").slice(0,16));setReason(x.reason);setEditor({kind:"outside",employee:x.employee_code,code});}}}
 onCancelPermission={code=>{if(window.confirm("ยืนยันยกเลิกสิทธิ์?"))void run(()=>api.post(base+"/direct/unassigned/"+encodeURIComponent(code)+"/cancel",{}));}}
 onHistory={employee=>{setError("");api.get<unknown[]>(base+"/direct/history/"+encodeURIComponent(employee)).then(setHistory).catch(e=>setError(String(e)));}}/>
 {editor&&<dialog open style={{position:"fixed",inset:"10% 0 auto",zIndex:1000,maxWidth:"min(90vw,560px)",maxHeight:"80vh",overflow:"auto",border:"1px solid #cbd5e1",borderRadius:12,padding:20}}><form onSubmit={e=>{e.preventDefault();void run(()=>editor.kind==="regular"?api.put(base+"/direct/assignments/"+encodeURIComponent(editor.employee),{location_codes:selected}):editor.code?api.put(base+"/direct/unassigned/"+encodeURIComponent(editor.code),{expires_at:expiry,reason}):api.post(base+"/direct/unassigned/"+encodeURIComponent(editor.employee),{expires_at:expiry,reason}));}}>
 <h2>{editor.kind==="regular"?"แก้ไขพื้นที่ประจำ":"อนุญาตนอกพื้นที่ชั่วคราว"}</h2>
 {editor.kind==="regular"?sites.map(s=><label key={s.location_code} style={{display:"block",padding:8}}><input type="checkbox" checked={selected.includes(s.location_code)} disabled={busy||(!s.is_active&&!selected.includes(s.location_code))} onChange={e=>setSelected(old=>e.target.checked?[...old,s.location_code]:old.filter(x=>x!==s.location_code))}/>{s.location_name}</label>):<>
 <label>พนักงาน<select required disabled={Boolean(editor.code)||busy} value={editor.employee} onChange={e=>setEditor({...editor,employee:e.target.value})}><option value="">เลือกพนักงาน</option>{employees.map(e=><option key={e.employee_code} value={e.employee_code}>{e.employee_code} · {e.first_name} {e.last_name}</option>)}</select></label>
 <label style={{display:"block"}}>หมดอายุ (เวลาไทย)<input required type="datetime-local" value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>
 <label style={{display:"block"}}>เหตุผล<textarea required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
 {error&&<p role="alert">{error}</p>}<button type="button" disabled={busy} onClick={()=>setEditor(null)}>ยกเลิก</button> <button disabled={busy} type="submit">บันทึก</button></form></dialog>}
 {history&&<dialog open style={{position:"fixed",inset:"10% 0 auto",zIndex:1000,maxWidth:"90vw",maxHeight:"80vh",overflow:"auto"}}><h2>ประวัติการอนุญาต</h2>{history.map((x,i)=><pre key={i} style={{whiteSpace:"pre-wrap"}}>{JSON.stringify(x,null,2)}</pre>)}<button onClick={()=>setHistory(null)}>ปิด</button></dialog>}</>;
}
