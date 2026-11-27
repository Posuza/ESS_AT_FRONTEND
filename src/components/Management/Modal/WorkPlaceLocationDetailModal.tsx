import { useEffect, useId, useRef, type MouseEvent } from "react";
import { MapPin, X } from "lucide-react";
import { BsPersonCircle } from "react-icons/bs";
import MapDisplay from "@/components/Maps/MapDisplay";
import type { HRLocation } from "@/pages/HR/Management/WorkPlaceLocation/WorkPlaceLocation";
import styles from "./WorkPlaceLocationDetailModal.module.css";

type Props = {
  location: HRLocation;
  statusColor: string;
  onClose: () => void;
};

function shortDate(value?: string | null): string {
  if (!value) return "—";
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!match) return value;
  const [, year, month, day, time] = match;
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${Number(day)} ${months[Number(month) - 1]} ${String(Number(year) + 543).slice(-2)}${time ? ` · ${time}` : ""}`;
}

export default function WorkPlaceLocationDetailModal({ location, statusColor, onClose }: Props) {
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => { previousFocus?.focus(); };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        onClose();
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); };
  }, [onClose]);

  const dismissBackdrop = (event: MouseEvent<HTMLDivElement>) => {
    if (event.target === event.currentTarget) onClose();
  };

  return <div className={styles.backdrop} onMouseDown={dismissBackdrop}>
    <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby={titleId}>
      <header className={styles.header}>
        <span className={styles.headingIcon}><MapPin size={23} aria-hidden="true" /></span>
        <div className={styles.headingText}><h2 id={titleId}>รายละเอียดสถานที่</h2></div>
        <button ref={closeRef} type="button" className={styles.close} aria-label="ปิดรายละเอียดสถานที่" onClick={onClose}><X size={19} aria-hidden="true" /></button>
      </header>

      <div className={styles.content}>
        <h3 className={styles.detailsHeading}>ข้อมูลสถานที่</h3>
        <div className={styles.overview}>
          <section className={styles.mapPanel} aria-label="แผนที่สถานที่">
            <MapDisplay latitude={location.latitude} longitude={location.longitude}
              radiusMeter={location.radius_meter} graceMeter={location.grace_meter}
              statusColor={statusColor} height={310} compact />
          </section>

          <section className={styles.infoPanel} aria-label="ข้อมูลสถานที่">
            <dl>
              <div><dt>รหัสสถานที่</dt><dd>#{location.id}</dd></div>
              <div><dt>ชื่อสถานที่</dt><dd className={styles.locationName}>{location.name}</dd></div>
              <div><dt>สถานะ</dt><dd className={styles.badgeValue}><span className={`${styles.activeBadge} ${location.is_active ? styles.active : styles.inactive}`}>
                {location.is_active ? "ใช้งาน" : "ปิดใช้งาน"}
              </span></dd></div>
              <div><dt>พิกัด GPS</dt><dd>{location.latitude}, {location.longitude}</dd></div>
              <div><dt>รัศมีที่อนุญาต</dt><dd>{location.radius_meter} เมตร</dd></div>
              <div><dt>ระยะผ่อนผัน</dt><dd>{location.grace_meter} เมตร</dd></div>
              <div><dt>สถานะรัศมี</dt><dd className={styles.radiusStatus}>
                <span className={styles.swatch} style={{ backgroundColor: statusColor }} />
                <span className={styles.hex}>{statusColor.toUpperCase()}</span>
                <span className={styles.statusName}>{location.radius_status || "—"}</span>
              </dd></div>
              <div className={styles.noteRow}><dt>หมายเหตุ</dt><dd>{location.remark ?? location.location_detail ?? "—"}</dd></div>
            </dl>
          </section>
        </div>

        <section className={styles.historyPanel} aria-label="ประวัติสถานที่">
          <h3>ประวัติสถานที่</h3>
          <ol className={styles.timeline}>
            <li>
              <div className={styles.timelineTop}>
                <time dateTime={location.created_at || undefined}>{shortDate(location.created_at)}</time>
                <span className={`${styles.eventBadge} ${styles.created}`}>ผู้สร้าง</span>
              </div>
              <span className={styles.person}><BsPersonCircle size={17} aria-hidden="true" /><strong>{location.created_by?.trim() || "—"}</strong></span>
            </li>
            <li>
              <div className={styles.timelineTop}>
                <time dateTime={location.updated_at || undefined}>{shortDate(location.updated_at)}</time>
                <span className={`${styles.eventBadge} ${styles.updated}`}>ผู้แก้ไข</span>
              </div>
              <span className={styles.person}><BsPersonCircle size={17} aria-hidden="true" /><strong>{location.updated_by?.trim() || "—"}</strong></span>
            </li>
          </ol>
        </section>
      </div>
    </section>
  </div>;
}
