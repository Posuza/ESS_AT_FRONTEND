import { useState } from "react";
import { ChevronDown, ChevronRight, MapPin, UserRound, History } from "lucide-react";
import DatePicker from "@/components/DatePicker/DatePicker";
import api from "@/lib/api";
import type { HRLocation } from "./WorkPlaceLocation";
import ui from "./LocationAssignments.module.css";

type Assignment = {assignment_code:string;group_code:string;start_date:string;end_date:string;location_codes:string[];employee_codes:string[];status:string;permission_status?:"NORMAL"|"ABNORMAL"};
type Group = {group_code:string;name:string;employee_codes:string[]};
type Rule = {location_code:string;employee_code:string;source_code:string|null;start_date:string;end_date:string;permission_status:"NORMAL"|"ABNORMAL";enabled:boolean};
type Props = {group:Group;assignments:Assignment[];locations:HRLocation[];employeeName:(code:string)=>string;today:string;onSaved:()=>Promise<void>;onHistory:(code:string)=>void;readOnly?:boolean};
const key=(r:Rule)=>JSON.stringify([r.source_code,r.location_code,r.employee_code]);
function initialRules(p:Props):Rule[]{
 const rules:Rule[]=[];
 for(const a of p.assignments.filter(a=>a.group_code===p.group.group_code&&["ACTIVE","UPCOMING"].includes(a.status))){
  for(const location_code of a.location_codes)for(const employee_code of a.employee_codes)rules.push({location_code,employee_code,source_code:a.assignment_code,start_date:a.start_date,end_date:a.end_date,permission_status:a.permission_status??"NORMAL",enabled:true});
 }
 for(const l of p.locations)if(l.location_code&&l.is_active)for(const employee_code of p.group.employee_codes)if(!rules.some(r=>r.location_code===l.location_code&&r.employee_code===employee_code))rules.push({location_code:l.location_code,employee_code,source_code:null,start_date:p.today,end_date:p.today,permission_status:"NORMAL",enabled:false});
 return rules;
}
export default function IndividualLocationRules(p:Props){
 const [original]=useState(()=>initialRules(p)),[rules,setRules]=useState(()=>initialRules(p));
 const [expanded,setExpanded]=useState<string[]>([]),[search,setSearch]=useState(""),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const patch=(r:Rule,values:Partial<Rule>)=>setRules(old=>old.map(x=>key(x)===key(r)?{...x,...values}:x));
 const changed=rules.filter(r=>{const o=original.find(x=>key(x)===key(r));return JSON.stringify(r)!==JSON.stringify(o)&&(r.enabled||r.source_code)});
 const save=async()=>{if(!changed.length||!reason.trim()||busy)return;setBusy(true);setError("");try{await api.put("/hr/user-location-assignments/groups/"+encodeURIComponent(p.group.group_code)+"/individual-rules",{rules:changed,reason});await p.onSaved();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 const codes=[...new Set(rules.map(r=>r.location_code))].filter(c=>(c+" "+(p.locations.find(l=>l.location_code===c)?.name??"")).toLowerCase().includes(search.toLowerCase()));
 const history=p.assignments.filter(a=>a.group_code===p.group.group_code);
 return <section className={ui.ruleSection}>
  <h3><MapPin size={18}/> กำหนดสิทธิ์แยกตามสถานที่</h3>
  <label className={ui.field}>ค้นหาสถานที่<input type="search" value={search} onChange={e=>setSearch(e.target.value)} placeholder="ค้นหารหัสหรือชื่อ"/></label>
  {error&&<p role="alert">{error}</p>}
  {codes.map(code=>{const rows=rules.filter(r=>r.location_code===code);const open=expanded.includes(code);return <article key={code} className={ui.ruleLocation}>
   <button type="button" className={ui.ruleHeading} onClick={()=>setExpanded(old=>open?old.filter(x=>x!==code):[...old,code])} aria-expanded={open}><MapPin size={19}/><span><strong>{p.locations.find(l=>l.location_code===code)?.name??code}</strong><small>{code} · {new Set(rows.filter(r=>r.enabled).map(r=>r.employee_code)).size} คน</small></span>{open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>
   {open&&<div className={ui.ruleBody}>
    <div className={ui.ruleTableHead}><span>พนักงาน</span><span>สถานะ</span><span>วันที่เริ่มต้น</span><span>วันที่สิ้นสุด</span></div>
    {rows.map(r=>{const locked=!!r.source_code&&r.start_date<=p.today;const member=p.group.employee_codes.includes(r.employee_code);return <div className={ui.ruleRow} key={key(r)}>
      <label className={ui.rulePerson}><input type="checkbox" checked={r.enabled} disabled={busy||p.readOnly||(!member&&!r.enabled)} onChange={e=>patch(r,{enabled:e.target.checked})}/><UserRound size={16}/><span>{p.employeeName(r.employee_code)}{r.source_code&&<small>{r.source_code}</small>}</span></label>
      <label className={ui.ruleStatus}><span>สถานะ</span><select disabled={!r.enabled||busy||p.readOnly||!member} value={r.permission_status} onChange={e=>patch(r,{permission_status:e.target.value as Rule["permission_status"]})}><option value="NORMAL">ปกติ</option><option value="ABNORMAL">ไม่ปกติ</option></select></label>
      <div><DatePicker label="วันที่เริ่มต้น" value={r.start_date} minDate={locked?r.start_date:p.today} maxDate={locked||p.readOnly||!r.enabled||busy||!member?r.start_date:undefined} onChange={v=>{if(!locked&&!p.readOnly&&r.enabled&&!busy&&member)patch(r,{start_date:v,end_date:r.end_date<v?v:r.end_date});}}/></div>
      <div><DatePicker label="วันที่สิ้นสุด" value={r.end_date} minDate={p.readOnly||!r.enabled||busy||!member?r.end_date:r.start_date} maxDate={p.readOnly||!r.enabled||busy||!member?r.end_date:undefined} onChange={v=>{if(!p.readOnly&&r.enabled&&!busy&&member)patch(r,{end_date:v});}}/></div>
     </div>})}
    {!p.readOnly&&<div className={ui.ruleActions}><button type="button" disabled={busy} onClick={()=>setRules(old=>old.map(r=>r.location_code===code&&p.group.employee_codes.includes(r.employee_code)?{...r,enabled:true}:r))}>เลือกทั้งหมด</button><button type="button" disabled={busy} onClick={()=>setRules(old=>old.map(r=>r.location_code===code?{...r,enabled:false}:r))}>ล้างทั้งหมด</button></div>}
   </div>}
  </article>})}
  {!p.readOnly&&<><label className={ui.field}>เหตุผลในการดำเนินการ *<textarea value={reason} maxLength={1000} rows={3} onChange={e=>setReason(e.target.value)}/></label><div className={ui.ruleActions}><button type="button" disabled={busy||!changed.length||!reason.trim()||changed.some(r=>r.enabled&&(!r.start_date||!r.end_date||r.end_date<r.start_date||r.end_date<p.today))} onClick={()=>void save()}>{busy?"กำลังบันทึก":"บันทึกสิทธิ์สถานที่"} ({changed.length})</button></div></>}
  <details><summary>ประวัติการกำหนดสิทธิ์ ({history.length})</summary>{history.map(a=><button key={a.assignment_code} type="button" className={ui.ruleHistory} onClick={()=>p.onHistory(a.assignment_code)}><History size={14}/> {a.assignment_code} · {a.start_date} – {a.end_date} · {a.status}</button>)}</details>
 </section>
}
