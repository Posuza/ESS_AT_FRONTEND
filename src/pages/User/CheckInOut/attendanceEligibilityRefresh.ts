type AttendanceWindow = { start: string; end: string } | null;
type EligibilityWindows = {
  checkin_window: AttendanceWindow;
  checkout_window: AttendanceWindow;
};

// The backend emits naive Bangkok timestamps or explicitly zoned timestamps.
function parseWindowTime(value: string): number {
  return Date.parse(/[zZ]|[+-]\d{2}:\d{2}$/.test(value) ? value : `${value}+07:00`);
}

function phase(window: AttendanceWindow, now: number): string {
  if (!window) return "unknown";
  const start = parseWindowTime(window.start);
  const end = parseWindowTime(window.end);
  if (!Number.isFinite(start) || !Number.isFinite(end) || !Number.isFinite(now) || start > end) return "unknown";
  // Server checks start <= now <= end.
  return now < start ? "before" : now > end ? "after" : "open";
}

export function eligibilityWindowState(data: EligibilityWindows | null, now: Date): string {
  return data ? `${phase(data.checkin_window, now.getTime())}:${phase(data.checkout_window, now.getTime())}` : "unknown";
}

// Deduplicate only overlapping requests for an identical attendance context.
// Do not cache the result: the next explicit action must check with the server.
export function createEligibilityLoader<T>(
  fetchEligibility: (employeeCode: string, workDate: string, sessionId?: string | null) => Promise<T>,
) {
  const pending = new Map<string, Promise<T>>();
  return (employeeCode: string, workDate: string, sessionId?: string | null): Promise<T> => {
    const key = JSON.stringify([employeeCode, workDate, sessionId ?? null]);
    const existing = pending.get(key);
    if (existing) return existing;
    const request = fetchEligibility(employeeCode, workDate, sessionId);
    pending.set(key, request);
    const clear = () => { if (pending.get(key) === request) pending.delete(key); };
    void request.then(clear, clear);
    return request;
  };
}
