import styles from "./BoxItemLoadingLayout.module.css";

const cellShapes = [
  "number", "date", "short", "short", "wide", "medium", "medium", "wide",
  "photo", "time", "photo", "time", "short", "short", "short", "pill", "wide",
] as const;

export default function BoxItemLoadingLayoutLg() {
  return <tr className={styles.tableRow} aria-hidden="true">
    {cellShapes.map((shape, index) => <td key={index}>
      <span className={`${styles.shimmer} ${styles[shape]}`} />
      {(shape === "time" || shape === "date") && <span className={`${styles.shimmer} ${styles.subline}`} />}
    </td>)}
  </tr>;
}
