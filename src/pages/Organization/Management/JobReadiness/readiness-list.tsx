import { useEffect, useMemo, useState, type ReactNode } from "react";
import { FaWalking } from "react-icons/fa";
import { CiNoWaitingSign } from "react-icons/ci";
import { MapPinOff, MapPin, Check, ChevronRight, ChevronUp, CircleAlert, FileSearch, ImageOff, Info, MoreHorizontal, Search, X } from "lucide-react";
import BackButton from "@/components/BackButton";
import DatePicker from "@/components/DatePicker/DatePicker";
import ReadinessDayDetailModal from "@/components/Management/Modal/ReadinessDayDetailModal";
import ReadinessDetailLoading from "@/components/LoadingLayout/ReadinessDetailLoading";
import TablePagination from "@/components/TablePagination";
import ReadinessListLoading from "@/components/LoadingLayout/ReadinessListLoading";
import Header from "@/layout/Header";
import type { AttendanceAllowedLocation } from "@/types/users/attendance";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import { workReadinessListService, type ReadinessSource } from "@/services/workReadinessList.service";
import { API_ORIGIN } from "@/lib/api";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import type { ReadyEmployee, ReadyEmployeeDayDetail, ReadyEmployeeList } from "@/types/users/workReadinessList";
import styles from "./readiness-list.module.css";

type FilterKey = "field_name" | "department_name" | "division_name" | "route_name";
type TimelineItem = { key: string; at: number; content: ReactNode; entryClassName?: string };
const filters: { key: FilterKey; label: string }[] = [
  { key: "field_name", label: "สายงาน" },
  { key: "department_name", label: "ภาค" },
  { key: "division_name", label: "เขต" },
  { key: "route_name", label: "เส้นทาง" },
];

function bangkokToday(): string {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Bangkok", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function punchTime(value: string | null): string {
  return value?.match(/\d{1,2}:\d{2}/)?.[0] ?? "--:--";
}

function punchPhotoUrl(path: string): string {
  if (/^(?:data:|blob:|https?:\/\/)/i.test(path)) return path;
  return `${new URL(API_ORIGIN).origin}/${path.replace(/^\/+/, "")}`;
}

// ESS_READINESS_PHOTO_PREVIEW_V1
function PunchPhoto({ path, label, onOpen }: { path: string | null; label: string; onOpen: (src: string, label: string) => void }) {
  return <button
    type="button"
    className={styles.inlineFullPunchPhoto}
    disabled={!path}
    onClick={() => { if (path) onOpen(punchPhotoUrl(path), label); }}
    aria-label={path ? `ดูภาพขนาดใหญ่: ${label}` : `ไม่มี${label}`}
    title={path ? `ดูภาพขนาดใหญ่: ${label}` : undefined}
  >
    <ImageOff size={19} aria-hidden="true" />
    {path && <img src={punchPhotoUrl(path)} alt={label} loading="lazy" onError={(event) => { event.currentTarget.style.display = "none"; }} />}
  </button>;
}

export default function ReadinessList({ empCode, displayName, onBack, source = "user", title = "รายงานความพร้อมปฏิบัติงานของทีม", defaultToOwnDepartment = true }: {
  empCode: string; displayName: string; onBack: () => void; source?: ReadinessSource;
  title?: string; defaultToOwnDepartment?: boolean;
}) {
  const [data, setData] = useState<ReadyEmployeeList | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchDraft, setSearchDraft] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [workDate, setWorkDate] = useState(bangkokToday);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setQuery(searchDraft.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchDraft]);
  const changeSearch = (value: string) => {
    setSearchDraft(value);
    if (!value.trim()) {
      setQuery("");
      setPage(1);
    }
  };
  // ESS_READINESS_LOCATION_POPUP_V2
  const [photoPreview, setPhotoPreview] = useState<{ src: string; label: string } | null>(null);
  const [punchMapLocation, setPunchMapLocation] =
    useState<AttendanceAllowedLocation | null>(null);
  const [detailEmployee, setDetailEmployee] =
    useState<ReadyEmployee | null>(null);
  const [expandedEmployeeCode, setExpandedEmployeeCode] = useState<string | null>(null);
  // ESS_INLINE_FULL_HISTORY_V1: keep the response scoped to source, date and employee.
  const [inlineDetail, setInlineDetail] = useState<{
    key: string;
    detail: ReadyEmployeeDayDetail | null;
    error: string;
  } | null>(null);

  useEffect(() => {
    if (!expandedEmployeeCode) return;
    const key = `${source}:${workDate}:${expandedEmployeeCode}`;
    let active = true;
    setInlineDetail({ key, detail: null, error: "" });
    withMinimumLoadingTime(workReadinessListService.getDayDetail(source, expandedEmployeeCode, workDate))
      .then((detail) => { if (active) setInlineDetail({ key, detail, error: "" }); })
      .catch((reason: unknown) => {
        if (active) setInlineDetail({
          key,
          detail: null,
          error: reason instanceof Error ? reason.message : "โหลดประวัติไม่สำเร็จ",
        });
      });
    return () => { active = false; };
  }, [expandedEmployeeCode, source, workDate]);
  useEffect(() => {
    if (!photoPreview) return;
    const dismiss = (event: KeyboardEvent) => { if (event.key === "Escape") setPhotoPreview(null); };
    document.addEventListener("keydown", dismiss);
    return () => document.removeEventListener("keydown", dismiss);
  }, [photoPreview]);
  const [selected, setSelected] = useState<Partial<Record<FilterKey, string>>>({});

  useEffect(() => {
    let active = true;
    setLoading(true);
    setExpandedEmployeeCode(null);
    setDetailEmployee(null);
    withMinimumLoadingTime(workReadinessListService.getList(source, workDate, {
      page, page_size: pageSize, search: query, status, ...selected,
      prefer_own_department: defaultToOwnDepartment && source !== "user",
    }))
      .then((result) => { if (active) { setData(result); setError(""); } })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : "โหลดรายชื่อไม่สำเร็จ"); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [source, workDate, page, pageSize, query, status, selected, defaultToOwnDepartment]);

  const employees = useMemo(() => data?.employees ?? [], [data]);
  const options = Object.fromEntries(filters.map(({ key }) => [key, data?.filter_options[key] ?? []])) as Record<FilterKey, string[]>;
  const effectiveSelected = data?.effective_filters ?? {};
  const total = data?.total ?? 0;
  const currentPage = data?.page ?? page;
  const visible = employees;
  const paginatedEmployees = employees;

  function organization(employee: ReadyEmployee) {
    return [employee.field_name, employee.department_name, employee.division_name, employee.zone_name, employee.route_name]
      .filter(Boolean).join(" / ") || "ไม่ระบุหน่วยงาน";
  }

  function changeFilter(key: FilterKey, value: string) {
    setPage(1);
    setSelected((current) => {
      const next = { ...current, [key]: value };
      const changedIndex = filters.findIndex((filter) => filter.key === key);
      filters.slice(changedIndex + 1).forEach((filter) => { delete next[filter.key]; });
      return next;
    });
  }

  return <main className={styles.page}>
    <section className={styles.shell}>
      <Header empCode={empCode} displayName={displayName} centerUserCard />
      <h1>{title}</h1>
      <p className={styles.intro}>แสดงเฉพาะพนักงานที่คุณมีสิทธิ์ดูข้อมูล · สถานะตามวันที่เลือก</p>
      <form className={styles.filters} onSubmit={(event) => { event.preventDefault(); setQuery(searchDraft.trim()); setPage(1); }}>
        {filters.map(({ key, label }) => <label className={styles.filterField} key={key}>{label}<select value={effectiveSelected[key] ?? ""} onChange={(event) => changeFilter(key, event.target.value)}>{(key === "route_name" || options[key].length !== 1) && <option value="">ทั้งหมด</option>}{options[key].map((value) => <option key={value} value={value}>{value}</option>)}</select></label>)}
        <label className={styles.filterField}>สถานะ<select value={status} onChange={(event) => {
          setStatus(event.target.value);
          setPage(1);
        }}><option value="all">ทั้งหมด</option><option value="ready">พร้อมปฏิบัติงาน</option><option value="not_ready">ไม่พร้อมปฏิบัติงาน</option><option value="none">ยังไม่ยืนยัน</option></select></label>
        <DatePicker label="วันที่" value={workDate} maxDate={bangkokToday()} onChange={(value) => { setWorkDate(value); setPage(1); }} />
        <div className={styles.searchGroup}>
          <div className={styles.employeeSearchField}>
            <label htmlFor="readiness-employee-search">ค้นหาพนักงาน</label>
            <div className={styles.employeeSearchControl}>
              <input id="readiness-employee-search" className={styles.employeeSearchInput} type="search" value={searchDraft} onChange={(event) => changeSearch(event.target.value)} placeholder="ค้นหารหัสหรือชื่อพนักงาน" />
              {searchDraft && <button type="button" className={styles.employeeSearchClear} aria-label="ล้างการค้นหา" title="ล้างการค้นหา" onMouseDown={(event) => event.preventDefault()} onClick={() => changeSearch("")}><X size={15} strokeWidth={2.5} aria-hidden="true" /></button>}
              <button type="submit" className={styles.employeeSearchSubmit} aria-label="ค้นหา"><Search size={20} aria-hidden="true" /></button>
            </div>
          </div>
        </div>
      </form>
      {loading && <ReadinessListLoading />}
      {!loading && error && <p role="alert" className={styles.error}>{error}</p>}
      {!loading && !error && <p className={styles.count}>
        แสดง {total === 0 ? 0 : (currentPage - 1) * pageSize + 1}
        –{Math.min(currentPage * pageSize, total)}
        {" จาก "}{total} คน
      </p>}
      {!loading && !error && visible.length > 0 && <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead><tr>
            <th scope="col">ลำดับ</th>
            <th scope="col">พนักงาน</th>
            <th scope="col">ตำแหน่ง</th>
            <th scope="col">สถานะ</th>
            <th scope="col">ยืนยันล่าสุด</th>
            <th scope="col">จัดการ</th>
          </tr></thead>
          <tbody>{paginatedEmployees.map((employee, index) => {
            const notReady = employee.status === "NOT_READY";
            const ready = employee.status === "READY" || (employee.status == null && employee.ready);
            const responseTimestamp = employee.updated_at ?? employee.created_at ?? employee.ready_at;
            const responseTime = responseTimestamp ? new Date(responseTimestamp).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }) : null;
            return <tr key={employee.employee_code} className={notReady ? styles.tableRowNotReady : ready ? styles.tableRowReady : styles.tableRowWaiting}>
              <td className={styles.tableNumber}>{(currentPage - 1) * pageSize + index + 1}</td>
              <td><div className={styles.tablePerson}>
                <span className={styles.tableIdentity}>
                  <span className={styles.tableName}><span className={styles.tableCode}>{employee.employee_code}</span><span aria-hidden="true">·</span>{employee.first_name} {employee.last_name}{employee.employee_code === empCode ? " (คุณ)" : ""}</span>
                  <span className={styles.tableOrganization}>{organization(employee)}</span>
                </span>
              </div></td>
              <td className={styles.tablePosition}>{employee.position_name || "ไม่ระบุตำแหน่ง"}</td>
              <td><div className={styles.tableStatusCell}>
                <span className={`${styles.mobileStatus} ${notReady ? styles.mobileStatusNotReady : ready ? styles.mobileStatusReady : styles.mobileStatusWaiting}`}>
                  {notReady ? "ไม่พร้อมปฏิบัติงาน" : ready ? "พร้อมปฏิบัติงาน" : "ยังไม่ยืนยัน"}
                </span>
              </div></td>
              <td className={styles.tableDate}>{responseTime
                ? <time dateTime={responseTimestamp ?? undefined}>{responseTime}</time>
                : <span aria-label="ยังไม่มีเวลายืนยัน">--:--</span>}
              </td>
              <td className={styles.tableActionCell}><button type="button" className={styles.tableAction} onClick={() => setDetailEmployee(employee)} title="ดูรายละเอียดประจำวัน" aria-label={`ดูรายละเอียดประจำวันของ ${employee.first_name} ${employee.last_name}`}><MoreHorizontal size={16} aria-hidden="true" /></button></td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
      {!loading && !error && visible.length > 0 && <ul className={styles.list}>{paginatedEmployees.map((employee) => {
        const notReady = employee.status === "NOT_READY";
        const ready = employee.status === "READY" || (
          employee.status == null && employee.ready
        );
        const expanded = expandedEmployeeCode === employee.employee_code;
        const responseTimestamp = employee.updated_at ?? employee.created_at ?? employee.ready_at;
        const responseTime = responseTimestamp ? new Date(responseTimestamp).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" }) : null;

        return <li
          key={employee.employee_code}
          className={
            notReady
              ? styles.notReadyCard
              : ready
                ? undefined
                : styles.waitingCard
          }
        >
          <div className={styles.mobileCard}>
            <button
              type="button"
              className={styles.mobileCardHeading}
              aria-expanded={expanded}
              aria-controls={expanded ? `readiness-detail-${employee.employee_code}` : undefined}
              onClick={() => setExpandedEmployeeCode(expanded ? null : employee.employee_code)}
            >
              <span className={`${styles.mobilePersonIcon} ${notReady ? styles.mobilePersonIconNotReady : ready ? styles.mobilePersonIconReady : styles.mobilePersonIconWaiting}`} aria-hidden="true">
                <FaWalking />
                <span className={`${styles.mobileIconBadge} ${notReady ? styles.mobileIconBadgeNotReady : ready ? styles.mobileIconBadgeReady : styles.mobileIconBadgeWaiting}`}>
                  {notReady ? <X size={9} strokeWidth={3} /> : ready ? <Check size={9} strokeWidth={3} /> : <CiNoWaitingSign size={11} />}
                </span>
              </span>
              <span className={styles.mobileIdentity}>
                <span className={styles.mobileNameLine}>
                  <span className={styles.mobileCode}>{employee.employee_code}</span>
                  <span className={styles.mobileSeparator} aria-hidden="true">·</span>
                  <span className={styles.mobileName}>{employee.first_name} {employee.last_name}{employee.employee_code === empCode ? " (คุณ)" : ""}</span>
                </span>
                <span className={styles.mobilePosition}>{employee.position_name || "ไม่ระบุตำแหน่ง"}</span>
              </span>
              <span className={styles.mobileMeta}>
                <span className={`${styles.mobileStatus} ${notReady ? styles.mobileStatusNotReady : ready ? styles.mobileStatusReady : styles.mobileStatusWaiting}`}>
                  {notReady ? "ไม่พร้อมปฏิบัติงาน" : ready ? "พร้อมปฏิบัติงาน" : "ยังไม่ยืนยัน"}
                </span>
                {responseTime
                  ? <time className={styles.mobileDate} dateTime={responseTimestamp ?? undefined}>{responseTime}</time>
                  : <span className={styles.mobileDate} aria-label="ยังไม่มีเวลายืนยัน">--:--</span>}
              </span>
              {expanded ? <ChevronUp className={styles.mobileChevron} size={18} aria-hidden="true" /> : <ChevronRight className={styles.mobileChevron} size={18} aria-hidden="true" />}
            </button>
            {expanded && <div id={`readiness-detail-${employee.employee_code}`} className={styles.mobileDetail}>
              <div className={styles.inlineFullHistory}>
                {(() => {
                  const key = `${source}:${workDate}:${employee.employee_code}`;
                  const result = inlineDetail?.key === key ? inlineDetail : null;
                  if (!result || (!result.detail && !result.error)) {
                    return <ReadinessDetailLoading />;
                  }
                  if (result.error) {
                    return <p className={styles.inlineFullError} role="alert">{result.error}</p>;
                  }
                  const detail = result.detail;
                  if (!detail) return null;
                  const stamp = (value: string) => Date.parse(/[zZ]|[+-]\d{2}:?\d{2}$/.test(value) ? value : `${value.replace(" ", "T")}+07:00`);
                  const displayTime = (value: string) => new Date(stamp(value)).toLocaleString("th-TH", { timeZone: "Asia/Bangkok", dateStyle: "medium", timeStyle: "short" });
                  const readinessItems: TimelineItem[] = detail.readiness_events.map((event) => ({
                    key: `ready-${event.readiness_id}`,
                    at: stamp(event.submitted_at),
                    content: <>
                      <div className={styles.readinessEntryLine}>
                        <time dateTime={event.submitted_at} className={styles.readinessEntryTime}>{displayTime(event.submitted_at)}</time>
                        <span className={`${styles.mobileStatus} ${event.status === "READY" ? styles.mobileStatusReady : styles.mobileStatusNotReady}`}>{event.status === "READY" ? "พร้อมปฏิบัติงาน" : "ไม่พร้อมปฏิบัติงาน"}</span>
                      </div>
                      {event.remark?.trim() && <p className={styles.readinessMessage}>{event.remark.trim()}</p>}
                    </>,
                  }));
                  // ESS_READINESS_ACTIVITY_SLOTS_V1
                   const hasAttendanceActivity =
                     detail.attendance_access &&
                     detail.attendance_records.some(
                       (record) => Boolean(
                         record.checkin ||
                         record.checkout ||
                         (record.checkout_events?.length ?? 0) > 0
                       )
                     );

                   const showPunchSlots = detail.attendance_access && (
                     detail.readiness_events.length > 0 ||
                     hasAttendanceActivity
                   );

                   const attendanceRecords = showPunchSlots
                     ? (
                         detail.attendance_access &&
                         detail.attendance_records.length > 0
                           ? detail.attendance_records
                           : [null]
                       )
                     : [];
                  // One check-in from at_time_record, every checkout from at_time_checkout.
                  // A parent checkout summary is shown only for legacy records with no logs.
                  const punchItems: TimelineItem[] = attendanceRecords.flatMap((record) => {
                    const checkoutLogs = record?.checkout_events ?? [];
                    const events = [
                      {
                        key: `${record?.time_record_id ?? "empty"}-checkin`,
                        checkin: true,
                        value: record?.checkin ?? null,
                        location: record?.checkin_location_name ?? null,
                        savedLocation: record?.checkin_location ?? null,
                        latitude: record?.checkin_lat ?? null,
                        longitude: record?.checkin_lng ?? null,
                        image: record?.checkin_image ?? null,
                        remark: record?.checkin_remark ?? null,
                      },
                      ...(checkoutLogs.length > 0
                        ? checkoutLogs.map((log) => ({
                            key: `checkout-log-${log.id}`,
                            checkin: false,
                            value: log.checkout,
                            location: log.checkout_location_name,
                            savedLocation: log.checkout_location,
                            latitude: log.checkout_lat,
                            longitude: log.checkout_lng,
                            image: log.image_path,
                            remark: log.checkout_remark,
                          }))
                        : [{
                            key: `${record?.time_record_id ?? "empty"}-checkout`,
                            checkin: false,
                            value: record?.checkout ?? null,
                            location: record?.checkout_location_name ?? null,
                            savedLocation: record?.checkout_location ?? null,
                            latitude: record?.checkout_lat ?? null,
                            longitude: record?.checkout_lng ?? null,
                            image: record?.checkout_image ?? null,
                            remark: record?.checkout_remark ?? null,
                          }]),
                    ];

                    return events.map((event) => {
                      const { checkin, value, location, savedLocation, image, remark, latitude, longitude } = event;
                      const popupLocation: AttendanceAllowedLocation = {
                        location_id: savedLocation?.location_id ?? null,
                        location_type: savedLocation?.location_type ?? "UNSPECIFIED",
                        location_name: location || savedLocation?.location_name || "ไม่ระบุสถานที่",
                        latitude: savedLocation?.latitude ?? latitude ?? null,
                        longitude: savedLocation?.longitude ?? longitude ?? null,
                        radius_meter: savedLocation?.radius_meter ?? null,
                        grace_meter: savedLocation?.grace_meter ?? null,
                        location_detail: savedLocation?.location_detail ?? null,
                        allowed_actions: savedLocation?.allowed_actions ?? [checkin ? "CHECKIN" : "CHECKOUT"],
                      };
                      return {
                        key: event.key,
                        at: value ? stamp(value) : Infinity,
                        entryClassName: value ? checkin ? styles.timelineCheckinEntry : styles.timelineCheckoutEntry : "",
                        content: <>
                          <div className={styles.readinessEntryLine}>
                            {value ? <time dateTime={value} className={styles.readinessEntryTime}>{displayTime(value)}</time> : <span className={styles.timelinePlaceholder}>{new Date(`${workDate}T12:00:00+07:00`)
      .toLocaleDateString("th-TH", {
        timeZone: "Asia/Bangkok",
        day: "numeric",
        month: "short",
        year: "numeric"
      })} --:--</span>}
                            <span className={`${styles.mobileStatus} ${value ? (checkin ? styles.timelinePunchBlue : styles.timelineCheckout) : styles.mobileStatusWaiting}`}>{checkin ? "เข้างาน" : "ออกงาน"}</span>
                          </div>
                          <div className={styles.timelinePunchEvidence}>
                            <PunchPhoto path={image ?? null} label={checkin ? "รูปเวลาเข้า" : "รูปเวลาออก"} onOpen={(src, label) => setPhotoPreview({ src, label })} />
                            <span className={styles.timelinePunchDetails}>
                              {(value ? Boolean(record && (checkin ? record.scheduled_start : record.scheduled_end)) : true) && (
                                <span className={styles.timelineShiftTime}>
                                  {value ? (checkin ? record?.scheduled_start : record?.scheduled_end) : "--:--"}
                                 {(() => {
                                   if (!value) return null;

                                   const scheduledValue = checkin
                                     ? record?.scheduled_start
                                     : record?.scheduled_end;

                                   if (!scheduledValue) return null;

                                   const actual = punchTime(value);
                                   const scheduled = punchTime(scheduledValue);

                                   if (
                                     actual === "--:--" ||
                                     scheduled === "--:--"
                                   ) return null;

                                   const minutes = (time: string) => {
                                     const [h, m] = time.split(":").map(Number);
                                     return h * 60 + m;
                                   };

                                   const isLate = checkin &&
                                     minutes(actual) > minutes(scheduled);

                                   const isEarly = !checkin &&
                                     minutes(actual) < minutes(scheduled);

                                   if (!isLate && !isEarly) return null;

                                   return (
                                     <span className={styles.timelineTimeWarning}>
                                       {isLate ? " (เข้าสาย)" : " (ออกก่อนเวลา)"}
                                     </span>
                                   );
                                 })()}

                                </span>
                              )}
                              {(location || savedLocation?.location_name) ? (
                                <button
                                  type="button"
                                  className={styles.timelineLocationButton}
                                  onClick={() => setPunchMapLocation(popupLocation)}
                                  aria-label={`ดูสถานที่ ${location || savedLocation?.location_name}`}
                                >
                                  <MapPin size={13} strokeWidth={1.8} aria-hidden="true" />
                                  <span>{location || savedLocation?.location_name}</span>
                                </button>
                              ) : (
                                <span className={styles.timelineLocationUnavailable}><MapPinOff size={13} strokeWidth={1.8} aria-hidden="true" /><span>--------</span></span>
                              )}
                            </span>
                          </div>
                          {remark?.trim() && <p className={styles.readinessMessage}>{remark.trim()}</p>}
                        </>,
                      };
                    });
                  });
                  // ESS_MUTED_EMPTY_PUNCH_V1
                   const timeline = [...readinessItems, ...punchItems].sort((a, b) => a.at - b.at);

                   // ESS_LATEST_EVENT_DOT_V1
                   // The latest recorded event, excluding empty placeholders.
                   const latestActualKey = timeline
                     .filter((item) => Number.isFinite(item.at))
                     .slice(-1)[0]?.key;
                  return <>
                    {detail.readiness_events.length === 0 && <p className={`${styles.inlineFullNotice} ${styles.inlineNoReadiness}`}><CircleAlert size={15} strokeWidth={1.8} aria-hidden="true" /><span>ยังไม่มีการยืนยันในวันที่เลือก</span></p>}
                    {!detail.attendance_access && <p className={styles.inlineFullNotice}>ไม่มีสิทธิ์ดูข้อมูลการลงเวลาของพนักงานนี้</p>}
                    <div className={styles.readinessTimeline} role="list" aria-label="ประวัติความพร้อมและการลงเวลา เรียงจากเก่าไปใหม่">
                      {timeline.map((item) => <div key={item.key} className={`${styles.readinessEntry} ${item.entryClassName || ""} ${item.key === latestActualKey ? styles.timelineLatestActual : ""}`.trim()} role="listitem">{item.content}</div>)}
                    </div>
                  </>;
                })()}
                <div className={styles.inlineFullOrganization}>
                  <span>หน่วยงาน</span><strong>{organization(employee)}</strong>
                </div>
              </div>
            </div>}
          </div>
      </li>;
      })}</ul>}
      {!loading && !error && visible.length === 0 && <div className={styles.emptyFrame}>
        <div className={styles.emptyState} role="status">
          <div className={styles.emptyIconWrap} aria-hidden="true">
            <div className={styles.emptyIconCircle}><FileSearch size={64} strokeWidth={1.9} /></div>
          </div>
          <h2 className={styles.emptyTitle}>ไม่พบพนักงาน</h2>
          <div className={styles.emptyDivider} />
          <p className={styles.emptyHint}><Info size={24} strokeWidth={2.5} aria-hidden="true" /><span>กรุณาตรวจสอบเงื่อนไขการค้นหาอีกครั้ง</span></p>
        </div>
      </div>}

      {photoPreview && <div className={styles.photoPreviewBackdrop} role="presentation"
        onMouseDown={(event) => { if (event.target === event.currentTarget) setPhotoPreview(null); }}>
        <section className={styles.photoPreviewDialog} role="dialog" aria-modal="true" aria-label={photoPreview.label}>
          <button type="button" autoFocus className={styles.photoPreviewClose}
            onClick={() => setPhotoPreview(null)} aria-label="ปิดรูปภาพ"><X size={22} aria-hidden="true" /></button>
          <img src={photoPreview.src} alt={photoPreview.label} className={styles.photoPreviewImage} />
        </section>
      </div>}
      {punchMapLocation && (
        <LocationMapModal
          location={punchMapLocation}
          onClose={() => setPunchMapLocation(null)}
        />
      )}
      {detailEmployee && <ReadinessDayDetailModal key={`${source}:${workDate}:${detailEmployee.employee_code}`} employee={detailEmployee} workDate={workDate} source={source} onClose={() => setDetailEmployee(null)} />}

      {!loading && !error && visible.length > 0 && (
        <TablePagination
          total={total}
          page={currentPage}
          pageSize={pageSize}
          onPageChange={setPage}
          onPageSizeChange={(size) => {
            setPageSize(size);
            setPage(1);
          }}
          label="คน"
          showSinglePageControls
        />
      )}

      <div className={styles.back}><BackButton onClick={onBack} /></div>
    </section>
  </main>;
}
