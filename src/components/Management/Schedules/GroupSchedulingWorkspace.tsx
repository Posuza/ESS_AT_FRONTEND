import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarDays, Clock3, Users, Plus, Search, RefreshCw } from "lucide-react";
import { groupScheduling as service, type CatalogRow, type Resource, type Mode, type ResolvedSchedule } from "@/services/groupScheduling.service";
import styles from "./GroupSchedulingWorkspace.module.css";

type Employee={employee_code:string;first_name:string;last_name:string;is_active?:boolean};
type Tab=Resource|"resolved";
type Field={key:string;label:string;type?:string;options?:{value:string;label:string}[];optional?:boolean};
const titles:Record<Tab,string>={"employee-groups":"กลุ่มพนักงาน","group-shifts":"กะงานกลุ่ม","calendar-items":"ประกาศวันทำงาน / วันหยุด","employee-group-assignments":"มอบหมายกลุ่มพนักงาน","emp-shift-adjustments":"ปรับตารางรายบุคคล",resolved:"ตารางงานพนักงาน"};
const keys:Record<Resource,string>={"employee-groups":"employee_group_code","group-shifts":"group_shift_code","calendar-items":"calendar_item_code","employee-group-assignments":"assignment_code","emp-shift-adjustments":"adjustment_code"};
const columns:Record<Resource,string[]>={"employee-groups":["employee_group_code","employee_group_name","is_active"],"group-shifts":["group_shift_code","shift_name","version","work_period","duration_type","plan_check_in","plan_check_out","ot_type","ot_duration","effective_at","is_used"],"calendar-items":["calendar_item_code","work_date","employee_group_code","day_type","group_shift_code","remark"],"employee-group-assignments":["assignment_code","employee_code","employee_group_code","version","effective_at","terminated_at","is_used"],"emp-shift-adjustments":["adjustment_code","assignment_code","adjustment_type","from_calendar_item_code","from_start_at","from_end_at","to_calendar_item_code","to_start_at","to_end_at","ot_mode","ot_duration","reason","is_used"]};
const labels:Record<string,string>={employee_group_code:"รหัสกลุ่ม",employee_group_name:"ชื่อกลุ่ม",group_shift_code:"รหัสกะ",shift_name:"ชื่อกะ",version:"เวอร์ชัน",work_period:"ช่วงงาน",duration_type:"กรอบเวลา (ชม.)",plan_check_in:"เริ่มงาน",plan_check_out:"เลิกงาน",ot_type:"ประเภท OT",ot_duration:"OT (นาที)",effective_at:"เริ่มมีผล",terminated_at:"สิ้นสุด",is_used:"ถูกใช้งาน",is_active:"สถานะ",calendar_item_code:"รหัสวัน",work_date:"วันที่",day_type:"ประเภทวัน",remark:"หมายเหตุ",assignment_code:"รหัสมอบหมาย",employee_code:"พนักงาน",adjustment_code:"รหัสปรับตาราง",adjustment_type:"ประเภทการปรับ",from_calendar_item_code:"รหัสวันต้นทาง",from_start_at:"เริ่มต้นทาง",from_end_at:"สิ้นสุดต้นทาง",to_calendar_item_code:"รหัสวันปลายทาง",to_start_at:"เริ่มปลายทาง",to_end_at:"สิ้นสุดปลายทาง",ot_mode:"ประเภท OT",reason:"เหตุผล"};
const dayLabels:Record<string,string>={WORK_FULL:"เต็มวัน",WORK_HALF_FIRST:"ครึ่งวันแรก",WORK_HALF_SECOND:"ครึ่งวันหลัง",OFF:"วันหยุด",HOLIDAY:"วันหยุดนักขัตฤกษ์",WORK:"วันทำงาน",FULL:"เต็มวัน",HALF_FIRST:"ครึ่งวันแรก",HALF_SECOND:"ครึ่งวันหลัง",NONE:"ไม่มี OT",FIXED:"OT กำหนดเวลา",FLEXIBLE:"OT ตามเวลาจริง"};
const options=(values:string[])=>values.map(value=>({value,label:dayLabels[value]??value}));
const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
const msg=(e:unknown)=>e instanceof Error?e.message:String(e);
const display=(key:string,value:CatalogRow[string]|undefined)=>value==null||value===""?"—":key==="is_active"?(Number(value)?"ใช้งาน":"ปิดใช้งาน"):key==="is_used"?(Number(value)?"ใช้งานแล้ว":"ยังไม่ใช้งาน"):dayLabels[String(value)]??String(value).replace("T"," ");
const field=(key:string,type="text",optional=false):Field=>({key,label:labels[key]??key,type,optional});
const choice=(key:string,values:Field["options"],optional=false):Field=>({...field(key,"text",optional),options:values});
const clock=(v:string)=>v.length===5?v+":00":v;
const stamp=(v:string)=>v.length===10?v+"T00:00:00":v.length===16?v+":00":v;
const initial:Record<Resource,Record<string,string>>={"employee-groups":{employee_group_name:"",is_active:"1"},"group-shifts":{group_shift_code:"",version:"V1",work_period:"FULL",duration_type:"24",shift_name:"",plan_check_in:"08:00",plan_check_out:"17:00",ot_type:"NONE",ot_duration:"",effective_at:today()+"T00:00"},"calendar-items":{employee_group_code:"",work_date:today(),day_type:"WORK_FULL",group_shift_code:"",remark:""},"employee-group-assignments":{employee_code:"",employee_group_code:"",effective_at:today()},"emp-shift-adjustments":{assignment_code:"",adjustment_type:"LEAVE",from_calendar_item_code:"",from_start_at:"",from_end_at:"",to_calendar_item_code:"",to_start_at:"",to_end_at:"",ot_mode:"",ot_duration:"",reason:""}};
export default function GroupSchedulingWorkspace({mode="hr",employees,readOnly=false,initialTab="employee-groups"}:{mode?:Mode;employees:Employee[];readOnly?:boolean;initialTab?:Tab}){
  const tabs:Tab[]=mode==="team"?["resolved","employee-group-assignments","emp-shift-adjustments"]:["employee-groups","group-shifts","calendar-items","employee-group-assignments","emp-shift-adjustments","resolved"];
  const [tab,setTab]=useState<Tab>(mode==="team"&&!tabs.includes(initialTab)?"resolved":initialTab);
  const [rows,setRows]=useState<CatalogRow[]>([]);
  const [groups,setGroups]=useState<CatalogRow[]>([]);
  const [shifts,setShifts]=useState<CatalogRow[]>([]);
  const [assignments,setAssignments]=useState<CatalogRow[]>([]);
  const [employee,setEmployee]=useState("");
  const [date,setDate]=useState(today);
  const [resolved,setResolved]=useState<ResolvedSchedule|null>(null);
  const [resolvedLoaded,setResolvedLoaded]=useState(false);
  const [search,setSearch]=useState("");
  const [groupFilter,setGroupFilter]=useState("");
  const [month,setMonth]=useState(today().slice(0,7));
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [page,setPage]=useState(1);
  const [draft,setDraft]=useState<Record<string,string>|null>(null);
  const [editing,setEditing]=useState("");
  const [cancelCode,setCancelCode]=useState("");
  const [cancelReason,setCancelReason]=useState("");
  useEffect(()=>{
    let live=true;
    setLoading(true);setError("");setRows([]);setResolved(null);setResolvedLoaded(false);
    const run=async()=>{
      if(tab==="resolved"){
        if(employee){const value=await service.resolve(mode,employee,date);if(live){setResolved(value);setResolvedLoaded(true);}}
        return;
      }
      const params:Record<string,string>={};
      if(tab==="calendar-items"){
        const [y,m]=month.split("-").map(Number);
        if(y&&m){params.start=month+"-01";params.end=month+"-"+String(new Date(y,m,0).getDate()).padStart(2,"0");}
        if(groupFilter)params.employee_group_code=groupFilter;
      }
      if(employee&&(tab==="employee-group-assignments"||tab==="emp-shift-adjustments"))params.employee_code=employee;
      const data=await service.list(mode,tab,params);
      if(!live)return;
      setRows(data);
      if(mode==="hr"&&(tab==="calendar-items"||tab==="employee-group-assignments")){
        const [g,s]=await Promise.all([service.list("hr","employee-groups"),tab==="calendar-items"?service.list("hr","group-shifts"):Promise.resolve([])]);
        if(live){setGroups(g);setShifts(s);}
      }
      if(tab==="emp-shift-adjustments"){const a=await service.list(mode,"employee-group-assignments",employee?{employee_code:employee}:{});if(live)setAssignments(a);}
    };
    void run().catch(e=>{if(live)setError(msg(e));}).finally(()=>{if(live)setLoading(false);});
    return()=>{live=false;};
  },[tab,mode,employee,date,month,groupFilter,refresh]);
  const filtered=useMemo(()=>rows.filter(row=>Object.values(row).some(v=>String(v??"").toLowerCase().includes(search.trim().toLowerCase()))),[rows,search]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/20)),safePage=Math.min(page,pageCount);
  const canWrite=!readOnly&&tab!=="resolved"&&(mode==="hr"||tab==="emp-shift-adjustments");
  const startNew=()=>{if(tab==="resolved")return;setEditing("");setDraft({...initial[tab],...(tab==="employee-group-assignments"?{employee_code:employee}:{}),...(tab==="calendar-items"?{employee_group_code:groupFilter,work_date:month+"-01"}:{}),...(tab==="emp-shift-adjustments"&&resolved?{assignment_code:resolved.assignment_code,from_calendar_item_code:resolved.calendar_item_code}:{})});setError("");};
  const startEdit=(row:CatalogRow)=>{if(tab==="resolved")return;setEditing(String(row[keys[tab]]));const values={...initial[tab]};for(const key of Object.keys(values))values[key]=row[key]==null?"":String(row[key]);if(tab==="employee-groups")values.is_active=Number(row.is_active)?"1":"0";setDraft(values);};
  const change=(key:string,value:string)=>setDraft(old=>old?{...old,[key]:value,...(key==="day_type"?{group_shift_code:""}:{}),...(key==="ot_type"&&value!=="FIXED"?{ot_duration:""}:{}),...(key==="adjustment_type"?{from_start_at:"",from_end_at:"",to_calendar_item_code:"",to_start_at:"",to_end_at:"",ot_mode:"",ot_duration:""}:{})}:old);
  const groupOptions=groups.filter(g=>Number(g.is_active)).map(g=>({value:String(g.employee_group_code),label:String(g.employee_group_code)+" · "+String(g.employee_group_name)}));
  const employeeOptions=employees.filter(e=>e.is_active!==false).map(e=>({value:e.employee_code,label:e.employee_code+" · "+e.first_name+" "+e.last_name}));
  const formFields=():Field[]=>{
    if(!draft)return [];
    switch(tab){
      case "employee-groups":return [field("employee_group_name"),...(editing?[choice("is_active",[{value:"1",label:"ใช้งาน"},{value:"0",label:"ปิดใช้งาน"}])]:[])];
      case "group-shifts":return [field("group_shift_code"),field("shift_name"),field("version"),choice("work_period",options(["FULL","HALF_FIRST","HALF_SECOND"])),choice("duration_type",options(["24","48"])),field("plan_check_in","time"),field("plan_check_out","time"),choice("ot_type",options(["NONE","FIXED","FLEXIBLE"])),...(draft.ot_type==="FIXED"?[field("ot_duration","number")]:[]),field("effective_at","datetime-local")];
      case "calendar-items":return [choice("employee_group_code",groupOptions),field("work_date","date"),choice("day_type",options(["WORK_FULL","WORK_HALF_FIRST","WORK_HALF_SECOND","OFF","HOLIDAY"])),...(draft.day_type.startsWith("WORK_")?[choice("group_shift_code",shifts.filter(s=>Number(s.is_active)&&s.work_period===draft.day_type.slice(5)).map(s=>({value:String(s.group_shift_code),label:String(s.group_shift_code)+" · "+String(s.shift_name)})))]:[]),field("remark","text",true)];
      case "employee-group-assignments":return [choice("employee_code",employeeOptions),choice("employee_group_code",groupOptions),field("effective_at","date")];
      case "emp-shift-adjustments": {
        const kind=draft.adjustment_type,ot=["OT_ADD","OT_CHANGE","OT_CANCEL"].includes(kind);
        const result=[choice("assignment_code",assignments.map(a=>({value:String(a.assignment_code),label:String(a.assignment_code)+" · "+String(a.employee_code)+" · "+String(a.employee_group_code)}))),choice("adjustment_type",options(["LEAVE","DAY_SWAP","TIME_SWAP","TIME_CHANGE","OT_ADD","OT_CHANGE","OT_CANCEL","OFF_DAY_SWAP"])),field("from_calendar_item_code")];
        if(kind!=="OT_ADD")result.push(field("from_start_at","datetime-local",ot),field("from_end_at","datetime-local",ot));
        if(kind!=="LEAVE"&&kind!=="OT_CANCEL"){
          if(ot)result.push(choice("ot_mode",options(["FIXED","FLEXIBLE"])));
          result.push(field("to_calendar_item_code"));
          if(!ot||draft.ot_mode==="FIXED")result.push(field("to_start_at","datetime-local"),field("to_end_at","datetime-local"));
          if(ot&&draft.ot_mode==="FIXED")result.push(field("ot_duration","number"));
        }
        result.push(field("reason"));return result;
      }
      default:return [];
    }
  };
  const save=async(e:FormEvent)=>{
    e.preventDefault();if(!draft||tab==="resolved"||saving||!canWrite)return;
    setSaving(true);setError("");setNotice("");
    try{
      const payload:CatalogRow={};
      for(const f of formFields()){
        const value=(draft[f.key]??"").trim();
        if(!value&&!f.optional)throw Error(f.label+" : กรุณาระบุข้อมูล");
        payload[f.key]=!value?null:f.key==="is_active"?value==="1":f.type==="number"||f.key==="duration_type"?Number(value):f.type==="time"?clock(value):f.type==="datetime-local"||f.key==="effective_at"?stamp(value):value;
      }
      if(tab==="calendar-items"&&!draft.day_type.startsWith("WORK_"))payload.group_shift_code=null;
      if(tab==="group-shifts"&&draft.ot_type!=="FIXED")payload.ot_duration=null;
      if(tab==="emp-shift-adjustments")for(const key of Object.keys(initial[tab]))if(!(key in payload))payload[key]=null;
      if(editing&&(tab==="employee-groups"||tab==="emp-shift-adjustments"))await service.update(mode,tab,editing,payload);
      else await service.create(mode,tab,payload);
      setDraft(null);setNotice("บันทึกสำเร็จ");setRefresh(n=>n+1);
    }catch(e){setError(msg(e));}finally{setSaving(false);}
  };
  const cancel=async(e:FormEvent)=>{e.preventDefault();if(!cancelCode||readOnly||saving)return;setSaving(true);setError("");try{await service.cancel(mode,cancelCode,cancelReason.trim());setCancelCode("");setNotice("ยกเลิกรายการแล้ว");setRefresh(n=>n+1);}catch(e){setError(msg(e));}finally{setSaving(false);}};
  return <div className={styles.workspace}>
    <nav className={styles.tabs} aria-label="จัดการตารางงาน">{tabs.map(t=><button type="button" key={t} aria-pressed={t===tab} className={t===tab?styles.active:""} disabled={saving} onClick={()=>{setTab(t);setPage(1);setSearch("");setDraft(null);setCancelCode("");setNotice("");}}>{titles[t]}</button>)}</nav>
    <header className={styles.heading}><div><h2>{titles[tab]}</h2><p>กำหนดตารางจากกลุ่มพนักงาน ปฏิทิน และการปรับตารางรายบุคคล</p></div><button type="button" onClick={()=>setRefresh(n=>n+1)} disabled={loading||saving}><RefreshCw size={16}/> โหลดใหม่</button>{canWrite&&<button type="button" className={styles.primary} onClick={startNew} disabled={loading||saving}><Plus size={17}/> เพิ่มรายการ</button>}</header>
    {error&&<p className={styles.error} role="alert">{error}</p>}{notice&&<p role="status" className={styles.notice}>{notice}</p>}
    <div className={styles.filters}>
      {tab!=="resolved"&&<label><Search size={16}/> ค้นหา<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="รหัส / ชื่อ"/></label>}
      {["resolved","employee-group-assignments","emp-shift-adjustments"].includes(tab)&&<label>พนักงาน<select value={employee} onChange={e=>{setEmployee(e.target.value);setPage(1);}}><option value="">{tab==="resolved"?"เลือกพนักงาน":"ทั้งหมด"}</option>{employeeOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
      {tab==="resolved"&&<label>วันที่<input type="date" value={date} onChange={e=>setDate(e.target.value)}/></label>}
      {tab==="calendar-items"&&<><label>เดือน<input type="month" value={month} onChange={e=>{setMonth(e.target.value);setPage(1);}}/></label><label>กลุ่ม<select value={groupFilter} onChange={e=>{setGroupFilter(e.target.value);setPage(1);}}><option value="">ทั้งหมด</option>{groupOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label></>}
    </div>
    {loading?<p role="status">กำลังโหลดข้อมูล...</p>:tab==="resolved"?resolved?<div className={styles.summary}>
      <div><Users size={18}/><strong>{resolved.employee_group_code}</strong><span>{resolved.assignment_code}</span></div><div><CalendarDays size={18}/><strong>{dayLabels[resolved.day_type]??resolved.day_type}</strong><span>{resolved.calendar_item_code} · {resolved.shift_name??"—"}</span></div><div><Clock3 size={18}/><strong>{resolved.duration_type} ชม.</strong><span>{dayLabels[resolved.ot_type]}</span></div>
      <section><h3>ช่วงเวลาทำงาน</h3>{resolved.work_periods.length?resolved.work_periods.map(p=><p key={p.start_at}>{p.start_at.replace("T"," ")} – {p.end_at.replace("T"," ")}</p>):<p>ไม่มีช่วงงาน</p>}</section>
      <section><h3>ช่วง OT ที่ได้รับอนุญาต</h3>{resolved.overtime_periods.map(p=><p key={p.start_at}>{p.start_at.replace("T"," ")} – {p.end_at.replace("T"," ")}</p>)}{resolved.ot_type==="FLEXIBLE"&&<p>เริ่ม {resolved.flexible_ot_start_at?.replace("T"," ")} · ตามเวลาลงจริง</p>}{resolved.ot_type==="NONE"&&<p>ไม่มี OT</p>}<p>รายการปรับตาราง: {resolved.adjustment_codes.join(", ")||"—"}</p></section>
    </div>:<p className={styles.empty}>{resolvedLoaded?"ไม่มีตารางงานสำหรับวันที่เลือก":"เลือกพนักงานและวันที่"}</p>:<><div className={styles.tableWrap}><table><thead><tr>{columns[tab].map(c=><th key={c}>{labels[c]??c}</th>)}{canWrite&&<th>จัดการ</th>}</tr></thead><tbody>{filtered.slice((safePage-1)*20,safePage*20).map(row=><tr key={String(row[keys[tab]])}>{columns[tab].map(c=><td key={c}>{display(c,row[c])}</td>)}{canWrite&&<td>{(tab==="employee-groups"||tab==="emp-shift-adjustments"&&!Number(row.is_used))&&<button onClick={()=>startEdit(row)}>แก้ไข</button>}{tab==="emp-shift-adjustments"&&!Number(row.is_used)&&<button onClick={()=>{setCancelCode(String(row.adjustment_code));setCancelReason("");}}>ยกเลิก</button>}</td>}</tr>)}</tbody></table>{!filtered.length&&<p className={styles.empty}>ไม่พบรายการ</p>}</div>{filtered.length>20&&<div className={styles.pagination}><button disabled={safePage===1} onClick={()=>setPage(safePage-1)}>ก่อนหน้า</button><span>{safePage} / {pageCount} · {filtered.length} รายการ</span><button disabled={safePage===pageCount} onClick={()=>setPage(safePage+1)}>ถัดไป</button></div>}</>}
    {draft&&<div className={styles.overlay}><form className={styles.dialog} role="dialog" aria-modal="true" aria-label={titles[tab]} onSubmit={save}><h3>{editing?"แก้ไข":"เพิ่ม"}{titles[tab]}</h3>{error&&<p role="alert" className={styles.error}>{error}</p>}<fieldset disabled={saving}><div className={styles.formGrid}>{formFields().map(f=><label key={f.key}>{f.label}{f.options?<select required={!f.optional} value={draft[f.key]??""} onChange={e=>change(f.key,e.target.value)}><option value="">เลือก</option>{f.options.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select>:<input type={f.type} required={!f.optional} min={f.type==="number"?1:undefined} value={f.type==="datetime-local"?(draft[f.key]??"").replace(" ","T").slice(0,16):draft[f.key]??""} onChange={e=>change(f.key,e.target.value)}/>}</label>)}</div></fieldset><footer><button type="button" disabled={saving} onClick={()=>setDraft(null)}>ยกเลิก</button><button className={styles.primary} disabled={saving} type="submit">บันทึก</button></footer></form></div>}
    {cancelCode&&<div className={styles.overlay}><form className={styles.dialog} role="dialog" aria-modal="true" aria-label="ยกเลิกการปรับตาราง" onSubmit={cancel}><h3>ยกเลิกการปรับตาราง · {cancelCode}</h3>{error&&<p role="alert" className={styles.error}>{error}</p>}<label>เหตุผล<input required minLength={3} value={cancelReason} onChange={e=>setCancelReason(e.target.value)}/></label><footer><button type="button" disabled={saving} onClick={()=>setCancelCode("")}>ปิด</button><button type="submit" className={styles.primary} disabled={saving}>ยืนยันยกเลิก</button></footer></form></div>}
  </div>;
}
