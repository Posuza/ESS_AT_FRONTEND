import { locationAssignmentsPath } from "@/services/locationAssignments.service";
import { currentManagementArea } from "@/services/managementAccess.service";
import { locationStatusStyle } from "@/lib/locationStatus";
import DismissibleNotice from "@/components/Management/DismissibleNotice";
import { useState } from "react";
import { ChevronDown, ChevronRight, MapPin, Plus, Search, X, Trash2, UserPlus } from "lucide-react";
import { BsPersonCircle } from "react-icons/bs";
import DatePicker from "@/components/DatePicker/DatePicker";
import api from "@/lib/api";
import type { HRLocation } from "./WorkPlaceLocation";
import ui from "./LocationAssignments.module.css";
import pageStyle from "@/pages/Organization/Management/WorkPlaceLocation/SingleWorkPlaceLocation.module.css";
import styles from "./WorkPlaceLocation.module.css";

type Assignment = {assignment_code:string;group_code:string;start_date:string;end_date:string;location_codes:string[];employee_codes:string[];status:string;permission_status?:"NORMAL"|"ABNORMAL"|"TEMPORARY"|"SPECIAL"};
type Group = {group_code:string;name:string;employee_codes:string[]};
type Rule = {location_code:string;employee_code:string;source_code:string|null;start_date:string;end_date:string;permission_status:"NORMAL"|"ABNORMAL"|"TEMPORARY"|"SPECIAL";enabled:boolean};
type Props = {group:Group;assignments:Assignment[];locations:HRLocation[];employeeName:(code:string)=>string;today:string;onSaved:()=>Promise<void>;onCancel:()=>void;readOnly?:boolean;createName?:string};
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
 const [groupName,setGroupName]=useState(p.group.name);
 const renaming=p.createName===undefined&&!p.readOnly&&groupName.trim()!==p.group.name;
 const hasChanges=(count:number)=>count>0||renaming;
 const [original]=useState(()=>initialRules(p)),[rules,setRules]=useState(()=>initialRules(p));
 const [visibleCodes,setVisibleCodes]=useState(()=>[...new Set(original.filter(r=>r.enabled).map(r=>r.location_code))]);
 const [locationPicker,setLocationPicker]=useState(false),[pickerSearch,setPickerSearch]=useState("");
 const [memberPicker,setMemberPicker]=useState<string|null>(null),[memberSearch,setMemberSearch]=useState("");
 const [expanded,setExpanded]=useState<string[]>([]),[search,setSearch]=useState(""),[reason,setReason]=useState(""),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const patch=(r:Rule,values:Partial<Rule>)=>setRules(old=>old.map(x=>key(x)===key(r)?{...x,...values}:x));
 const changed=rules.filter(r=>{const o=original.find(x=>key(x)===key(r));return JSON.stringify(r)!==JSON.stringify(o)&&(r.enabled||r.source_code)});
 const save=async()=>{if(!hasChanges(changed.length)||!reason.trim()||busy||(p.createName===undefined&&!groupName.trim())||(p.createName!==undefined&&!p.createName.trim()))return;setBusy(true);setError("");try{if(p.createName!==undefined){await api.post(`${locationAssignmentsPath(currentManagementArea())}/groups-with-rules`,{name:p.createName.trim(),rules:changed.filter(r=>r.enabled),reason});}else{await api.put(`${locationAssignmentsPath(currentManagementArea())}/groups/`+encodeURIComponent(p.group.group_code)+"/individual-rules",{rules:changed,reason,...(renaming?{name:groupName.trim()}:{})});}await p.onSaved();}catch(e){setError(e instanceof Error?e.message:String(e));}finally{setBusy(false);}};
 const codes=visibleCodes.filter(c=>(c+" "+(p.locations.find(l=>l.location_code===c)?.name??"")).toLowerCase().includes(search.toLowerCase()));
 const addLocation=(code:string)=>{setVisibleCodes(old=>old.includes(code)?old:[...old,code]);setExpanded(old=>old.includes(code)?old:[...old,code]);setLocationPicker(false);setPickerSearch("");setSearch("");};
 const removeLocation=(code:string)=>{setRules(old=>old.map(r=>r.location_code===code?{...r,enabled:false}:r));setVisibleCodes(old=>old.filter(x=>x!==code));setMemberPicker(null);};
 const searchControl=(id:string,value:string,change:(v:string)=>void,label:string)=><div className={styles.locationSearchField}><label htmlFor={id}>{label}</label><div className={styles.locationSearchControl}><input id={id} type="search" value={value} onChange={e=>change(e.target.value)} placeholder="ค้นหารหัสหรือชื่อ"/>{value&&<button type="button" className={styles.locationClear} onClick={()=>change("")} aria-label="ล้าง"><X size={15}/></button>}<button type="button" className={styles.locationSearchButton} onClick={()=>document.getElementById(id)?.focus()} aria-label="ค้นหา"><Search size={20}/></button></div></div>;
 return <section className={ui.ruleSection}>
  {!p.readOnly&&p.createName===undefined&&<label className={ui.field}>ชื่อกลุ่มพนักงาน *<input required maxLength={150} value={groupName} disabled={busy} onChange={e=>setGroupName(e.target.value)}/></label>}
  <h3><MapPin size={18}/> กำหนดสิทธิ์แยกตามสถานที่</h3>
  <div className={ui.ruleToolbar}>{searchControl("rule-site-search",search,setSearch,"ค้นหาสถานที่")}{!p.readOnly&&<button type="button" className={styles.locationAdd} disabled={busy} onClick={()=>{setLocationPicker(v=>!v);setPickerSearch("");}} aria-label="เพิ่มสถานที่" title="เพิ่มสถานที่"><Plus size={20}/></button>}</div>
  {locationPicker&&!p.readOnly&&<div className={ui.memberPanel}>{searchControl("rule-add-site",pickerSearch,setPickerSearch,"เพิ่มสถานที่")}{p.locations.filter(l=>l.is_active&&l.location_code&&!visibleCodes.includes(l.location_code)&&((l.location_code??"")+" "+l.name).toLowerCase().includes(pickerSearch.toLowerCase())).map(l=><button type="button" key={l.location_code} className={ui.rulePickerItem} disabled={busy} onClick={()=>addLocation(l.location_code!)}><MapPin size={16}/><span>{l.location_code} · {l.name}</span><Plus size={16}/></button>)}</div>}
  {!codes.length&&<p className={styles.locationEmpty}>ไม่พบสถานที่ที่กำหนดสิทธิ์</p>}
  {error&&<DismissibleNotice role="alert" message={error}>{error}</DismissibleNotice>}
  {codes.map(code=>{const rows=rules.filter(r=>r.location_code===code);const open=expanded.includes(code);return <article key={code} className={ui.ruleLocation}>
   <div className={ui.ruleHeadingWrap} data-expanded={open}><button type="button" className={ui.ruleHeading} onClick={()=>setExpanded(old=>open?old.filter(x=>x!==code):[...old,code])} aria-expanded={open}><MapPin size={19}/><span><strong>{p.locations.find(l=>l.location_code===code)?.name??code}</strong><small>{code} · {new Set(rows.filter(r=>r.enabled).map(r=>r.employee_code)).size} คน</small></span>{open?<ChevronDown size={18}/>:<ChevronRight size={18}/>}</button>{!p.readOnly&&<button type="button" className={ui.ruleRemove} disabled={busy} onClick={()=>removeLocation(code)} title="นำสถานที่ออก" aria-label="นำสถานที่ออก"><Trash2 size={17}/></button>}</div>
   {open&&<div className={ui.ruleBody}>
    {!p.readOnly&&<div className={ui.ruleToolbar}>{searchControl("rule-add-member-"+code,memberPicker===code?memberSearch:"",v=>{setMemberPicker(code);setMemberSearch(v);},"ค้นหาเพื่อเพิ่มพนักงาน")}<button type="button" className={styles.locationAdd} disabled={busy} onClick={()=>{setMemberPicker(memberPicker===code?null:code);setMemberSearch("");}} aria-label="เพิ่มพนักงาน" title="เพิ่มพนักงาน"><UserPlus size={19}/></button></div>}
    {memberPicker===code&&!p.readOnly&&<div className={ui.memberPanel}>{rows.filter(r=>!r.enabled&&p.group.employee_codes.includes(r.employee_code)&&p.employeeName(r.employee_code).toLowerCase().includes(memberSearch.toLowerCase())).map(r=><button key={key(r)} type="button" className={ui.rulePickerItem} disabled={busy} onClick={()=>patch(r,{enabled:true})}><BsPersonCircle size={18} aria-hidden="true"/><span>{p.employeeName(r.employee_code)}</span><Plus size={16}/></button>)}</div>}
    <div className={ui.ruleTableHead} data-readonly={Boolean(p.readOnly)}><span>พนักงาน</span><span>สถานะ</span><span>วันที่เริ่มต้น</span><span>วันที่สิ้นสุด</span>{!p.readOnly&&<span>จัดการ</span>}</div>
    {rows.filter(r=>r.enabled).map(r=>{const locked=!!r.source_code&&r.start_date<=p.today;const member=p.group.employee_codes.includes(r.employee_code);return <div className={ui.ruleRow} data-readonly={Boolean(p.readOnly)} key={key(r)}>
      <label className={ui.rulePerson}><BsPersonCircle size={18} aria-hidden="true"/><span>{p.employeeName(r.employee_code)}{r.source_code&&<small>{r.source_code}</small>}</span></label>
      <label className={ui.ruleStatus}><span>สถานะ</span><select disabled={!r.enabled||busy||p.readOnly||!member} value={r.permission_status} style={{color:locationStatusStyle(r.permission_status).color}} onChange={e=>patch(r,{permission_status:e.target.value as Rule["permission_status"]})}><option value="NORMAL">ปกติ</option><option value="ABNORMAL">ไม่ปกติ</option><option value="TEMPORARY">ชั่วคราว</option><option value="SPECIAL">กรณีพิเศษ</option></select></label>
      <div className={ui.ruleDate}><span className={ui.ruleDateLabel}>วันที่เริ่มต้น</span><DatePicker hideLabel label="วันที่เริ่มต้น" value={r.start_date} minDate={locked?r.start_date:p.today} maxDate={locked||p.readOnly||!r.enabled||busy||!member?r.start_date:undefined} onChange={v=>{if(!locked&&!p.readOnly&&r.enabled&&!busy&&member)patch(r,{start_date:v,end_date:r.end_date<v?v:r.end_date});}}/></div>
      <div className={ui.ruleDate}><span className={ui.ruleDateLabel}>วันที่สิ้นสุด</span><DatePicker hideLabel label="วันที่สิ้นสุด" value={r.end_date} minDate={p.readOnly||!r.enabled||busy||!member?r.end_date:r.start_date} maxDate={p.readOnly||!r.enabled||busy||!member?r.end_date:undefined} onChange={v=>{if(!p.readOnly&&r.enabled&&!busy&&member)patch(r,{end_date:v});}}/></div>
      {!p.readOnly&&<button type="button" className={ui.ruleRemove} disabled={busy} onClick={()=>patch(r,{enabled:false})} aria-label="นำพนักงานออก" title="นำพนักงานออก"><Trash2 size={16}/></button>}
     </div>})}
    {!p.readOnly&&<div className={ui.ruleActions}><button type="button" disabled={busy} onClick={()=>setRules(old=>old.map(r=>r.location_code===code&&p.group.employee_codes.includes(r.employee_code)?{...r,enabled:true}:r))}>เลือกทั้งหมด</button></div>}
   </div>}
  </article>})}
  {!p.readOnly&&<><label className={ui.field}>เหตุผลในการดำเนินการ *<textarea value={reason} maxLength={1000} rows={3} onChange={e=>setReason(e.target.value)}/></label><div className={`${pageStyle.actions} ${ui.pageFooter}`}><button type="button" className={pageStyle.cancel} disabled={busy} onClick={p.onCancel}>ยกเลิก</button><button type="button" className={pageStyle.save} disabled={busy||!hasChanges(changed.length)||!reason.trim()||(p.createName===undefined&&!groupName.trim())||(p.createName!==undefined&&!p.createName.trim())||changed.some(r=>r.enabled&&(!r.start_date||!r.end_date||r.end_date<r.start_date||r.end_date<p.today))} onClick={()=>void save()}>{busy?"กำลังบันทึก":p.createName!==undefined?"บันทึก":"ยืนยันการแก้ไข"}</button></div></>}
 </section>
}
