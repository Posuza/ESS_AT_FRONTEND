import type { ReactNode } from "react";
import PaginationLoadingLayout from "./PaginationLoadingLayout";
import TableLoadingLayout from "./TableLoadingLayout";
import styles from "./ManagementListLoading.module.css";

type Props = {
  filterLabels: string[];
  searchLabel?: string;
  columns?: number;
  rows?: number;
  label?: string;
  mobileCards?: ReactNode;
};

/** Shared filter, table and compact card placeholders for management lists. */
export default function ManagementListLoading({
  filterLabels, searchLabel = "ค้นหา", columns = 6, rows = 4,
  label = "กำลังโหลดรายการ",
  mobileCards,
}: Props) {
  return <section role="status" aria-label={label} aria-busy="true">
    <div className={styles.filters} aria-hidden="true">
      {filterLabels.map(text => <div className={styles.field} key={text}>
        <span>{text}</span><span className={styles.control}><span className={styles.shimmer} /></span>
      </div>)}
      <div className={`${styles.field} ${styles.search}`}>
        <span>{searchLabel}</span><span className={styles.control}><span className={styles.shimmer} /></span>
      </div>
      <span className={`${styles.shimmer} ${styles.add}`} />
    </div>
    <div className={styles.desktop} aria-hidden="true"><TableLoadingLayout columns={columns} rows={rows} /></div>
    <div className={styles.cards} aria-hidden="true">
      {mobileCards ?? Array.from({ length: rows }, (_, index) => <div className={styles.card} key={index}>
        <span className={`${styles.shimmer} ${styles.icon}`} />
        <span className={styles.identity}><span className={styles.shimmer} /><span className={styles.shimmer} /></span>
        <span className={styles.meta}><span className={styles.shimmer} /><span className={styles.shimmer} /></span>
        <span className={`${styles.shimmer} ${styles.action}`} />
      </div>)}
    </div>
    <div aria-hidden="true"><PaginationLoadingLayout /></div>
  </section>;
}
