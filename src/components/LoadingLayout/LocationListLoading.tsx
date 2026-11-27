import styles from "./LocationListLoading.module.css";

type Props = {
  variant: "sites" | "selection";
};

export default function LocationListLoading({ variant }: Props) {
  const rows = variant === "sites" ? 6 : 4;

  return <div className={variant === "sites" ? styles.siteList : styles.selectionList} role="status" aria-label="กำลังโหลดข้อมูลสถานที่">
    {Array.from({ length: rows }, (_, index) => variant === "sites"
      ? <div className={styles.siteRow} key={index} aria-hidden="true">
          <span className={styles.siteIcon}><span className={`${styles.shimmer} ${styles.iconMark}`} /></span>
          <span className={styles.siteText}>
            <span className={`${styles.shimmer} ${styles.siteName}`} />
            <span className={`${styles.shimmer} ${styles.radius}`} />
          </span>
        </div>
      : <div className={styles.selectionRow} key={index} aria-hidden="true">
          <span className={styles.selectionDetails}>
            <span className={styles.selectionIcon}><span className={`${styles.shimmer} ${styles.selectionIconMark}`} /></span>
            <span className={styles.selectionText}>
              <span className={`${styles.shimmer} ${styles.selectionName}`} />
              <span className={`${styles.shimmer} ${styles.selectionRadius}`} />
            </span>
          </span>
          <span className={styles.action}><span className={`${styles.shimmer} ${styles.actionMark}`} /></span>
        </div>)}
  </div>;
}
