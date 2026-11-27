import { useState, useRef } from "react";
import { Plus, Pencil, Trash2, Save, ChevronLeft, ChevronRight } from "lucide-react";
import api from "@/lib/api";
import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
import StatusBadge from "@/components/Management/StatusBadge";
import { bangkokToday, iso, validDate, type Item, type Schedule, type Shift } from "@/utils/schedules/scheduleCalendar.utils";
import { currentPatterns, designLabel } from "./SchedulePatternSummary";
import styles from "./ScheduleDayPatterns.module.css";

type Pattern = Item & { created_at?: string; updated_at?: string; sequence_no?: number };
type Form = {match: string; date: string; cycle: string; weekday: string; type: string; shift: string; location: string; reason: string};
type Props = { schedule: Schedule; shifts: (Shift & {is_active: boolean})[]; canEdit: boolean; scheduleApi: string; busy: boolean; setBusy: (value:boolean)=>void; reload:()=>Promise<void>; workspaceError?:string };
const weekdays = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const dayLabel = (type:string) => (({WORK:"Working day", OFF:"Day off", HOLIDAY:"Holiday"} as Record<string,string>)[type] || type);
const locationLabel = (location:string|null) => location==="ONSITE"?"Workplace":location==="WFH"?"Work from home":"—";
const maxCycle = (schedule:Schedule) => schedule.period_type==="MONTH"?5:schedule.period_type==="WEEK"?schedule.period_count:0;
function selectorLabel(item:Item, schedule:Schedule) {
  if (item.match_type==="DATE") return item.specific_date||"—";
  const day = weekdays[(item.weekday??0)-1] || "—";
  return item.match_type==="CYCLE_DAY" ? `${schedule.period_type==="MONTH"?"Block":"Week"} ${item.cycle_week} · ${day}` : day;
}
function defaultMatch(s:Schedule) { return s.design_type==="CUSTOM" || s.period_type==="YEAR" || (s.period_type==="DAY"&&!s.repeat_enabled) ? "DATE" : s.period_type==="MONTH" || s.period_type==="WEEK" && s.period_count>1 ? "CYCLE_DAY" : "WEEKDAY"; }
const timeLabel = (item:Item, shift?:Shift) => { const start=item.planned_start_time||shift?.start; const end=item.planned_end_time||shift?.end; return start&&end?`${start.slice(0,5)}–${end.slice(0,5)}${end.slice(0,5)<start.slice(0,5)?" (+1 day)":""}`:"—"; };
export default function ScheduleDayPatterns({schedule, shifts, canEdit, scheduleApi, busy, setBusy, reload, workspaceError}:Props) {
  const {askConfirm} = useAppDialogs(`schedule-patterns-${schedule.id}`);
  const [editor,setEditor] = useState<{original:Pattern|null; form:Form}|null>(null);
  const [query,setQuery] = useState("");
  const [page,setPage] = useState(1);
  const [error,setError] = useState("");
  const [message,setMessage] = useState("");
  const lock = useRef(false);
  const rows:Pattern[] = currentPatterns(schedule);
  const filtered = rows.filter(item => `${selectorLabel(item,schedule)} ${dayLabel(item.type)} ${shifts.find(s=>s.id===item.shift_id)?.name||""} ${locationLabel(item.work_mode)} ${item.reason||""}`.toLowerCase().includes(query.trim().toLowerCase()));
  const pageCount = Math.max(1,Math.ceil(filtered.length/12));
  const safePage = Math.min(page,pageCount);
  const open = (item:Pattern|null) => {
    if (!canEdit || busy || lock.current || (!item&&!schedule.is_active) || (item && item.id==null)) return;
    setError(""); setMessage("");
    const today=iso(bangkokToday());
    const firstDate=schedule.period_start && today<schedule.period_start?schedule.period_start:schedule.period_end&&today>schedule.period_end?schedule.period_end:today;
    setEditor({original:item,form:{match:item?.match_type||defaultMatch(schedule),date:item?.specific_date||firstDate,cycle:String(item?.cycle_week??1),weekday:String(item?.weekday??1),type:item?.type||"WORK",shift:String(item?.shift_id??""),location:item?.work_mode||"ONSITE",reason:item?.reason||""}});
  };
  const change=(patch:Partial<Form>)=>setEditor(old=>old?{...old,form:{...old.form,...patch}}:old);
  const save=async()=>{
    if (!editor || !canEdit || busy || lock.current || (!editor.original&&!schedule.is_active)) return;
    const {form:f,original}=editor;
    const cycle=f.match==="CYCLE_DAY"?Number(f.cycle):null;
    const weekday=f.match==="DATE"?null:Number(f.weekday);
    const date=f.match==="DATE"?f.date:null;
    const selectedShift=shifts.find(s=>s.id===Number(f.shift));
    const fail=(text:string)=>setError(text);
    if (!["DATE","WEEKDAY","CYCLE_DAY"].includes(f.match)||!["WORK","OFF","HOLIDAY"].includes(f.type)) return fail("Choose a valid day pattern.");
    if (f.match==="DATE" && (!validDate(date) || (schedule.period_start&&f.date<schedule.period_start) || (schedule.period_end&&f.date>schedule.period_end))) return fail("Choose a date within this schedule's effective period.");
    if (weekday!==null&&(!Number.isInteger(weekday)||weekday<1||weekday>7)) return fail("Choose a weekday.");
    if (cycle!==null&&(!Number.isInteger(cycle)||cycle<1||cycle>maxCycle(schedule))) return fail("Choose a valid cycle week or month block.");
    if (f.type==="WORK"&&(!selectedShift||(!selectedShift.is_active&&selectedShift.id!==original?.shift_id)||!["ONSITE","WFH"].includes(f.location))) return fail("Choose an available shift and work location.");
    if (rows.some(r=>(!original||r.id!==original.id)&&r.match_type===f.match&&r.specific_date===date&&r.weekday===weekday&&r.cycle_week===cycle)) return fail("This day pattern already exists. Edit the existing rule instead.");
    // A note-only or selector edit must not erase stored planned times.
    const preserveTimes=f.type==="WORK" && Number(f.shift)===original?.shift_id;
    const payload={match_type:f.match,specific_date:date,weekday,cycle_week:cycle,day_type:f.type,shift_id:f.type==="WORK"?Number(f.shift):null,work_mode:f.type==="WORK"?f.location:null,reason:f.reason.trim()||null,planned_start_time:preserveTimes?original?.planned_start_time??null:null,planned_end_time:preserveTimes?original?.planned_end_time??null:null};
    lock.current=true;setBusy(true);setError("");setMessage("");
    try {
      if (original) await api.patch(`${scheduleApi}/items/${original.id}`,payload);
      else await api.post(`${scheduleApi}/${schedule.id}/items`,payload);
      setEditor(null);setMessage("Day pattern saved.");
      await reload();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to save the day pattern.");}
    finally {lock.current=false;setBusy(false);}
  };
  const remove=async(item:Pattern)=>{
    if (!canEdit||item.id==null||busy||lock.current||editor) return;
    lock.current=true;
    try {
      const accepted=await askConfirm(`Remove ${selectorLabel(item,schedule)} from ${schedule.name}? Existing attendance records will not be deleted.`,{title:"Remove day pattern?",tone:"danger",confirmLabel:"Remove pattern",cancelLabel:"Cancel"});
      if (!accepted) return;
      setBusy(true);setError("");setMessage("");
      await api.delete(`${scheduleApi}/items/${item.id}`);
      setMessage("Day pattern removed."); await reload();
    } catch(e) {setError(e instanceof Error?e.message:"Unable to remove the day pattern.");}
    finally {lock.current=false;setBusy(false);}
  };
  const f=editor?.form;
  const availableMatches = Array.from(new Set([defaultMatch(schedule), "DATE", ...(schedule.design_type!=="CUSTOM"&&schedule.period_type!=="YEAR"?["WEEKDAY"]:[]), ...(maxCycle(schedule)>0&&schedule.design_type!=="CUSTOM"?["CYCLE_DAY"]:[]), ...(editor?.original?[editor.original.match_type]:[])]));
  return <section className={styles.patterns} aria-label="Day patterns">
    <div className={styles.patternHeader}><div><h3>{canEdit ? schedule.name : "Day Patterns"}</h3><p>{canEdit ? `${schedule.code} · ${designLabel(schedule)} · ` : ""}{rows.length} configured rules</p></div>{canEdit&&schedule.is_active&&<button className={styles.primary} type="button" disabled={busy||!!editor} onClick={()=>open(null)}><Plus size={16}/>Add day pattern</button>}</div>
    {canEdit && <p className={styles.hint}>Changes may affect assigned employees' future working plans. Each change is saved individually.</p>}
    {canEdit&&!schedule.is_active&&<p className={styles.hint}>Activate this schedule before adding a new day pattern.</p>}
    {(error||workspaceError)&&<p className={styles.error} role="alert">{error||workspaceError}</p>}{message&&<p className={styles.success} role="status">{message}</p>}
    {canEdit&&editor&&f&&<form className={styles.editor} onSubmit={e=>{e.preventDefault();void save();}}>
      <h4>{editor.original?`Edit ${selectorLabel(editor.original,schedule)}`:"Add day pattern"}</h4>
      <fieldset disabled={busy||!canEdit} className={styles.fields}>
        <label>Applies to<select value={f.match} onChange={e=>change({match:e.target.value})}>{availableMatches.map(match=><option key={match} value={match}>{match==="DATE"?"Specific date":match==="WEEKDAY"?"Every matching weekday":schedule.period_type==="MONTH"?"Weekday in month block":"Weekday in cycle week"}</option>)}</select></label>
        {f.match==="DATE"?<label>Date<input type="date" required min={schedule.period_start||undefined} max={schedule.period_end||undefined} value={f.date} onChange={e=>change({date:e.target.value})}/></label>:<label>Weekday<select value={f.weekday} onChange={e=>change({weekday:e.target.value})}>{weekdays.map((day,i)=><option key={day} value={i+1}>{day}</option>)}</select></label>}
        {f.match==="CYCLE_DAY"&&<label>{schedule.period_type==="MONTH"?"Month block (1–5)":"Cycle week"}<input type="number" required min={1} max={maxCycle(schedule)} value={f.cycle} onChange={e=>change({cycle:e.target.value})}/></label>}
        <label>Day type<select value={f.type} onChange={e=>change({type:e.target.value})}><option value="WORK">Working day</option><option value="OFF">Day off</option><option value="HOLIDAY">Holiday</option></select></label>
        {f.type==="WORK"&&<><label>Shift<select required value={f.shift} onChange={e=>change({shift:e.target.value})}><option value="">Select shift</option>{shifts.filter(s=>s.is_active||s.id===editor.original?.shift_id).map(s=><option key={s.id} value={s.id}>{s.code && s.code!==s.name ? `${s.code} · ` : ""}{s.name} · {s.start.slice(0,5)}–{s.end.slice(0,5)}{s.is_active?"":" (inactive)"}</option>)}</select></label><label>Work location<select value={f.location} onChange={e=>change({location:e.target.value})}><option value="ONSITE">Workplace</option><option value="WFH">Work from home</option></select></label></>}
        <label className={styles.full}>Note (optional)<textarea rows={2} maxLength={255} value={f.reason} onChange={e=>change({reason:e.target.value})}/></label>
      </fieldset>
      <div className={styles.actions}><button type="button" disabled={busy} onClick={()=>{setEditor(null);setError("");}}>Cancel</button><button type="submit" className={styles.primary} disabled={busy||!canEdit}><Save size={15}/>{busy?"Saving…":"Save pattern"}</button></div>
    </form>}
    <label className={styles.search}>Find a day pattern<input type="search" placeholder="Search day, shift or note" value={query} onChange={e=>{setQuery(e.target.value);setPage(1);}}/></label>
    <div className={styles.patternList}>
      {filtered.slice((safePage-1)*12,safePage*12).map((item,i)=>{const shift=shifts.find(s=>s.id===item.shift_id);return <article className={styles.patternRow} key={item.id??`${item.match_type}-${item.sequence_no}-${i}`}>
        <div className={styles.patternDay}><strong>{selectorLabel(item,schedule)}</strong><StatusBadge value={item.type} label={dayLabel(item.type)} tone={item.type==="WORK"?"active":"muted"}/></div>
        <div className={styles.shift}><strong>{item.type==="WORK"?shift?.name||`Shift #${item.shift_id??"—"}`:"—"}</strong>{item.type==="WORK"&&<small>{timeLabel(item,shift)} · {locationLabel(item.work_mode)}</small>}{item.reason&&<small>{item.reason}</small>}<details><summary>Record details</summary><small>Record #{item.id??"—"} · Created: {item.created_at||"—"} · Updated: {item.updated_at||"—"}</small></details></div>
        {canEdit&&item.id!=null&&<div className={styles.rowActions}><button type="button" disabled={busy||!!editor} onClick={()=>open(item)} aria-label={`Edit ${selectorLabel(item,schedule)}`}><Pencil size={15}/>Edit</button><button type="button" disabled={busy||!!editor} onClick={()=>void remove(item)} aria-label={`Remove ${selectorLabel(item,schedule)}`}><Trash2 size={15}/>Remove</button></div>}
      </article>;})}
      {!filtered.length&&<p className={styles.hint}>No day patterns found.</p>}
    </div>
    {pageCount>1&&<div className={styles.pagination}><button type="button" aria-label="Previous page" disabled={safePage<=1} onClick={()=>setPage(safePage-1)}><ChevronLeft size={16}/></button><span>Page {safePage} of {pageCount}</span><button type="button" aria-label="Next page" disabled={safePage>=pageCount} onClick={()=>setPage(safePage+1)}><ChevronRight size={16}/></button></div>}
  </section>;
}
