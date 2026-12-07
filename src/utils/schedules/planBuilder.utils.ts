import { add, date, iso, validDate, weekday } from "@/utils/schedules/scheduleCalendar.utils";
export type Design = "Daily" | "Weekly" | "Monthly" | "Yearly" | "Custom";
export type DayRule = { type: "WORK" | "OFF" | "HOLIDAY"; shift_code: string | null; work_mode: "ONSITE" | "WFH" | null; reason?: string | null; planned_start_time?: string | null; planned_end_time?: string | null; additional?: DayRule[] };
export type Rules = Record<string, DayRule>;
export type Config = { design: Design; weeks: number; start: string; end: string; repeat: "regular" | "once" | "custom"; interval: string; year: number; rangeStart: string; rangeEnd: string; weekdayFallback?: boolean };
export const names = ["Mon","Tue","Wed","Thu","Fri","Sat","Sun"];
export const exact = (d: Design) => d === "Yearly" || d === "Custom";
export const range = (c: Config): [string,string] => c.design === "Yearly" ? [`${c.year}-01-01`,`${c.year}-12-31`] : [c.rangeStart,c.rangeEnd];
export function datesBetween(start: string, end: string): string[] {
  const a=validDate(start), b=validDate(end);
  if(!a||!b) return [];
  const n=(b.getTime()-a.getTime())/86400000+1;
  return n>=1&&n<=366 ? Array.from({length:n},(_,i)=>iso(add(a,i))) : [];
}
export function keysFor(c: Config): string[] {
  if(exact(c.design)) return datesBetween(...range(c));
  if(c.design==="Daily") return ["daily"];
  const keys=Array.from({length:(c.design==="Monthly"?5:c.weeks)*7},(_,i)=>`${Math.floor(i/7)+1}:${i%7+1}`);
  return c.design==="Monthly"&&c.weekdayFallback?[...names.map((_,i)=>`fallback:${i+1}`),...keys]:keys;
}
export function keyWeekday(k:string):number|null {return k.includes(":")?Number(k.split(":")[1]):validDate(k)?weekday(date(k)):null;}
export const needsPatternAnchor = (c: Config) => !exact(c.design) && c.repeat === "once";
export function build(c:Config,rules:Rules,code:string,name:string,allowSparse=false) {
  const keys=keysFor(c); const isExact=exact(c.design); const start=isExact?range(c)[0]:needsPatternAnchor(c)?c.start:null;
  const a=validDate(start); const interval=c.repeat==="custom"?Number(c.interval):1;
  if(!code.trim()||!name.trim()) throw Error("Enter a schedule code and name.");
  if(((isExact||needsPatternAnchor(c))&&!a)||!keys.length) throw Error("Choose a valid date range (maximum 366 days).");
  if(c.design==="Weekly"&&(!Number.isInteger(c.weeks)||c.weeks<1||c.weeks>52||(a!==null&&weekday(a)!==1))) throw Error("Choose 1–52 weeks and a Monday start date.");
  if(!isExact&&(!Number.isInteger(interval)||interval<1||interval>100)) throw Error("Repeat interval must be 1–100.");
  let end:string|null=isExact?range(c)[1]:null;
  if(!isExact&&c.repeat==="once"&&a) {
    end=c.design==="Daily"?start:c.design==="Weekly"?iso(add(a,c.weeks*7-1)):iso(new Date(Date.UTC(a.getUTCFullYear(),a.getUTCMonth()+1,0)));
  }
  if(end&&(!validDate(end)||!start||end<start)) throw Error("End date must be on or after the start date.");
  if(keys.some(k=>(!allowSparse&&!rules[k])||(rules[k]?.type==="WORK"&&!rules[k].shift_code))) throw Error("Configure every pattern day and select a shift for each working day.");
  const items=keys.filter(k=>!!rules[k]).flatMap<{day_type:DayRule["type"];shift_code:string|null;work_mode:DayRule["work_mode"];match_type:string;specific_date:string|null;weekday:number|null;cycle_week:number|null;reason:string|null;planned_start_time:string|null;planned_end_time:string|null}>(k=>{
    return [rules[k],...(rules[k].additional??[])].flatMap<{day_type:DayRule["type"];shift_code:string|null;work_mode:DayRule["work_mode"];match_type:string;specific_date:string|null;weekday:number|null;cycle_week:number|null;reason:string|null;planned_start_time:string|null;planned_end_time:string|null}>(r=>{ const fields={day_type:r.type,shift_code:r.shift_code,work_mode:null,reason:r.reason??null,planned_start_time:r.type==="WORK"?r.planned_start_time??null:null,planned_end_time:r.type==="WORK"?r.planned_end_time??null:null};
    if(isExact||c.design==="Daily"&&c.repeat==="once") return [{...fields,match_type:"DATE",specific_date:isExact?k:start,weekday:null,cycle_week:null}];
    if(c.design==="Daily") return Array.from({length:7},(_,i)=>({...fields,match_type:"WEEKDAY",specific_date:null,weekday:i+1,cycle_week:null}));
    if(k.startsWith("fallback:")) return [{...fields,match_type:"WEEKDAY",specific_date:null,weekday:Number(k.split(":")[1]),cycle_week:null}];
    const [week,day]=k.split(":").map(Number);
    const cycle=c.design==="Monthly"||c.weeks>1;
    return [{...fields,match_type:cycle?"CYCLE_DAY":"WEEKDAY",specific_date:null,weekday:day,cycle_week:cycle?week:null}];
    });
  });
  if(keys.some(k=>rules[k]?.additional?.some(r=>r.type!=="WORK"||!r.shift_code)||rules[k]?.additional?.length&&rules[k].type!=="WORK")) throw Error("Additional shifts require working day templates.");
  if(!items.length) throw Error("Configure at least one day pattern.");
  return {schedule_code:code.trim(),schedule_name:name.trim(),period_type:({Daily:"DAY",Weekly:"WEEK",Monthly:"MONTH",Yearly:"YEAR",Custom:"DAY"})[c.design],period_count:c.design==="Weekly"?c.weeks:1,design_type:isExact?"CUSTOM":"FIXED",period_start:start,period_end:end,repeat_enabled:!isExact&&c.repeat!=="once",repeat_type:!isExact&&c.repeat!=="once"?({Daily:"DAILY",Weekly:"WEEKLY",Monthly:"MONTHLY",Yearly:null,Custom:null})[c.design]:null,repeat_interval:isExact?1:interval,items};
}
