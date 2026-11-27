import { ArrowLeft, CalendarClock } from "lucide-react";
import styles from "./SingleScheduleOverride.module.css";

type Props = { title: string; rows: [string, string][]; onBack: () => void };

export default function SingleScheduleOverride({ title, rows, onBack }: Props) {
  return <article className={styles.page} data-schedule-detail="true">
    <header className={styles.header}>
      <button type="button" className={styles.back} onClick={onBack} aria-label="กลับไปข้อยกเว้นรายวัน"><ArrowLeft size={20} /></button>
      <span className={styles.icon}><CalendarClock size={21} /></span>
      <div className={styles.heading}><h2>{title}</h2><p>รายละเอียดข้อยกเว้นรายวัน</p></div>
    </header>
    <section className={styles.section} aria-label="รายละเอียดข้อยกเว้นรายวัน">
      <h3>ข้อมูลข้อยกเว้นรายวัน</h3>
      <dl>{rows.map(([name, value], index) => <div key={`${index}-${name}`}><dt>{name}</dt><dd>{value || "—"}</dd></div>)}</dl>
    </section>
  </article>;
}
