import { bangkokToday, iso, add, weekday, validDate } from "@/utils/schedules/scheduleCalendar.utils";
import { exact, keysFor, type Config, type Design, type DayRule, type Rules, type build } from "@/utils/schedules/planBuilder.utils";
export type ExistingItem = { schedule_template_item_code?:string; id?:string; match_type:string; specific_date:string|null; weekday:number|null; cycle_week:number|null; type:string; shift_code:string|null; work_mode:string|null; reason?:string|null; planned_start_time?:string|null; planned_end_time?:string|null; is_current?:boolean; lifecycle_status?:string };
export type ExistingSchedule = {id:string; code:string; name:string; period_type:string; period_count:number; design_type:string; period_start:string|null; period_end:string|null; repeat_enabled:boolean; repeat_type:string|null; repeat_interval:number; is_active:boolean; lifecycle_status:string; items:ExistingItem[]; updated_at?:string|null};
export type InitialEdit = { config:Config; rules:Rules };
export type EditPayload = ReturnType<typeof build> & {is_active:boolean; reason:string; expected_updated_at:string|null};
const ruleOf=(i:ExistingItem):DayRule=>({type:i.type as DayRule["type"],shift_code:i.shift_code,work_mode:i.work_mode as DayRule["work_mode"],reason:i.reason??null,planned_start_time:i.planned_start_time??null,planned_end_time:i.planned_end_time??null});
const keyOf=(i:ExistingItem)=>i.match_type==="DATE"?i.specific_date:`${i.cycle_week??1}:${i.weekday}`;
export function loadEdit(s:ExistingSchedule):InitialEdit|null {
 const items=s.items.filter(i=>i.is_current!==false&&i.lifecycle_status!=="RETIRED");
 if(!items.length||items.some(i=>i.lifecycle_status&&i.lifecycle_status!=="PUBLISHED"))return null;
 const allDate=items.every(i=>i.match_type==="DATE");
 const design:Design=s.period_type==="DAY"&&s.design_type==="FIXED"?"Daily":allDate&&s.period_type==="YEAR"?"Yearly":allDate?"Custom":s.period_type==="WEEK"?"Weekly":s.period_type==="MONTH"?"Monthly":"Custom";
 const mixedMonthly=s.period_type==="MONTH"&&items.some(i=>i.match_type==="WEEKDAY")&&items.every(i=>i.match_type==="WEEKDAY"||i.match_type==="CYCLE_DAY");
 if(s.design_type==="CUSTOM"&&!allDate&&!mixedMonthly || s.period_type==="YEAR"&&!allDate || exact(design)&&(!allDate||s.repeat_enabled))return null;
 if(design==="Weekly"&&(s.period_count<1||s.period_count>52)||design!=="Weekly"&&s.period_count!==1)return null;
 const today=bangkokToday(); const start=s.period_start||iso(design==="Weekly"?add(today,(8-weekday(today))%7):today);
 const c:Config={design,weeks:design==="Weekly"?s.period_count:1,start,end:s.period_end||"",repeat:!s.repeat_enabled?"once":s.repeat_interval>1?"custom":"regular",interval:String(s.repeat_interval||1),year:Number(start.slice(0,4)),rangeStart:s.period_start||items.map(i=>i.specific_date||"").sort()[0]||start,rangeEnd:s.period_end||items.map(i=>i.specific_date||"").sort().slice(-1)[0]||start,weekdayFallback:mixedMonthly};
 if(!validDate(start)||design==="Weekly"&&s.period_start&&weekday(validDate(start)!)!==1)return null;
 const rules:Rules={}; const keys=keysFor(c);
 if(design==="Daily"){
  const group=s.repeat_enabled?items.filter(i=>i.weekday===1):items;
  if(!group.length)return null;
  if(s.repeat_enabled){
   if(items.some(i=>i.match_type!=="WEEKDAY")||Array.from({length:7},(_,n)=>n+1).some(n=>JSON.stringify(items.filter(i=>i.weekday===n).map(ruleOf))!==JSON.stringify(group.map(ruleOf))))return null;
  }else if(!allDate||items.some(i=>i.specific_date!==s.period_start))return null;
  rules.daily={...ruleOf(group[0]),additional:group.slice(1).map(ruleOf)};
 }else for(const i of items){
  const fallback=mixedMonthly&&i.match_type==="WEEKDAY"; const key=fallback?`fallback:${i.weekday}`:keyOf(i);const match=fallback?"WEEKDAY":exact(design)?"DATE":design==="Monthly"||c.weeks>1?"CYCLE_DAY":"WEEKDAY";
  if(!key||!keys.includes(key)||i.match_type!==match)return null;
  if(rules[key]){if(rules[key].type!=="WORK"||i.type!=="WORK")return null;rules[key].additional=[...(rules[key].additional??[]),ruleOf(i)];}else rules[key]=ruleOf(i);
 }
 if(design==="Yearly"&&(s.period_start!==`${c.year}-01-01`||s.period_end!==`${c.year}-12-31`))return null;
 return {config:c,rules};
}
export function preserveWindow(payload:ReturnType<typeof build>, s:ExistingSchedule, initial:Config, current:Config) {
 // Retain explicit legacy validity settings if pattern configuration was not changed.
 if(JSON.stringify(initial)===JSON.stringify(current))return {...payload,period_type:s.period_type as typeof payload.period_type,period_count:s.period_count,design_type:s.design_type,period_start:s.period_start,period_end:s.period_end,repeat_enabled:s.repeat_enabled,repeat_type:s.repeat_type as typeof payload.repeat_type,repeat_interval:s.repeat_interval};
 return payload;
}
