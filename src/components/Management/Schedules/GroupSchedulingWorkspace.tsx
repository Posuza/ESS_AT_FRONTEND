import { useEffect, useMemo, useState, type FormEvent } from "react";
import { CalendarDays, Clock3, Users, Plus, Search, RefreshCw } from "lucide-react";
import { groupScheduling as service, type CatalogRow, type Resource, type Mode, type ResolvedSchedule, type ResolvedDay } from "@/services/groupScheduling.service";
import styles from "./GroupSchedulingWorkspace.module.css";
import monthlyStyles from "@/components/Organization/Schedule_Shift/TeamMonthlySchedule.module.css";
import {businessNow} from "@/lib/clock";
import {bangkokMinute,canEditAdjustment} from "@/components/Organization/Schedule_Shift/adjustmentTime";
import SchedulingMonthGrid, { type CalendarCell } from "./SchedulingMonthGrid";

type Employee={employee_code:string;first_name:string;last_name:string;is_active?:boolean};
type Tab=Resource|"resolved";
type Field={key:string;label:string;type?:string;options?:{value:string;label:string}[];optional?:boolean};
const titles:Record<Tab,string>={"employee-groups":"กลุ่มพนักงาน","group-shifts":"กะงานกลุ่ม","calendar-items":"ประกาศวันทำงาน / วันหยุด","employee-group-assignments":"มอบหมายกลุ่มพนักงาน","emp-shift-adjustments":"ปรับตารางรายบุคคล",resolved:"ตารางงานพนักงาน"};
const keys:Record<Resource,string>={"employee-groups":"employee_group_code","group-shifts":"group_shift_code","calendar-items":"calendar_item_code","employee-group-assignments":"assignment_code","emp-shift-adjustments":"adjustment_code"};
const columns:Record<Resource,string[]>={"employee-groups":["employee_group_code","employee_group_name","is_active"],"group-shifts":["group_shift_code","shift_name","version","work_period","duration_type","plan_check_in","plan_check_out","ot_type","ot_duration","effective_at","terminated_at","is_used"],"calendar-items":["calendar_item_code","work_date","employee_group_code","day_type","group_shift_code","remark"],"employee-group-assignments":["assignment_code","employee_code","employee_group_code","version","effective_at","terminated_at","is_used"],"emp-shift-adjustments":["adjustment_code","assignment_code","adjustment_type","from_calendar_item_code","from_start_at","from_end_at","to_calendar_item_code","to_start_at","to_end_at","ot_mode","ot_duration","reason","is_used"]};
const labels:Record<string,string>={employee_group_code:"รหัสกลุ่ม",employee_group_name:"ชื่อกลุ่ม",group_shift_code:"รหัสกะ",shift_name:"ชื่อกะ",version:"เวอร์ชัน",work_period:"ช่วงงาน",duration_type:"กรอบเวลา (ชม.)",plan_check_in:"เริ่มงาน",plan_check_out:"เลิกงาน",ot_type:"ประเภท OT",ot_duration:"OT (นาที)",effective_at:"เริ่มมีผล",terminated_at:"สิ้นสุด",is_used:"ถูกใช้งาน",is_active:"สถานะ",calendar_item_code:"รหัสวัน",work_date:"วันที่",day_type:"ประเภทวัน",remark:"หมายเหตุ",assignment_code:"รหัสมอบหมาย",employee_code:"พนักงาน",adjustment_code:"รหัสปรับตาราง",adjustment_type:"ประเภทการปรับ",from_calendar_item_code:"รหัสวันต้นทาง",from_start_at:"เริ่มต้นทาง",from_end_at:"สิ้นสุดต้นทาง",to_calendar_item_code:"รหัสวันปลายทาง",to_start_at:"เริ่มปลายทาง",to_end_at:"สิ้นสุดปลายทาง",ot_mode:"ประเภท OT",reason:"เหตุผล"};
const dayLabels:Record<string,string>={LEAVE:"ลา / ไม่ทำงาน",DAY_SWAP:"สลับวันทำงาน",TIME_SWAP:"สลับช่วงเวลา",TIME_CHANGE:"ปรับช่วงเวลาทำงาน",OT_ADD:"เพิ่ม OT",OT_CHANGE:"ปรับ OT",OT_CANCEL:"ยกเลิก OT",OFF_DAY_SWAP:"สลับวันหยุด",WORK_FULL:"เต็มวัน",WORK_HALF_FIRST:"ครึ่งวันแรก",WORK_HALF_SECOND:"ครึ่งวันหลัง",OFF:"วันหยุด",HOLIDAY:"วันหยุดนักขัตฤกษ์",WORK:"วันทำงาน",FULL:"เต็มวัน",HALF_FIRST:"ครึ่งวันแรก",HALF_SECOND:"ครึ่งวันหลัง",NONE:"ไม่มี OT",FIXED:"OT กำหนดเวลา",FLEXIBLE:"OT ตามเวลาจริง"};
const cellKind=(day:string):CalendarCell["kind"]=>day==="OFF"?"off":day==="HOLIDAY"?"holiday":day.includes("HALF")?"half":"work";
const dayClock=(stamp:string,day:string)=>stamp.slice(11,16)+(stamp.slice(0,10)>day?" (+1 วัน)":"");
const dayCell=(r:ResolvedDay):CalendarCell=>({date:r.work_date,kind:r.error?"conflict":r.schedule?cellKind(r.schedule.day_type==="WORK"&&r.schedule.base_day_type.includes("HALF")?r.schedule.base_day_type:r.schedule.day_type):"missing",label:r.error?"ข้อมูลขัดแย้ง":r.schedule?dayLabels[r.schedule.day_type]??r.schedule.day_type:"ยังไม่กำหนด",detail:r.error??r.schedule?.work_periods.map(p=>dayClock(p.start_at,r.work_date)+"–"+dayClock(p.end_at,r.work_date)).join(", ")??undefined,adjusted:Boolean(r.schedule?.adjustment_codes.length)});
const options=(values:string[])=>values.map(value=>({value,label:dayLabels[value]??value}));
const today=()=>bangkokMinute(businessNow()).slice(0,10);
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
  const [monthly,setMonthly]=useState<ResolvedDay[]>([]);
  const [monthLoading,setMonthLoading]=useState(false);
  const [monthError,setMonthError]=useState("");
  const [pickerMonth,setPickerMonth]=useState(today().slice(0,7));
  const [pickerDays,setPickerDays]=useState<ResolvedDay[]>([]);
  const [pickerLoading,setPickerLoading]=useState(false);
  const [pickerError,setPickerError]=useState("");
  const [loading,setLoading]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState("");
  const [notice,setNotice]=useState("");
  const [refresh,setRefresh]=useState(0);
  const [page,setPage]=useState(1);
  const [draft,setDraft]=useState<Record<string,string>|null>(null);
  const [editing,setEditing]=useState("");
  const [calendarOriginal,setCalendarOriginal]=useState<CatalogRow|null>(null);
  const [bulk,setBulk]=useState(false);
  const [bulkEnd,setBulkEnd]=useState("");
  const [weekdays,setWeekdays]=useState<number[]>([1,2,3,4,5,6,0]);
  const [cancelCode,setCancelCode]=useState("");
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
  useEffect(()=>{
    let live=true;setMonthly([]);setMonthError("");
    if(tab!=="resolved"||!employee||!month){setMonthLoading(false);return;}
    setMonthLoading(true);
    void service.resolveMonth(mode,employee,month).then(data=>{if(live)setMonthly(data);}).catch(e=>{if(live)setMonthError(msg(e));}).finally(()=>{if(live)setMonthLoading(false);});
    return()=>{live=false;};
  },[tab,mode,employee,month,refresh]);
  const selectedAssignment=tab==="emp-shift-adjustments"&&draft?assignments.find(a=>a.assignment_code===draft.assignment_code):undefined;
  const pickerOwner=selectedAssignment?String(selectedAssignment.employee_code):"";
  const pickerAssignment=selectedAssignment?String(selectedAssignment.assignment_code):"";
  useEffect(()=>{setPickerDays([]);},[pickerAssignment]);
  useEffect(()=>{
    let live=true;setPickerError("");
    if(!pickerOwner||!pickerAssignment||!pickerMonth){setPickerLoading(false);return;}
    setPickerLoading(true);
    void service.resolveMonth(mode,pickerOwner,pickerMonth).then(data=>{
      if(live)setPickerDays(old=>[...old.filter(d=>!d.work_date.startsWith(pickerMonth)),...data]);
    }).catch(e=>{if(live)setPickerError(msg(e));}).finally(()=>{if(live)setPickerLoading(false);});
    return()=>{live=false;};
  },[mode,pickerOwner,pickerAssignment,pickerMonth,refresh]);
  const calendarChoices=pickerDays.filter(d=>!d.error&&d.schedule?.assignment_code===pickerAssignment).map(d=>({value:d.schedule!.calendar_item_code,label:d.work_date+" · "+(dayLabels[d.schedule!.day_type]??d.schedule!.day_type)+" · "+d.schedule!.calendar_item_code}));
  const visibleColumns=tab==="emp-shift-adjustments"&&mode==="team"?["employee_code","adjustment_type","from_start_at","from_end_at","to_start_at","to_end_at","reason"]:tab==="resolved"?[]:columns[tab];
  const adjustmentEmployee=(row:CatalogRow)=>{const code=String(assignments.find(a=>a.assignment_code===row.assignment_code)?.employee_code??row.employee_code??"");return employeeOptions.find(o=>o.value===code)?.label??(code||"—");};
  const filtered=useMemo(()=>rows.filter(row=>Object.values(row).some(v=>String(v??"").toLowerCase().includes(search.trim().toLowerCase()))),[rows,search]);
  const pageCount=Math.max(1,Math.ceil(filtered.length/20)),safePage=Math.min(page,pageCount);
  const canWrite=!readOnly&&tab!=="resolved"&&(mode==="hr"||tab==="emp-shift-adjustments");
  const startNew=(day?:string)=>{if(tab==="resolved")return;setBulk(false);setCalendarOriginal(null);setEditing("");setPickerMonth(month);setDraft({...initial[tab],...(tab==="employee-group-assignments"?{employee_code:employee}:{}),...(tab==="calendar-items"?{employee_group_code:groupFilter,work_date:day??month+"-01"}:{}),...(tab==="emp-shift-adjustments"&&resolved?{assignment_code:resolved.assignment_code,from_calendar_item_code:resolved.calendar_item_code}:{})});setError("");};
  const startVersion=(row:CatalogRow)=>{setEditing("");const version="V"+(Number(String(row.version).slice(1))+1);const code=String(row.group_shift_code).replace(/-V[0-9]+$/,"-"+version);const date=new Date(Math.max(Date.parse(today()+"T00:00:00Z"),Date.parse(String(row.effective_at).slice(0,10)+"T00:00:00Z")+86400000)).toISOString().slice(0,10);setDraft({...initial["group-shifts"],group_shift_code:code,version,shift_name:String(row.shift_name),work_period:String(row.work_period),duration_type:String(row.duration_type),plan_check_in:String(row.plan_check_in).slice(0,5),plan_check_out:String(row.plan_check_out).slice(0,5),ot_type:String(row.ot_type),ot_duration:row.ot_duration==null?"":String(row.ot_duration),effective_at:date+"T00:00"});setError("");};
  const startEdit=(row:CatalogRow)=>{if(tab==="resolved")return;setBulk(false);setCalendarOriginal(tab==="calendar-items"?{employee_group_code:row.employee_group_code,work_date:row.work_date,day_type:row.day_type,group_shift_code:row.group_shift_code??null,remark:row.remark??null}:null);setEditing(String(row[keys[tab]]));setPickerMonth(String(row.from_start_at??today()).slice(0,7));const values={...initial[tab]};for(const key of Object.keys(values))values[key]=row[key]==null?"":String(row[key]);if(tab==="employee-groups")values.is_active=Number(row.is_active)?"1":"0";setDraft(values);};
  const openAdjustmentAction=async(row:CatalogRow,cancelling=false)=>{
    if(row.adjustment_type==="LEAVE"){
      setError("");
      try{
        const owner=String(assignments.find(a=>a.assignment_code===row.assignment_code)?.employee_code??row.employee_code??"");
        const day=String(row.from_start_at??"").slice(0,10);
        if(!owner||!day)throw Error("ไม่พบวันที่ของรายการ");
        let plan=await service.resolve(mode,owner,day);
        if(plan?.calendar_item_code!==row.from_calendar_item_code){
          const prior=new Date(Date.parse(day+"T00:00:00Z")-86400000).toISOString().slice(0,10);
          plan=await service.resolve(mode,owner,prior);
        }
        const item=plan&&plan.calendar_item_code===row.from_calendar_item_code?plan.adjustments.find(a=>a.adjustment_code===row.adjustment_code):undefined;
        if(!item||!canEditAdjustment(item,bangkokMinute(businessNow()),mode))throw Error("รายการนี้ถูกล็อกหรือจำเป็นต้องให้ HR แก้ไข");
      }catch(e){setError(msg(e));return;}
    }
    if(cancelling)setCancelCode(String(row.adjustment_code));else startEdit(row);
  };
  const change=(key:string,value:string)=>setDraft(old=>old?{...old,[key]:value,...(key==="from_calendar_item_code"?{from_start_at:"",from_end_at:"",to_start_at:"",to_end_at:"",to_calendar_item_code:""}:{}),...(key==="ot_mode"&&value!=="FIXED"?{to_start_at:"",to_end_at:"",ot_duration:""}:{}),...(key==="assignment_code"?{from_calendar_item_code:"",to_calendar_item_code:"",from_start_at:"",from_end_at:"",to_start_at:"",to_end_at:""}:{}),...(key==="day_type"?{group_shift_code:""}:{}),...(key==="ot_type"&&value!=="FIXED"?{ot_duration:""}:{}),...(key==="adjustment_type"?{from_start_at:"",from_end_at:"",to_calendar_item_code:"",to_start_at:"",to_end_at:"",ot_mode:"",ot_duration:""}:{})}:old);
  const groupOptions=groups.filter(g=>Number(g.is_active)).map(g=>({value:String(g.employee_group_code),label:String(g.employee_group_code)+" · "+String(g.employee_group_name)}));
  const employeeOptions=employees.filter(e=>e.is_active!==false).map(e=>({value:e.employee_code,label:e.employee_code+" · "+e.first_name+" "+e.last_name}));
  const formFields=():Field[]=>{
    if(!draft)return [];
    switch(tab){
      case "employee-groups":return [field("employee_group_name"),...(editing?[choice("is_active",[{value:"1",label:"ใช้งาน"},{value:"0",label:"ปิดใช้งาน"}])]:[])];
      case "group-shifts":return [field("group_shift_code"),field("shift_name"),field("version"),choice("work_period",options(["FULL","HALF_FIRST","HALF_SECOND"])),choice("duration_type",options(["24","48"])),field("plan_check_in","time"),field("plan_check_out","time"),choice("ot_type",options(["NONE","FIXED","FLEXIBLE"])),...(draft.ot_type==="FIXED"?[field("ot_duration","number")]:[]),field("effective_at","date")];
      case "calendar-items":return [choice("employee_group_code",groupOptions),field("work_date","date"),choice("day_type",options(["WORK_FULL","WORK_HALF_FIRST","WORK_HALF_SECOND","OFF","HOLIDAY"])),...(draft.day_type.startsWith("WORK_")?[choice("group_shift_code",shifts.filter(s=>Number(s.is_active)&&s.work_period===draft.day_type.slice(5)&&String(s.effective_at).slice(0,10)<=draft.work_date&&(!s.terminated_at||String(s.terminated_at).slice(0,10)>draft.work_date)).map(s=>({value:String(s.group_shift_code),label:String(s.group_shift_code)+" · "+String(s.shift_name)})))]:[]),field("remark","text",true)];
      case "employee-group-assignments":return [choice("employee_code",employeeOptions),choice("employee_group_code",groupOptions),field("effective_at","date")];
      case "emp-shift-adjustments": {
        const kind=draft.adjustment_type,ot=["OT_ADD","OT_CHANGE","OT_CANCEL"].includes(kind);
        const result=[choice("assignment_code",assignments.map(a=>({value:String(a.assignment_code),label:String(a.assignment_code)+" · "+String(a.employee_code)+" · "+String(a.employee_group_code)}))),choice("adjustment_type",options(["LEAVE","DAY_SWAP","TIME_SWAP","TIME_CHANGE","OT_ADD","OT_CHANGE","OT_CANCEL","OFF_DAY_SWAP"])),choice("from_calendar_item_code",calendarChoices.some(c=>c.value===draft.from_calendar_item_code)||!draft.from_calendar_item_code?calendarChoices:[...calendarChoices,{value:draft.from_calendar_item_code,label:draft.from_calendar_item_code+" · วันที่เดิม"}])];
        if(kind!=="OT_ADD")result.push(field("from_start_at","datetime-local",ot),field("from_end_at","datetime-local",ot));
        if(kind!=="LEAVE"&&kind!=="OT_CANCEL"){
          if(ot)result.push(choice("ot_mode",options(["FIXED","FLEXIBLE"])));
          if(!ot&&kind!=="TIME_CHANGE")result.push(choice("to_calendar_item_code",calendarChoices.some(c=>c.value===draft.to_calendar_item_code)||!draft.to_calendar_item_code?calendarChoices:[...calendarChoices,{value:draft.to_calendar_item_code,label:draft.to_calendar_item_code+" · วันที่เดิม"}]));
          if(!ot||draft.ot_mode==="FIXED")result.push(field("to_start_at","datetime-local"),field("to_end_at","datetime-local"));
          // The backend requires fixed OT minutes to match the interval; derive it on save.
        }
        result.push(field("reason"));return result;
      }
      default:return [];
    }
  };
  const bulkDates=useMemo(()=>{
    if(!bulk||!draft?.work_date||!bulkEnd)return [];
    const start=Date.parse(draft.work_date+"T00:00:00Z"),end=Date.parse(bulkEnd+"T00:00:00Z");
    if(!Number.isFinite(start)||!Number.isFinite(end)||end<start||end-start>365*86400000)return [];
    const dates:string[]=[];
    for(let stamp=start;stamp<=end;stamp+=86400000){
      const day=new Date(stamp);
      if(weekdays.includes(day.getUTCDay()))dates.push(day.toISOString().slice(0,10));
    }
    return dates;
  },[bulk,draft?.work_date,bulkEnd,weekdays]);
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
      if(tab==="emp-shift-adjustments"){
        for(const key of Object.keys(initial[tab]))if(!(key in payload))payload[key]=null;
        if(["TIME_CHANGE","OT_ADD","OT_CHANGE"].includes(draft.adjustment_type))payload.to_calendar_item_code=payload.from_calendar_item_code;
        if(["OT_ADD","OT_CHANGE"].includes(draft.adjustment_type)&&draft.ot_mode==="FIXED"){
          const start=Date.parse(String(payload.to_start_at)+"Z"),end=Date.parse(String(payload.to_end_at)+"Z");
          const minutes=(end-start)/60000;
          if(!Number.isInteger(minutes)||minutes<=0||minutes>2880)throw Error("ช่วงเวลา OT ไม่ถูกต้อง");
          payload.ot_duration=minutes;
        }
      }
      if(tab==="calendar-items"&&bulk){
        if(!bulkDates.length)throw Error("กรุณาเลือกช่วงวันที่ไม่เกิน 366 วันและวันในสัปดาห์");
        await service.createCalendarBulk(bulkDates.map(work_date=>({...payload,work_date})));
      }else if(tab==="calendar-items"&&editing&&calendarOriginal){
        await service.updateCalendar(editing,payload,calendarOriginal);
      }else if(editing&&(tab==="employee-groups"||tab==="emp-shift-adjustments"))await service.update(mode,tab,editing,payload);
      else await service.create(mode,tab,payload);
      setDraft(null);setNotice("บันทึกสำเร็จ");setRefresh(n=>n+1);
    }catch(e){setError(msg(e));}finally{setSaving(false);}
  };
  const cancel=async(e:FormEvent)=>{e.preventDefault();if(!cancelCode||readOnly||saving)return;setSaving(true);setError("");try{await service.cancel(mode,cancelCode);setCancelCode("");setNotice("ยกเลิกรายการแล้ว");setRefresh(n=>n+1);}catch(e){setError(msg(e));}finally{setSaving(false);}};
  return <div className={styles.workspace}>
    <nav className={styles.tabs} aria-label="จัดการตารางงาน">{tabs.map(t=><button type="button" key={t} aria-pressed={t===tab} className={t===tab?styles.active:""} disabled={saving} onClick={()=>{setTab(t);setPage(1);setSearch("");setDraft(null);setCancelCode("");setNotice("");}}>{titles[t]}</button>)}</nav>
    <header className={styles.heading}><div><h2>{titles[tab]}</h2><p>กำหนดตารางจากกลุ่มพนักงาน ปฏิทิน และการปรับตารางรายบุคคล</p></div><button type="button" onClick={()=>setRefresh(n=>n+1)} disabled={loading||saving}><RefreshCw size={16}/> โหลดใหม่</button>{canWrite&&tab==="calendar-items"&&<button type="button" disabled={loading||saving} onClick={()=>{startNew();setBulk(true);setBulkEnd(month+"-"+String(new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate()).padStart(2,"0"));setWeekdays([1,2,3,4,5,6,0]);}}>เพิ่มหลายวัน</button>}{canWrite&&<button type="button" className={styles.primary} onClick={()=>startNew()} disabled={loading||saving}><Plus size={17}/> เพิ่มรายการ</button>}</header>
    {error&&<p className={styles.error} role="alert">{error}</p>}{notice&&<p role="status" className={styles.notice}>{notice}</p>}
    <div className={styles.filters}>
      {tab!=="resolved"&&<label><Search size={16}/> ค้นหา<input type="search" value={search} onChange={e=>{setSearch(e.target.value);setPage(1);}} placeholder="รหัส / ชื่อ"/></label>}
      {["resolved","employee-group-assignments","emp-shift-adjustments"].includes(tab)&&<label>พนักงาน<select aria-label="พนักงาน" value={employee} onChange={e=>{setEmployee(e.target.value);setPage(1);}}><option value="">{tab==="resolved"?"เลือกพนักงาน":"ทั้งหมด"}</option>{employeeOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label>}
      {tab==="resolved"&&<><label>เดือน<input type="month" value={month} onChange={e=>{if(e.target.value){setMonth(e.target.value);setDate(e.target.value+"-01");}}}/></label><label>วันที่<input type="date" value={date} onChange={e=>{if(e.target.value){setDate(e.target.value);setMonth(e.target.value.slice(0,7));}}}/></label></>}
      {tab==="calendar-items"&&<><label>เดือน<input type="month" value={month} onChange={e=>{setMonth(e.target.value);setPage(1);}}/></label><label>กลุ่ม<select aria-label="กลุ่ม" value={groupFilter} onChange={e=>{setGroupFilter(e.target.value);setPage(1);}}><option value="">ทั้งหมด</option>{groupOptions.map(o=><option key={o.value} value={o.value}>{o.label}</option>)}</select></label></>}
    </div>
    {tab==="resolved"&&employee&&(monthLoading?<p role="status">กำลังโหลดปฏิทิน...</p>:monthError?<p role="alert" className={styles.error}>{monthError}</p>:(mode==="team"?<div className={monthlyStyles.workspace}>
      <section className={monthlyStyles.sheet} aria-label="ตารางกะงานรายเดือน">
        <div className={monthlyStyles.scroll}><table className={monthlyStyles.table}>
          <thead><tr>{["รหัสพนักงาน","แผนตารางงาน","ประกาศวันทำงาน / วันหยุด","วัน","วันที่","ช่วงเวลาทำงาน","รายการปรับตาราง","ช่วง OT","รายละเอียด"].map(label=><th key={label} scope="col">{label}</th>)}</tr></thead>
          <tbody>{Array.from({length:new Date(Number(month.slice(0,4)),Number(month.slice(5,7)),0).getDate()},(_,i)=>{
            const workDate=month+"-"+String(i+1).padStart(2,"0");
            const row=monthly.find(d=>d.work_date===workDate),s=row?.schedule;
            const d=new Date(workDate+"T00:00:00Z");
            const status=row?.error?monthlyStyles.conflict:!s?monthlyStyles.unknown:s.day_type==="HOLIDAY"?monthlyStyles.publicHoliday:s.day_type==="OFF"?monthlyStyles.off:s.adjustment_codes.length?monthlyStyles.partial:monthlyStyles.work;
            const announcement=s?.base_day_type==="HOLIDAY"?"วันหยุดนักขัตฤกษ์":s?.base_day_type==="OFF"?"วันหยุด":s&&(d.getUTCDay()===0||d.getUTCDay()===6)?"วันทำงาน":"";
            return <tr key={workDate} className={workDate===today()?monthlyStyles.today:workDate<today()?monthlyStyles.past:undefined}>
              <td className={monthlyStyles.identity}>{i===0?employee:""}</td>
              <td className={monthlyStyles.identity}>{s?.shift_name??"—"}</td>
              <td>{announcement}</td>
              <td className={status}>{new Intl.DateTimeFormat("th-TH",{weekday:"long",timeZone:"UTC"}).format(d)}</td>
              <th scope="row" className={monthlyStyles.dateCell}>{new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{day:"numeric",month:"short",year:"numeric",timeZone:"UTC"}).format(d)}</th>
              <td>{row?.error??(s?.work_periods.length?s.work_periods.map(p=>dayClock(p.start_at,workDate)+" – "+dayClock(p.end_at,workDate)).join(", "):s?dayLabels[s.day_type]??s.day_type:"ยังไม่กำหนด")}</td>
              <td>{s?.adjustment_codes.join(", ")||"—"}</td>
              <td>{s?.overtime_periods.map(p=>dayClock(p.start_at,workDate)+" – "+dayClock(p.end_at,workDate)).join(", ")||(s?.ot_type==="FLEXIBLE"?dayLabels.FLEXIBLE:"—")}</td>
              <td><button type="button" className={monthlyStyles.iconAction} aria-pressed={date===workDate} onClick={()=>setDate(workDate)}>ดูรายละเอียด</button>{s&&!row?.error&&!readOnly&&workDate>=today()&&<button type="button" className={monthlyStyles.iconAction} onClick={()=>{setDate(workDate);setEditing("");setPickerMonth(month);setDraft({...initial["emp-shift-adjustments"],assignment_code:s.assignment_code,from_calendar_item_code:s.calendar_item_code,from_start_at:s.work_periods[0]?.start_at??"",from_end_at:s.work_periods[0]?.end_at??""});setTab("emp-shift-adjustments");}}>ปรับตาราง</button>}</td>
            </tr>;
          })}</tbody>
        </table></div>
      </section>
      <div className={monthlyStyles.legend}><span><i className={monthlyStyles.work}/>วันทำงาน</span><span><i className={monthlyStyles.off}/>วันหยุด</span><span><i className={monthlyStyles.publicHoliday}/>วันหยุดนักขัตฤกษ์</span><span><i className={monthlyStyles.partial}/>ปรับตาราง</span></div>
    </div>:<SchedulingMonthGrid month={month} cells={monthly.map(dayCell)} selected={date} allowMissing onSelect={setDate}/>))}
    {tab==="calendar-items"&&groupFilter&&!loading&&<SchedulingMonthGrid month={month} cells={rows.filter(r=>r.employee_group_code===groupFilter).map(r=>({date:String(r.work_date),kind:cellKind(String(r.day_type)),label:dayLabels[String(r.day_type)]??String(r.day_type),detail:String(r.group_shift_code??r.remark??"")}))} allowMissing={canWrite} onSelect={day=>{const row=rows.find(r=>r.work_date===day&&r.employee_group_code===groupFilter);if(row){if(canWrite&&day>today())startEdit(row);else{setSearch(String(row.calendar_item_code));setPage(1);}}else if(canWrite&&day>=today())startNew(day);}}/>}
    {loading?<p role="status">กำลังโหลดข้อมูล...</p>:tab==="resolved"?resolved?<div className={styles.summary}>
      <div><Users size={18}/><strong>{resolved.employee_group_code}</strong><span>{resolved.assignment_code}</span></div><div><CalendarDays size={18}/><strong>{dayLabels[resolved.day_type]??resolved.day_type}</strong><span>{resolved.calendar_item_code} · {resolved.shift_name??"—"}</span></div><div><Clock3 size={18}/><strong>{resolved.duration_type} ชม.</strong><span>{dayLabels[resolved.ot_type]}</span></div>
      <section><h3>ช่วงเวลาทำงาน</h3>{resolved.work_periods.length?resolved.work_periods.map(p=><p key={p.start_at}>{p.start_at.replace("T"," ")} – {p.end_at.replace("T"," ")}</p>):<p>ไม่มีช่วงงาน</p>}</section>
      <section><h3>ช่วง OT ที่ได้รับอนุญาต</h3>{resolved.overtime_periods.map(p=><p key={p.start_at}>{p.start_at.replace("T"," ")} – {p.end_at.replace("T"," ")}</p>)}{resolved.ot_type==="FLEXIBLE"&&<p>เริ่ม {resolved.flexible_ot_start_at?.replace("T"," ")} · ตามเวลาลงจริง</p>}{resolved.ot_type==="NONE"&&<p>ไม่มี OT</p>}<p>รายการปรับตาราง: {resolved.adjustment_codes.join(", ")||"—"}</p>{!readOnly&&<button type="button" onClick={()=>{setEditing("");setPickerMonth(resolved.work_date.slice(0,7));setDraft({...initial["emp-shift-adjustments"],assignment_code:resolved.assignment_code,from_calendar_item_code:resolved.calendar_item_code,from_start_at:resolved.work_periods[0]?.start_at??"",from_end_at:resolved.work_periods[0]?.end_at??""});setTab("emp-shift-adjustments");}}>ปรับตารางวันที่เลือก</button>}</section>
    </div>:<p className={styles.empty}>{resolvedLoaded?"ไม่มีตารางงานสำหรับวันที่เลือก":"เลือกพนักงานและวันที่"}</p>:<><div className={styles.tableWrap}><table><thead><tr>{visibleColumns.map(c=><th key={c}>{labels[c]??c}</th>)}{canWrite&&<th>จัดการ</th>}</tr></thead><tbody>{filtered.slice((safePage-1)*20,safePage*20).map(row=><tr key={String(row[keys[tab]])}>{visibleColumns.map(c=><td key={c}>{mode==="team"&&tab==="emp-shift-adjustments"&&c==="employee_code"?adjustmentEmployee(row):display(c,row[c])}</td>)}{canWrite&&<td>{tab==="group-shifts"&&!row.terminated_at&&Number(row.is_active)>0&&<button type="button" onClick={()=>startVersion(row)}>สร้างเวอร์ชันใหม่</button>}{(tab==="employee-groups"||tab==="calendar-items"&&String(row.work_date)>today()||tab==="emp-shift-adjustments"&&(row.adjustment_type==="LEAVE"||!Number(row.is_used)))&&<button onClick={()=>tab==="emp-shift-adjustments"?void openAdjustmentAction(row):startEdit(row)}>แก้ไข</button>}{tab==="emp-shift-adjustments"&&(row.adjustment_type==="LEAVE"||!Number(row.is_used))&&<button onClick={()=>void openAdjustmentAction(row,true)}>ยกเลิก</button>}</td>}</tr>)}</tbody></table>{!filtered.length&&<p className={styles.empty}>ไม่พบรายการ</p>}</div>{filtered.length>20&&<div className={styles.pagination}><button disabled={safePage===1} onClick={()=>setPage(safePage-1)}>ก่อนหน้า</button><span>{safePage} / {pageCount} · {filtered.length} รายการ</span><button disabled={safePage===pageCount} onClick={()=>setPage(safePage+1)}>ถัดไป</button></div>}</>}
    {draft&&<div className={styles.overlay}><form className={styles.dialog} role="dialog" aria-modal="true" aria-label={titles[tab]} onSubmit={save}><h3>{bulk?"เพิ่มหลายวัน":editing?"แก้ไข":"เพิ่ม"}{titles[tab]}</h3>{tab==="group-shifts"&&<small>เวอร์ชันใหม่ต้องเริ่มหลังเวอร์ชันเดิม และไม่ทับวันที่ประกาศไว้แล้ว ระบบจะเก็บเวอร์ชันเก่าเพื่ออ้างอิงประวัติ</small>}{error&&<p role="alert" className={styles.error}>{error}</p>}<fieldset disabled={saving}><div className={styles.formGrid}>{formFields().map(f=><label key={f.key}>{f.label}{f.options?<select aria-label={f.label} disabled={tab==="calendar-items"&&!!editing&&f.key==="employee_group_code"} required={!f.optional} value={draft[f.key]??""} onChange={e=>change(f.key,e.target.value)}><option value="">เลือก</option>{f.options.map(o=><option value={o.value} key={o.value}>{o.label}</option>)}</select>:<input aria-label={f.label} disabled={tab==="calendar-items"&&!!editing&&f.key==="work_date"} type={f.type} required={!f.optional} min={f.type==="number"?1:undefined} value={f.type==="datetime-local"?(draft[f.key]??"").replace(" ","T").slice(0,16):f.type==="date"?(draft[f.key]??"").slice(0,10):draft[f.key]??""} onChange={e=>change(f.key,e.target.value)}/>}</label>)}</div>{tab==="calendar-items"&&bulk&&<div className={styles.picker}><label>ถึงวันที่<input type="date" required min={draft.work_date} value={bulkEnd} onChange={e=>setBulkEnd(e.target.value)}/></label><div className={styles.bulkDays}>{["อา.","จ.","อ.","พ.","พฤ.","ศ.","ส."].map((label,i)=><button key={i} type="button" aria-pressed={weekdays.includes(i)} className={weekdays.includes(i)?styles.active:""} onClick={()=>setWeekdays(old=>old.includes(i)?old.filter(n=>n!==i):[...old,i])}>{label}</button>)}</div><small>จำนวน {bulkDates.length} วัน · ใช้ประเภทวันและกะเดียวกันทุกวันที่เลือก · ไม่เขียนทับวันที่มีอยู่แล้ว</small></div>}{tab==="emp-shift-adjustments"&&pickerAssignment&&<div className={styles.picker}><label>เลือกเดือนของวันที่ปรับตาราง<input type="month" value={pickerMonth} onChange={e=>{if(e.target.value)setPickerMonth(e.target.value);}}/></label>{pickerError&&<p role="alert">{pickerError}</p>}{pickerLoading?<p role="status">กำลังโหลดวันที่...</p>:<SchedulingMonthGrid month={pickerMonth} cells={pickerDays.filter(d=>d.schedule?.assignment_code===pickerAssignment||d.error).map(dayCell)} onSelect={day=>{const schedule=pickerDays.find(d=>d.work_date===day)?.schedule;if(!schedule||schedule.assignment_code!==pickerAssignment)return;change("from_calendar_item_code",schedule.calendar_item_code);}}/>}<small>เลือกวันที่ต้นทางจากปฏิทิน และเลือกปลายทางเฉพาะกรณีสลับวัน/เวลา · การเปลี่ยนเวลาและ OT ใช้วันที่ต้นทางอัตโนมัติ · OT แบบกำหนดเวลาคำนวณนาทีจากช่วงเวลาที่เลือก</small></div>}</fieldset><footer><button type="button" disabled={saving} onClick={()=>setDraft(null)}>ยกเลิก</button><button className={styles.primary} disabled={saving} type="submit">บันทึก</button></footer></form></div>}
    {cancelCode&&<div className={styles.overlay}><form className={styles.dialog} role="dialog" aria-modal="true" aria-label="ยกเลิกการปรับตาราง" onSubmit={cancel}><h3>ยกเลิกการปรับตาราง · {cancelCode}</h3>{error&&<p role="alert" className={styles.error}>{error}</p>}<footer><button type="button" disabled={saving} onClick={()=>setCancelCode("")}>ปิด</button><button type="submit" className={styles.primary} disabled={saving}>ยืนยันยกเลิก</button></footer></form></div>}
  </div>;
}

