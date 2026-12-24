import { locationAssignmentsPath } from "@/services/locationAssignments.service";
import { currentManagementArea } from "@/services/managementAccess.service";
import { locationStatusStyle } from "@/lib/locationStatus";
import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import api from '@/lib/api';
type Site = { id: number; name: string; is_active: boolean; location_code?: string | null };
type Group = { group_code: string; name: string; is_active: number; employee_codes: string[] };
type Assignment = { group_code: string; start_date: string; end_date: string; employee_codes: string[]; location_codes: string[]; permission_status?: string; status: string };


type DirectRow={employee_code:string;location_code:string;is_active:number|boolean};
async function loadLocationPreview(base:string):Promise<{groups:Group[];assignments:Assignment[]}>{
 const ready=await api.get<{ready:boolean}>(base+"/direct/status");
 if(!ready.ready){const [groups,assignments]=await Promise.all([api.get<Group[]>(base+"/groups"),api.get<Assignment[]>(base+"/assignments")]);return {groups,assignments};}
 const rows=(await api.get<DirectRow[]>(base+"/direct/assignments")).filter(r=>r.is_active);
 return {groups:[{group_code:"DIRECT",name:"พื้นที่ประจำของพนักงาน",is_active:1,employee_codes:[...new Set(rows.map(r=>r.employee_code))]}],assignments:rows.map(r=>({group_code:"DIRECT",start_date:"0001-01-01",end_date:"9999-12-31",employee_codes:[r.employee_code],location_codes:[r.location_code],permission_status:"NORMAL",status:"ACTIVE"}))};
}

const statusPriority: Record<string,number> = {NORMAL:0,TEMPORARY:1,SPECIAL:2,ABNORMAL:3};
const supported = (s?:string) => s !== undefined && Object.hasOwn(statusPriority,s);
const preferred = (values:(string|undefined)[]) => values.filter((s):s is string=>supported(s)).sort((a,b)=>statusPriority[b]-statusPriority[a])[0];
const statusLabel = (s?:string) => s ? locationStatusStyle(s).label : "ไม่พบสิทธิ์";
function LocationStatusPill({status,mixed=false}:{status?:string;mixed?:boolean}) {
 const palette=locationStatusStyle(mixed?undefined:status);
 return <span style={{display:'inline-flex',alignItems:'center',verticalAlign:'middle',marginInlineStart:6,padding:'2px 8px',borderRadius:999,background:palette.background,color:palette.color,fontSize:'0.8em',fontWeight:600,lineHeight:1.5,whiteSpace:'nowrap'}}>{mixed?'สถานะแตกต่างกัน':statusLabel(status)}</span>;
}
export const isGroupLocation = (value: string) => value === 'GROUP_ASSIGNMENT' || value.startsWith('GROUP_ASSIGNMENT:');
export const groupCodeOf = (value: string) => value.startsWith('GROUP_ASSIGNMENT:') ? value.slice('GROUP_ASSIGNMENT:'.length) : null;
export const groupLocationValue = (code?: string | null) => code ? `GROUP_ASSIGNMENT:${code}` : 'GROUP_ASSIGNMENT';
export const PENDING_SPECIFIED = "SPECIFIED:";
export const validWizardLocation = (value: string, sites: Site[]) => value === MULTI_GROUP_PREVIEW ? true : isGroupLocation(value) ? Boolean(groupCodeOf(value)?.trim()) : !value || value === "none" || sites.some(s=>s.is_active && String(s.id)===value);
export const shiftLocationPayload = (value: string) => value === MULTI_GROUP_PREVIEW ? ({ type: "MULTI_GROUP_ASSIGNMENT", id: null, group: null }) : ({ type: isGroupLocation(value) ? 'GROUP_ASSIGNMENT' : value && value !== 'none' ? 'SPECIFIED' : 'UNSPECIFIED', id: isGroupLocation(value) || !value || value === 'none' ? null : Number(value), group: groupCodeOf(value) });

export function GroupLocationPreview({employeeCodes,dates,sites,selectedGroup,onGroupChange,disabled=false}:{employeeCodes:string[];dates:string[];sites:Site[];selectedGroup?:string|null;onGroupChange?:(code:string|null)=>void;disabled?:boolean}) {
 const [data,setData]=useState<{groups:Group[];assignments:Assignment[]}|null>(null);
 const [error,setError]=useState(false);
 const base=locationAssignmentsPath(currentManagementArea());
 useEffect(()=>{let live=true;loadLocationPreview(base).then(({groups,assignments})=>{if(live)setData({groups,assignments});}).catch(()=>{if(live)setError(true);});return()=>{live=false};},[base]);
 if(error)return <small role="alert">ไม่สามารถโหลดข้อมูลกลุ่มที่มีสิทธิ์</small>;
 if(!data)return <small>กำลังโหลดกลุ่มผู้ใช้...</small>;
 const activeDates=dates.filter(Boolean);
 const rows=data.groups.filter(g=>g.is_active).flatMap(g=>employeeCodes.filter(c=>g.employee_codes.includes(c)).map(c=>({g,c,assignments:data.assignments.filter(a=>a.group_code===g.group_code&&a.status!=='CANCELLED'&&a.employee_codes.includes(c)&&activeDates.some(d=>a.start_date<=d&&d<=a.end_date))}))).filter(r=>r.assignments.length);
 const codes=[...new Set(employeeCodes.filter(Boolean))];
 const eligible=data.groups.filter(g=>g.is_active&&codes.length>0&&activeDates.length>0&&codes.every(c=>g.employee_codes.includes(c)&&activeDates.every(d=>data.assignments.some(a=>a.group_code===g.group_code&&a.status!=='CANCELLED'&&supported(a.permission_status)&&a.employee_codes.includes(c)&&a.start_date<=d&&d<=a.end_date&&a.location_codes.some(id=>sites.some(site=>site.location_code===id&&site.is_active))))));
 const shown=rows.filter(r=>selectedGroup&&r.g.group_code===selectedGroup);
 return <div style={{border:'1px solid #d4dce5',borderRadius:6,padding:8,marginTop:6}}>{onGroupChange&&<label>กลุ่มพนักงาน<select required disabled={disabled} value={selectedGroup??""} onChange={e=>onGroupChange(e.target.value||null)}><option value="" disabled>เลือกกลุ่มผู้ใช้</option>{selectedGroup&&!eligible.some(g=>g.group_code===selectedGroup)&&<option value={selectedGroup} disabled>กลุ่มเดิม {selectedGroup} (ไม่พร้อมใช้งาน)</option>}{eligible.map(g=><option key={g.group_code} value={g.group_code}>{g.group_code} · {g.name}</option>)}</select>{eligible.length===0&&<small role="status">ไม่มีกลุ่มเดียวที่ใช้ได้กับพนักงานและวันที่เลือกทั้งหมด กรุณาเลือกพนักงานหรือวันที่แยกกัน</small>}</label>}<small>{selectedGroup||"กรุณาเลือกกลุ่มผู้ใช้"} · แสดงข้อมูลเท่านั้น</small>{!shown.length&&<p>ไม่พบกลุ่มที่ได้รับมอบหมายในวันที่เลือก</p>}{shown.map(({g,c,assignments})=><section key={g.group_code+':'+c}><strong>{g.name} · {c}</strong><ul>{[...new Set(assignments.flatMap(a=>a.location_codes))].map(id=>{const site=sites.find(s=>s.location_code===id);const classification=preferred(assignments.filter(a=>a.location_codes.includes(id)).map(a=>a.permission_status));return site?.is_active?<li key={id}>{site.name}{site.location_code?` (${site.location_code})`:''}<LocationStatusPill status={classification}/></li>:null;})}</ul></section>)}<small>สิทธิ์จริงขึ้นอยู่กับวันที่ลงเวลาและการตรวจสอบของระบบ</small></div>;
}
export default function ConnectedLocationSelector({label,value,onChange,sites,employeeCodes,dates,disabled=false,emptyValue='',explicitPending=false}:{label:string;value:string;onChange:(v:string)=>void;sites:Site[];employeeCodes:string[];dates:string[];disabled?:boolean;emptyValue?:string;explicitPending?:boolean}) {
 const actual=value===MULTI_GROUP_PREVIEW?MULTI_GROUP_PREVIEW:isGroupLocation(value)?'GROUP_ASSIGNMENT':value&&value!=='none'?'SPECIFIED':'UNSPECIFIED';
 // Selecting a specific mode does not silently choose a workplace.
 const [choosing,setChoosing]=useState(false);
 const mode=choosing&&actual!=='SPECIFIED'?'SPECIFIED':actual;
 return <div><label>{label}<select value={mode} disabled={disabled} onChange={e=>{const next=e.target.value;setChoosing(next==='SPECIFIED');if(next==='SPECIFIED'){if(explicitPending&&actual!=='SPECIFIED')onChange(PENDING_SPECIFIED);}else onChange(next==='GROUP_ASSIGNMENT'||next===MULTI_GROUP_PREVIEW?next:emptyValue);}}><option value="SPECIFIED">ระบุสถานที่</option><option value="UNSPECIFIED">ไม่ระบุสถานที่</option>{mode==='GROUP_ASSIGNMENT'&&<option value="GROUP_ASSIGNMENT" disabled>ตามกลุ่มเดิม (ข้อมูลเดิม)</option>}<option value={MULTI_GROUP_PREVIEW}>ตามพื้นที่ประจำของพนักงาน</option></select></label>{mode==='SPECIFIED'&&<label>เลือกสถานที่{choosing&&actual!=='SPECIFIED'&&<small>ยังไม่ได้เปลี่ยนสถานที่จนกว่าจะเลือก</small>}<select required disabled={disabled} value={actual==='SPECIFIED'&&value!==PENDING_SPECIFIED?value:''} onChange={e=>{if(e.target.value){onChange(e.target.value);setChoosing(false);}}}><option value="">เลือกสถานที่</option>{actual==='SPECIFIED'&&value!==PENDING_SPECIFIED&&!sites.some(s=>s.is_active&&String(s.id)===value)&&<option value={value} disabled>สถานที่เดิม #{value}</option>}{sites.filter(s=>s.is_active).map(s=><option key={s.id} value={s.id}>{s.location_code ? `${s.location_code} · ` : ""}{s.name}</option>)}</select></label>}{mode===MULTI_GROUP_PREVIEW&&<MultiGroupLocationPreview employeeCodes={employeeCodes} dates={dates} sites={sites}/>}{mode==='GROUP_ASSIGNMENT'&&(groupCodeOf(value)?<><MultiGroupLocationPreview employeeCodes={employeeCodes} dates={dates} sites={sites} onlyGroup={groupCodeOf(value)}/><small>ใช้สิทธิ์กลุ่มเดิม หากต้องการใช้ทุกกลุ่ม ให้เลือก ตามพื้นที่ประจำของพนักงาน</small></>:<small role="alert">ไม่พบรหัสกลุ่มเดิม กรุณาเลือกประเภทสถานที่ใหม่</small>)}</div>;
}

// ESS_NAMED_GROUP_UI_V1

// ESS_WIZARD_LOCATION_SELECTION_V1

// ESS_MULTI_GROUP_PREVIEW_V1
export const MULTI_GROUP_PREVIEW = 'MULTI_GROUP_ASSIGNMENT';
export function MultiGroupLocationPreview({employeeCodes,dates,sites,commonFirst=false,onlyGroup}:{employeeCodes:string[];dates:string[];sites:Site[];commonFirst?:boolean;onlyGroup?:string|null}) {
 const [data,setData]=useState<{groups:Group[];assignments:Assignment[]}|null>(null);
 const [error,setError]=useState(false);
 const [expanded,setExpanded]=useState<Record<string,boolean>>({});
 const base=locationAssignmentsPath(currentManagementArea());
 useEffect(()=>{let live=true;loadLocationPreview(base).then(({groups,assignments})=>{if(live)setData({groups,assignments});}).catch(()=>{if(live)setError(true)});return()=>{live=false};},[base]);
 if(error)return <small role="alert">ไม่สามารถโหลดข้อมูลกลุ่มผู้ใช้</small>;
 if(!data)return <small>กำลังโหลดกลุ่มผู้ใช้...</small>;
 const codes=[...new Set(employeeCodes.filter(Boolean))], days=[...new Set(dates.filter(Boolean))].sort();
 const active=(a:Assignment,c:string,d:string)=>a.status!=='CANCELLED'&&a.employee_codes.includes(c)&&Boolean(a.start_date&&a.end_date&&a.start_date<=d&&d<=a.end_date)&&data.groups.some(g=>Boolean(g.is_active)&&g.group_code===a.group_code&&g.employee_codes.includes(c));
 const effectiveStatus=(id:string,c:string,d:string)=>preferred(data.assignments.filter(a=>active(a,c,d)&&a.location_codes.includes(id)).map(a=>a.permission_status));
 const pairs=codes.flatMap(c=>days.map(d=>({c,d})));
 const groups=data.groups.filter(g=>g.is_active&&(!onlyGroup||g.group_code===onlyGroup||g.group_code==='DIRECT')).map(g=>{
  const assignments=data.assignments.filter(a=>a.group_code===g.group_code&&pairs.some(({c,d})=>active(a,c,d)));
  const rows=sites.filter(s=>s.is_active).flatMap(s=>{
   const matches=assignments.filter(a=>a.location_codes.includes(s.location_code ?? ""));
   const periods=[...new Set(matches.map(a=>JSON.stringify([a.start_date,a.end_date])))];
   return periods.map(key=>{
    const [from,to]=JSON.parse(key) as [string,string];
    const relevant=matches.filter(a=>a.start_date===from&&a.end_date===to);
    const covered=pairs.filter(({c,d})=>relevant.some(a=>active(a,c,d)));
    const allowed=covered.filter(({c,d})=>relevant.some(a=>active(a,c,d)&&supported(a.permission_status)));
    const classifications=[...new Set(allowed.map(({c,d})=>effectiveStatus(s.location_code ?? "",c,d)).filter(Boolean))];
    return {s,key,from,to,covered,allowed,classifications};
   });
  });
  return {g,rows,employees:new Set(rows.flatMap(r=>r.covered.map(p=>p.c))).size,locationCount:new Set(rows.map(r=>r.s.id)).size};
 }).filter(g=>g.rows.length>0);
 const common=groups.filter(g=>g.employees===codes.length);
 const partial=groups.filter(g=>g.employees!==codes.length);
 const visible=commonFirst?common:groups;
 const unique=new Set(visible.flatMap(g=>g.rows.filter(r=>r.allowed.length>0).map(r=>r.s.id)));
 const fmt=(d:string)=>d?d.slice(0,10).split('-').reverse().join('/'):'—';
 const renderGroup=({g,rows,employees,locationCount}:typeof groups[number])=>{
  const open=expanded[g.group_code]??(groups.length===1);
  return <section key={g.group_code} style={{border:'1px solid #d4dce5',borderRadius:8,overflow:'hidden',minWidth:0}}>
   <button type="button" aria-expanded={open} onClick={()=>setExpanded(prev=>({...prev,[g.group_code]:!open}))} style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:10,width:'100%',minWidth:0,padding:'10px 12px',border:0,background:'transparent',color:'inherit',textAlign:'left',cursor:'pointer',font:'inherit'}}>
    <span style={{display:'grid',gap:3,minWidth:0}}><strong style={{overflowWrap:'anywhere'}}>{g.name}</strong><small>{employees}/{codes.length} พนักงาน · {locationCount} สถานที่</small></span>
    <span style={{display:'flex',alignItems:'center',gap:8,flexShrink:0}}><small>{g.group_code}</small><span aria-hidden="true" style={{width:26,height:26,display:'inline-flex',alignItems:'center',justifyContent:'center',border:'1px solid #d4dce5',borderRadius:'50%',color:'#315675'}}>{open?<ChevronUp size={16}/>:<ChevronDown size={16}/>}</span></span>
   </button>
   {open&&<div style={{padding:'0 12px 10px'}}>
 <ul style={{listStyle:'none',padding:0,margin:'6px 0 0',display:'grid',gap:6}}>{rows.map(r=><li key={r.s.id+':'+r.key} style={{borderTop:'1px solid #dce3ea',paddingTop:6}}>
 <div style={{overflowWrap:'anywhere',lineHeight:1.6}}>{r.s.name}{r.s.location_code?` (${r.s.location_code})`:''}<LocationStatusPill status={r.classifications[0]} mixed={r.classifications.length>1}/></div>
 <small>{fmt(r.from)} – {fmt(r.to)}</small>{(r.allowed.length!==pairs.length)&&<div><small>อนุญาต {r.allowed.length}/{pairs.length} คู่พนักงาน-วัน</small></div>}
 </li>)}</ul>
   </div>}
  </section>;
 };
 return <div style={{display:'grid',gap:8,marginTop:8,minWidth:0}}>
 <strong>กลุ่มผู้ใช้ที่ได้รับมอบหมาย ({visible.length}) · {unique.size} สถานที่ที่มีสิทธิ์</strong>
 {!groups.length&&<small>ไม่พบกลุ่มที่มีสิทธิ์ในวันที่เลือก</small>}
 {visible.map(renderGroup)}
 {commonFirst&&partial.length>0&&<details><summary style={{cursor:'pointer'}}>กลุ่มเฉพาะพนักงาน ({partial.length})</summary><div style={{display:'grid',gap:8,marginTop:8}}>{partial.map(renderGroup)}</div></details>}
 <small>สิทธิ์จริงขึ้นอยู่กับพนักงานและวันที่ลงเวลา</small></div>;
}
// ESS_AUTO_GROUP_COMPACT_V2

// ESS_INDIVIDUAL_LOCATION_UI_V4
