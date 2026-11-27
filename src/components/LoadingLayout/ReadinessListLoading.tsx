import PaginationLoadingLayout from "./PaginationLoadingLayout";
import ReadinessListLoadingSm from "./ReadinessListLoadingSm";
import TableLoadingLayout from "./TableLoadingLayout";
import styles from "./ReadinessListLoading.module.css";

export default function ReadinessListLoading() {
  return <>
    <div className={styles.count} aria-hidden="true"><span className={styles.countLine} /></div>
    <div className={styles.desktop}><TableLoadingLayout columns={6} rows={4} label="กำลังโหลดรายชื่อพนักงาน" /></div>
    <div className={styles.mobile}><ReadinessListLoadingSm /></div>
    <PaginationLoadingLayout />
  </>;
}
