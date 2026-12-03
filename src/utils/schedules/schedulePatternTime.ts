export type PatternShift = { id: string; name: string; start: string; end: string; crosses_midnight?: boolean | null };
type PatternItem = { planned_start_time?: string | null; planned_end_time?: string | null };
type Segment = { day: number; start: number; end: number; tone: "day" | "night" };
function minutes(value: string | null | undefined): number | null {
  const match = value?.match(/^(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/);
  if (!match || Number(match[1]) > 23) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}
const clock = (n: number) => `${String(Math.floor(n / 60)).padStart(2,"0")}:${String(n % 60).padStart(2,"0")}`;
export function patternTime(item: PatternItem, shift?: PatternShift) {
  const start = minutes(item.planned_start_time || shift?.start);
  const end = minutes(item.planned_end_time || shift?.end);
  if (start === null || end === null) return null;
  // Explicit planned times override the template; infer their rollover from their own clocks.
  const overridden = !!(item.planned_start_time || item.planned_end_time);
  const overnight = overridden ? end < start || (end === start && shift?.crosses_midnight === true) : shift?.crosses_midnight ?? (end < start);
  const finish = end + (overnight ? 1440 : 0);
  if (finish <= start || finish - start > 1440) return null;
  const segments: Segment[] = [];
  for (let day = 0; day < 2; day++) {
    for (const [lo, hi, tone] of [[0,360,"night"],[360,1080,"day"],[1080,1440,"night"]] as const) {
      const from = Math.max(start - day * 1440, lo);
      const to = Math.min(finish - day * 1440, hi);
      if (to > from) segments.push({day, start: from, end: to, tone});
    }
  }
  return {segments, overnight, label: `${clock(start)} | ${clock(end)}${overnight ? " (ข้ามวัน)" : ""}`};
}

// Compact AM/PM occupancy, not a proportional duration chart.
// An overnight shift contributes its after-midnight portion to the next badge.
export function patternDayHalves(times: readonly (ReturnType<typeof patternTime>)[], wrapWeek: boolean) {
  return times.map((time, index) => {
    const previous = index > 0 ? times[index - 1] : wrapWeek ? times[times.length - 1] : null;
    const own = time?.segments.filter(segment => segment.day === 0) ?? [];
    const carry = previous?.segments.filter(segment => segment.day === 1) ?? [];
    const segments = [...own, ...carry];
    return {
      morning: segments.some(segment => segment.start < 720 && segment.end > 0),
      afternoon: segments.some(segment => segment.end > 720 && segment.start < 1440),
      carry: carry.length > 0,
    };
  });
}
