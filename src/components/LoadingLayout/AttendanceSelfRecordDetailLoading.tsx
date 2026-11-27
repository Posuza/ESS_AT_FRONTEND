import styles from "./AttendanceSelfRecordDetailLoading.module.css";

const rows = ["wide", "short", "medium", "short", "medium", "photo", "short", "photo", "short", "medium"] as const;

export default function AttendanceSelfRecordDetailLoading() {
  return <div role="status" aria-label="กำลังโหลดรายละเอียดการลงเวลา">
    {rows.map((shape, index) => <div className={styles.row} key={index}>
      <span className={`${styles.shimmer} ${styles.label}`} />
      {shape === "photo"
        ? <span className={styles.photoGroup}><span className={`${styles.shimmer} ${styles.value}`} /><span className={`${styles.shimmer} ${styles.photo}`} /></span>
        : <span className={`${styles.shimmer} ${styles.value} ${shape === "short" ? styles.short : shape === "medium" ? styles.medium : ""}`} />}
    </div>)}
    <div className={styles.footer}><span className={`${styles.shimmer} ${styles.footerLine}`} /></div>
  </div>;
}
