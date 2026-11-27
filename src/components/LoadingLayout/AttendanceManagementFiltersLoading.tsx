import styles from "./AttendanceManagementFiltersLoading.module.css";

type Props = {
  scope: "self" | "authorized";
  individual: boolean;
};

export default function AttendanceManagementFiltersLoading({ scope, individual }: Props) {
  const fields = scope === "authorized"
    ? ["สายงาน", "ภาค", "เขต", "เส้นทาง", "ผลัด / กะ", "สถานที่ลงเวลา", "สถานะ", ...(!individual ? ["จัดกลุ่มตาราง"] : [])]
    : ["ผลัด / กะ", "สถานะ"];

  return <section className={styles.panel} role="status" aria-label="กำลังโหลดตัวกรองรายงานการลงเวลา">
    <div className={styles.advancedFields} aria-hidden="true">
      {fields.map((label) => <div className={styles.field} key={label}>
        <span className={styles.label}>{label}</span>
        <span className={styles.control}><span className={`${styles.shimmer} ${styles.value}`} /></span>
      </div>)}
    </div>
    <div className={styles.primaryRow} aria-hidden="true">
      {["จากวันที่", "ถึงวันที่"].map((label) => <div className={styles.field} key={label}>
        <span className={styles.label}>{label}</span>
        <span className={styles.control}><span className={`${styles.shimmer} ${styles.dateValue}`} /></span>
      </div>)}
      {scope === "authorized" && <div className={`${styles.field} ${styles.searchField}`}>
        <span className={styles.label}>ค้นหาพนักงาน</span>
        <span className={styles.searchControl}>
          <span className={`${styles.shimmer} ${styles.searchValue}`} />
          <span className={styles.searchButton} />
        </span>
      </div>}
    </div>
  </section>;
}
