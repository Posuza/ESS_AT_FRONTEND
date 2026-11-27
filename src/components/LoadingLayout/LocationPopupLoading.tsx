import { MapPin } from "lucide-react";
import styles from "./LocationPopupLoading.module.css";

export default function LocationPopupLoading() {
  return <div className={styles.content} role="status" aria-label="กำลังโหลดข้อมูลและแผนที่สถานที่">
    <div className={styles.info} aria-hidden="true">
      <span className={`${styles.shimmer} ${styles.infoLine}`} />
      <span className={`${styles.shimmer} ${styles.infoLineShort}`} />
      <span className={`${styles.shimmer} ${styles.infoLineMedium}`} />
    </div>
    <div className={styles.map} aria-hidden="true">
      <span className={styles.mapPin}><MapPin className={styles.pinMark} strokeWidth={1.8} /></span>
    </div>
    <div className={styles.distance} aria-hidden="true"><span className={`${styles.shimmer} ${styles.distanceLine}`} /></div>
    <div className={styles.link} aria-hidden="true"><span className={`${styles.shimmer} ${styles.linkLine}`} /></div>
  </div>;
}
