/** Match inclusive stored schedule validity periods, not audit timestamps or work-day recurrence. */
export function overlapsPlanningPeriod(
  start: string | null | undefined,
  end: string | null | undefined,
  from: string,
  to: string,
): boolean {
  if (from && to && from > to) return false;
  // An omitted design boundary is open-ended, as in the calendar resolver.
  return !(from && end && end < from) && !(to && start && start > to);
}
