import styles from "./BoxItemLoadingLayout.module.css";

export default function BoxItemLoadingLayoutSm() {
  return <article className={styles.card} aria-hidden="true">
    <div className={styles.cardHeading}>
      <span className={`${styles.shimmer} ${styles.cardIcon}`} />
      <span className={styles.cardIdentity}>
        <span className={`${styles.shimmer} ${styles.cardDate}`} />
        <span className={`${styles.shimmer} ${styles.cardName}`} />
      </span>
      <span className={`${styles.shimmer} ${styles.cardStatus}`} />
      <span className={`${styles.shimmer} ${styles.cardChevron}`} />
    </div>
  </article>;
}
