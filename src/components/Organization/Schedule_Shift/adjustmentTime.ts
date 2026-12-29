// Master and effective intervals use local business timestamps, not browser time.
export type TimeInterval = { start_at: string; end_at: string };
const stamp = (value: string) => value.replace(" ", "T").slice(0, 16);
// The picker is minute-based. Round inward, never expose a minute outside
// a master interval that happens to have nonzero seconds.
const startStamp = (value: string) => {
  const time = Date.parse(value.replace(" ", "T")+"Z");
  return Number.isFinite(time) ? new Date(Math.ceil(time/60000)*60000).toISOString().slice(0,16) : stamp(value);
};
const max = (a: string, b: string) => a > b ? a : b;
const min = (a: string, b: string) => a < b ? a : b;

export function intersectPeriods(left: TimeInterval[], right: TimeInterval[]): TimeInterval[] {
  return left.flatMap(a => right.flatMap(b => {
    const start_at = max(startStamp(a.start_at), startStamp(b.start_at));
    const end_at = min(stamp(a.end_at), stamp(b.end_at));
    return start_at < end_at ? [{ start_at, end_at }] : [];
  }));
}

export function mergePeriods(periods: TimeInterval[]): TimeInterval[] {
  const sorted = periods.map(p => ({ start_at: startStamp(p.start_at), end_at: stamp(p.end_at) }))
    .filter(p => p.start_at < p.end_at).sort((a, b) => a.start_at.localeCompare(b.start_at));
  const result: TimeInterval[] = [];
  for (const p of sorted) {
    const last = result[result.length - 1];
    if (last && p.start_at <= last.end_at) last.end_at = max(last.end_at, p.end_at);
    else result.push(p);
  }
  return result;
}

export function containsPeriod(periods: TimeInterval[], start: string, end: string): boolean {
  return !!start && !!end && start < end && periods.some(p => startStamp(p.start_at) <= start && end <= stamp(p.end_at));
}

// A start needs at least one minute remaining; an end needs a selected start
// in the same interval. Intervals never bridge a gap or another master day.
export function allowedClocks(periods: TimeInterval[], date: string, start?: string): string[] {
  if (!date || start === "") return [];
  const midnight = Date.parse(date + "T00:00:00Z");
  const selected = start === undefined ? undefined : Date.parse(stamp(start) + "Z");
  if (!Number.isFinite(midnight) || (selected !== undefined && !Number.isFinite(selected))) return [];
  const minutes = new Set<number>();
  for (const p of periods) {
    const a = Date.parse(startStamp(p.start_at) + "Z"), b = Date.parse(stamp(p.end_at) + "Z");
    if (selected !== undefined && !(a <= selected && selected < b)) continue;
    const first = Math.max(0, Math.ceil(((selected === undefined ? a : selected + 60000) - midnight) / 60000));
    const last = Math.min(2880, Math.floor(((selected === undefined ? b - 60000 : b) - midnight) / 60000));
    for (let m = first; m <= last; m++) minutes.add(m);
  }
  return [...minutes].sort((a,b) => a-b).map(m => String(Math.floor(m/60)).padStart(2,"0") + ":" + String(m%60).padStart(2,"0"));
}

// Bangkok business time (including a simulated Date), with the same minute
// precision as the API's adjustment fields. Ignore the browser's time zone.
const bangkokFormatter = new Intl.DateTimeFormat("sv-SE", {
  timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit",
  hour:"2-digit",minute:"2-digit",hourCycle:"h23",
});
export function bangkokMinute(now: Date): string {
  const parts = Object.fromEntries(bangkokFormatter.formatToParts(now).map(p => [p.type,p.value]));
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

// A swap moves the same clock interval between dates. Translate the cutoff
// on the destination back to the source date so neither side can be in the past.
export function minimumAdjustmentStart(currentMinute: string, sourceDate: string, destDate?: string): string {
  if (!sourceDate || !destDate) return currentMinute;
  const delta = Date.parse(sourceDate+"T00:00:00Z")-Date.parse(destDate+"T00:00:00Z");
  const cutoff = Date.parse(currentMinute+"Z")+delta;
  return Number.isFinite(cutoff) ? max(currentMinute,new Date(cutoff).toISOString().slice(0,16)) : currentMinute;
}

export function unelapsedPeriods(periods: TimeInterval[], cutoff: string): TimeInterval[] {
  return periods.flatMap(p => {
    const start_at = max(startStamp(p.start_at),cutoff);
    const end_at = stamp(p.end_at);
    return start_at < end_at ? [{start_at,end_at}] : [];
  });
}

// Keep the calendar and an already-open editor on the same live cutoff.
export function nextBusinessMinute(currentMinute: string): string {
  return new Date(Date.parse(currentMinute+"Z")+60000).toISOString().slice(0,16);
}

type AdjustmentEligibility = {
  from_date?: unknown; to_date?: unknown;
  from_calendar_item_code?: unknown; to_calendar_item_code?: unknown;
  from_start_at?: unknown; to_start_at?: unknown;
  adjustment_type?: unknown; ot_mode?: unknown;
  is_used?: unknown; is_editable?: unknown; is_effective?: unknown;
  independent_leave?: unknown; hr_editable?: unknown;
};

export function adjustmentIsUnstarted(row: AdjustmentEligibility, currentMinute: string): boolean {
  const today=currentMinute.slice(0,10);
  const timed=new Map<string,boolean>();
  const sides=[
    {date:row.from_date,start:row.from_start_at,required:true},
    {date:row.to_date,start:row.to_start_at,required:!!row.to_calendar_item_code||!!row.to_date},
  ];
  for(const side of sides){
    if(!side.required)continue;
    if(typeof side.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(side.date)||side.date<today)return false;
    if(side.start!=null&&side.start!==""){
      if(typeof side.start!=="string")return false;
      const start=stamp(side.start);
      if(!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(start)||start<=currentMinute)return false;
      timed.set(side.date,true);
    }else if(!timed.has(side.date))timed.set(side.date,false);
  }
  const futureOnly=row.adjustment_type==="OFF_DAY_SWAP"||row.ot_mode==="FLEXIBLE"||
    (["OT_CHANGE","OT_CANCEL"].includes(String(row.adjustment_type))&&!row.from_start_at);
  return timed.size>0&&[...timed].every(([date,hasStart])=>date>today||(hasStart&&!futureOnly));
}

export function canEditAdjustment(row: AdjustmentEligibility,currentMinute: string,mode: "hr"|"team"="team"): boolean {
  if(row.adjustment_type==="LEAVE"&&row.independent_leave===true){
    return mode==="hr"?row.hr_editable===true:row.is_editable===true&&adjustmentIsUnstarted(row,currentMinute);
  }
  return row.is_effective!==false&&row.is_editable!==false&&!Number(row.is_used)&&adjustmentIsUnstarted(row,currentMinute);
}

