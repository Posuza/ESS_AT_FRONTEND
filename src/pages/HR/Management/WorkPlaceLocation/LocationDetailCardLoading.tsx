import styles from "./LocationDetailCardLoading.module.css";

const shimmer = (className: string) => <span className={`${styles.shimmer} ${className}`} />;

export default function LocationDetailCardLoading() {
  return <div className={styles.card}>
    <div className={styles.heading}>
      {shimmer(styles.icon)}
      <div className={styles.headingText}>{shimmer(styles.name)}{shimmer(styles.radius)}</div>
      {shimmer(styles.status)}
      {shimmer(styles.chevron)}
    </div>
    <div className={styles.details}>
      <WorkPlaceLocationItemInnerDetailLoading />
    </div>
  </div>;
}

export function WorkPlaceLocationItemInnerDetailLoading() {
  return <div role="status" aria-label="กำลังโหลดรายละเอียดสถานที่" aria-busy="true">
      <div className={styles.history}>
        {[0, 1].map(index => <div className={styles.event} key={index}>
          <div className={styles.eventTop}>{shimmer(styles.date)}{shimmer(styles.badge)}</div>
          <div className={styles.person}>{shimmer(styles.personIcon)}{shimmer(styles.employee)}</div>
        </div>)}
      </div>
      <div className={styles.rows}>
        {[0, 1, 2, 3, 4].map(index => <div className={styles.row} key={index}>
          {shimmer(styles.rowLabel)}{shimmer(styles.rowValue)}
        </div>)}
      </div>
      <div className={styles.map}>
        <span className={styles.mapCircle} />
        {shimmer(styles.mapPin)}
      </div>
      <div className={styles.row}>{shimmer(styles.rowLabel)}{shimmer(styles.noteValue)}</div>
      <div className={styles.action}>{shimmer(styles.actionLabel)}</div>
  </div>;
}
