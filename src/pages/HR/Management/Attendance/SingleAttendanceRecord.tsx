import RowActionsMenu from "@/components/Management/RowActionsMenu";
import { Pencil, History, Trash2 } from "lucide-react";
import AttendanceCorrectionPage from "./AttendanceCorrectionPage";
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, ChevronLeft, ChevronRight, ChevronUp, CircleAlert, CircleCheck, CircleEllipsis, CircleSlash, CircleX, ImageOff, MapPin, MapPinOff, X } from "lucide-react";
import CalendarDateIcon from "@/components/DatePicker/CalendarDateIcon";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import Header from "@/layout/Header";
import api, { API_ORIGIN } from "@/lib/api";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import { attendanceService, type AttendanceArea } from "@/services/attendance.service";
import { currentManagementArea } from "@/services/managementAccess.service";
import { siteLocationService } from "@/services/siteLocation.service";
import { useStore } from "@/store/store";
import type { AttendanceAllowedLocation, AttendanceRecord, AttendanceRecordDetail, AttendanceRecordsResponse } from "@/types/users/attendance";
import type { SiteLocation } from "@/types/admin/siteLocation";
import AttendanceRecordDetailModal from "@/components/Attendance/Modal/AttendanceRecordDetailModal";
import BoxItemLoadingLayoutLg from "@/components/LoadingLayout/BoxItemLoadingLayoutLg";
import BoxItemLoadingLayoutSm from "@/components/LoadingLayout/BoxItemLoadingLayoutSm";
import PaginationLoadingLayout from "@/components/LoadingLayout/PaginationLoadingLayout";
import TablePagination from "@/components/TablePagination";
import AttendanceSelfRecordDetailLoading from "@/components/LoadingLayout/AttendanceSelfRecordDetailLoading";
import styles from "./SingleAttendanceRecord.module.css";

// ESS_HR_REPORT_UI_V4
type CancelledAttendance = { emp_shift_code: string; work_date: string; shift_name: string | null; time_record_code: string | null; checkin: string | null; checkout: string | null; is_void: number | null; void_enabled: boolean };
type Props = {
  empCode: string;
  displayName: string;
  employeeCode: string;
  employeeName: string;
  initialDateRange?: { from: string; to: string };
  embedded?: boolean;
  attendanceArea?: AttendanceArea;
  onBack: () => void;
};

const statusLabels: Record<AttendanceRecord["status"], string> = {
  RECORDED: "บันทึกแล้ว",
  OPEN: "ยังไม่บันทึกเวลาออก",
  MISSING_CHECKIN: "ไม่มีเวลาเข้า",
  MISSING_PUNCH: "ไม่มีบันทึกเวลา",
  UPCOMING: "รอลงเวลา",
  OFF: "วันหยุดตามตาราง",
  HOLIDAY: "วันหยุดบริษัท",
};

const attendanceFlagLabels: Record<AttendanceRecord["attendance_flags"][number], string> = {
  WFH: "ทำงานที่บ้าน",
  LATE: "เข้าสาย",
  EARLY: "ออกก่อนเวลา",
  MISSING_CHECKIN: "ไม่มีเวลาเข้า",
  MISSING_CHECKOUT: "ไม่มีเวลาออก",
  MISSING_PUNCH: "ไม่มีบันทึกเวลา",
  UPCOMING: "รอลงเวลา",
  ON_TIME: "ปกติ",
};

function resultLabel(record: AttendanceRecord): string {
  // Future scheduled days have not arrived yet.
  if (record.status === "UPCOMING" && record.work_date > bangkokToday()) {
    return "วันข้างหน้า";
  }
  if (record.day_type === "OFF" || record.day_type === "HOLIDAY") return statusLabels[record.status];
  const flags = record.attendance_flags ?? [];
  if (flags.includes("MISSING_PUNCH")) return "ไม่มีบันทึกเวลา";
  if (flags.includes("UPCOMING")) return "รอลงเวลา";
  if (record.status === "RECORDED") {
    if (flags.some((flag) => flag === "LATE" || flag === "EARLY" || flag.startsWith("MISSING"))) return "ผิดปกติ";
    return "ปกติ";
  }
  if (flags.includes("MISSING_CHECKIN") || flags.includes("MISSING_CHECKOUT")) return "ผิดปกติ";
  return statusLabels[record.status];
}

function resultCellClass(record: AttendanceRecord): string {
  // ESS_DESKTOP_STATUS_BY_RESULT_V8
  const label = resultLabel(record);

  if (record.day_type === "OFF") {
    return `${styles.resultCell} ${styles.resultCellOff}`;
  }

  // Displayed result determines the color first.
  if (label === "ผิดปกติ") {
    return `${styles.resultCell} ${styles.resultCellAbnormal}`;
  }

  if (label === "ปกติ") {
    return `${styles.resultCell} ${styles.resultCellGood}`;
  }

  if (label === "ไม่มีบันทึกเวลา" || label === "ไม่มีเวลาเข้า") {
    return `${styles.resultCell} ${styles.resultCellAttention}`;
  }

  // Waiting, upcoming, holidays and other pending states.
  return `${styles.resultCell} ${styles.resultCellPending}`;
}

function recordKey(record: AttendanceRecord): string {
  return `${record.employee_code}-${record.work_date}-${record.time_record_id ?? record.emp_shift_code ?? "schedule"}`;
}

function siteForPopup(site: SiteLocation, fallback: AttendanceAllowedLocation): AttendanceAllowedLocation {
  return {
    location_id: site.location_id ?? site.site_location_id ?? fallback.location_id,
    location_type: "SPECIFIED",
    location_name: site.location_name,
    latitude: Number(site.latitude),
    longitude: Number(site.longitude),
    radius_meter: site.radius_meter,
    grace_meter: site.grace_meter,
    location_detail: site.location_detail ?? null,
    allowed_actions: fallback.allowed_actions,
  };
}

type CardBadge = "waiting" | "unfinished" | "missing" | "recorded" | "off";

function CircleFadingCheckIcon() {
  return <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 2a10 10 0 0 1 7.4 16.7" />
    <path d="M4.7 5.4a10 10 0 0 1 1.1-1" />
    <path d="M2.5 8.9A10 10 0 0 0 2 12" />
    <path d="M2.8 16a10 10 0 0 0 2.4 3.3" />
    <path d="M8.6 21.4a10 10 0 0 0 7.7-.4" />
    <path d="m8 12 3 3 5-6" />
  </svg>;
}

function cardBadge(record: AttendanceRecord): CardBadge | null {
  if (record.status === "UPCOMING") return "waiting";
  if (record.status === "OPEN") return "unfinished";
  if (record.status === "MISSING_PUNCH" || record.status === "MISSING_CHECKIN") return "missing";
  if (record.status === "RECORDED" || record.checkin || record.checkout) return "recorded";
  if (record.day_type === "OFF") return "off";
  return null;
}

// ESS_ACTUAL_SHIFT_REPORT_CLEANUP_V1
function scheduleLabel(record: AttendanceRecord) {
  const times = record.scheduled_start && record.scheduled_end
    ? `${record.scheduled_start}–${record.scheduled_end}` : "";
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", gap: 2, maxWidth: "100%", minWidth: 0, verticalAlign: "middle", lineHeight: 1.35 }}>
      {record.shift_name && <span style={{ whiteSpace: "normal", overflowWrap: "anywhere", fontWeight: 600 }}>{record.shift_name}</span>}
      {times && <span style={{ whiteSpace: "nowrap", fontSize: "0.9em", fontWeight: 400 }}>{times}</span>}
      {!record.shift_name && !times && "—"}
    </span>
  );
}

function noteLabel(record: AttendanceRecord, includeCheckout = true): string {
  const notes = new Map<string, string[]>();
  for (const [source, value] of [
    ["HR", record.hr_remark],
    ["เข้า", record.checkin_remark],
    ["ออก", includeCheckout ? record.checkout_remark : null],
  ] as const) {
    const note = value?.trim();
    if (!note || /^DEMO-\w+ at .+ for .+$/i.test(note)) continue;
    notes.set(note, [...(notes.get(note) ?? []), source]);
  }
  return [...notes].map(([note, sources]) => `${sources.join("/")}: ${note}`).join(" · ");
}

type DateField = "from" | "to";

const thaiDateFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  day: "numeric",
  month: "short",
  year: "numeric",
  numberingSystem: "latn",
});

const thaiMonthFormatter = new Intl.DateTimeFormat("th-TH-u-ca-buddhist", {
  month: "long",
  year: "numeric",
  numberingSystem: "latn",
});

const calendarWeekdays = ["อา", "จ", "อ", "พ", "พฤ", "ศ", "ส"];
const reportWeekdays = ["อาทิตย์", "จันทร์", "อังคาร", "พุธ", "พฤหัสบดี", "ศุกร์", "เสาร์"];
const reportMonths = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
const bangkokDateFormatter = new Intl.DateTimeFormat("en-US", { timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit" });

function bangkokToday(): string {
  const parts = bangkokDateFormatter.formatToParts(new Date());
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function parseLocalDate(value: string): Date {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

function formatLocalDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function displayPunch(value: string | null, workDate: string): string {
  if (!value) return "—";
  const time = value.match(/\b\d{2}:\d{2}\b/)?.[0] ?? value;
  return value.length > 10 && value.slice(0, 10) !== workDate ? `${time} (+1 วัน)` : time;
}

function durationHoursMinutes(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")} ชม.`;
}

function displayWeekday(workDate: string): string {
  return reportWeekdays[new Date(`${workDate}T00:00:00Z`).getUTCDay()];
}

function displayReportDate(workDate: string): string {
  const [year, month, day] = workDate.split("-").map(Number);
  return `${day}-${reportMonths[month - 1]}-${String((year + 543) % 100).padStart(2, "0")}`;
}

function photoUrl(path: string): string {
  if (/^(?:data:|https?:\/\/)/i.test(path)) return path;
  return `${new URL(API_ORIGIN).origin}/${path.replace(/^\/+/, "")}`;
}

const DEFAULT_ROWS_PER_PAGE = 30;

/** Display the photo belonging to this punch, never a photo from the other punch. */
function PunchPhoto({
  detail,
  kind,
  showEmpty,
  hasIssue,
  onOpen,
}: {
  detail?: AttendanceRecordDetail;
  kind: "checkin" | "checkout";
  showEmpty: boolean;
  hasIssue: boolean;
  onOpen: (src: string, alt: string) => void;
}) {
  const photos = kind === "checkin" ? detail?.images_checkin : detail?.images_checkout;
  const path = photos?.find(Boolean);
  if (!path) return showEmpty ? <span className={styles.punchPhotoMissing} role="img" aria-label={kind === "checkin" ? "ไม่มีรูปเวลาเข้า" : "ไม่มีรูปเวลาออก"}><ImageOff size={19} aria-hidden="true" /></span> : null;
  const src = photoUrl(path);
  const alt = kind === "checkin" ? "รูปเข้างาน" : "รูปออกงาน";
  return <button type="button" className={`${styles.punchPhotoButton} ${hasIssue ? styles.punchPhotoIssue : ""}`} onClick={() => onOpen(src, alt)} aria-label={`ขยาย${alt}`}>
    <img src={src} alt={alt} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; event.currentTarget.parentElement?.classList.add(styles.brokenPhoto); }} />
    <ImageOff size={19} className={styles.brokenPhotoIcon} aria-hidden="true" />
  </button>;
}

function PunchPhotoPreview({ src, alt, onClose }: { src: string; alt: string; onClose: () => void }) {
  const closeRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    closeRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);
  return <div className={styles.photoPreviewBackdrop} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <div className={styles.photoPreviewDialog} role="dialog" aria-modal="true" aria-label={alt}>
      <button ref={closeRef} type="button" className={styles.photoPreviewClose} onClick={onClose} aria-label="ปิดรูป"><X size={22} /></button>
      <img src={src} alt={alt} className={styles.photoPreviewImage} />
    </div>
  </div>;
}

type RemarkPopup = { kind: "checkin" | "checkout"; remark: string; hasRemark: boolean; hasIssue: boolean; anchor: HTMLButtonElement };
type LocationPopup = { recordId: string; kind: "checkin" | "checkout"; location: AttendanceAllowedLocation; loading: boolean; error: string };

function PunchRemarkPopover({ popup, onClose }: { popup: RemarkPopup; onClose: () => void }) {
  const popoverRef = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    const element = popoverRef.current;
    if (!element) return;
    const place = () => {
      const anchor = popup.anchor.getBoundingClientRect();
      const width = element.offsetWidth;
      const height = element.offsetHeight;
      const spaceBelow = window.innerHeight - anchor.bottom;
      const above = spaceBelow < height + 8 && anchor.top > spaceBelow;
      const left = Math.max(12, Math.min(anchor.left + anchor.width / 2 - width / 2, window.innerWidth - width - 12));
      const desiredTop = above ? anchor.top - height - 8 : anchor.bottom + 8;
      const top = Math.max(12, Math.min(desiredTop, window.innerHeight - height - 12));
      const arrowLeft = Math.max(20, Math.min(anchor.left + anchor.width / 2 - left, width - 20));
      element.style.left = `${left}px`;
      element.style.top = `${top}px`;
      element.style.setProperty("--remark-arrow-left", `${arrowLeft}px`);
      element.dataset.placement = above ? "above" : "below";
    };
    place();
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => { window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [popup]);
  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    popoverRef.current?.focus();
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", closeOnEscape);
    return () => { document.removeEventListener("keydown", closeOnEscape); previousFocus?.focus(); };
  }, [onClose]);
  const title = popup.kind === "checkin" ? "หมายเหตุเวลาเข้า" : "หมายเหตุเวลาออก";
  return createPortal(<div className={styles.remarkBackdrop} onPointerDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section ref={popoverRef} className={`${styles.remarkPopover} ${popup.hasRemark ? styles.remarkPresent : styles.remarkMissing} ${popup.hasIssue ? styles.remarkIssue : ""}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onPointerDown={(event) => event.stopPropagation()}>
      <div className={styles.remarkContent}><p>{popup.remark}</p></div>
    </section>
  </div>, document.body);
}

export default function SingleAttendanceRecord({ empCode, displayName, employeeCode, employeeName, initialDateRange, attendanceArea = currentManagementArea(), onBack, embedded = false }: Props) {
  const today = bangkokToday();
  const [data, setData] = useState<AttendanceRecordsResponse | null>(null);
  const authEmployee = useStore((state) => state.authEmployee);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [recordsCapped, setRecordsCapped] = useState(false);
  const reportLoading = loading || (!data && !error);
  const [smallScreen, setSmallScreen] = useState(() => typeof window !== "undefined" && window.matchMedia("(max-width: 767px)").matches);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 767px)");
    const update = () => setSmallScreen(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  // ESS_HR_ATTENDANCE_CORRECTION_V1
  // ESS_HR_ROW_ACTIONS_V2
  const [correctionOpen, setCorrectionOpen] = useState<{shift?: string; mode: "create" | "edit" | "history" | "lifecycle" | "recovery"} | null>(null);
  const [dateRange, setDateRange] = useState(() => {
    if (initialDateRange) return initialDateRange;
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const lastDay = new Date(year, now.getMonth() + 1, 0).getDate();
    return { from: `${year}-${month}-01`, to: `${year}-${month}-${String(lastDay).padStart(2, "0")}` };
  });
  const [shiftFilter, setShiftFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [cancelledRows,setCancelledRows]=useState<CancelledAttendance[]>([]);
  const [cancelledBusy,setCancelledBusy]=useState(false);
  const [cancelledError,setCancelledError]=useState("");
  const showCancelled=(attendanceArea === "hr" || attendanceArea === "admin") && statusFilter === "VOID";
  useEffect(()=>{
    if(!showCancelled || correctionOpen) return;
    let active=true;
    setCancelledBusy(true);setCancelledError("");setCancelledRows([]);
    api.get<CancelledAttendance[]>(`/hr/attendance-corrections/employees/${encodeURIComponent(employeeCode)}`,{from_date:dateRange.from,to_date:dateRange.to},{cache:"no-store"})
      .then(v=>{if(active)setCancelledRows(v.filter(r=>r.is_void===1 && Boolean(r.time_record_code)));})
      .catch(e=>{if(active)setCancelledError(e instanceof Error?e.message:String(e));})
      .finally(()=>{if(active)setCancelledBusy(false);});
    return ()=>{active=false;};
  },[showCancelled,employeeCode,dateRange.from,dateRange.to,correctionOpen]);
  const [activeDatePicker, setActiveDatePicker] = useState<DateField | null>(null);
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const fromPickerRef = useRef<HTMLDivElement>(null);
  const toPickerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(1);
  const [rowsPerPage, setRowsPerPage] = useState(DEFAULT_ROWS_PER_PAGE);
  const [expandedRecordId, setExpandedRecordId] = useState<string | null>(null);
  const [expandedLoadingKey, setExpandedLoadingKey] = useState<string | null>(null);
  const expandRequestRef = useRef(0);
  const [selectedRecordId, setSelectedRecordId] = useState<string | null>(null);
  const [remarkPopup, setRemarkPopup] = useState<RemarkPopup | null>(null);
  const [photoPreview, setPhotoPreview] = useState<{ src: string; alt: string } | null>(null);
  const [locationPopup, setLocationPopup] = useState<LocationPopup | null>(null);
  const closeRemarkPopup = useCallback(() => setRemarkPopup(null), []);
  const [details, setDetails] = useState<Partial<Record<string, AttendanceRecordDetail>>>({});
  const toggleRecord = async (record: AttendanceRecord, key: string, expanded: boolean) => {
    const request = ++expandRequestRef.current;
    if (expanded) {
      setExpandedRecordId(null);
      setExpandedLoadingKey(null);
      return;
    }
    setExpandedRecordId(key);
    setExpandedLoadingKey(key);
    try {
      const recordId = record.time_record_id;
      const detail = await withMinimumLoadingTime(
        recordId !== null && record.image_count > 0 && !details[recordId]
          ? attendanceService.getRecordDetail(recordId, attendanceArea)
          : Promise.resolve(null),
        650,
      );
      if (detail && recordId !== null) setDetails((current) => ({ ...current, [recordId]: detail }));
    } catch {
      // The list fields can still be shown when photo details cannot be loaded.
    } finally {
      if (expandRequestRef.current === request) setExpandedLoadingKey(null);
    }
  };
  const openLocation = async (record: AttendanceRecord, kind: "checkin" | "checkout") => {
    const recordId = record.time_record_id;
    if (recordId === null) return;
    const name = kind === "checkin" ? record.checkin_location_name : record.checkout_location_name;
    if (!name) return;
    const fallback: AttendanceAllowedLocation = {
      location_id: null,
      location_type: (kind === "checkin" ? record.checkin_location_id : record.checkout_location_id) != null ? "SPECIFIED" : "UNSPECIFIED",
      location_name: name,
      latitude: null,
      longitude: null,
      radius_meter: null,
      grace_meter: null,
      location_detail: null,
      allowed_actions: [kind === "checkin" ? "CHECKIN" : "CHECKOUT"],
    };
    setLocationPopup({ recordId, kind, location: fallback, loading: true, error: "" });
    try {
      const location = await withMinimumLoadingTime((async (): Promise<AttendanceAllowedLocation | null> => {
        const locationId = kind === "checkin" ? record.checkin_location_id : record.checkout_location_id;
        if (locationId !== null && locationId !== undefined) {
          try {
            return siteForPopup(await siteLocationService.getSiteLocationById(locationId, attendanceArea), fallback);
          } catch {
            // Try the location name when the saved site ID is unavailable.
          }
        }
        if (fallback.location_type === "SPECIFIED") {
          try {
            const matches = await siteLocationService.getSiteLocations({ location_name: name, limit: 1000 }, attendanceArea);
            const site = matches.find((candidate) => candidate.location_name === name);
            if (site) return siteForPopup(site, fallback);
          } catch {
            // Fall back to the record detail response for older or unlisted sites.
          }
        }
        const detail = details[recordId] ?? await attendanceService.getRecordDetail(recordId, attendanceArea);
        if (!details[recordId]) setDetails((current) => ({ ...current, [recordId]: detail }));
        return kind === "checkin" ? detail.checkin_location : detail.checkout_location;
      })());
      setLocationPopup((current) => current?.recordId === recordId && current.kind === kind
        ? { ...current, location: location || fallback, loading: false, error: location ? "" : "ไม่พบข้อมูลสถานที่" }
        : current);
    } catch {
      setLocationPopup((current) => current?.recordId === recordId && current.kind === kind
        ? { ...current, loading: false, error: "โหลดข้อมูลสถานที่ไม่สำเร็จ" }
        : current);
    }
  };
  const openRemark = (record: AttendanceRecord, kind: "checkin" | "checkout", anchor: HTMLButtonElement) => {
    const remark = (kind === "checkin" ? record.checkin_remark : record.checkout_remark)?.trim();
    const hasIssue = kind === "checkin"
      ? record.attendance_flags?.some((flag) => flag === "LATE" || flag === "MISSING_CHECKIN" || flag === "MISSING_PUNCH")
      : record.attendance_flags?.some((flag) => flag === "EARLY" || flag === "MISSING_CHECKOUT" || flag === "MISSING_PUNCH");
    setRemarkPopup({
      kind,
      remark: remark || "ไม่มีหมายเหตุ",
      hasRemark: Boolean(remark),
      hasIssue: Boolean(hasIssue),
      anchor,
    });
  };

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError("");
    const request = attendanceArea === "personal"
      ? attendanceService.getRecords("personal", dateRange.from, dateRange.to)
      : attendanceService.getEmployeeRecords(employeeCode, dateRange.from, dateRange.to, attendanceArea);
    void withMinimumLoadingTime(request)
      .then((response) => {
        if (!cancelled) {
          setRecordsCapped(response.records.length >= 500);
          setData({ ...response, records: response.records.filter((record) => record.employee_code.toLocaleLowerCase() === employeeCode.toLocaleLowerCase()) });
        }
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setData(null);
          setError(reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ");
        }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [attendanceArea, dateRange.from, dateRange.to, employeeCode, correctionOpen]);

  useEffect(() => {
    if (!activeDatePicker) return;
    const activePicker = activeDatePicker === "from" ? fromPickerRef : toPickerRef;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!activePicker.current?.contains(event.target as Node)) setActiveDatePicker(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveDatePicker(null);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [activeDatePicker]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1);
    return Array.from({ length: 42 }, (_, index) => new Date(
      firstDay.getFullYear(),
      firstDay.getMonth(),
      index - firstDay.getDay() + 1,
    ));
  }, [calendarMonth]);

  const selectDate = (field: DateField, date: Date) => {
    const value = formatLocalDate(date);
    setDateRange((current) => field === "from"
      ? { from: value, to: current.to < value ? value : current.to }
      : { from: current.from > value ? value : current.from, to: value });
    setPage(1);
    setActiveDatePicker(null);
  };

  const renderDateField = (field: DateField, label: string) => {
    const value = dateRange[field];
    const selectedDate = parseLocalDate(value);
    const isOpen = activeDatePicker === field;
    return <div className={styles.filterField} ref={field === "from" ? fromPickerRef : toPickerRef}>
      <span>{label}</span>
      <div className={styles.datePickerWrap}>
        <button type="button" className={styles.dateControl} aria-label={label} aria-expanded={isOpen} aria-haspopup="dialog" onClick={() => {
          setCalendarMonth(new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
          setActiveDatePicker(isOpen ? null : field);
        }}>
          <CalendarDays size={18} aria-hidden="true" />
          <span>{thaiDateFormatter.format(selectedDate)}</span>
        </button>
        {isOpen && <div className={`${styles.datePopover} ${field === "to" ? styles.datePopoverEnd : ""}`} role="dialog" aria-label={`เลือก${label}`}>
          <div className={styles.calendarHeader}>
            <button type="button" className={styles.calendarNav} aria-label="เดือนก่อนหน้า" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><ChevronLeft size={18} /></button>
            <strong>{thaiMonthFormatter.format(calendarMonth)}</strong>
            <button type="button" className={styles.calendarNav} aria-label="เดือนถัดไป" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><ChevronRight size={18} /></button>
          </div>
          <div className={styles.calendarWeekdays}>{calendarWeekdays.map((day, index) => <span key={index}>{day}</span>)}</div>
          <div className={styles.calendarGrid}>{calendarDays.map((date) => {
            const dateValue = formatLocalDate(date);
            return <button key={dateValue} type="button" className={`${styles.calendarDay} ${date.getMonth() !== calendarMonth.getMonth() ? styles.calendarDayOutside : ""} ${dateValue === value ? styles.calendarDaySelected : ""}`} aria-label={thaiDateFormatter.format(date)} aria-pressed={dateValue === value} onClick={() => selectDate(field, date)}>{date.getDate()}</button>;
          })}</div>
          <button type="button" className={styles.calendarToday} onClick={() => selectDate(field, new Date())}>วันนี้</button>
        </div>}
      </div>
    </div>;
  };

  const shiftNames = useMemo(() => [...new Set(data?.records.map((record) => record.shift_name).filter((name): name is string => Boolean(name)) ?? [])].sort(), [data]);
  const filteredRecords = useMemo(() => {
    const records = data?.records.filter((record) => {
      const matchesDate = (!dateRange.from || record.work_date >= dateRange.from) && (!dateRange.to || record.work_date <= dateRange.to);
      const matchesShift = !shiftFilter || record.shift_name === shiftFilter;
      const matchesStatus = !statusFilter || record.status === statusFilter || record.attendance_flags?.includes(statusFilter as AttendanceRecord["attendance_flags"][number]);
      return matchesDate && matchesShift && matchesStatus;
    }) ?? [];
    records.sort((first, second) => first.work_date.localeCompare(second.work_date)
      || (first.time_record_id ?? "").localeCompare(second.time_record_id ?? "", "en", { numeric: true }));
    return records;
  }, [data, dateRange, shiftFilter, statusFilter]);
  const filteredCancelled=cancelledRows.filter(r=>!shiftFilter || r.shift_name===shiftFilter);
  const cancelledPage=Math.min(page,Math.max(1,Math.ceil(filteredCancelled.length/rowsPerPage)));
  const visibleCancelled=filteredCancelled.slice((cancelledPage-1)*rowsPerPage,cancelledPage*rowsPerPage);
  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / rowsPerPage));
  const currentPage = Math.min(page, totalPages);
  const visibleRecords = useMemo(() => filteredRecords.slice((currentPage - 1) * rowsPerPage, currentPage * rowsPerPage), [filteredRecords, currentPage, rowsPerPage]);
  // The list endpoint returns image_count; the detail endpoint provides the actual file paths.
  // Only load detail for the current page, to avoid fetching hundreds of attendance photos at once.
  useEffect(() => {
    let cancelled = false;
    const candidates = visibleRecords.filter((record) => record.time_record_id !== null && record.image_count > 0);
    void Promise.allSettled(candidates.map(async (record) => {
      const recordId = record.time_record_id;
      if (recordId === null) return;
      const result = await attendanceService.getRecordDetail(recordId, attendanceArea);
      if (!cancelled) setDetails((prev) => ({ ...prev, [recordId]: result }));
    }));
    return () => { cancelled = true; };
  }, [attendanceArea, visibleRecords]);

  const punchPhotoFor = (record: AttendanceRecord, kind: "checkin" | "checkout") => (
    <PunchPhoto detail={record.time_record_id === null ? undefined : details[record.time_record_id]} kind={kind} showEmpty={record.day_type !== "OFF"} hasIssue={record.attendance_flags?.includes(kind === "checkin" ? "LATE" : "EARLY") ?? false} onOpen={(src, alt) => setPhotoPreview({ src, alt })} />
  );
  const punchCellFor = (record: AttendanceRecord, kind: "checkin" | "checkout", mobile = false) => {
    const checkin = kind === "checkin";
    const value = checkin ? record.checkin : record.checkout;
    const location = checkin ? record.checkin_location_name : record.checkout_location_name;
    const locationStatus = checkin ? record.checkin_location_status : record.checkout_location_status;
    const locationColor = locationStatus === "NORMAL" ? "#15803d" : locationStatus === "WRONG" ? "#b91c1c" : locationStatus === "TEMPORARY" ? "#b45309" : locationStatus === "SPECIAL" ? "#2563eb" : "#6b7280";
    const locationStatusLabel = locationStatus === "NORMAL" ? "สถานที่ถูกต้อง" : locationStatus === "WRONG" ? "ผิดสถานที่" : locationStatus === "TEMPORARY" ? "ชั่วคราว" : locationStatus === "SPECIAL" ? "กรณีพิเศษ" : locationStatus === "UNKNOWN" || !locationStatus ? "ยังไม่ตรวจสอบ" : locationStatus;
    const lateOrEarly = record.attendance_flags?.includes(checkin ? "LATE" : "EARLY");
    const missing = record.attendance_flags?.includes(checkin ? "MISSING_CHECKIN" : "MISSING_CHECKOUT");
    const minutes = checkin ? record.late_minutes : record.early_minutes;
    const issue = checkin ? "เข้าสาย" : "ออกก่อนเวลา";
    const TimeTag = mobile ? "strong" : "span";
    const normal = record.day_type === "WORK" && Boolean(value) && Boolean(record.scheduled_start && record.scheduled_end) && !lateOrEarly && !missing;
    const detail = record.time_record_id === null ? undefined : details[record.time_record_id];
    const hasPhoto = (checkin ? detail?.images_checkin : detail?.images_checkout)?.some(Boolean);
    return <div className={styles.punchCell}>
      <div className={styles.punchInfo}>
        <div className={styles.punchTimeRow}>
          {mobile && smallScreen && value ? <>
            <TimeTag className={lateOrEarly ? checkin ? styles.latePunch : styles.earlyPunch : missing ? styles.missingPunchText : undefined}>{displayPunch(value, record.work_date)}</TimeTag>
            {lateOrEarly && <span className={styles.punchIssue}>{issue}{minutes > 0 ? ` ${minutes} นาที` : ""}</span>}
            {normal && <span className={styles.punchNormal}>ปกติ</span>}
          </> : record.time_record_id !== null && value ? <button type="button" className={styles.punchTimeButton} onClick={(event) => openRemark(record, kind, event.currentTarget)} aria-label={`ดูหมายเหตุ${checkin ? "เวลาเข้า" : "เวลาออก"} ${displayPunch(value, record.work_date)}${lateOrEarly ? ` ${issue} ${minutes} นาที` : normal ? " ปกติ" : ""}`}>
            <TimeTag className={lateOrEarly ? checkin ? styles.latePunch : styles.earlyPunch : missing ? styles.missingPunchText : undefined}>{displayPunch(value, record.work_date)}</TimeTag>
            {lateOrEarly && <span className={styles.punchIssue}>{issue}{minutes > 0 ? ` ${minutes} นาที` : ""}</span>}
            {normal && <span className={styles.punchNormal}>ปกติ</span>}
          </button> : <TimeTag className={mobile && !value ? styles.punchTimeMissing : missing ? styles.missingPunchText : undefined}>{mobile && !value ? "--:--" : displayPunch(value, record.work_date)}</TimeTag>}
        </div>
        {value && location && <button type="button" className={styles.punchLocationButton} onClick={() => void openLocation(record, kind)} aria-label={`ดูสถานที่${checkin ? "เวลาเข้า" : "เวลาออก"} ${location}`}><MapPin size={12} color={locationColor} aria-hidden="true" />{location}<span title={locationStatusLabel} style={{color:locationColor}}> · {locationStatusLabel}</span></button>}
        {mobile && !location && <span className={styles.punchLocationMissing}><MapPinOff size={12} aria-hidden="true" />---------</span>}
      </div>
      {mobile && hasPhoto && punchPhotoFor(record, kind)}
      {mobile && !hasPhoto && <span className={styles.punchPhotoMissing} role="img" aria-label={checkin ? "ไม่มีรูปเวลาเข้า" : "ไม่มีรูปเวลาออก"}><ImageOff size={19} aria-hidden="true" /></span>}
    </div>;
  };
  const statusFor = (record: AttendanceRecord) => {
    // ESS_STATUS_COLOR_BY_RESULT_V7
    const label = resultLabel(record);

    const tone =
      label === "ผิดปกติ"
        ? styles.statusAbnormal
        : label === "ปกติ"
          ? styles.statusGood
          : label === "ไม่มีบันทึกเวลา" || label === "ไม่มีเวลาเข้า"
            ? styles.statusAttention
            : label === "วันข้างหน้า"
              ? styles.statusWaiting
              : label === "รอลงเวลา"
                ? styles.statusReview
                : record.status === "OPEN" && record.work_date < today
                  ? styles.statusOpen
                  : styles.statusReview;

    const minutes = [
      record.late_minutes ? `เข้าสาย ${record.late_minutes} นาที` : "",
      record.early_minutes ? `ออกก่อน ${record.early_minutes} นาที` : "",
    ].filter(Boolean).join(" · ");

    return (
      <span
        className={`${styles.status} ${tone}`}
        title={minutes || undefined}
      >
        {label}
      </span>
    );
  };

  // ESS_HR_RECORD_ONLY_V1
  function cancelledActions(record: CancelledAttendance) {
    return <RowActionsMenu label="จัดการบันทึกที่ยกเลิก" compact>
      <button type="button" onClick={()=>setCorrectionOpen({shift:record.emp_shift_code,mode:"history"})}><History size={15}/>ประวัติการแก้ไข</button>

    </RowActionsMenu>;
  }
  function attendanceActions(record: AttendanceRecord) {
    if ((attendanceArea !== "hr" && attendanceArea !== "admin") || record.day_type !== "WORK" || !record.emp_shift_code) return null;
    const shift = record.emp_shift_code;
    if (record.time_record_id == null) return record.can_create_attendance === true ? <RowActionsMenu label="จัดการข้อมูลลงเวลา" compact><button type="button" onClick={()=>setCorrectionOpen({shift,mode:"create"})}><Pencil size={15}/>เพิ่มข้อมูลลงเวลา</button></RowActionsMenu> : null;
    return <RowActionsMenu label="จัดการข้อมูลลงเวลา" compact>
      <button type="button" onClick={()=>setCorrectionOpen({shift,mode:"edit"})}><Pencil size={15}/>แก้ไข</button>
      <button type="button" onClick={()=>setCorrectionOpen({shift,mode:"history"})}><History size={15}/>ประวัติการแก้ไข</button>
      <button type="button" onClick={()=>setCorrectionOpen({shift,mode:"lifecycle"})}><Trash2 size={15}/>ลบบันทึก</button>
    </RowActionsMenu>;
  }
  if (correctionOpen?.mode === "edit" || correctionOpen?.mode === "create") return <main className={embedded ? undefined : styles.page}>{!embedded && <Header empCode={empCode} displayName={displayName} centerUserCard />}<AttendanceCorrectionPage employeeCode={employeeCode} employeeName={employeeName} from={dateRange.from} to={dateRange.to} initialShift={correctionOpen.shift} initialMode={correctionOpen.mode} onBack={() => { setDetails({}); setCorrectionOpen(null); }} /></main>;
  return <main className={embedded ? undefined : styles.page} style={embedded ? { minHeight: "auto", padding: 0, background: "transparent" } : undefined}>
    {!embedded && <Header empCode={empCode} displayName={displayName} centerUserCard />}
    <section className={styles.content} style={embedded ? { width: "100%", maxWidth: "none" } : undefined}>
      <h1>รายงานการลงเวลา ({employeeCode}{employeeName ? ` - ${employeeName}` : ""})</h1>
      {reportLoading
        ? <div className={styles.noticeSkeleton} aria-hidden="true"><span /><span /></div>
        : <p className={styles.notice}>{attendanceArea === "personal" ? "ตารางงานและประวัติการลงเวลาของคุณ" : "ประวัติการลงเวลาของพนักงานที่เลือก"} · ผลสาย/ออกก่อนคำนวณจากกะและเวลาผ่อนผัน</p>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {!reportLoading && !error && recordsCapped && <p className={styles.notice}>API จำกัด 500 บันทึก ข้อมูลพนักงานอาจไม่ครบ โปรดลดช่วงวันที่</p>}
        <div className={styles.searchForm}>
          {renderDateField("from", "จากวันที่")}
          {renderDateField("to", "ถึงวันที่")}
          <label className={styles.filterField}>
            <span>ผลัด</span>
            <select className={styles.filterSelect} value={shiftFilter} onChange={(event) => { setShiftFilter(event.target.value); setPage(1); }} aria-label="กรองตามผลัด"><option value="">ทั้งหมด</option>{shiftNames.map((name) => <option key={name} value={name}>{name}</option>)}</select>
          </label>
          <label className={styles.filterField}>
            <span>สถานะ</span>
            <select className={styles.filterSelect} value={statusFilter} onChange={(event) => { setStatusFilter(event.target.value); setPage(1); }} aria-label="กรองตามสถานะ"><option value="">ทั้งหมด</option>{Object.entries(statusLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}{(["LATE", "EARLY", "WFH", "MISSING_CHECKOUT", "ON_TIME"] as const).map((flag) => <option key={flag} value={flag}>{attendanceFlagLabels[flag]}</option>)}</select>
          </label>
        </div>
        {showCancelled ? <>
          <div className={styles.listMeta} aria-live="polite">{cancelledBusy?"กำลังโหลดรายการ...":`${filteredCancelled.length} รายการ`}</div>
          {cancelledError && <p role="alert" className={styles.error}>{cancelledError}</p>}
          <div className={styles.tableWrap}><table className={`${styles.table} ${styles.cancelledTable}`}><thead><tr>{["ลำดับ","วันที่","พนักงาน","ตารางงานหลัก","เวลาเข้าเดิม","เวลาออกเดิม","ผลลงเวลา","จัดการ"].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>
          {!cancelledBusy && visibleCancelled.map((r,i)=><tr key={r.time_record_code}><td>{(cancelledPage-1)*rowsPerPage+i+1}</td><td>{displayReportDate(r.work_date)}</td><td>{employeeCode}</td><td>{r.shift_name||"—"}</td><td>{r.checkin?.replace("T"," ")||"—"}</td><td>{r.checkout?.replace("T"," ")||"—"}</td><td>ยกเลิกแล้ว</td><td>{cancelledActions(r)}</td></tr>)}
          {!cancelledBusy && !visibleCancelled.length && <tr><td colSpan={8} className={styles.empty}>{cancelledError?"โหลดรายการไม่สำเร็จ":"ไม่พบบันทึกที่ยกเลิก"}</td></tr>}
          </tbody></table></div>
          <section className={styles.mobileReportSection}><div className={styles.mobileCards}>{!cancelledBusy && visibleCancelled.map(r=><article className={styles.recordCard} key={r.time_record_code}><div className={styles.cardDetailRow}><span>{displayReportDate(r.work_date)}</span>{cancelledActions(r)}</div><div className={styles.cardDetailRow}><span>ตารางงานหลัก</span><strong>{r.shift_name||"—"}</strong></div><div className={styles.cardDetailRow}><span>เวลาเข้าเดิม</span><strong>{r.checkin||"—"}</strong></div><div className={styles.cardDetailRow}><span>เวลาออกเดิม</span><strong>{r.checkout||"—"}</strong></div><div className={styles.cardDetailRow}><span>สถานะ</span><strong>ยกเลิกแล้ว</strong></div></article>)}{!cancelledBusy&&!visibleCancelled.length&&<div className={styles.empty}>{cancelledError?"โหลดรายการไม่สำเร็จ":"ไม่พบบันทึกที่ยกเลิก"}</div>}</div></section>
          {!cancelledBusy && filteredCancelled.length>0 && <TablePagination pageSizeOptions={[20, 30, 50, 100]} total={filteredCancelled.length} page={cancelledPage} pageSize={rowsPerPage} onPageChange={setPage} onPageSizeChange={size=>{setRowsPerPage(size);setPage(1);}} label="รายการ"/>}
        </> : <>
        <div className={styles.listMeta} aria-live="polite">{reportLoading ? "กำลังโหลดรายการ..." : error ? "โหลดรายการไม่สำเร็จ" : `${filteredRecords.length} รายการ`}</div>
        <div className={`${styles.tableWrap} ${!reportLoading && !error ? styles.resultReveal : ""}`}>
          <table className={styles.table}>
            <thead><tr><th>ลำดับ</th><th>วันที่</th><th>วัน</th><th>พนักงาน</th><th>ตารางงานหลัก</th><th>ตาราง OT</th><th>ตารางเฉพาะกิจ</th><th>ลา / สับเปลี่ยนวันทำงาน</th><th>รูปเข้า</th><th>เวลาเข้า / สถานที่</th><th>รูปออก</th><th>เวลาออก / สถานที่</th><th>เริ่ม<br />OT</th><th>สิ้นสุด<br />OT</th><th>OT รวม<br />(ชม.)</th><th className={styles.resultHeading}>ผลลงเวลา</th><th className={styles.noteHeading}>หมายเหตุ</th>{(attendanceArea === "hr" || attendanceArea === "admin") && <th className={styles.attendanceActionHead}>จัดการ</th>}</tr></thead>
            <tbody>
            {!reportLoading && visibleRecords.map((record, index) => <Fragment key={recordKey(record)}>
              <tr className={[
                record.day_type === "OFF"
                  ? styles.restDay
                  : record.day_type === "HOLIDAY" || record.work_mode === "WFH"
                    ? styles.specialDay
                    : "",
                record.status === "UPCOMING" && record.day_type === "WORK" && record.work_date > today
                  ? styles.upcomingRow
                  : "",
              ].filter(Boolean).join(" ")}>
              <td>{(currentPage - 1) * rowsPerPage + index + 1}</td>
              <td>{record.time_record_id !== null ? <button type="button" className={styles.detailButton} onClick={() => setSelectedRecordId(record.time_record_id)}>{displayReportDate(record.work_date)}<small className={styles.secondaryText}>ดูรายละเอียด</small></button> : displayReportDate(record.work_date)}</td>
              <td className={new Date(`${record.work_date}T00:00:00Z`).getUTCDay() === 6 ? styles.saturdayCell : styles.weekdayCell}>{displayWeekday(record.work_date)}</td>
              
              {/* ESS_MERGED_OFF_DAY_ROW_V2 */}
              {record.day_type === "OFF" ? (
                <td colSpan={(attendanceArea === "hr" || attendanceArea === "admin") ? 15 : 14} className={styles.offDayMerged}>
                  {scheduleLabel(record)}
                </td>
              ) : (
                <>
<td>{record.employee_code}</td>
              <td>{scheduleLabel(record)}</td>
              <td className={styles.otScheduleCell}>{record.ot_schedule ?? "—"}</td>
              <td>{record.work_mode === "WFH" ? "ทำงานที่บ้าน (WFH)" : "—"}</td>
              <td>{"—"}</td>
              <td className={styles.photoCell}>{punchPhotoFor(record, "checkin")}</td>
              <td className={record.attendance_flags?.includes("MISSING_CHECKIN") ? styles.missingPunchCell : undefined}>{punchCellFor(record, "checkin")}</td>
              <td className={styles.photoCell}>{punchPhotoFor(record, "checkout")}</td>
              <td className={record.attendance_flags?.includes("MISSING_CHECKOUT") ? styles.missingPunchCell : undefined}>{punchCellFor(record, "checkout")}</td>
              <td>{"—"}</td><td>{"—"}</td><td>{"—"}</td>
              <td className={resultCellClass(record)}><span className={styles.resultValue}>{resultLabel(record)}</span></td>
              <td className={styles.noteCell} style={{ verticalAlign: "top", textAlign: "left", paddingTop: "8px" }}>{noteLabel(record) || "—"}</td>
              {(attendanceArea === "hr" || attendanceArea === "admin") && <td className={styles.attendanceActionCell}>{attendanceActions(record)}</td>}
                </>
              )}
              </tr>
            </Fragment>)}
            {reportLoading && Array.from({ length: 5 }, (_, index) => <BoxItemLoadingLayoutLg key={index} />)}
            {!reportLoading && visibleRecords.length === 0 && <tr><td colSpan={(attendanceArea === "hr" || attendanceArea === "admin") ? 18 : 17} className={styles.empty}>{error ? "โหลดรายการไม่สำเร็จ" : "ไม่พบบันทึกลงเวลา"}</td></tr>}</tbody>
          </table>
        </div>
        <section className={`${styles.mobileReportSection} ${!reportLoading && !error ? styles.resultReveal : ""}`} aria-label="รายการรายงานมือถือ">
          <div className={styles.mobileCards}>
          {!reportLoading && visibleRecords.map((record, index) => {
            const key = recordKey(record);
            const expanded = expandedRecordId === key;
            const badge = cardBadge(record);
            const employeeName = record.employee_name?.trim() || (record.employee_code === empCode ? displayName : "");
            return <Fragment key={key}>
              <article className={`${styles.recordCard} ${record.day_type === "OFF" ? styles.restDay : record.day_type === "HOLIDAY" || record.work_mode === "WFH" ? styles.specialDay : ""} ${record.status === "UPCOMING" ? styles.waitingCard : ""} ${record.status === "UPCOMING" && record.work_date === today ? styles.todayCard : ""} ${record.status === "UPCOMING" && record.work_date > today ? styles.futureCard : ""} ${record.status === "MISSING_PUNCH" ? styles.missingCard : ""} ${record.status === "OPEN" ? styles.openCard : ""}`}>
              <button type="button" className={styles.cardHeading} aria-expanded={expanded} aria-controls={expanded ? `attendance-report-detail-${key}` : undefined} onClick={() => void toggleRecord(record, key, expanded)}>
                <span className={styles.cardIcon}>
                  <CalendarDateIcon value={record.work_date} size={30} inverted={false} offDay={record.day_type === "OFF"} />
                  {badge && <span className={`${styles.cardBadge} ${badge === "waiting" ? styles.cardBadgeWaiting : badge === "unfinished" ? styles.cardBadgeUnfinished : badge === "missing" ? styles.cardBadgeMissing : badge === "off" ? styles.cardBadgeOff : styles.cardBadgeRecorded}`} role="img" aria-label={badge === "waiting" ? "รอลงเวลา" : badge === "unfinished" ? "ยังไม่บันทึกเวลาออก" : badge === "missing" ? "ไม่มีบันทึกเวลา" : badge === "off" ? "วันหยุดตามตาราง" : "มีบันทึกเวลา"}>
                    {badge === "waiting" ? <CircleEllipsis size={16} strokeWidth={2.3} /> : badge === "unfinished" ? <CircleFadingCheckIcon /> : badge === "missing" ? <CircleSlash size={16} strokeWidth={2.2} /> : badge === "off" ? <CircleX size={16} strokeWidth={2.3} /> : <CircleCheck size={16} strokeWidth={2.3} />}
                  </span>}
                </span>
                <span className={styles.cardIdentity}>
                  <span className={styles.cardIdentityTop}><span className={styles.cardNumber}>{index + 1}.</span><span>{displayReportDate(record.work_date)}</span></span>
                  {!expanded && <strong><span className={styles.cardEmployeeCode}>{record.employee_code}</span>{employeeName && ` · ${employeeName}`}</strong>}
                </span>
                {record.day_type !== "OFF" && statusFor(record)}
                {expanded ? <ChevronUp className={styles.cardChevron} size={17} aria-hidden="true" /> : <ChevronRight className={styles.cardChevron} size={17} aria-hidden="true" />}
              </button>
              {expanded && <div id={`attendance-report-detail-${key}`} className={styles.cardDetail} aria-busy={expandedLoadingKey === key}>
                {expandedLoadingKey === key ? <AttendanceSelfRecordDetailLoading /> : <>
                <div className={styles.cardDetailRow}><span>พนักงาน</span><strong>{record.employee_code}{employeeName && ` · ${employeeName}`}</strong></div>
                {(record.position_name || (record.employee_code === empCode && authEmployee?.position_name)) && <div className={styles.cardDetailRow}><span>ตำแหน่ง</span><strong>{record.position_name || authEmployee?.position_name}</strong></div>}
                <div className={styles.cardDetailRow}><span>ตารางงานหลัก</span><strong>{scheduleLabel(record)}</strong></div>
                {(record.day_type !== "OFF" || record.ot_schedule) && <div className={styles.cardDetailRow}><span>ตาราง OT</span><strong>{record.ot_schedule ?? "—"}</strong></div>}
                {record.work_mode === "WFH" && <div className={styles.cardDetailRow}><span>ตารางเฉพาะกิจ</span><strong>ทำงานที่บ้าน (WFH)</strong></div>}
                
                {/* ESS_HIDE_FUTURE_ATTENDANCE_DETAILS_V1 */}
                {!(record.status === "UPCOMING" && record.work_date > today) && <>
                {(record.day_type !== "OFF" || record.checkin) && <div className={styles.cardDetailRow}><span>เวลาเข้า</span>{punchCellFor(record, "checkin", true)}</div>}
                {smallScreen && record.checkin_remark?.trim() && <div className={`${styles.cardDetailRow} ${styles.cardReasonRow}`}><span>เหตุผลเข้าสาย</span><div className={styles.cardReasonValue}><span className={styles.cardReasonText}>{record.checkin_remark}</span>{record.late_minutes > 0 && <small className={styles.cardReasonDuration}>สาย- {durationHoursMinutes(record.late_minutes)}</small>}</div></div>}
                {(record.day_type !== "OFF" || record.checkout) && <div className={`${styles.cardDetailRow} ${record.status === "OPEN" && !record.checkout && record.work_date < today ? styles.checkoutPendingRow : ""}`}><span>เวลาออก</span>{punchCellFor(record, "checkout", true)}</div>}
                {smallScreen && record.checkout_remark?.trim() && <div className={`${styles.cardDetailRow} ${styles.cardReasonRow}`}><span>เหตุผลออกก่อน</span><div className={styles.cardReasonValue}><span className={styles.cardReasonText}>{record.checkout_remark}</span>{record.early_minutes > 0 && <small className={styles.cardReasonDuration}>ก่อน- {durationHoursMinutes(record.early_minutes)}</small>}</div></div>}
                </>}
                {record.day_type !== "OFF" && <div className={styles.cardDetailRow}><span>สถานะบันทึก</span><strong className={
  resultLabel(record) === "ผิดปกติ"
    ? styles.abnormalStatusText
    : ["ไม่มีบันทึกเวลา", "ไม่มีเวลาเข้า"].includes(resultLabel(record))
      ? styles.missingStatusText
      : resultLabel(record) === "รอลงเวลา"
        ? styles.pendingStatusText
        : resultLabel(record) === "วันข้างหน้า"
          ? styles.upcomingStatusText
          : resultLabel(record) === "ปกติ"
            ? styles.recordedStatusText
            : styles.mobileStatusText
}>{resultLabel(record)}</strong></div>}
                {noteLabel(record, !smallScreen) && <div className={`${styles.cardDetailRow} ${styles.cardNoteRow}`}><span>หมายเหตุ</span><strong>{noteLabel(record, !smallScreen)}</strong></div>}
                {/* ESS_ATTENDANCE_COMPACT_DIALOG_V1 */}
                {(record.time_record_id != null || ((attendanceArea === "hr" || attendanceArea === "admin") && record.can_create_attendance === true)) && <div className={styles.attendanceCardFooter}><div className={styles.attendanceDetailSlot}>{record.time_record_id !== null && <button type="button" className={styles.viewDetail} onClick={() => setSelectedRecordId(record.time_record_id)}><CircleAlert size={15} aria-hidden="true" /> ดูรายละเอียด</button>}</div><div className={styles.attendanceCardActions}>{attendanceActions(record)}</div></div>}
                </>}
              </div>}
              </article>
            </Fragment>;
          })}
          {reportLoading && Array.from({ length: 4 }, (_, index) => <BoxItemLoadingLayoutSm key={index} />)}
          {!reportLoading && visibleRecords.length === 0 && <div className={styles.empty}>{error ? "โหลดรายการไม่สำเร็จ" : "ไม่พบบันทึกลงเวลา"}</div>}
          </div>
        </section>
        {reportLoading && <PaginationLoadingLayout />}
        {/* ESS_SHARED_ATTENDANCE_PAGINATION_V3 */}
        {!reportLoading && filteredRecords.length > 0 && (
          <TablePagination pageSizeOptions={[20, 30, 50, 100]}
            total={filteredRecords.length}
            page={currentPage}
            pageSize={rowsPerPage}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setRowsPerPage(size);
              setPage(1);
            }}
            label="รายการ"
          />
        )}
        </>}
      <button type="button" className={styles.back} onClick={onBack}>กลับรายชื่อพนักงาน</button>
    </section>
    {correctionOpen && <AttendanceCorrectionPage employeeCode={employeeCode} employeeName={employeeName} from={dateRange.from} to={dateRange.to} initialShift={correctionOpen.shift} initialMode={correctionOpen.mode} onBack={() => { setDetails({}); setCorrectionOpen(null); }} />}
    {selectedRecordId !== null && <AttendanceRecordDetailModal timeRecordId={selectedRecordId} attendanceArea={attendanceArea} viewerEmployeeCode={empCode} viewerDisplayName={displayName} onClose={() => setSelectedRecordId(null)} />}
    {remarkPopup && <PunchRemarkPopover popup={remarkPopup} onClose={closeRemarkPopup} />}
    {photoPreview && <PunchPhotoPreview src={photoPreview.src} alt={photoPreview.alt} onClose={() => setPhotoPreview(null)} />}
    {locationPopup && <LocationMapModal location={locationPopup.location} loading={locationPopup.loading} error={locationPopup.error} onClose={() => setLocationPopup(null)} />}
  </main>;
}

// ESS_HR_METADATA_V1

// ESS_HR_FULL_PAGE_PLAN_V1

// ESS_HR_CREATE_V1

// ESS_ATTENDANCE_RECORDING_V5
