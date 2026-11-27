import styles from "./TableLoadingLayout.module.css";

type Props = {
  columns?: number;
  rows?: number;
  minWidth?: number;
  label?: string;
};

export default function TableLoadingLayout({
  columns = 6,
  rows = 4,
  minWidth,
  label = "กำลังโหลดตาราง",
}: Props) {
  const columnIndexes = Array.from({ length: columns }, (_, index) => index);
  const rowIndexes = Array.from({ length: rows }, (_, index) => index);
  return <div className={styles.scroll} role="status" aria-label={label}>
    <table className={styles.table} style={minWidth ? { minWidth } : undefined} aria-hidden="true">
      <thead><tr>{columnIndexes.map((column) => <th key={column}>
        <span className={`${styles.shimmer} ${styles.headingLine}`} />
      </th>)}</tr></thead>
      <tbody>{rowIndexes.map((row) => <tr key={row}>
        {columnIndexes.map((column) => <td key={column}>
          <span className={`${styles.shimmer} ${styles.cellLine}`} />
        </td>)}
      </tr>)}</tbody>
    </table>
  </div>;
}
