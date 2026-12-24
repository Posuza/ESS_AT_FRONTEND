import { useEffect, useRef, useState } from "react";
import { CircleAlert, CircleCheck, ImageOff, MapPin, X } from "lucide-react";
import { BsCalendar2Fill, BsPersonCircle } from "react-icons/bs";

import MapDisplay from "@/components/Maps/MapDisplay";
import { resolveMapColor } from "@/components/Maps/mapGeometry";
import { API_ORIGIN } from "@/lib/api";
import { attendanceService, type AttendanceArea } from "@/services/attendance.service";
import { currentManagementArea } from "@/services/managementAccess.service";
import type { AttendanceAllowedLocation, AttendanceRecordDetail } from "@/types/users/attendance";

import styles from "./AttendanceRecordDetailModal.module.css";

type Props = {
  timeRecordId: string;
  scope: "self" | "authorized" | "team";
  onClose: () => void;
  viewerEmployeeCode?: string;
  viewerDisplayName?: string;
};

type Coordinates = { lat: number; lng: number };
const MISSING_COORDINATES = "--.------, ---.------";
const MISSING_SCHEDULE = "- - - - -";

function validCoordinates(lat: number | null, lng: number | null): Coordinates | null {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 85 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

function photoUrl(value: string): string {
  if (/^(?:data:|blob:|https?:\/\/)/i.test(value)) return value;
  const origin = new URL(API_ORIGIN).origin;
  return `${origin}/${value.replace(/^\/+/, "")}`;
}

function displayWorkDate(value: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return value;
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${Number(match[3])} ${months[Number(match[2]) - 1]} ${Number(match[1]) + 543}`;
}

function displayPunchTime(value: string | null, workDate: string): string {
  if (!value) return `${displayWorkDate(workDate)} · --:--`;
  const timestamp = /^(\d{4}-\d{2}-\d{2})[T ](\d{1,2}:\d{2})/.exec(value);
  if (timestamp) return `${displayWorkDate(timestamp[1])} · ${timestamp[2].padStart(5, "0")}`;
  const clock = /^(\d{1,2}:\d{2})/.exec(value);
  return `${displayWorkDate(workDate)} · ${clock ? clock[1].padStart(5, "0") : value}`;
}

function timeWarning(kind: "checkin" | "checkout", actual: string | null, scheduled: string | null): string | null {
  const actualClock = actual?.match(/\d{1,2}:\d{2}/)?.[0];
  const scheduledClock = scheduled?.match(/\d{1,2}:\d{2}/)?.[0];
  if (!actualClock || !scheduledClock) return null;
  const minutes = (clock: string) => { const [hour, minute] = clock.split(":").map(Number); return hour * 60 + minute; };
  if (kind === "checkin" && minutes(actualClock) > minutes(scheduledClock)) return "เข้าสาย";
  if (kind === "checkout" && minutes(actualClock) < minutes(scheduledClock)) return "ออกก่อนเวลา";
  return null;
}

function TimeWithPhotos({ label, time, photos, kind, scheduled, locationName, workDate, remark, latest, recorded, allowed, onOpenPhoto }: {
  label: string;
  time: string | null;
  photos: string[];
  kind: "checkin" | "checkout";
  scheduled: string | null;
  locationName: string | null;
  workDate: string;
  remark: string | null;
  latest: boolean;
  recorded: Coordinates | null;
  allowed: AttendanceAllowedLocation | null;
  onOpenPhoto: (src: string, label: string) => void;
}) {
  const warning = timeWarning(kind, time, scheduled);
  return (
    <li className={styles.timeCard}>
      <span className={`${styles.timelineDot} ${time && latest ? kind === "checkin" ? styles.checkinDot : styles.checkoutDot : ""}`} aria-hidden="true" />
      <div className={styles.timeText}>
        {time ? <time className={styles.timeValue} dateTime={time}>{displayPunchTime(time, workDate)}</time>
          : <span className={styles.timePlaceholder}>{displayPunchTime(null, workDate)}</span>}
        <b className={time ? kind === "checkin" ? styles.checkinBadge : styles.checkoutBadge : styles.pendingBadge}>{label}</b>
      </div>
      <div className={styles.timeCardContent}>
        <div className={styles.punchEvidence}>
          {photos.length > 0 ? <div className={styles.inlinePhotos} aria-label={`รูป${label}`}>
            {photos.map((value, index) => (
              <button
                type="button"
                className={styles.photoButton}
                key={`${value}-${index}`}
                onClick={() => onOpenPhoto(photoUrl(value), `รูป${label} รูปที่ ${index + 1}`)}
                aria-label={`ขยายรูป${label} รูปที่ ${index + 1}`}
              >
                <ImageOff size={17} aria-hidden="true" />
                <img src={photoUrl(value)} alt={`รูป${label} รูปที่ ${index + 1}`} loading="lazy"
                  onError={(event) => { event.currentTarget.style.display = "none"; }} />
              </button>
            ))}
          </div> : <span className={styles.photoPlaceholder} aria-label={`ไม่มีรูป${label}`}><ImageOff size={17} aria-hidden="true" /></span>}
          <span className={styles.punchDetails}>
            {scheduled && <span title="เวลากะ">{scheduled}<span className={warning ? styles.timeWarning : undefined}>{warning ? ` (${warning})` : ""}</span></span>}
            <span className={styles.punchLocation}>
              <MapPin size={13} aria-hidden="true" />
              {recorded ? <span className={styles.punchCoordinates}>{recorded.lat.toFixed(6)}, {recorded.lng.toFixed(6)}</span>
                : <span className={styles.punchMissingCoordinates}>{MISSING_COORDINATES}</span>}
              <span className={styles.punchPlaceBadge}>{locationName || "ไม่ระบุสถานที่"}</span>
            </span>
          </span>
        </div>
        <p className={`${styles.punchRemark} ${remark?.trim() ? "" : styles.punchRemarkEmpty}`}>
          {remark?.trim() || "ไม่มีหมายเหตุ"}
        </p>
      </div>
      <div className={styles.eventMap}>
        <LocationCard kind={kind} recorded={recorded} allowed={allowed} />
      </div>
    </li>
  );
}

function PhotoPreview({ src, label, onClose }: { src: string; label: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    const dismiss = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.stopPropagation(); onClose(); }
    };
    document.addEventListener("keydown", dismiss, true);
    return () => { document.removeEventListener("keydown", dismiss, true); previousFocus?.focus(); };
  }, [onClose]);
  return <div className={styles.photoPreviewBackdrop} role="presentation"
    onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className={styles.photoPreviewDialog} role="dialog" aria-modal="true" aria-label={label}>
      <button ref={closeRef} type="button" className={styles.photoPreviewClose} onClick={onClose} aria-label="ปิดรูปภาพ"><X size={22} aria-hidden="true" /></button>
      <img src={src} alt={label} className={styles.photoPreviewImage} />
    </section>
  </div>;
}

function LocationCard({ kind, recorded, allowed }: {
  kind: "checkin" | "checkout";
  recorded: Coordinates | null;
  allowed: AttendanceAllowedLocation | null;
}) {
  const office = allowed ? validCoordinates(allowed.latitude, allowed.longitude) : null;
  const mapCenter = office ?? recorded;
  const statusColor = "#1e5079";
  return <article className={styles.mapCard} aria-label={`แผนที่${kind === "checkin" ? "เข้างาน" : "ออกงาน"}`}>
    {mapCenter ? <>
      <MapDisplay latitude={mapCenter.lat} longitude={mapCenter.lng}
        radiusMeter={office ? allowed?.radius_meter ?? 0 : 0}
        graceMeter={office ? allowed?.grace_meter ?? 0 : 0}
        statusColor={statusColor}
        showSitePin={Boolean(office)} recordedPoint={recorded} height={215} compact />
      <div className={styles.mapLegend}>
        {office && <span><i className={styles.officeKey} style={{ backgroundColor: resolveMapColor(statusColor) }} />พื้นที่ที่อนุญาต</span>}
        <span><i className={styles.recordedKey} />จุดที่บันทึกจริง</span>
      </div>
    </> : <div className={styles.noMap}>ไม่มีพิกัดสำหรับแสดงแผนที่</div>}
  </article>;
}

export default function AttendanceRecordDetailModal({ timeRecordId, scope, onClose, viewerEmployeeCode, viewerDisplayName }: Props) {
  const attendanceArea: AttendanceArea = scope === "self" ? "personal" : scope === "team" ? "team" : currentManagementArea();
  const [detail, setDetail] = useState<AttendanceRecordDetail | null>(null);
  const [error, setError] = useState("");
  const [photoPreview, setPhotoPreview] = useState<{ src: string; label: string } | null>(null);
  const checkoutEvents = detail?.checkout_events ?? [];
  const employeeName = detail?.employee_name?.trim() ||
    (viewerEmployeeCode === detail?.employee_code ? viewerDisplayName?.trim() : "");

  useEffect(() => {
    let cancelled = false;
    attendanceService.getRecordDetail(timeRecordId, attendanceArea)
      .then((result) => { if (!cancelled) setDetail(result); })
      .catch((reason: unknown) => {
        if (!cancelled) setError(reason instanceof Error ? reason.message : "โหลดรายละเอียดไม่สำเร็จ");
      });
    return () => { cancelled = true; };
  }, [attendanceArea, timeRecordId]);

  return <>
    <div className={styles.backdrop} role="presentation" onMouseDown={onClose}>
      <section className={styles.modal} role="dialog" aria-modal="true" aria-labelledby="record-detail-title" onMouseDown={(event) => event.stopPropagation()}>
        <header className={styles.header}>
          <div className={styles.headerTitle}>
            <span className={styles.headerIcon} aria-hidden="true">
              <BsCalendar2Fill className={styles.calendarIcon} />
              <span className={styles.calendarDay}>Thu</span>
              <CircleCheck className={styles.calendarCheck} />
            </span>
            <div className={styles.headerHeading}>
              <h2 id="record-detail-title">รายละเอียดการลงเวลา</h2>
              {detail && <span className={styles.headerDate}>{displayWorkDate(detail.work_date)}</span>}
            </div>
          </div>
          <button type="button" className={styles.close} onClick={onClose} aria-label="ปิด"><X size={20} /></button>
        </header>
        <div className={styles.body}>
        {error && <p className={styles.error} role="alert">{error}</p>}
        {!detail && !error && <p className={styles.loading}>กำลังโหลด...</p>}
        {detail && <>
          <div className={styles.summary}>
            <div className={styles.scheduleCard}>
              <div className={styles.scheduleHeading}>
                <b>ตารางงาน:</b>
                <strong className={!detail.schedule_name ? styles.missingScheduleValue : undefined}>{detail.schedule_name || MISSING_SCHEDULE}</strong>
              </div>
              <div className={styles.shiftRow}>
                <b>กะ:</b>
                <div className={styles.scheduleTimes}>
                  <b className={styles.scheduleStartLabel}>เข้างาน</b>
                  <b className={styles.scheduleEndLabel}>ออกงาน</b>
                  <span className={`${styles.scheduleShiftName} ${!detail.shift_name ? styles.missingScheduleValue : ""}`}>({detail.shift_name || MISSING_SCHEDULE})</span>
                  <strong className={styles.scheduleStartTime}>({detail.scheduled_start ?? "--:--"}</strong>
                  <span className={styles.scheduleTimeLine} aria-hidden="true" />
                  <strong className={styles.scheduleEndTime}>{detail.scheduled_end ?? "--:--"})</strong>
                </div>
              </div>
            </div>
            <div className={styles.employeeCard}>
              <span className={styles.employeeAvatar} aria-hidden="true"><BsPersonCircle size={27} /></span>
              <div className={styles.employeeMeta}>
                <b>พนักงาน:</b>
                <strong>{detail.employee_code}{employeeName ? ` - ${employeeName}` : ""}</strong>
                {detail.position_name?.trim() && <span className={styles.employeePosition}>{detail.position_name.trim()}</span>}
              </div>
            </div>
          </div>

          <section className={styles.eventsSection} aria-label="เวลาเข้าและออกพร้อมตำแหน่งลงเวลา">
          <h3>เวลาเข้าและออก</h3>
          <ol className={styles.punchTimeline}>
            <TimeWithPhotos label="เข้างาน" kind="checkin" time={detail.checkin} photos={detail.images_checkin ?? []}
              scheduled={detail.scheduled_start} locationName={detail.checkin_location_name ?? detail.checkin_location?.location_name ?? null}
              workDate={detail.work_date} remark={detail.checkin_remark} latest={Boolean(detail.checkin) && !detail.checkout && checkoutEvents.length === 0}
              recorded={validCoordinates(detail.checkin_lat, detail.checkin_lng)} allowed={detail.checkin_location}
              onOpenPhoto={(src, label) => setPhotoPreview({ src, label })} />
            {checkoutEvents.length > 0 ? checkoutEvents.map((event, index) =>
              <TimeWithPhotos key={event.id} label="ออกงาน" kind="checkout" time={event.checkout}
                photos={event.image_path ? [event.image_path] : []}
                scheduled={detail.scheduled_end} locationName={event.checkout_location_name ?? event.checkout_location?.location_name ?? null}
                workDate={detail.work_date} remark={event.checkout_remark} latest={index === checkoutEvents.length - 1}
                recorded={validCoordinates(event.checkout_lat, event.checkout_lng)} allowed={event.checkout_location}
                onOpenPhoto={(src, label) => setPhotoPreview({ src, label })} />
            ) : <TimeWithPhotos label="ออกงาน" kind="checkout" time={detail.checkout} photos={detail.images_checkout ?? []}
              scheduled={detail.scheduled_end} locationName={detail.checkout_location_name ?? detail.checkout_location?.location_name ?? null}
              workDate={detail.work_date} remark={detail.checkout_remark} latest={Boolean(detail.checkout)}
              recorded={validCoordinates(detail.checkout_lat, detail.checkout_lng)} allowed={detail.checkout_location}
              onOpenPhoto={(src, label) => setPhotoPreview({ src, label })} />}
          </ol>
          </section>

          <p className={styles.approvalNotice}>
            <CircleAlert size={16} aria-hidden="true" />
            <span>รายการนี้ยังไม่มีคำขอแก้ไขเวลา/ใบลา/WFH ที่เชื่อมกับระบบอนุมัติจริง</span>
          </p>
        </>}
        </div>
      </section>
    </div>
    {photoPreview && <PhotoPreview src={photoPreview.src} label={photoPreview.label} onClose={() => setPhotoPreview(null)} />}
  </>;
}
