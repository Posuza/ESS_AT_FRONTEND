import { useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import styles from "./DatePicker.module.css";

type Props = {
  label: string;
  hideLabel?: boolean;
  value: string;
  onChange: (value: string) => void;
  align?: "start" | "end";
  minDate?: string;
  maxDate?: string;
  disabledDates?: readonly string[];
  allowClear?: boolean;
  placeholder?: string;
  invalid?: boolean;
  "aria-describedby"?: string;
};

const dayFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric", month: "short", year: "numeric", numberingSystem: "latn",
});
const monthFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  month: "long", year: "numeric", numberingSystem: "latn",
});
const weekdays = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];

function parseDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export default function DatePicker({ label, hideLabel = false, value, onChange, align = "start", minDate, maxDate, disabledDates = [], allowClear = false, placeholder = "เลือกวันที่", invalid = false, "aria-describedby": describedBy }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);
  const [popupPosition, setPopupPosition] = useState<{
    top: number;
    left: number;
    maxHeight: number;
  } | null>(null);

  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => {
    const selected = value ? parseDate(value) : new Date();
    return new Date(selected.getFullYear(), selected.getMonth(), 1);
  });

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);


  // DATE_PICKER_SMART_POSITION
  useEffect(() => {
    if (!open) return;

    const updatePosition = () => {
      const control = containerRef.current?.querySelector("button");
      const popup = popupRef.current;

      if (!control || !popup) return;

      const rect = control.getBoundingClientRect();
      const gap = 6;
      const margin = 10;

      const viewportWidth = window.innerWidth;
      const viewportHeight = window.innerHeight;

      const popupWidth = popup.offsetWidth;
      const popupHeight = popup.scrollHeight;

      const below = viewportHeight - rect.bottom - gap - margin;
      const above = rect.top - gap - margin;

      const openAbove =
        below < popupHeight && above > below;

      const available = Math.max(
        80,
        openAbove ? above : below
      );

      const height = Math.min(popupHeight, available);

      const preferredLeft =
        align === "end"
          ? rect.right - popupWidth
          : rect.left;

      const left = Math.max(
        margin,
        Math.min(
          preferredLeft,
          viewportWidth - popupWidth - margin
        )
      );

      const top = openAbove
        ? rect.top - gap - height
        : rect.bottom + gap;

      setPopupPosition(previous => {
        if (
          previous?.top === top &&
          previous?.left === left &&
          previous?.maxHeight === available
        ) return previous;

        return {
          top,
          left,
          maxHeight: available
        };
      });
    };

    updatePosition();

    window.addEventListener("resize", updatePosition);
    window.addEventListener("scroll", updatePosition, true);

    return () => {
      window.removeEventListener("resize", updatePosition);
      window.removeEventListener("scroll", updatePosition, true);
    };
  }, [open, align]);

  const days = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    return Array.from({ length: 42 }, (_, index) => new Date(
      first.getFullYear(), first.getMonth(), index - first.getDay() + 1,
    ));
  }, [month]);

  const isDisabled = (next: string) => Boolean((minDate && next < minDate) || (maxDate && next > maxDate) || disabledDates.includes(next));
  const choose = (date: Date) => {
    const next = formatDate(date);
    if (isDisabled(next)) return;
    onChange(next);
    setOpen(false);
  };

  const selected = value ? parseDate(value) : new Date();
  return <div className={styles.field} ref={containerRef}>
    {!hideLabel && <span>{label}</span>}
    <div className={styles.wrap}>
      <button type="button" className={styles.control} aria-label={label} aria-invalid={invalid || undefined} aria-describedby={describedBy} aria-expanded={open} aria-haspopup="dialog" onClick={() => {
        setMonth(new Date(selected.getFullYear(), selected.getMonth(), 1));
        setPopupPosition(null);
        setOpen((current) => !current);
      }}>
        <CalendarDays size={18} aria-hidden="true" />
        <span>{value ? dayFormatter.format(selected) : placeholder}</span>
      </button>
      {open && <div
          ref={popupRef}
          className={`${styles.popover} ${align === "end" ? styles.popoverEnd : ""}`}
          style={popupPosition
            ? { ...popupPosition, visibility: "visible" }
            : { visibility: "hidden" }}
          role="dialog" aria-label={`เลือก${label}`}>
        <div className={styles.header}>
          <button type="button" className={styles.nav} aria-label="เดือนก่อนหน้า" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() - 1, 1))}><ChevronLeft size={18} /></button>
          <strong>{monthFormatter.format(month)}</strong>
          <button type="button" className={styles.nav} aria-label="เดือนถัดไป" onClick={() => setMonth((current) => new Date(current.getFullYear(), current.getMonth() + 1, 1))}><ChevronRight size={18} /></button>
        </div>
        <div className={styles.weekdays}>{weekdays.map((day, index) => <span key={index}>{day}</span>)}</div>
        <div className={styles.grid}>{days.map((date) => {
          const dateValue = formatDate(date);
          if (date.getMonth() !== month.getMonth()) return <span key={dateValue} aria-hidden="true" />;
          return <button key={dateValue} type="button" className={`${styles.day} ${date.getMonth() !== month.getMonth() ? styles.outside : ""} ${dateValue === value ? styles.selected : ""}`} aria-label={dayFormatter.format(date)} aria-pressed={dateValue === value} disabled={isDisabled(dateValue)} onClick={() => choose(date)}>{date.getDate()}</button>;
        })}</div>
        <div style={{ display: "flex", gap: 8, justifyContent: "flex-end", alignItems: "center" }}>
          {allowClear && value && <button type="button" className={styles.today} style={{ margin: 0 }} onClick={() => { onChange(""); setOpen(false); }}>ล้างวันที่</button>}
          <button type="button" className={styles.today} style={{ margin: 0 }} disabled={isDisabled(formatDate(new Date()))} onClick={() => choose(new Date())}>วันนี้</button>
        </div>
      </div>}
    </div>
  </div>;
}

