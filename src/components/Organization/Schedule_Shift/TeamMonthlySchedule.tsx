// DEV_SIMULATION: REMOVE BEFORE PRODUCTION
import { businessToday, businessNow } from "../../../lib/clock";
import {Fragment,useEffect,useRef,useState} from "react";
import {ChevronLeft,ChevronRight,X} from "lucide-react";
import api from "@/lib/api";
import {monthRange,type Mode,type ResolvedSchedule,type AdjustmentDetail,type Interval,type CatalogRow} from "@/services/groupScheduling.service";
import {monthKey,useSchedulingStore} from "@/store/scheduling/useSchedulingStore";
import TeamShiftEditor from "./TeamShiftEditor";
import {bangkokMinute,canEditAdjustment} from "./adjustmentTime";
import {useBusinessMinute} from "./useBusinessMinute";
import styles from "./TeamMonthlySchedule.module.css";
import historyStyles from "@/pages/HR/Management/WorkPlaceLocation/LocationPermissionHistory.module.css";
import auditStyles from "@/components/Management/Schedules/ScheduleAuditHistory.module.css";
import readinessStyles from "@/components/Management/Modal/ReadinessDayDetailModal.module.css";
import { BsPersonCircle } from "react-icons/bs";
type Person={employee_code:string;first_name:string;last_name:string;is_active?:boolean};
// ORIGINAL: const today=()=>new Intl.DateTimeFormat("sv-SE",{timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date());
// DEV_SIMULATION: REMOVE BEFORE PRODUCTION
const today=businessToday;
const fmt=(date:string,options:Intl.DateTimeFormatOptions)=>new Intl.DateTimeFormat("th-TH-u-ca-buddhist",{...options,timeZone:"UTC"}).format(new Date(date+"T00:00:00Z"));
const period=(p:Interval,date:string)=>[p.start_at,p.end_at].map(s=>s.slice(11,16)+(s.slice(0,10)>date?" (+1 วัน)":"")).join(" – ");
const range=(p:Interval[]|undefined,date:string)=>p?.map(x=>period(x,date)).join(" / ")||"—";
const displayReason=(value:string|null|undefined)=>{const reason=value??"";const parts=reason.split(" · ");if(parts.length===2&&(parts[1].trim()===parts[0].trim()||parts[1].trim()==="เหตุผล"+parts[0].trim()))return parts[0].trim();return reason;};
const leaveReason=(a:AdjustmentDetail)=>a.adjustment_type==="LEAVE"?(a.reason??"").split(" · ")[0].trim():"";
const adjustmentRemark=(a:AdjustmentDetail)=>a.adjustment_type==="LEAVE"?displayReason(a.reason).split(" · ").slice(1).join(" · ").trim():displayReason(a.reason);
const labels:Record<string,string>={WORK_FULL:"เต็มวัน",WORK_HALF_FIRST:"ครึ่งแรก",WORK_HALF_SECOND:"ครึ่งหลัง",OFF:"วันหยุด",HOLIDAY:"วันหยุดนักขัตฤกษ์"};
const sameInterval=(a:Interval,b:Interval)=>a.start_at.replace(" ","T")===b.start_at.replace(" ","T")&&a.end_at.replace(" ","T")===b.end_at.replace(" ","T");
function periodKind(p:Interval,base:ResolvedSchedule|undefined){
 if(base?.half_options?.HALF_FIRST&&sameInterval(p,base.half_options.HALF_FIRST))return "ครึ่งแรก";
 if(base?.half_options?.HALF_SECOND&&sameInterval(p,base.half_options.HALF_SECOND))return "ครึ่งหลัง";
 if(base?.work_periods.some(x=>sameInterval(p,x)))return labels[base.base_day_type]??"กำหนดช่วง";
 return "กำหนดช่วง";
}
function WorkPeriods({schedule,base,date,removed=false}:{schedule:ResolvedSchedule;base?:ResolvedSchedule;date:string;removed?:boolean}){
 const periods=removed?schedule.non_working_periods:schedule.work_periods;
 const swaps=(schedule.adjustments??[]).filter(a=>["DAY_SWAP","TIME_SWAP","OFF_DAY_SWAP"].includes(a.adjustment_type)&&a.from_date!==a.to_date);
 const inbound=swaps.some(a=>a.adjustment_type==="OFF_DAY_SWAP"?a.from_date===date:a.to_date===date);
 const outbound=swaps.some(a=>a.adjustment_type==="OFF_DAY_SWAP"?a.to_date===date:a.from_date===date);
 const baseOff=base?.base_day_type==="OFF"||base?.base_day_type==="HOLIDAY";
 const prefix=!removed?(inbound&&baseOff?"สลับวันหยุดเป็นวันทำงาน":outbound&&!baseOff?"สลับช่วงเวลาทำงาน":""):"";
 if(!periods?.length)return removed?<>—</>:<>{outbound?"สลับวันทำงานเป็นวันหยุดเต็มวัน":schedule.day_type==="HOLIDAY"?"วันหยุดนักขัตฤกษ์":schedule.day_type==="OFF"&&!schedule.adjustment_codes.length?"":"ไม่มีช่วงเวลาทำงาน"}</>;
 return <>{prefix&&<div>{prefix}</div>}{periods.map((p,i)=><div key={p.start_at+"-"+i}>{removed?periodKind(p,base):({"เต็มวัน":"ทำงานเต็มวัน","ครึ่งแรก":"ทำงานครึ่งแรก","ครึ่งหลัง":"ทำงานครึ่งหลัง","กำหนดช่วง":"ทำงานกำหนดช่วง"} as Record<string,string>)[periodKind(p,base)]??periodKind(p,base)}<div>({period(p,date)})</div></div>)}</>;
}
function swapDirection(a:AdjustmentDetail,date:string){return (a.adjustment_type==="OFF_DAY_SWAP"?a.to_date===date:a.from_date===date)?styles.swapOutbound:styles.swapInbound;}
function SwapEntry({a,date}:{a:AdjustmentDetail;date:string}){
 const other=a.from_date===date?a.to_date:a.from_date;
 const outbound=a.adjustment_type==="OFF_DAY_SWAP"?a.to_date===date:a.from_date===date;
 return <div className={styles.swapEntry} title={outbound?"สลับวัน (ต้นทาง)":"วันที่ถูกสลับ (ปลายทาง)"}>
 {other?fmt(other,{day:"numeric",month:"short",year:"numeric"}):"—"}
 </div>;
}
type EffectiveAdjustment=AdjustmentDetail & {effective_work_periods?:Interval[];effective_non_working_periods?:Interval[];is_effective?:boolean;is_editable?:boolean;master_compatible?:boolean};
function splitSwapRows(swaps:AdjustmentDetail[],date:string){
 const details=(swaps as EffectiveAdjustment[]).map(a=>{
 const isSwap=!!a.from_date&&!!a.to_date&&a.from_date!==a.to_date;
 const inbound=isSwap&&(a.adjustment_type==="OFF_DAY_SWAP"?a.from_date===date:a.to_date===date);
 return {a,working:a.effective_work_periods??[],nonworking:a.effective_non_working_periods??[],inbound,isSwap};
 });
 return {details};
}
// Display-only reconstruction of a superseded leave against the master periods.
function historicalLeave(a:EffectiveAdjustment,base:ResolvedSchedule|undefined,date:string){
 if(a.adjustment_type!=="LEAVE"||a.is_effective!==false||a.from_date!==date||typeof a.from_start_at!=="string"||typeof a.from_end_at!=="string"||!a.from_start_at||!a.from_end_at)return null;
 const start=a.from_start_at.replace(" ","T"),end=a.from_end_at.replace(" ","T");
 const working:Interval[]=[];
 if(a.master_compatible===false)return {working:base?.work_periods??[],nonworking:[{start_at:start,end_at:end}] as Interval[]};
 for(const p of base?.work_periods??[]){
  const x=p.start_at.replace(" ","T"),y=p.end_at.replace(" ","T");
  if(y<=start||x>=end){working.push(p);continue;}
  if(x<start)working.push({...p,end_at:start});
  if(y>end)working.push({...p,start_at:end});
 }
 return {working,nonworking:[{start_at:start,end_at:end}] as Interval[]};
}
function DetailPeriods({values,base,date,removed=false,reason=""}:{values:Interval[];base?:ResolvedSchedule;date:string;removed?:boolean;reason?:string}){
 return values.length?<>{values.map((p,i)=><div key={p.start_at+"-"+i}>{removed?"":"ทำงาน"}{periodKind(p,base)}{removed&&reason?` (${reason})`:""}<div>({period(p,date)})</div></div>)}</>:<>—</>;
}
export default function TeamMonthlySchedule({mode,employees,readOnly=false}:{mode:Mode;employees:Person[];readOnly?:boolean}){
 const [employee,setEmployee]=useState(""),[month,setMonth]=useState(today().slice(0,7)),[editor,setEditor]=useState<{day:ResolvedSchedule;existing?:AdjustmentDetail}|null>(null);
 const dialog=useRef<HTMLDialogElement>(null);
 const choiceDialog=useRef<HTMLDialogElement>(null);
 const [choice,setChoice]=useState<{day:ResolvedSchedule;items:AdjustmentDetail[];allowAdd:boolean}|null>(null);
 const currentMinute=useBusinessMinute();
 const currentDate=currentMinute.slice(0,10);
 const previousMinute=useRef(currentMinute);
 const editableAdjustment=(a:AdjustmentDetail)=>canEditAdjustment(a,currentMinute,mode);
 useEffect(()=>{if(choice&&!choiceDialog.current?.open)choiceDialog.current?.showModal();else if(!choice&&choiceDialog.current?.open)choiceDialog.current.close();},[choice]);
 useEffect(()=>{setChoice(null);},[mode,employee,month]);
 function openEdit(day:ResolvedSchedule,items:AdjustmentDetail[],allowAdd:boolean){
  const available=items.filter(a=>canEditAdjustment(a,bangkokMinute(businessNow()),mode));
  if(!available.length){if(allowAdd)setEditor({day});return;}
  if(available.length===1&&!allowAdd){setEditor({day,existing:available[0]});return;}
  setChoice({day,items:available,allowAdd});
 }

 const historyDialog=useRef<HTMLDialogElement>(null);
 type HistoryRow={before_data?:unknown;after_data?:unknown;emp_shift_log_code:string|number;emp_shift_code:string;action:string;change_reason:string|null;changed_by:string|null;changed_at:string};
 const [history,setHistory]=useState<Record<string,HistoryRow[]>>({}),[historyDate,setHistoryDate]=useState(""),[historyCode,setHistoryCode]=useState(""),[historyError,setHistoryError]=useState(""),[revision,setRevision]=useState(0);
 useEffect(()=>{const controller=new AbortController();setHistory({});setHistoryDate("");setHistoryError("");if(employee)void api.get<Record<string,HistoryRow[]>>(`/schedule-planning/${mode}/monthly-adjustment-history`,{employee_code:employee,...monthRange(month)},{signal:controller.signal}).then(data=>{if(!controller.signal.aborted)setHistory(data);}).catch(e=>{if(!controller.signal.aborted)setHistoryError(e instanceof Error?e.message:String(e));});return ()=>controller.abort();},[mode,employee,month,revision]);
 useEffect(()=>{if(historyDate&&!historyDialog.current?.open)historyDialog.current?.showModal();else if(!historyDate&&historyDialog.current?.open)historyDialog.current.close();},[historyDate]);
 const calendar=useSchedulingStore(s=>s.calendarSlice[monthKey(mode,employee,month)]),adjustmentsEntry=useSchedulingStore(s=>s.adjustmentSlice[monthKey(mode,employee,month)]),load=useSchedulingStore(s=>s.load),mutate=useSchedulingStore(s=>s.mutate);
 const people=employees.filter(e=>e.is_active!==false),person=people.find(p=>p.employee_code===employee),name=person?[person.first_name,person.last_name].join(" "):employee;
 useEffect(()=>{if(!employee&&people.length)setEmployee(people[0].employee_code);},[employee,people]);
 useEffect(()=>{if(employee)void load(mode,employee,month);setEditor(null);},[mode,employee,month,load]);
 // Re-fetch backend eligibility if simulation rewinds or the business date rolls over.
 useEffect(()=>{
  const prior=previousMinute.current;
  previousMinute.current=currentMinute;
  if(employee&&(currentMinute<prior||currentDate!==prior.slice(0,10))){
   void load(mode,employee,month);setRevision(n=>n+1);
  }
 },[currentMinute,currentDate,mode,employee,month,load]);
 useEffect(()=>{
  if(!employee)return;
  const refresh=()=>{if(document.visibilityState==="visible"){void load(mode,employee,month);setRevision(n=>n+1);}};
  document.addEventListener("visibilitychange",refresh);
  return ()=>document.removeEventListener("visibilitychange",refresh);
 },[mode,employee,month,load]);
 useEffect(()=>{if(editor)dialog.current?.showModal();else if(dialog.current?.open)dialog.current.close();},[editor]);
 const entry={loading:!!calendar?.loading||!!adjustmentsEntry?.loading,error:calendar?.error||adjustmentsEntry?.error||""};
 const days=Array.from({length:Number(monthRange(month).end.slice(-2))},(_,i)=>month+"-"+String(i+1).padStart(2,"0"));
 function move(n:number){const [y,m]=month.split("-").map(Number);setMonth(new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7));}
 async function save(p:CatalogRow,code?:string,cancel?:boolean){await mutate(mode,employee,month,p,code,cancel);setRevision(n=>n+1);setEditor(null);}
 return <div className={styles.workspace}>
 
 <div className={styles.filterToolbar}><div className={styles.employeeFilter}><label>พนักงาน<select aria-label="พนักงาน" value={employee} onChange={e=>setEmployee(e.target.value)}><option value="">เลือกพนักงาน</option>{people.map(p=><option key={p.employee_code} value={p.employee_code}>{p.employee_code} – {p.first_name} {p.last_name}</option>)}</select></label></div><div className={styles.navigation}><button aria-label="เดือนก่อนหน้า" onClick={()=>move(-1)}><ChevronLeft/></button><div className={styles.monthTitle}><strong>{fmt(month+"-01",{month:"long",year:"numeric"})}</strong></div><button aria-label="เดือนถัดไป" onClick={()=>move(1)}><ChevronRight/></button></div></div>
 {calendar?.loading&&<p role="status" className={styles.notice}>กำลังโหลดตารางงาน...</p>}{adjustmentsEntry?.loading&&<p role="status" className={styles.notice}>กำลังโหลดการปรับตาราง · แสดงตารางเดิมชั่วคราว</p>}{entry?.error&&<p role="alert" className={styles.loadError}>{entry.error}</p>}
 <section className={styles.sheet} aria-busy={entry?.loading}><div className={styles.scroll}><table className={styles.table}><colgroup>{["employee","plan","announcement","weekday","date","working","nonworking","reason","swap","ot","edit","detail"].map(col=><col key={col} className={styles[col+"Col"]}/>)}</colgroup><thead><tr>{["รหัสพนักงาน","แผนตารางงาน","ประกาศวันทำงาน / วันหยุด","วัน","วันที่","ช่วงเวลาทำงาน","ช่วงที่ไม่ได้ทำงาน","สาเหตุที่ไม่ได้ทำงาน","วันที่สลับ","OT","แก้ไข","ประวัติการแก้ไข"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
 {days.map((date,i)=>{const baseRow=calendar?.days.find(d=>d.work_date===date),overlay=adjustmentsEntry?.days.find(d=>d.work_date===date),row=overlay??baseRow,base=baseRow?.schedule,s=row?.schedule,adjustments=s?.adjustments??[],swaps=adjustments.filter(a=>a.from_date&&a.to_date&&a.from_date!==a.to_date),changed=!!s?.adjustment_codes.length,editable=!readOnly&&!!calendar&&!!adjustmentsEntry&&!entry.loading&&!entry.error&&!!s&&(s.independent_leave===true?(mode==="hr"?s.leave_hr_create_allowed===true:s.leave_create_allowed===true):(date>=currentDate&&s.base_day_type.startsWith("WORK_")));const baseColor=!base?styles.unknown:base.base_day_type==="HOLIDAY"?styles.publicHoliday:base.base_day_type==="OFF"?styles.off:base.base_day_type.startsWith("WORK_HALF")?styles.partial:styles.work;const split=s&&adjustments.length>0?splitSwapRows(adjustments,date):null;
 const otherAdjustments=split?[]:adjustments;
 // Always retain a daily parent row, even when one adjustment consumes every period.
 const detailRows=split?[{swap:null},...split.details.map(x=>({swap:x}))]:[{swap:null}];
 const span=detailRows.length;
 return <Fragment key={date}>{detailRows.map(({swap},index)=>{const historical=swap?historicalLeave(swap.a,base??undefined,date):null;return <tr key={swap?.a.adjustment_code??"daily"} className={[date===currentDate?styles.today:date<currentDate?styles.past:"",index===0&&adjustments.some(a=>(a as EffectiveAdjustment).master_compatible===false)?styles.masterInactiveStart:"",index===span-1&&adjustments.some(a=>(a as EffectiveAdjustment).master_compatible===false)?styles.masterInactiveEnd:""].filter(Boolean).join(" ")}>
{index===0&&<><td rowSpan={span} className={styles.identity}>{i===0?employee:""}</td><td rowSpan={span} className={styles.identity}>{base?.employee_group_name??base?.employee_group_code??""}{base?.shift_name&&<div className={styles.planSubtitle}>({base.shift_name})</div>}</td><td rowSpan={span} className={baseColor}>{base?(base.base_day_type.startsWith("WORK_")?<><div>{base.base_day_type==="WORK_FULL"?"ทำงาน (เต็มวัน)":base.base_day_type==="WORK_HALF_FIRST"?"ทำงาน (ครึ่งวันแรก)":"ทำงาน (ครึ่งวันหลัง)"}</div>{base.work_periods.map((p,i)=><div key={p.start_at+"-"+i}>({period(p,date)})</div>)}</>:base.base_day_type==="OFF"?"วันหยุดประจำสัปดาห์":labels[base.base_day_type]??base.base_day_type):""}</td><td rowSpan={span} className={row?.error?styles.conflict:swaps.length?styles.swapped:changed?styles.adjusted:baseColor}>{fmt(date,{weekday:"long"})}</td><th rowSpan={span} scope="row" className={styles.dateCell}>{fmt(date,{day:"numeric",month:"short",year:"numeric"})}</th></>}
 <td>{row?.error?<span role="alert">{row.error}</span>:!s?"":split?swap?<>{swap.a.is_effective!==false&&swap.isSwap&&swap.inbound&&<div>สลับวันหยุดเป็นวันทำงาน</div>}{(historical?.working??swap.working).length?<DetailPeriods values={historical?.working??swap.working} base={base??undefined} date={date}/>:null}</>:base?.work_periods.length?<DetailPeriods values={base.work_periods} base={base??undefined} date={date}/>:null:<WorkPeriods schedule={s} base={base??undefined} date={date}/>}</td>
 <td className={styles.nonworking}>{split?(historical?<><DetailPeriods values={historical.nonworking} base={base??undefined} date={date} removed reason={leaveReason(swap!.a)}/>{swap?.a.master_compatible===false?<div>ไม่ถูกนำไปใช้ (ไม่ตรงกับแผนหลัก)</div>:<div>ถูกแทนที่</div>}</>:swap?.a.is_effective===false?<div>{swap.a.adjustment_type==="LEAVE"?leaveReason(swap.a)||"ลา / ไม่ทำงาน":"รายการปรับตาราง"}<div>({swap.a.from_date===date?String(swap.a.from_start_at??"").slice(11,16):String(swap.a.to_start_at??"").slice(11,16)} – {swap.a.from_date===date?String(swap.a.from_end_at??"").slice(11,16):String(swap.a.to_end_at??"").slice(11,16)})</div>{swap.a.master_compatible===false?<div>ไม่ถูกนำไปใช้ (ไม่ตรงกับแผนหลัก)</div>:<div>ถูกแทนที่</div>}</div>:swap?.nonworking.length?<>{swap.isSwap&&<div>สลับช่วงเวลาทำงาน</div>}<DetailPeriods values={swap.nonworking} base={base??undefined} date={date} removed reason={leaveReason(swap.a)}/></>:null):s?<WorkPeriods schedule={s} base={base??undefined} date={date} removed/>:"—"}</td>
 <td className={styles.reasonCell}>{(split?(swap?[swap.a]:otherAdjustments):adjustments).filter(a=>!a.to_date||a.from_date===a.to_date||a.from_date===date).map(a=><div key={a.adjustment_code}>{adjustmentRemark(a)}</div>)}</td>
 <td className={swap?.isSwap?`${styles.swapCell} ${swapDirection(swap.a,date)}`:!split&&swaps.length?`${styles.swapCell} ${swapDirection(swaps[0],date)}`:undefined}>{swap?.isSwap?<SwapEntry a={swap.a} date={date}/>:!split&&swaps.length>0?<SwapEntry a={swaps[0]} date={date}/>:null}</td>
 <td className={split&&swap?undefined:s?.ot_type==="FLEXIBLE"?styles.otFlexible:s?.ot_type==="FIXED"&&s.overtime_periods.length?styles.otFixed:undefined}>{split&&swap?"—":s?.ot_type==="FLEXIBLE"?"ตามเวลาจริง":range(s?.overtime_periods,date)}</td>
 <td className={styles.iconCell}>{(!split||(swap&&(swap.a.is_effective!==false||swap.a.independent_leave===true)&&(!swap.isSwap||swap.a.from_date===date)))&&<button type="button" className={styles.editLink} disabled={!editable||(!!swap&&!editableAdjustment(swap.a))} onClick={()=>openEdit(s!,split?(swap?[swap.a]:otherAdjustments):adjustments,!swap)}>แก้ไข</button>}</td>
 <td className={styles.iconCell}>{!swap&&<button type="button" className={styles.historyLink} disabled={!history[date]?.length} onClick={()=>{setHistoryCode("");setHistoryDate(date);}}>ดูประวัติ</button>}</td></tr>})}</Fragment>;})}
 </tbody></table></div></section>
 <div className={styles.legend}>{[["work","วันทำงาน"],["off","วันหยุด"],["partial","ครึ่งวันตามปฏิทิน"],["adjusted","ปรับตารางรายบุคคล"],["publicHoliday","วันหยุดนักขัตฤกษ์"],["conflict","ข้อมูลขัดแย้ง"],["swapped","สลับวันทำงาน"]].map(([k,l])=><span key={k}><i className={styles[k]}/>{l}</span>)}<span><i className={styles.swapOutbound}/>สลับวัน (ต้นทาง)</span><span><i className={styles.swapInbound}/>วันที่ถูกสลับ (ปลายทาง)</span><span><i className={styles.otFixed}/>OT กำหนดเวลา</span><span><i className={styles.otFlexible}/>OT ตามเวลาจริง</span></div>
 {historyError&&<p role="alert" className={styles.loadError}>ไม่สามารถโหลดประวัติการแก้ไข: {historyError}</p>}
 <dialog ref={historyDialog} aria-labelledby="shift-history-title" className={readinessStyles.dialog} style={{padding:0,margin:"auto",position:"fixed",inset:0,display:historyDate?"flex":"none",width:"min(calc(100% - 28px), 680px)",maxHeight:"min(75dvh, 640px)",overflow:"hidden"}} onCancel={e=>{e.preventDefault();setHistoryDate("");}}><header className={readinessStyles.header} style={{flexShrink:0,gap:"6px 12px",paddingBottom:12,borderBottom:"1px solid #dce5ee"}}><h2 id="shift-history-title">ประวัติการแก้ไข</h2><button type="button" autoFocus className={readinessStyles.close} aria-label="ปิดประวัติการแก้ไข" onClick={()=>setHistoryDate("")}><X size={20} aria-hidden="true"/></button><p className={readinessStyles.headerName}>{employee}</p><time className={readinessStyles.date} dateTime={historyDate}>{historyDate?fmt(historyDate,{day:"numeric",month:"short",year:"numeric"}):""}</time></header><div className={readinessStyles.content} style={{flex:"1 1 auto",minHeight:0,overflowY:"auto",border:0,background:"transparent"}}><div className={readinessStyles.detailPanel} style={{border:0,background:"transparent",padding:0,boxShadow:"none"}}><ol className={readinessStyles.timeline} style={{margin:0,listStyle:"none"}}>{(history[historyDate]??[]).filter(h=>!historyCode||h.emp_shift_code===historyCode).map(h=>{
 const snapshot=(v:unknown):Record<string,unknown>=>{try{const data=typeof v==="string"?JSON.parse(v):v;return data&&typeof data==="object"&&!Array.isArray(data)?data as Record<string,unknown>:{};}catch{return {};}};
 const before=snapshot(h.before_data),after=snapshot(h.after_data);
 const detail=(v:Record<string,unknown>)=>{const stamp=(x:unknown)=>typeof x==="string"?x.replace("T"," ").slice(0,16):"";const range=(a:unknown,b:unknown)=>[stamp(a),stamp(b)].filter(Boolean).join(" – ");const labels:Record<string,string>={LEAVE:"ลา / ไม่ทำงาน",DAY_SWAP:"สลับวันทำงาน",TIME_SWAP:"สลับช่วงเวลา",OFF_DAY_SWAP:"สลับวันหยุด",TIME_CHANGE:"ปรับช่วงเวลา",OT_ADD:"เพิ่ม OT",OT_CHANGE:"ปรับ OT",OT_CANCEL:"ยกเลิก OT"};return [labels[String(v.adjustment_type)]??"",range(v.from_start_at,v.from_end_at),range(v.to_start_at,v.to_end_at)?`ช่วงปลายทาง: ${range(v.to_start_at,v.to_end_at)}`:""].filter(Boolean).join(" · ");};
 const kind=h.action==="ADJUSTMENT_CREATE"?"create":h.action==="ADJUSTMENT_CANCEL"?"cancel":"update";
 const stamp=String(h.changed_at??"").replace(" ","T");
 const day=stamp.slice(0,10),clock=stamp.slice(11,16);
 const dateLabel=/^\d{4}-\d{2}-\d{2}$/.test(day)&&!Number.isNaN(Date.parse(day))?fmt(day,{day:"numeric",month:"short",year:"numeric"}):day;
 return <li key={h.emp_shift_log_code} className={readinessStyles.timelineEntry}><div className={readinessStyles.timelineHeading}><time dateTime={h.changed_at}>{dateLabel}{clock? ` · ${clock} น.`:""}</time><span className={`${readinessStyles.status} ${kind==="create"?readinessStyles.ready:kind==="cancel"?readinessStyles.punchCheckoutBadge:readinessStyles.punchCheckinBadge}`}>{({ADJUSTMENT_CREATE:"เพิ่มรายการ",ADJUSTMENT_UPDATE:"แก้ไขรายการ",ADJUSTMENT_CANCEL:"ยกเลิกรายการ"} as Record<string,string>)[h.action]??h.action}</span></div><div className={auditStyles.person}><BsPersonCircle size={18} aria-hidden="true"/><strong>{h.changed_by??"—"}</strong></div><details className={historyStyles.logEntry}><summary className={historyStyles.logSummary}><span className={historyStyles.logCode}>ดูรายละเอียดการเปลี่ยนแปลง</span><span className={historyStyles.chevron} aria-hidden="true"/></summary><div className={styles.historyComparison}>{[{label:"ก่อนแก้ไข",data:before},{label:"หลังแก้ไข",data:after}].map(({label,data},i)=><Fragment key={label}>{i===1&&<span aria-hidden="true" className={styles.historyComparisonArrow}>→</span>}<div style={{background:"#f1f5f9",borderRadius:5,padding:8,minWidth:0,overflowWrap:"anywhere"}}><div style={{color:"#64748b",fontWeight:500,marginBottom:5}}>{label}</div>{Object.keys(snapshot(data.resolved_schedules)).length?Object.entries(snapshot(data.resolved_schedules)).map(([day,value])=>{const schedule=snapshot(value);
 const active=!(kind==="create"&&i===0)&&!(kind==="cancel"&&i===1);
 const type=active?String(data.adjustment_type??schedule.day_type??""):String(schedule.day_type??schedule.base_day_type??"");
 const calendarId=String(schedule.calendar_item_code??"");
 const groupId=String(schedule.assignment_code??data.assignment_code??"");
 const leave=type==="LEAVE"?String(data.reason??"").split(" · ")[0]:"";
 const nonwork=Array.isArray(schedule.non_working_periods)?schedule.non_working_periods:undefined;
 const leavePart=nonwork?.length===1&&Array.isArray(schedule.base_work_periods)&&schedule.base_work_periods.length===1&&sameInterval(nonwork[0],schedule.base_work_periods[0])?"เต็มวัน":nonwork?.length===1&&snapshot(schedule.half_options).HALF_FIRST&&sameInterval(nonwork[0],snapshot(schedule.half_options).HALF_FIRST as Interval)?"ครึ่งแรก":nonwork?.length===1&&snapshot(schedule.half_options).HALF_SECOND&&sameInterval(nonwork[0],snapshot(schedule.half_options).HALF_SECOND as Interval)?"ครึ่งหลัง":"กำหนดช่วง";
 const statusLabel=type==="LEAVE"?leavePart+(leave?" ("+leave+")":""):type.startsWith("WORK_")?"ทำงาน"+(labels[type]??""):labels[type]??"";
 return <div key={day} style={{marginBottom:5}}><div>{fmt(day,{day:"numeric",month:"short",year:"numeric"})}</div>{active&&data.adjustment_code!=null&&<div>รหัสรายการ: {String(data.adjustment_code)}</div>}<div>Calendar ID: {calendarId||"—"}</div><div>Group ID: {groupId||"—"}</div><div>สถานะ: {type||"—"}</div>{statusLabel&&<div>{statusLabel}</div>}{["work_periods","non_working_periods","overtime_periods"].map(key=>{const periods=schedule[key];const title=key==="work_periods"?"ช่วงเวลาทำงาน":key==="non_working_periods"?"ช่วงที่ไม่ได้ทำงาน":"OT";const value=Array.isArray(periods)?periods.map(p=>period(p,day)).join(" / ")||"ไม่มี":"ไม่มีข้อมูลที่บันทึก";return <div key={key} style={{color:key==="work_periods"?"#15803d":key==="non_working_periods"?"#b91c1c":"#1e5079"}}>{title}{key==="overtime_periods"?": "+value:" ("+value+")"}</div>})}</div>}):<div>{detail(data)? "รายการปรับ: "+detail(data):"ไม่มีข้อมูลที่บันทึก"}</div>}{i===1&&(kind!=="cancel"||!!displayReason(h.change_reason))&&<div style={{marginTop:6,fontSize:11,color:"#526779"}}>หมายเหตุ: {kind==="cancel"?displayReason(h.change_reason)||"—":data.adjustment_type==="LEAVE"?String(data.reason??"").split(" · ").slice(1).join(" · ")||"—":displayReason(String(data.reason??h.change_reason??""))||"—"}</div>}</div></Fragment>)}</div></details></li>;
 })}</ol></div></div></dialog>
 <dialog ref={choiceDialog} className={styles.historyDialog} onCancel={e=>{e.preventDefault();setChoice(null);}}><div className={styles.historyShell}><header className={styles.historyHeader}><h2>เลือกการปรับตาราง</h2></header><div className={styles.historyBody}>{choice?.items.map(a=><div key={a.adjustment_code} className={styles.historyItem}><div>{displayReason(a.reason)}</div><button type="button" className={styles.editLink} disabled={!editableAdjustment(a)} onClick={()=>{if(!canEditAdjustment(a,bangkokMinute(businessNow()),mode))return;const day=choice.day;choiceDialog.current?.close();setChoice(null);setEditor({day,existing:a});}}>แก้ไข</button></div>)}</div><footer className={styles.historyFooter}><button type="button" onClick={()=>setChoice(null)}>ปิด</button>{choice?.allowAdd&&<button type="button" onClick={()=>{const day=choice.day;choiceDialog.current?.close();setChoice(null);setEditor({day});}}>เพิ่มรายการปรับตาราง</button>}</footer></div></dialog>
 <dialog ref={dialog} className={styles.editorDialog} onCancel={e=>{e.preventDefault();setEditor(null);}}>{editor&&<TeamShiftEditor key={editor.existing?.adjustment_code??editor.day.work_date} mode={mode} day={editor.day} name={name} existing={editor.existing} onClose={()=>setEditor(null)} onSave={save}/>}</dialog>
 </div>;
}

