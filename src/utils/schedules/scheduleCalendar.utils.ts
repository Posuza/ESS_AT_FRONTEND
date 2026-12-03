export type Item = { id?: string; match_type: string; specific_date: string | null; cycle_week: number | null; weekday: number | null; type: string; shift_code: string | null; work_mode: string | null; reason?: string | null; planned_start_time?: string | null; planned_end_time?: string | null; is_current?: boolean; lifecycle_status?: string };
export type Schedule = { id: string; name: string; code: string; period_type: 'DAY'|'WEEK'|'MONTH'|'YEAR'; period_count: number; period_start: string|null; period_end: string|null; repeat_enabled: boolean; repeat_interval: number; repeat_type: string|null; design_type: string; lifecycle_status: string; is_active: boolean; items: Item[] };
export type Shift = {id:string; name:string; code?:string; start:string; end:string};
export const iso = (d:Date) => d.toISOString().slice(0,10);
export const date = (s:string) => new Date(s.slice(0,10)+'T00:00:00Z');
export const add = (d:Date,n:number) => new Date(d.getTime()+n*86400000);
export const weekday = (d:Date) => d.getUTCDay() || 7;
export const monthStart = (d:Date) => new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),1));
export const monthMove = (d:Date,n:number) => new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+n,1));
export const monthDates = (d:Date) => Array.from({length:new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+1,0)).getUTCDate()},(_,i)=>add(monthStart(d),i));
export function resolve(s:Schedule,d:Date,anchor:Date): {kind:string; item?:Item} {
  const key=iso(d), w=weekday(d);
  const elapsedDays=Math.floor((d.getTime()-anchor.getTime())/86400000);
  const count=Math.max(1,s.period_count), interval=Math.max(1,s.repeat_interval);
  if((s.period_start && key<s.period_start) || (s.period_end && key>s.period_end)) return {kind:'OUTSIDE'};
  if(s.period_type==='DAY' && s.repeat_enabled && (s.period_start || interval>1) && (elapsedDays<0 || elapsedDays%interval!==0)) return {kind:'OUTSIDE'};
  if(s.period_type==='WEEK') {
    const weeks=Math.floor(elapsedDays/7);
    // Without an explicit start, ordinary one-week repeating patterns are anchor-independent.
    if((s.period_start || count>1 || interval>1 || !s.repeat_enabled) && (weeks<0 || (s.repeat_enabled ? weeks%(count*interval)>=count : weeks>=count))) return {kind:'OUTSIDE'};
  }
  if(s.period_type==='MONTH') {
    const elapsed=(d.getUTCFullYear()-anchor.getUTCFullYear())*12+d.getUTCMonth()-anchor.getUTCMonth();
    if((s.period_start || interval>1 || !s.repeat_enabled) && (d<anchor || elapsed<0 || (s.repeat_enabled ? elapsed%interval!==0 : elapsed>=count))) return {kind:'OUTSIDE'};
  }
  const items=s.items.filter(i=>i.is_current!==false && (!i.lifecycle_status || i.lifecycle_status==='PUBLISHED'));
  let item=items.find(i=>i.match_type==='DATE' && i.specific_date===key);
  if(!item && s.period_type==='MONTH') item=items.find(i=>i.match_type==='CYCLE_DAY' && i.cycle_week===Math.floor((d.getUTCDate()-1)/7)+1 && i.weekday===w);
  if(!item && s.period_type==='WEEK' && s.period_count>1) {
    const elapsed=Math.floor((d.getTime()-anchor.getTime())/604800000);
    const cycle=s.repeat_enabled?elapsed%s.period_count+1:elapsed+1;
    if(elapsed>=0 && cycle<=s.period_count) item=items.find(i=>i.match_type==='CYCLE_DAY' && i.cycle_week===cycle && i.weekday===w);
  }
  item ??= items.find(i=>i.match_type==='WEEKDAY' && i.weekday===w);
  return {kind:item?.type || 'UNKNOWN',item};
}

export function validDate(value: string | null | undefined): Date | null {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value.slice(0,10))) return null;
  const d = date(value);
  return Number.isFinite(d.getTime()) && iso(d) === value.slice(0,10) ? d : null;
}
export function bangkokToday(now = new Date()): Date {
  const parts = new Intl.DateTimeFormat('en-GB', {timeZone:'Asia/Bangkok', year:'numeric', month:'2-digit', day:'2-digit'}).formatToParts(now);
  const part = (type: string) => parts.find(p => p.type === type)?.value;
  return date(`${part('year')}-${part('month')}-${part('day')}`);
}
