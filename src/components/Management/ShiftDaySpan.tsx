import styles from "./ShiftDaySpan.module.css";

type ShiftDaySpanProps = {
  start: string | null | undefined;
  end: string | null | undefined;
  crossesMidnight?: boolean | null;
  fullWidth?: boolean;
  shiftType?: string | null;
  compactLabels?: boolean;
};

const DAY = 24 * 60;

function clockMinutes(value: string | null | undefined): number | null {
  const match = value?.match(/^(\d{1,2}):(\d{2})(?::[0-5]\d(?:\.\d+)?)?$/);
  if (!match) return null;
  const hour = Number(match[1]);
  const minute = Number(match[2]);
  return hour < 24 && minute < 60 ? hour * 60 + minute : null;
}

function clockLabel(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

/** Two equal 24-hour tracks. Blue represents the scheduled start-to-end
 * interval (including any breaks), not paid working minutes or overtime. */
export default function ShiftDaySpan({ start, end, crossesMidnight, fullWidth = false, compactLabels = false, shiftType }: ShiftDaySpanProps) {
  const from = clockMinutes(start);
  const endClock = clockMinutes(end);
  if (from === null || endClock === null) {
    return <span className={styles.empty} title="Shift time not configured">--:--</span>;
  }
  const overnight = crossesMidnight ?? (endClock < from);
  const to = endClock + (overnight ? DAY : 0);
  if (to <= from || to - from > DAY) {
    return <span className={styles.empty} title="Invalid shift time range">--:--</span>;
  }
  const description = `${clockLabel(from)} – ${clockLabel(endClock)} (${overnight ? "next day" : "same day"}); scheduled time span, including breaks`;
  return (
    <div className={`${styles.span} ${fullWidth ? styles.fullWidth : ""} ${compactLabels ? styles.compactLabels : ""}`} role="img" aria-label={description} title={description} translate="no">
      {[0, 1].map(day => {
        const offset = day * DAY;
        const segmentStart = Math.max(from, offset);
        const segmentEnd = Math.min(to, offset + DAY);
        const active = segmentEnd > segmentStart;
        return (
          <div className={styles.day} key={day} aria-hidden="true">
            <span className={styles.dayLabel}>{day === 0 ? "วัน1" : "วัน2"}</span>
            <span className={styles.track}>
              {active && <span className={styles.fill} style={{ background: shiftType === "OFF" ? "#8795a1" : shiftType === "HOLIDAY" ? "#b7791f" : undefined, left: `${(segmentStart - offset) / DAY * 100}%`, width: `${(segmentEnd - segmentStart) / DAY * 100}%` }} />}
            </span>
          </div>
        );
      })}
    </div>
  );
}
