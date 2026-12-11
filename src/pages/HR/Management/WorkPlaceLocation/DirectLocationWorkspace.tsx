import { useEffect, useState, type ReactNode } from "react";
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
 const [ready,setReady]=useState<boolean|null>(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const [employees,setEmployees]=useState<Employee[]>([]),[assignments,setAssignments]=useState<RegularAssignment[]>([]),[permissions,setPermissions]=useState<OutsidePermission[]>([]);
 const [editor,setEditor]=useState<Editor|null>(null),[selected,setSelected]=useState<string[]>([]),[expiry,setExpiry]=useState(""),[reason,setReason]=useState(""),[history,setHistory]=useState<HistoryState|null>(null);
 const load=async()=>{const [e,a,p]=await Promise.all([api.get<Employee[]>(base+"/employees"),api.get<RegularAssignment[]>(base+"/direct/assignments"),api.get<OutsidePermission[]>(base+"/direct/unassigned")]);setEmployees(e);setAssignments(a);setPermissions(p);};
 useEffect(()=>{let live=true;api.get<{ready:boolean}>(base+"/direct/status").then(async x=>{if(!live)return;setReady(x.ready);if(x.ready)await load();}).catch(e=>{if(live)setError(e instanceof Error?e.message:"โหลดข้อมูลไม่สำเร็จ");});return()=>{live=false};},[]);
 const run=async(fn:()=>Promise<unknown>)=>{if(busy)return;setBusy(true);setError("");try{await fn();await load();setEditor(null);}catch(e){setError(e instanceof Error?e.message:"บันทึกไม่สำเร็จ");}finally{setBusy(false);}};
 const fetchHistory=async(employee:string,kind:"REGULAR"|"UNASSIGNED",code?:string,before?:number)=>{
  const params=new URLSearchParams({entity_type:kind});
  if(code)params.set("entity_code",code);
  if(before!==undefined)params.set("before_id",String(before));
  try{const data=await api.get<HistoryPage>(base+"/direct/history/"+encodeURIComponent(employee)+"?"+params.toString());setHistory(old=>({...data,employee,kind,code,items:before!==undefined&&old&&old.employee===employee&&old.kind===kind&&old.code===code?[...old.items,...data.items]:data.items}));}catch(e){setError(e instanceof Error?e.message:"โหลดประวัติไม่สำเร็จ");}
 };
 const sites=locations.flatMap(l=>l.location_code?[{location_code:l.location_code,location_name:l.name,is_active:l.is_active}]:[]);
 if(ready===false)return <>{legacy}</>;
 if(ready===null)return <>{tabs}<p role="status">{error||"กำลังตรวจสอบข้อมูลสถานที่..."}</p></>;
 return <>{tabs}{error&&<p role="alert">{error}</p>}
 <Panel employees={employees} locations={sites} assignments={assignments} permissions={permissions}
 onEditLocations={employee=>{setSelected(assignments.filter(a=>a.employee_code===employee&&a.is_active).map(a=>a.location_code));setEditor({kind:"regular",employee});}}
 onAddPermission={()=>{setExpiry("");setReason("");setEditor({kind:"outside",employee:""});}}
 onEditPermission={code=>{const x=permissions.find(p=>p.unassigned_location_code===code);if(x){setExpiry(x.expires_at.replace(" ","T").slice(0,16));setReason(x.reason);setEditor({kind:"outside",employee:x.employee_code,code});}}}
 onCancelPermission={code=>{if(window.confirm("ยืนยันยกเลิกสิทธิ์?"))void run(()=>api.post(base+"/direct/unassigned/"+encodeURIComponent(code)+"/cancel",{}));}}
 onHistory={(employee,kind,code)=>{setError("");void fetchHistory(employee,kind,code);}}/>
 {editor&&<dialog open style={{position:"fixed",inset:"10% 0 auto",zIndex:1000,maxWidth:"min(90vw,560px)",maxHeight:"80vh",overflow:"auto",border:"1px solid #cbd5e1",borderRadius:12,padding:20}}><form onSubmit={e=>{e.preventDefault();void run(()=>editor.kind==="regular"?api.put(base+"/direct/assignments/"+encodeURIComponent(editor.employee),{location_codes:selected}):editor.code?api.put(base+"/direct/unassigned/"+encodeURIComponent(editor.code),{expires_at:expiry,reason}):api.post(base+"/direct/unassigned/"+encodeURIComponent(editor.employee),{expires_at:expiry,reason}));}}>
 <h2>{editor.kind==="regular"?"แก้ไขพื้นที่ประจำ":"อนุญาตนอกพื้นที่ชั่วคราว"}</h2>
 {editor.kind==="regular"?sites.map(s=><label key={s.location_code} style={{display:"block",padding:8}}><input type="checkbox" checked={selected.includes(s.location_code)} disabled={busy||(!s.is_active&&!selected.includes(s.location_code))} onChange={e=>setSelected(old=>e.target.checked?[...old,s.location_code]:old.filter(x=>x!==s.location_code))}/>{s.location_name}</label>):<>
 <label>พนักงาน<select required disabled={Boolean(editor.code)||busy} value={editor.employee} onChange={e=>setEditor({...editor,employee:e.target.value})}><option value="">เลือกพนักงาน</option>{employees.map(e=><option key={e.employee_code} value={e.employee_code}>{e.employee_code} · {e.first_name} {e.last_name}</option>)}</select></label>
 <label style={{display:"block"}}>หมดอายุ (เวลาไทย)<input required type="datetime-local" value={expiry} onChange={e=>setExpiry(e.target.value)}/></label>
 <label style={{display:"block"}}>เหตุผล<textarea required maxLength={1000} value={reason} onChange={e=>setReason(e.target.value)}/></label></>}
 {error&&<p role="alert">{error}</p>}<button type="button" disabled={busy} onClick={()=>setEditor(null)}>ยกเลิก</button> <button disabled={busy} type="submit">บันทึก</button></form></dialog>}
 {history&&<dialog open style={{position:"fixed",inset:"8% 0 auto",zIndex:1000,width:"min(92vw,780px)",maxHeight:"82vh",overflow:"auto",border:"1px solid #cbd5e1",borderRadius:12,padding:20}}><h2>ประวัติการแก้ไข · {history.employee}</h2>
 {history.items.length===0&&<p>ไม่พบประวัติการแก้ไข</p>}
 {history.items.map(x=><article key={x.log_code} style={{borderBottom:"1px solid #dce4eb",padding:"12px 0"}}><strong>{{SET_LOCATIONS:"แก้ไขพื้นที่ประจำ",CREATE_OUTSIDE:"เพิ่มสิทธิ์ชั่วคราว",UPDATE_OUTSIDE:"แก้ไขสิทธิ์ชั่วคราว",CANCEL_OUTSIDE:"ยกเลิกสิทธิ์ชั่วคราว",MIGRATE_ASSIGNMENT:"ย้ายข้อมูลสิทธิ์เดิม",MIGRATE_HISTORY:"ประวัติเดิม"}[x.action as "SET_LOCATIONS"]??x.action}</strong><p>{x.changed_at.replace("T"," ")} · ผู้ดำเนินการ {x.changed_by}</p>
 <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>{([["ก่อนแก้ไข",x.before],["หลังแก้ไข",x.after]] as const).map(([label,value])=><section key={label} style={{background:"#f1f5f9",padding:10,borderRadius:6}}><strong>{label}</strong>{Array.isArray(value)?<ul>{value.filter(v=>v&&typeof v==="object").map((v,i)=><li key={i}>{sites.find(s=>s.location_code===v.location_code)?.location_name??v.location_code??"—"} · {v.is_active?"ใช้งาน":"ยกเลิก"}</li>)}</ul>:value&&typeof value==="object"?<dl>{Object.entries(value).filter(([k])=>["location_code","expires_at","reason","is_active","effective_status","legacy_action"].includes(k)).map(([k,v])=><div key={k}><dt>{({location_code:"สถานที่",expires_at:"หมดอายุ",reason:"เหตุผล",is_active:"เปิดใช้งาน",effective_status:"สถานะ",legacy_action:"การดำเนินการเดิม"} as Record<string,string>)[k]}</dt><dd>{k==="location_code"?(sites.find(s=>s.location_code===v)?.location_name??String(v)):String(v??"—")}</dd></div>)}</dl>:<p>—</p>}<details><summary>รายละเอียดข้อมูล</summary><pre style={{whiteSpace:"pre-wrap",overflowWrap:"anywhere"}}>{JSON.stringify(value,null,2)}</pre></details></section>)}</div></article>)}
 {history.next_before_id!==null&&<button onClick={()=>void fetchHistory(history.employee,history.kind,history.code,history.next_before_id!)}>โหลดเพิ่มเติม</button>} <button onClick={()=>setHistory(null)}>ปิด</button></dialog>}</>;
}
