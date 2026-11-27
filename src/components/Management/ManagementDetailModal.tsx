import { useEffect, useId, useRef } from "react";
import type { MouseEvent } from "react";
import styles from "./ManagementDetailModal.module.css";

type DetailRow = { label: string; value: string };
type Props = { title: string; section: string; rows: DetailRow[]; onClose: () => void };

/** Read-only detail view. Never use this component for create/edit/status actions. */
export default function ManagementDetailModal({ title, section, rows, onClose }: Props) {
  const headingId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") { event.stopPropagation(); onClose(); } };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  const dismissBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };
  return (
    <div className={styles.backdrop} onMouseDown={dismissBackdrop}>
      <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={headingId}>
        <header className={styles.header}>
          <div className={styles.heading}><span className={styles.eyebrow}>{section}</span><h2 id={headingId}>{title}</h2></div>
          <button ref={closeRef} type="button" className={styles.close} aria-label="ปิดรายละเอียด" onClick={onClose}>×</button>
        </header>
        <div className={styles.content}>
          <dl className={styles.rows}>{rows.filter(row => !row.label.includes("โดย / เมื่อ")).map((row, index) => (
            <div className={styles.row} key={`${row.label}-${index}`}>
              <dt>{row.label}</dt><dd>{row.value || "—"}</dd>
            </div>
          ))}</dl>
          {rows.some(row => row.label.includes("โดย / เมื่อ")) && <div className={styles.auditGrid}>
            {rows.filter(row => row.label.includes("โดย / เมื่อ")).map((row, index) => {
              const separator = row.value.indexOf(" · ");
              const person = separator >= 0 ? row.value.slice(0, separator) : row.value;
              const time = separator >= 0 ? row.value.slice(separator + 3) : "—";
              return <section className={styles.auditCard} key={`${row.label}-${index}`}>
                <h3>{row.label.startsWith("สร้าง") ? "สร้างโดย" : "แก้ไขโดย"}</h3>
                <strong>{person || "—"}</strong>
                <time>{time || "—"}</time>
              </section>;
            })}
          </div>}
        </div>
      </section>
    </div>
  );
}
