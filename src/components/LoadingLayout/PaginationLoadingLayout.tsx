import styles from "./PaginationLoadingLayout.module.css";

export default function PaginationLoadingLayout() {
  return <div className={styles.pagination} role="status" aria-label="กำลังโหลดการแบ่งหน้า">
    <div className={styles.pageSize} aria-hidden="true">
      <span className={`${styles.shimmer} ${styles.label}`} />
      <span className={styles.select}><span className={`${styles.shimmer} ${styles.selectValue}`} /></span>
      <span className={`${styles.shimmer} ${styles.label}`} />
    </div>
    <div className={styles.controls} aria-hidden="true">
      <span className={styles.button}><span className={`${styles.shimmer} ${styles.buttonMark}`} /></span>
      <span className={styles.button}><span className={`${styles.shimmer} ${styles.buttonMark}`} /></span>
      <span className={styles.button}><span className={`${styles.shimmer} ${styles.buttonMark}`} /></span>
    </div>
  </div>;
}
