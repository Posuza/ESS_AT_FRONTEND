import { ArrowLeft, CalendarDays } from "lucide-react";
import styles from "./SingleSchedule.module.css";

type Props = { title: string; rows: [string, string][]; onBack: () => void };

export default function SingleSchedule({ title, rows, onBack }: Props) {
  return <article className={styles.page} data-schedule-detail="true">
    <header className={styles.header}>
      <button type="button" className={styles.back} onClick={onBack} aria-label="กลับไปตารางงาน"><ArrowLeft size={20} /></button>
      <span className={styles.icon}><CalendarDays size={21} /></span>
      <div className={styles.heading}><h2>{title}</h2><p>รายละเอียดตารางงาน</p></div>
    </header>
    <section className={styles.section} aria-label="รายละเอียดตารางงาน">
      <h3>ข้อมูลตารางงาน</h3>
      <dl>{rows.map(([name, value], index) => <div key={`${index}-${name}`}><dt>{name}</dt><dd>{value || "—"}</dd></div>)}</dl>
    </section>
  </article>;
}
