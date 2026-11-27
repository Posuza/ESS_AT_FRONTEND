import BoxItemLoadingLayoutSm from "./BoxItemLoadingLayoutSm";
import PaginationLoadingLayout from "./PaginationLoadingLayout";
import TableLoadingLayout from "./TableLoadingLayout";
import styles from "./AttendanceManagementLoading.module.css";

type Props = {
  individual: boolean;
};

export default function AttendanceManagementLoading({ individual }: Props) {
  return <>
    {individual
      ? <>
          <div className={styles.individualDesktop}>
            <TableLoadingLayout columns={8} rows={5} minWidth={900} label="กำลังโหลดประวัติการลงเวลา" />
          </div>
          <div className={styles.individualMobile} role="status" aria-label="กำลังโหลดประวัติการลงเวลา">
            {Array.from({ length: 4 }, (_, index) => <BoxItemLoadingLayoutSm key={index} />)}
          </div>
        </>
      : <>
          <div className={styles.overviewDesktop}>
            <TableLoadingLayout columns={6} rows={5} minWidth={0} label="กำลังโหลดรายงานพนักงาน" />
          </div>
          <div className={styles.overviewMobile} role="status" aria-label="กำลังโหลดรายชื่อพนักงาน">
            {Array.from({ length: 3 }, (_, index) => <article key={index} className={styles.employeeCard} aria-hidden="true">
              <span className={`${styles.shimmer} ${styles.employeeIcon}`} />
              <span className={styles.employeeIdentity}>
                <span className={`${styles.shimmer} ${styles.employeeName}`} />
                <span className={`${styles.shimmer} ${styles.employeePosition}`} />
              </span>
              <span className={styles.employeeStats}>
                <span className={`${styles.shimmer} ${styles.employeeCount}`} />
                <span className={`${styles.shimmer} ${styles.employeeDate}`} />
              </span>
              <span className={`${styles.shimmer} ${styles.employeeChevron}`} />
            </article>)}
          </div>
        </>}
    <PaginationLoadingLayout />
  </>;
}
