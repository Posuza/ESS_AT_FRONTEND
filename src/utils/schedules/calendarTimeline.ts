import { buildShiftTimeline, clockMinute, type Segment, type TimelineInput } from '@/components/Management/Modal/shiftDetailTimeline';
import { add, type Item, type Shift } from './scheduleCalendar.utils';

export type CalendarShift = Shift & TimelineInput;
export const DAY_MINUTES = 1440;
export function itemTimeline(item: Item | undefined, shift: CalendarShift | undefined) {
  const start = item?.planned_start_time || shift?.start;
  const end = item?.planned_end_time || shift?.end;
  const changed = (!!item?.planned_start_time && start !== shift?.start) || (!!item?.planned_end_time && end !== shift?.end);
  const input: TimelineInput = { ...shift, start, end, crosses_midnight: changed ? undefined : shift?.crosses_midnight };
  return { ...buildShiftTimeline(input), input };
}
export function clipSegments(segments: Segment[], offset: number): Segment[] {
  return segments.flatMap(s => {
    const from = Math.max(s.from, offset), to = Math.min(s.to, offset + DAY_MINUTES);
    return to > from ? [{ ...s, from: from - offset, to: to - offset }] : [];
  });
}
// A calendar date is a single midnight-to-midnight cell. Include prior-date spillover,
// even if the selected date itself is OFF or outside the pattern's effective period.
export function dateSegments(day: Date, get: (d: Date) => {kind:string;item?:Item}, shifts: CalendarShift[]): Segment[] {
  const result: Segment[] = [];
  for (let back = 2; back >= 0; back--) {
    const entry = get(add(day, -back));
    if (!entry.item?.shift_code && entry.kind !== 'WORK') continue;
    const shift = shifts.find(s => s.id === entry.item?.shift_code);
    result.push(...clipSegments(itemTimeline(entry.item, shift).segments, back * DAY_MINUTES));
  }
  return result;
}
export function shiftTimeLabel(item: Item | undefined, shift: CalendarShift | undefined): string {
  const timeline = itemTimeline(item, shift);
  if (timeline.gross === null) return '—';
  const start = clockMinute(timeline.input.start), end = clockMinute(timeline.input.end);
  if (start === null || end === null) return '—';
  const clock = (n:number) => `${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;
  return `${clock(start)} – ${clock(end)}${timeline.overnight ? ' (+1 วัน)' : ''}`;
}

// Durations describe the selected date's assigned shift, not spillover from a
// different day's shift. A flexible break still reduces net working minutes.
export function calendarLegend(kind: string, timeline: ReturnType<typeof itemTimeline>) {
  const knownOff = kind === 'OFF' || kind === 'HOLIDAY';
  if (kind !== 'WORK') return { work: knownOff ? 0 : null, rest: knownOff ? timeline.gross : null, ot: knownOff ? 0 : null, actualOT: false };
  const configured = timeline.input.break_minutes;
  const fixedBreak = timeline.segments.find(s => s.kind === 'rest');
  const rest = typeof configured === 'number' && Number.isInteger(configured) && configured >= 0
    ? configured : fixedBreak ? fixedBreak.to - fixedBreak.from : null;
  const work = timeline.gross !== null && rest !== null && rest <= timeline.gross ? timeline.gross - rest : null;
  const mode = timeline.input.overtime_mode;
  const fixedOT = timeline.segments.find(s => s.kind === 'ot');
  const ot = mode === 'NONE' ? 0 : mode === 'FIXED' && fixedOT ? fixedOT.to - fixedOT.from : null;
  return { work, rest, ot, actualOT: mode === 'ADDITIONAL' };
}
