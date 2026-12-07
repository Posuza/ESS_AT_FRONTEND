export type TimelineInput = {
  shift_type?: string;
  start?: string | null; end?: string | null; crosses_midnight?: boolean;
  break_start_time?: string | null; break_end_time?: string | null; break_minutes?: number | null;
  overtime_mode?: string | null; overtime_start_time?: string | null; overtime_end_time?: string | null;
};
export type Segment = { from: number; to: number; kind: "work" | "rest" | "ot" };
const DAY = 1440;
export function clockMinute(value?: string | null): number | null {
  const match = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?$/.exec(value ?? "");
  if (!match || Number(match[1]) > 23) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}
export function buildShiftTimeline(s: TimelineInput) {
  const start = clockMinute(s.start), endClock = clockMinute(s.end);
  const overnight = s.crosses_midnight ?? (start !== null && endClock !== null && endClock < start);
  const end = endClock === null ? null : endClock + (overnight ? DAY : 0);
  const gross = start !== null && end !== null && end > start && end - start <= DAY ? end - start : null;
  const segments: Segment[] = [];
  let breakPlaced = false;
  let otPlaced = false;
  if (gross !== null && start !== null && end !== null) {
    if (s.shift_type === "OFF" || s.shift_type === "HOLIDAY") return {gross, overnight, segments: [{from:start,to:end,kind:"rest" as const}], dayCount:Math.ceil(end/DAY), breakPlaced:true, otPlaced:false};
    segments.push({ from: start, to: end, kind: "work" });
    const bs = clockMinute(s.break_start_time), be = clockMinute(s.break_end_time);
    if (bs !== null && be !== null && s.break_minutes !== 0) {
      const from = bs + (overnight && bs < start ? DAY : 0);
      const to = be + DAY * Math.floor(from / DAY) + (be < bs ? DAY : 0);
      if (from >= start && to <= end && to > from) {
        segments.push({ from, to, kind: "rest" }); breakPlaced = true;
      }
    }
    if (s.overtime_mode === "FIXED") {
      const os = clockMinute(s.overtime_start_time), oe = clockMinute(s.overtime_end_time);
      if (os !== null && oe !== null && os !== oe) {
        const from = os + (overnight && os < start ? DAY : 0);
        const to = from + (oe - os + DAY) % DAY;
        segments.push({ from, to, kind: "ot" }); otPlaced = true;
      }
    }
  }
  const dayCount = Math.max(overnight ? 2 : 1, ...segments.map(s => Math.ceil(s.to / DAY)));
  return { gross, overnight, segments, dayCount, breakPlaced, otPlaced };
}
