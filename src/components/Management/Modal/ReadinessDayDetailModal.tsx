import DismissibleNotice from "@/components/Management/DismissibleNotice";
// ESS_MUTED_EMPTY_PUNCH_V1
import { useEffect, useRef, useState } from "react";
import { MapPinOff, CircleAlert, ImageOff, MapPin, X } from "lucide-react";
import RecordLocationMapModal from "@/components/Attendance/Modal/RecordLocationMapModal";
import ReadinessListLoadingSm from "@/components/LoadingLayout/ReadinessListLoadingSm";
import { API_ORIGIN } from "@/lib/api";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import { workReadinessListService, type ReadinessSource } from "@/services/workReadinessList.service";
import type { AttendanceAllowedLocation } from "@/types/users/attendance";
import type { ReadyEmployee, ReadyEmployeeDayDetail } from "@/types/users/workReadinessList";
import styles from "./ReadinessDayDetailModal.module.css";

type Props = {
  employee: ReadyEmployee;
  workDate: string;
  source: ReadinessSource;
  onClose: () => void;
};

type SelectedLocation = {
  kind: "checkin" | "checkout";
  location: AttendanceAllowedLocation;
  recordedLocationName: string | null;
  recordedPosition: { lat: number; lng: number } | null;
};

function displayDate(value: string): string {
  return new Date(`${value}T12:00:00+07:00`).toLocaleDateString("th-TH", {
    timeZone: "Asia/Bangkok", day: "numeric", month: "short", year: "numeric",
  });
}

function displayTimestamp(value: string): string {
  return new Date(value).toLocaleString("th-TH", {
    timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short",
  });
}

function recordedPosition(lat: number | null, lng: number | null): { lat: number; lng: number } | null {
  if (lat === null || lng === null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

function photoUrl(path: string): string {
  if (/^(?:data:|blob:|https?:\/\/)/i.test(path)) return path;
  return `${new URL(API_ORIGIN).origin}/${path.replace(/^\/+/, "")}`;
}

// ESS_READINESS_PHOTO_PREVIEW_V1
function PunchPhoto({ path, label, onOpen }: { path: string | null; label: string; onOpen: (src: string, label: string) => void }) {
  return <button
    type="button"
    className={styles.punchPhoto}
    disabled={!path}
    onClick={() => { if (path) onOpen(photoUrl(path), label); }}
    aria-label={path ? `ดูภาพขนาดใหญ่: ${label}` : `ไม่มี${label}`}
    title={path ? `ดูภาพขนาดใหญ่: ${label}` : undefined}
  >
    <ImageOff size={19} aria-hidden="true" />
    {path && <img src={photoUrl(path)} alt={label} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} />}
  </button>;
}

export default function ReadinessDayDetailModal({ employee, workDate, source, onClose }: Props) {
  const [detail, setDetail] = useState<ReadyEmployeeDayDetail | null>(null);
  const [error, setError] = useState("");
  const [selectedLocation, setSelectedLocation] = useState<SelectedLocation | null>(null);
  const [photoPreview, setPhotoPreview] = useState<{ src: string; label: string } | null>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    closeRef.current?.focus();
    return () => {
      previousFocus?.focus();
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (photoPreview) setPhotoPreview(null);
      else if (selectedLocation) setSelectedLocation(null);
      else onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose, selectedLocation, photoPreview]);

  useEffect(() => {
    let active = true;
    withMinimumLoadingTime(workReadinessListService.getDayDetail(source, employee.employee_code, workDate))
      .then((result) => { if (active) setDetail(result); })
      .catch((reason: unknown) => {
        if (active) setError(reason instanceof Error ? reason.message : "โหลดรายละเอียดไม่สำเร็จ");
      });
    return () => { active = false; };
  }, [source, employee.employee_code, workDate]);

  // ESS_MODAL_SINGLE_TIMELINE_V1
  // Keep every saved checkout log; do not duplicate the parent latest-checkout summary.
  const bangkokStamp = (value: string): number => {
    const normalized = value.replace(" ", "T");
    return Date.parse(/(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized) ? normalized : `${normalized}+07:00`);
  };
  type TimelineItem = {
    key: string;
    at: number;
    kind: "ready" | "checkin" | "checkout";
    value: string | null;
    status?: "READY" | "NOT_READY";
    remark: string | null;
    photo?: string | null;
    scheduled?: string | null;
    locationName?: string | null;
    location?: AttendanceAllowedLocation;
    lat?: number | null;
    lng?: number | null;
  };
  const timelineItems: TimelineItem[] = [];
  if (detail) {
    for (const event of detail.readiness_events) {
      timelineItems.push({
        key: `ready-${event.readiness_id}`,
        at: bangkokStamp(event.submitted_at),
        kind: "ready", value: event.submitted_at,
        status: event.status, remark: event.remark,
      });
    }
    if (detail.attendance_access) {
      for (const record of detail.attendance_records) {
        if (record.checkin) {
          timelineItems.push({
            key: `${record.time_record_id}-checkin`, at: bangkokStamp(record.checkin),
            kind: "checkin", value: record.checkin,
            photo: record.checkin_image, remark: record.checkin_remark,
            scheduled: record.scheduled_start,
            locationName: record.checkin_location_name, location: record.checkin_location,
            lat: record.checkin_lat, lng: record.checkin_lng,
          });
        }
        const checkoutLogs = record.checkout_events ?? [];
        if (checkoutLogs.length > 0) {
          for (const log of checkoutLogs) {
            timelineItems.push({
              key: `checkout-log-${log.id}`, at: bangkokStamp(log.checkout),
              kind: "checkout", value: log.checkout,
              photo: log.image_path, remark: log.checkout_remark,
              scheduled: record.scheduled_end,
              locationName: log.checkout_location_name, location: log.checkout_location,
              lat: log.checkout_lat, lng: log.checkout_lng,
            });
          }
        } else if (record.checkout) {
          // Legacy fallback only when no append-only checkout events exist.
          timelineItems.push({
            key: `${record.time_record_id}-checkout-legacy`, at: bangkokStamp(record.checkout),
            kind: "checkout", value: record.checkout,
            photo: record.checkout_image, remark: record.checkout_remark,
            scheduled: record.scheduled_end,
            locationName: record.checkout_location_name, location: record.checkout_location,
            lat: record.checkout_lat, lng: record.checkout_lng,
          });
        }
      }
    }
  }
  // ESS_MODAL_ACTIVITY_SLOTS_V1
  if (timelineItems.length > 0) {
    if (!timelineItems.some((item) => item.kind === "checkin")) {
      timelineItems.push({
        key: "placeholder-checkin",
        at: Infinity,
        kind: "checkin",
        value: null,
        remark: null,
        photo: null,
      });
    }

    if (!timelineItems.some((item) => item.kind === "checkout")) {
      timelineItems.push({
        key: "placeholder-checkout",
        at: Infinity,
        kind: "checkout",
        value: null,
        remark: null,
        photo: null,
      });
    }
  }

  timelineItems.sort((a, b) => a.at - b.at);

  // ESS_LATEST_EVENT_DOT_V1
  // Ignore empty Check In / Check Out placeholders.
  const latestActualKey = timelineItems
    .filter((item) => Boolean(item.value) && Number.isFinite(item.at))
    .slice(-1)[0]?.key;

  // Dates are checked in Bangkok time; overnight scheduled-end dates are derived
  // from the schedule, not compared as plain HH:mm strings.
  const warningFor = (item: TimelineItem): string | null => {
    if (!item.value || !item.scheduled || item.kind === "ready") return null;
    const scheduled = item.scheduled.match(/\b(\d{1,2}):(\d{2})\b/);
    if (!scheduled) return null;
    const hm = `${scheduled[1].padStart(2, "0")}:${scheduled[2]}`;
    let expected = Date.parse(`${workDate}T${hm}:00+07:00`);
    if (item.kind === "checkout") {
      const rec = detail?.attendance_records.find((record) =>
        (record.checkout_events ?? []).some((log) => `checkout-log-${log.id}` === item.key)
        || `${record.time_record_id}-checkout-legacy` === item.key
      );
      const start = rec?.scheduled_start?.match(/\b(\d{1,2}):(\d{2})\b/);
      if (start && Number(scheduled[1]) * 60 + Number(scheduled[2]) <=
          Number(start[1]) * 60 + Number(start[2])) expected += 86400000;
    }
    if (!Number.isFinite(expected) || !Number.isFinite(item.at)) return null;
    if (item.kind === "checkin" && item.at > expected) return "เข้าสาย";
    if (item.kind === "checkout" && item.at < expected) return "ออกก่อนเวลา";
    return null;
  };
  const organization = [employee.field_name, employee.department_name, employee.division_name, employee.zone_name, employee.route_name]
    .filter(Boolean).join(" / ") || "ไม่ระบุหน่วยงาน";

  return <div className={styles.backdrop} role="presentation" onMouseDown={(event) => {
    if (event.target === event.currentTarget) onClose();
  }}>
    <section className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="readiness-day-title">
      <header className={styles.header}>
        <h2 id="readiness-day-title">รายละเอียดพร้อมปฏิบัติงาน</h2>
        <button ref={closeRef} type="button" className={styles.close} onClick={onClose} aria-label="ปิดรายละเอียด"><X size={20} aria-hidden="true" /></button>
        <p className={styles.headerName}>{employee.employee_code} · {employee.first_name} {employee.last_name}</p>
        <time className={styles.date} dateTime={workDate}>{displayDate(workDate)}</time>
      </header>

      {error && <DismissibleNotice className={styles.error} role="alert" message={error}>{error}</DismissibleNotice>}
      {!detail && !error && <div className={styles.content}>
        <div className={`${styles.detailPanel} ${employee.status === "READY" ? styles.panelReady : employee.status === "NOT_READY" ? styles.panelNotReady : styles.panelWaiting}`}>
          <ReadinessListLoadingSm variant="detail" />
          <div className={styles.organization}><span>หน่วยงาน</span><strong>{organization}</strong></div>
        </div>
      </div>}
      {detail && <div className={styles.content}>
        <div className={`${styles.detailPanel} ${employee.status === "READY" ? styles.panelReady : employee.status === "NOT_READY" ? styles.panelNotReady : styles.panelWaiting}`}>
          {detail.readiness_events.length === 0 && (
            <p className={styles.noReadiness}><CircleAlert size={16} aria-hidden="true" /><span>ยังไม่มีการยืนยันในวันที่เลือก</span></p>
          )}
          {timelineItems.length > 0 && <div className={styles.timeline} role="list" aria-label="ประวัติความพร้อมและการลงเวลา เรียงจากเก่าไปใหม่">
            {timelineItems.map((item) => {
              const punch = item.kind !== "ready";
              const isCheckin = item.kind === "checkin";
              const warning = warningFor(item);
              const locationName = item.locationName || item.location?.location_name;
              const location: AttendanceAllowedLocation = {
                location_id: item.location?.location_id ?? null,
                location_type: item.location?.location_type ?? "UNSPECIFIED",
                location_name: locationName || "ไม่ระบุสถานที่",
                latitude: item.location?.latitude ?? item.lat ?? null,
                longitude: item.location?.longitude ?? item.lng ?? null,
                radius_meter: item.location?.radius_meter ?? null,
                grace_meter: item.location?.grace_meter ?? null,
                location_detail: item.location?.location_detail ?? null,
                allowed_actions: item.location?.allowed_actions ?? [isCheckin ? "CHECKIN" : "CHECKOUT"],
              };
              return <div key={item.key} className={`${styles.timelineEntry} ${isCheckin ? styles.timelineCheckin : item.kind === "checkout" ? styles.timelineCheckout : ""} ${item.key === latestActualKey ? styles.timelineLatestActual : ""}`} role="listitem">
                <div className={styles.timelineHeading}>
                  {item.value
                    ? <time dateTime={item.value}>
                        {displayTimestamp(new Date(item.at).toISOString())}
                      </time>
                    : <span className={styles.timelinePlaceholder}>{new Date(`${workDate}T12:00:00+07:00`)
      .toLocaleDateString("th-TH", {
        timeZone: "Asia/Bangkok",
        day: "numeric",
        month: "short",
        year: "numeric"
      })} --:--</span>}
                  <span className={`${styles.status} ${item.kind === "ready" ? (item.status === "READY" ? styles.ready : styles.notReady) : !item.value ? styles.punchPlaceholderBadge : isCheckin ? styles.punchCheckinBadge : styles.punchCheckoutBadge}`}>
                    {item.kind === "ready" ? (item.status === "READY" ? "พร้อมปฏิบัติงาน" : "ไม่พร้อมปฏิบัติงาน") : isCheckin ? "เข้างาน" : "ออกงาน"}
                  </span>
                </div>
                {punch && <div className={styles.timelinePunchEvidence}>
                  <PunchPhoto path={item.photo ?? null} label={isCheckin ? "รูปเวลาเข้า" : "รูปเวลาออก"} onOpen={(src, label) => setPhotoPreview({ src, label })} />
                  <span className={styles.timelinePunchDetails}>
                    {(item.scheduled || !item.value) && <span className={styles.timelineShiftTime}>
                      {item.value ? item.scheduled : "--:--"}
                      {warning && <span className={styles.timelineTimeWarning}> ({warning})</span>}
                    </span>}
                    {locationName ? <button type="button" className={styles.timelineLocationButton}
                      onClick={() => setSelectedLocation({
                        kind: isCheckin ? "checkin" : "checkout",
                        location,
                        recordedLocationName: item.locationName ?? null,
                        recordedPosition: recordedPosition(item.lat ?? null, item.lng ?? null),
                      })}>
                      <MapPin size={13} strokeWidth={1.8} aria-hidden="true" />
                      <span>{locationName}</span>
                    </button> : <span className={styles.locationMissing}><MapPinOff size={13} strokeWidth={1.8} aria-hidden="true" /><span>--------</span></span>}
                  </span>
                </div>}
                {item.remark?.trim() && <p className={styles.timelineRemark}>{item.remark.trim()}</p>}
              </div>;
            })}
          </div>}
          <div className={styles.organization}><span>หน่วยงาน</span><strong>{organization}</strong></div>
        </div>
      </div>}
    </section>
      {photoPreview && <div className={styles.photoPreviewBackdrop} role="presentation"
        onMouseDown={(event) => { if (event.target === event.currentTarget) setPhotoPreview(null); }}>
        <section className={styles.photoPreviewDialog} role="dialog" aria-modal="true" aria-label={photoPreview.label}>
          <button type="button" autoFocus className={styles.photoPreviewClose}
            onClick={() => setPhotoPreview(null)} aria-label="ปิดรูปภาพ"><X size={22} aria-hidden="true" /></button>
          <img src={photoPreview.src} alt={photoPreview.label} className={styles.photoPreviewImage} />
        </section>
      </div>}
    {selectedLocation && <RecordLocationMapModal
      key={`${selectedLocation.kind}-${selectedLocation.location.location_id ?? "unregistered"}`}
      location={selectedLocation.location}
      recordedLocationName={selectedLocation.recordedLocationName}
      recordedPosition={selectedLocation.recordedPosition}
      kind={selectedLocation.kind}
      onClose={() => setSelectedLocation(null)}
    />}
  </div>;
}
