import { ArrowLeft, Link2 } from "lucide-react";
import styles from "./SingleScheduleAssignment.module.css";

type Props = { title: string; rows: [string, string][]; onBack: () => void };

export default function SingleScheduleAssignment({ title, rows, onBack }: Props) {
  return <article className={styles.page} data-schedule-detail="true">
    <header className={styles.header}>
      <button type="button" className={styles.back} onClick={onBack} aria-label="กลับไปมอบหมายตาราง"><ArrowLeft size={20} /></button>
      <span className={styles.icon}><Link2 size={21} /></span>
      <div className={styles.heading}><h2>{title}</h2><p>รายละเอียดมอบหมายตาราง</p></div>
    </header>
    <section className={styles.section} aria-label="รายละเอียดมอบหมายตาราง">
      <h3>ข้อมูลมอบหมายตาราง</h3>
      <dl>{rows.map(([name, value], index) => <div key={`${index}-${name}`}><dt>{name}</dt><dd>{value || "—"}</dd></div>)}</dl>
    </section>
  </article>;
}
