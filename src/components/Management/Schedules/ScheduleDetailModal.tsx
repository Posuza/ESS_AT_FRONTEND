import patternStyles from "./ScheduleDayPatterns.module.css";
import ScheduleCalendar from "./ScheduleCalendar";
import type { Schedule as CalendarSchedule, Shift as CalendarShift } from "@/utils/schedules/scheduleCalendar.utils";
import ScheduleOverview from "./ScheduleOverview";
import ScheduleAuditHistory from "./ScheduleAuditHistory";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";
import {
  Clock3,
  CalendarDays,
  CalendarRange,
  Link2,
  CalendarX,
  X
} from "lucide-react";

import styles from "@/components/Management/Modal/WorkPlaceLocationDetailModal.module.css";

type Props = {
  schedule?: CalendarSchedule;
  shifts?: CalendarShift[];

  title: string;
  rows: [string, string][];
  kind: "Shift" | "Schedule" | "ScheduleItem"
    | "ScheduleAssignment" | "ScheduleOverride";
  onClose: () => void;
  dayPatterns?: ReactNode;
  busy?: boolean;
};

const icons = {
  Shift: Clock3,
  Schedule: CalendarDays,
  ScheduleItem: CalendarRange,
  ScheduleAssignment: Link2,
  ScheduleOverride: CalendarX
};

export default function ScheduleDetailModal({schedule, shifts, 
  title,
  rows,
  kind,
  onClose, dayPatterns, busy = false
}: Props) {
  const hasDayPatterns = kind === "Schedule" && !!dayPatterns;
  const titleId = useId();
  const dialogRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const Icon = icons[kind];

  const recordId = title.match(/#\s*(\d+)/)?.[1];
  const cleanTitle = title.replace(/\s*#\s*\d+\b/, "").trim();

  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;

    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    return () => {
      document.body.style.overflow = overflow;

      if (previous instanceof HTMLElement) {
        previous.focus();
      }
    };
  }, []);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      // A shared confirmation dialog may be open above this modal. Let it own focus.
      if (document.querySelector("dialog[open]")) return;
      if (event.key === "Escape") {
        event.stopPropagation();
        if (!busy) onClose();
      }

      if (event.key === "Tab") {
        const nodes = Array.from(dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex="0"]') ?? []).filter(node => node.getClientRects().length > 0 && node.tabIndex >= 0);
        if (!nodes.length) return;
        const index = nodes.indexOf(document.activeElement as HTMLElement);
        if (index === -1 || (event.shiftKey ? index === 0 : index === nodes.length - 1)) {
          event.preventDefault();
          nodes[event.shiftKey ? nodes.length - 1 : 0].focus();
        }
      }
    };

    document.addEventListener("keydown", handleKey);

    return () => {
      document.removeEventListener("keydown", handleKey);
    };
  }, [onClose, busy]);

  const auditRows = rows.filter(([name]) =>
    /สร้างโดย|แก้ไขโดย|สร้างเมื่อ|แก้ไขเมื่อ/.test(name)
  );

  const detailRows = rows.filter(([name]) =>
    !/สร้างโดย|แก้ไขโดย|สร้างเมื่อ|แก้ไขเมื่อ/.test(name)
  );

  return createPortal(
    <div
      className={`${styles.backdrop} notranslate`}
      translate="no"
      onMouseDown={event => {
        if (!busy && event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        ref={dialogRef}
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
      >
        <header className={styles.header}>
          <span className={styles.headingIcon}>
            <Icon size={23} aria-hidden="true" />
          </span>

          <div className={styles.headingText}>
            <h2 id={titleId}>{`รายละเอียด${cleanTitle}`}</h2>
          </div>

          <button
            ref={closeRef}
            type="button"
            className={styles.close}
            aria-label="ปิดรายละเอียด"
            disabled={busy}
            onClick={onClose}
          >
            <X size={19} aria-hidden="true" />
          </button>
        </header>

        <div className={styles.content}>
          {!hasDayPatterns && <h3
            className={styles.detailsHeading}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8
            }}
          >
            <span>ข้อมูลทั่วไป</span>

            {recordId && (
              <span style={{
                color: "#64748b",
                fontSize: "0.9em",
                fontWeight: 500,
                whiteSpace: "nowrap"
              }}>
                {`#${recordId}`}
              </span>
            )}
          </h3>}

          {kind === "Schedule" ? (
  (schedule ? <ScheduleCalendar key={schedule.id} schedule={schedule} shifts={shifts ?? []} /> : <ScheduleOverview rows={detailRows} />)
) : (
<section
            className={styles.infoPanel}
            style={{ width: "100%", minWidth: 0 }}
          >
            <dl>
              {detailRows.map(([name, value], index) => (
                <div key={`${name}-${index}`}>
                  <dt>{name}</dt>
                  <dd>{value || "—"}</dd>
                </div>
              ))}
            </dl>
          </section>
)}

          
          {hasDayPatterns && <div className={patternStyles.detailPatterns}>{dayPatterns}</div>}
          {auditRows.length > 0 && (
            <section className={styles.historyPanel}
              data-schedule-audit="true">
              <h3>ประวัติรายการ</h3>
              <ScheduleAuditHistory rows={auditRows} />
            </section>
          )}
        </div>
      </section>
    </div>,
    document.body
  );
}
