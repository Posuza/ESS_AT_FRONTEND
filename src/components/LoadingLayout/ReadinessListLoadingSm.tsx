import ReadinessDetailLoading from "./ReadinessDetailLoading";
import styles from "./ReadinessListLoadingSm.module.css";

const rows = [0, 1, 2, 3];

export default function ReadinessListLoadingSm({ variant = "list" }: { variant?: "list" | "detail" }) {
  if (variant === "detail") return <ReadinessDetailLoading />;

  return <ul className={styles.list} role="status" aria-label="กำลังโหลดรายชื่อพนักงาน">
    {rows.map((row) => <li className={styles.card} key={row} aria-hidden="true">
      <span className={`${styles.shimmer} ${styles.avatar}`} />
      <span className={styles.identity}>
        <span className={`${styles.shimmer} ${styles.name}`} />
        <span className={`${styles.shimmer} ${styles.position}`} />
      </span>
      <span className={styles.meta}>
        <span className={`${styles.shimmer} ${styles.status}`} />
        <span className={`${styles.shimmer} ${styles.date}`} />
      </span>
      <span className={`${styles.shimmer} ${styles.chevron}`} />
    </li>)}
  </ul>;
}
