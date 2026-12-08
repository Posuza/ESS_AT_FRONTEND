import { BsThreeDots } from "react-icons/bs";
import { IoMdSettings } from "react-icons/io";
import { HiMiniUserGroup } from "react-icons/hi2";
import { FaSitemap, FaWalking } from "react-icons/fa";
import { PiDoorOpenFill } from "react-icons/pi";
// src/pages/UserMenu.tsx

import UnReadyReasonTextfield from "@/components/Modal/UnReadyReasonTextfield";
import ReadinessSuccessModal from "@/components/Modal/ReadinessSuccessModal";
import { useEffect, useMemo, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { ChevronRight } from "lucide-react";
import { TbClockShare, TbClockX } from "react-icons/tb";
import {
  faBed,
  faFileLines,
  faLocationDot,
  faRightFromBracket,
} from "@fortawesome/free-solid-svg-icons";

import Header from "@/layout/Header";
import RecordLocationMapModal from "@/components/Attendance/Modal/RecordLocationMapModal";
import api from "@/lib/api";
import { attendanceService } from "@/services/attendance.service";
import type {
  AttendanceAllowedLocation,
  AttendanceContext,
  WorkReadinessStatus,
} from "@/types/users/attendance";
import type { ManagementRole } from "@/utils/adminAccess";
import styles from "./UserMenu.module.css";

type OrganizationInfo = {
  fieldName: string;
  divisionName: string;
  routeName: string;
};

type EmployeeOrganizationInfoResponse = {
  field_name?: string | null;
  division_name?: string | null;
  route_name?: string | null;
};

type Props = {
  empCode: string;
  managementRole: ManagementRole | null;
  canManageTeam?: boolean;
  canViewHR?: boolean;
  displayName?: string;

  /**
   * ค่าที่ App.tsx เก็บไว้ เป็น fallback ระหว่างรอ Home โหลด API
   */
  fieldName?: string | null;
  divisionName?: string | null;
  routeName?: string | null;

  /**
   * Home.tsx โหลดข้อมูลเสร็จแล้วส่งค่ากลับไป App.tsx
   * เพื่อให้ App.tsx ส่งต่อไปหน้า Checkpoint
   */
  onOrganizationInfoLoaded?: (organizationInfo: OrganizationInfo) => void;

  onLogout: () => void;
  onGoCheckInOut: (context?: {workDate: string; sessionId: string | null}) => void;



  onGoLeaveShifts: () => void;
  onGoAllowedLocations: () => void;
  onGoAttendanceRecords: () => void;
  onGoReadinessList: () => void;
  onGoOther?: () => void;
  onGoHRManagement?: () => void;
};

function cleanText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function formatThaiPunch(value: string | null, fallbackDate: string): string {
  if (!value) return "";
  const punchDate = value.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0] ?? fallbackDate;
  const punchTime = value.match(/\b\d{2}:\d{2}\b/)?.[0] ?? "";
  const date = new Date(`${punchDate}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return punchTime || value;
  const weekday = date.toLocaleDateString("th-TH", {
    weekday: "long",
    timeZone: "UTC",
  });
  const calendarDate = date.toLocaleDateString("th-TH", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
  return `${weekday} ที่ ${calendarDate}${punchTime ? ` ${punchTime} น.` : ""}`;
}

/**
 * Home เป็นหน้าแรก:
 * ดึงข้อมูล ภาค / เขต / เส้นทาง ตั้งแต่เข้าหน้า Home
 */
async function getEmployeeOrganizationInfo(
  employeeCode: string,
): Promise<OrganizationInfo> {
  const cleanEmployeeCode = employeeCode.trim();

  if (!cleanEmployeeCode) {
    return {
      fieldName: "",
      divisionName: "",
      routeName: "",
    };
  }

  const data = await api.get<EmployeeOrganizationInfoResponse>(
    `/employees/${encodeURIComponent(cleanEmployeeCode)}`,
  );

  return {
    fieldName: cleanText(data.field_name),
    divisionName: cleanText(data.division_name),
    routeName: cleanText(data.route_name),
  };
}

function getOrganizationValues(
  fieldName?: string | null,
  divisionName?: string | null,
  routeName?: string | null,
): string[] {
  return [fieldName, divisionName, routeName]
    .map((value) => value?.trim() || "")
    .filter(Boolean);
}

export default function UserMenu({
  empCode,
  managementRole,
  canViewHR,
  canManageTeam = false,
  displayName,
  fieldName,
  divisionName,
  routeName,
  onOrganizationInfoLoaded,
  onLogout,
  onGoCheckInOut,
  onGoLeaveShifts,
  onGoAllowedLocations,
  onGoAttendanceRecords,
  onGoOther,
  onGoHRManagement,
}: Props) {
  /**
   * เก็บค่าที่ Home โหลดจาก API ไว้แสดงเองทันที
   */
  const [loadedOrganizationInfo, setLoadedOrganizationInfo] = useState<OrganizationInfo>({
    fieldName: "",
    divisionName: "",
    routeName: "",
  });
  const [attendanceContext, setAttendanceContext] =
    useState<AttendanceContext | null>(null);
  const [attendanceContextError, setAttendanceContextError] = useState("");
  const [sessionChoices, setSessionChoices] = useState<import("@/services/attendance.service").AttendanceSessionChoice[]>([]);
  const [chosenSession, setChosenSession] = useState<{workDate: string; sessionId: string} | null>(null);
  const [readiness, setReadiness] = useState<WorkReadinessStatus | null>(null);
  const [clockSync, setClockSync] = useState<{server: number; local: number} | null>(null);
  const [clockTick, setClockTick] = useState(0);
  useEffect(() => { const timer = window.setInterval(() => setClockTick(performance.now()), 500); return () => window.clearInterval(timer); }, []);
  const serverNow = clockSync ? clockSync.server + Math.max(0, clockTick - clockSync.local) : NaN;
  const withinWindow = (start?: string | null, end?: string | null) => {
    const parse = (v?: string | null) => v ? Date.parse(/(?:Z|[+-]\d{2}:\d{2})$/i.test(v) ? v : v + "+07:00") : NaN;
    return Number.isFinite(serverNow) && parse(start) <= serverNow && serverNow <= parse(end);
  };
  const sameSelection = !chosenSession || (readiness?.work_date === chosenSession.workDate && readiness?.schedule_session_id === chosenSession.sessionId);
  const checkinWindowOpen = sameSelection && readiness?.checkin_window_open === true && withinWindow(attendanceContext?.checkin_open, attendanceContext?.checkin_close);
  const checkoutWindowOpen = sameSelection && readiness?.checkout_window_open === true && withinWindow(attendanceContext?.checkout_open, attendanceContext?.checkout_close);
  const isReadyDisplayActive = readiness?.status === "READY";
  const isNotReadyDisplayActive = readiness?.status === "NOT_READY";
  const hasAttendancePunch = Boolean(
    attendanceContext
    && (attendanceContext.checkin_used_at || attendanceContext.checkout_used_at || attendanceContext.checkin || attendanceContext.checkout)
    && attendanceContext.work_date === readiness?.work_date
    && (attendanceContext.emp_shift_code ?? attendanceContext.schedule_session_id ?? null) === (readiness?.emp_shift_code ?? readiness?.schedule_session_id ?? null),
  );
  const canSetReadiness = attendanceContext?.status === "WORK"
    && attendanceContext.employee_code === empCode
    && Boolean(attendanceContext.emp_shift_code ?? attendanceContext.schedule_session_id)
    && attendanceContext.work_date === readiness?.work_date
    && (attendanceContext.emp_shift_code ?? attendanceContext.schedule_session_id ?? null) === (readiness?.emp_shift_code ?? readiness?.schedule_session_id ?? null)
    && !hasAttendancePunch && checkinWindowOpen && readiness?.readiness_window_open === true;
  const [readinessLoading, setReadinessLoading] = useState(true);
  const [readinessSaving, setReadinessSaving] = useState(false);
  const attendanceActionsReady = isReadyDisplayActive && !readinessLoading && !readinessSaving
    && attendanceContext?.status === "WORK" && attendanceContext.employee_code === empCode
    && attendanceContext.work_date === readiness?.work_date
    && (attendanceContext.emp_shift_code ?? attendanceContext.schedule_session_id ?? null) === (readiness?.emp_shift_code ?? readiness?.schedule_session_id ?? null);
  const canCheckIn = checkinWindowOpen && attendanceActionsReady && !(attendanceContext?.checkin_used_at || attendanceContext?.checkin);
  const canCheckOut = checkoutWindowOpen && attendanceActionsReady && Boolean(attendanceContext?.checkin_used_at || attendanceContext?.checkin);
  const [readinessError, setReadinessError] = useState("");
  const [notReadyRemark, setNotReadyRemark] = useState("");
  const [showNotReadyRemark, setShowNotReadyRemark] = useState(false);
  const [notReadySuccessOpen, setNotReadySuccessOpen] = useState(false);
  const [recordLocation, setRecordLocation] = useState<{
    kind: "checkin" | "checkout";
    location: AttendanceAllowedLocation;
    recordedLocationName: string | null;
    recordedPosition: { lat: number; lng: number } | null;
  } | null>(null);

  // Readiness is server-owned; reset is never based on localStorage or a React toggle.
  useEffect(() => {
    let cancelled = false;
    let refreshing = false;
    let expiryTimer: ReturnType<typeof setTimeout> | undefined;

    async function refresh() {
      if (cancelled || refreshing || document.visibilityState === "hidden") return;
      refreshing = true;
      try {
        const result = await attendanceService.getReadiness(chosenSession?.workDate, chosenSession?.sessionId);
        if (cancelled) return;
        const choices = await attendanceService.getSessions();
        if (!cancelled) setSessionChoices(choices);
        if (cancelled) return;
        const server = Date.parse(result.server_time);
        const local = performance.now();
        setClockSync(Number.isFinite(server) ? {server, local} : null);
        setClockTick(local);
        setReadiness(result);
        setReadinessError("");
        setReadinessLoading(false);
        if (expiryTimer) clearTimeout(expiryTimer);
        if (result.server_time) {
          // Refresh when Bangkok's calendar day changes; never delete historical rows.
          const serverMs = Date.parse(result.server_time);
          if (Number.isFinite(serverMs)) {
            const local = new Date(serverMs + 7 * 3600_000);
            const nextOffset = local.getUTCHours() >= 6 ? 1 : 0;
            const nextBoundary = Date.UTC(
              local.getUTCFullYear(),
              local.getUTCMonth(),
              local.getUTCDate() + nextOffset,
              6,
            );
            expiryTimer = setTimeout(
              () => {
                void refresh();
              },
              Math.max(1000, nextBoundary - local.getTime() + 1000),
            );
          }
        }
      } catch (reason) {
        if (cancelled) return;
        setClockSync(null);
        setReadinessError(
          reason instanceof Error
            ? reason.message
            : "โหลดสถานะความพร้อมไม่สำเร็จ",
        );
        setReadinessLoading(false);
      } finally {
        refreshing = false;
      }
    }

    const onFocus = () => {
      void refresh();
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") void refresh();
    };
    setReadiness(null);
    setClockSync(null);
    setReadinessLoading(true);
    void refresh();
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      if (expiryTimer) clearTimeout(expiryTimer);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [empCode, chosenSession]);

  useEffect(() => {
    let cancelled = false;
    setAttendanceContext(null);
    setAttendanceContextError("");
    // For an overnight shift, use the original work_date, not today's calendar date.
    attendanceService
      .getContext(
        readiness?.work_date ?? undefined,
        true,
        readiness?.schedule_session_id,
      )
      .then((result) => {
        if (!cancelled) setAttendanceContext(result);
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setAttendanceContextError(
            reason instanceof Error
              ? reason.message
              : "โหลดตารางงานวันนี้ไม่สำเร็จ",
          );
      });
    return () => {
      cancelled = true;
    };
  }, [empCode, readiness?.ready, readiness?.work_date, readiness?.schedule_session_id]);

  const handleReady = async () => {
    if (readinessSaving || readiness?.ready || !canSetReadiness) return;
    setReadinessSaving(true);
    setReadinessError("");
    try {
      const result = await attendanceService.markReady(attendanceContext?.work_date, attendanceContext?.schedule_session_id);
      setReadiness(result);
    } catch (reason) {
      setReadinessError(
        reason instanceof Error
          ? reason.message
          : "ไม่สามารถยืนยันความพร้อมได้",
      );
    } finally {
      setReadinessSaving(false);
    }
  };

  const openNotReadyModal = () => {
    if (readinessLoading || readinessSaving || !canSetReadiness) return;

    setReadinessError("");
    setNotReadyRemark(readiness?.remark ?? "");
    setShowNotReadyRemark(true);
  };

  const handleNotReady = async (remark: string) => {
    if (readinessSaving || readinessLoading || !canSetReadiness) return;
    setReadinessSaving(true);
    setReadinessError("");
    try {
      const result = await attendanceService.markNotReady(remark.trim(), attendanceContext?.work_date, attendanceContext?.schedule_session_id);
      setReadiness(result);
      setShowNotReadyRemark(false);
      setNotReadyRemark("");
      setNotReadySuccessOpen(true);
    } catch (reason) {
      setReadinessError(
        reason instanceof Error ? reason.message : "ไม่สามารถบันทึกไม่พร้อมได้",
      );
    } finally {
      setReadinessSaving(false);
    }
  };

  useEffect(() => {
    const cleanEmployeeCode = empCode.trim();

    if (!cleanEmployeeCode) {
      const emptyOrganizationInfo = {
        fieldName: "",
        divisionName: "",
        routeName: "",
      };

      onOrganizationInfoLoaded?.(emptyOrganizationInfo);
      return;
    }

    let cancelled = false;

    async function loadOrganizationInfoFromHome() {
      try {
        const organizationInfo = await getEmployeeOrganizationInfo(cleanEmployeeCode);

        if (cancelled) return;

        setLoadedOrganizationInfo(organizationInfo);

        /**
         * ส่งข้อมูลกลับไป App.tsx
         * แล้ว App.tsx จะส่งต่อไป Checkpoint
         */
        onOrganizationInfoLoaded?.(organizationInfo);
      } catch (error) {
        console.error("[Home] load patrol area error:", error);

        if (cancelled) return;

        const emptyOrganizationInfo = {
          fieldName: "",
          divisionName: "",
          routeName: "",
        };

        setLoadedOrganizationInfo(emptyOrganizationInfo);
        onOrganizationInfoLoaded?.(emptyOrganizationInfo);
      }
    }

    void loadOrganizationInfoFromHome();

    return () => {
      cancelled = true;
    };
  }, [empCode, onOrganizationInfoLoaded]);

  /**
   * ใช้ค่าที่ Home โหลดเองก่อน
   * ถ้ายังโหลดไม่เสร็จ จึงใช้ fallback จาก App.tsx
   */
  const organizationValues = useMemo(
    () =>
      getOrganizationValues(
        loadedOrganizationInfo.fieldName || fieldName,
        loadedOrganizationInfo.divisionName || divisionName,
        loadedOrganizationInfo.routeName || routeName,
      ),
    [
      divisionName,
      fieldName,
      loadedOrganizationInfo.divisionName,
      loadedOrganizationInfo.fieldName,
      loadedOrganizationInfo.routeName,
      routeName,
    ],
  );

  const openRecordLocation = (kind: "checkin" | "checkout") => {
    if (!attendanceContext) return;
    const checkin = kind === "checkin";
    const recordSite = checkin
      ? attendanceContext.checkin_record_location
      : attendanceContext.checkout_record_location;
    const assignedSite = attendanceContext.allowed_locations.find(
      (site) =>
        site.location_type === "SPECIFIED" &&
        site.allowed_actions.includes(checkin ? "CHECKIN" : "CHECKOUT") &&
        site.latitude !== null &&
        site.longitude !== null,
    );
    const location =
      recordSite?.latitude != null && recordSite.longitude != null
        ? recordSite
        : (assignedSite ?? recordSite);
    const name = checkin
      ? attendanceContext.checkin_location_name
      : attendanceContext.checkout_location_name;
    const latitude = checkin
      ? attendanceContext.checkin_lat
      : attendanceContext.checkout_lat;
    const longitude = checkin
      ? attendanceContext.checkin_lng
      : attendanceContext.checkout_lng;
    setRecordLocation({
      kind,
      recordedLocationName: name,
      location: location ?? {
        location_id: null,
        location_type: "UNSPECIFIED",
        location_name: name ?? "ไม่ระบุสถานที่",
        latitude: null,
        longitude: null,
        radius_meter: null,
        grace_meter: null,
        location_detail: null,
        allowed_actions: [checkin ? "CHECKIN" : "CHECKOUT"],
      },
      recordedPosition:
        latitude !== null && longitude !== null
          ? { lat: latitude, lng: longitude }
          : null,
    });
  };

  return (
    <main className="guts-bg">
      <div className={styles.home}>
        <section className="guts-home-card" aria-label="Home">
          <Header empCode={empCode} displayName={displayName} />

          <h2 className={styles.title}>หน้าหลัก</h2>

          {organizationValues.length > 0 ? (
            <div className={styles.orgInfo} aria-label="ข้อมูลแนวสายตรวจ">
              {organizationValues.map((value, index) => (
                <span className={styles.orgItem} key={`${value}-${index}`}>
                  {value}
                </span>
              ))}
            </div>
          ) : null}

          {sessionChoices.length > 1 && <label className={styles.orgInfo} style={{display:"grid",gap:6}}>
            <span>เลือกรอบการทำงาน</span>
            <select value={chosenSession?.sessionId ?? "auto"} onChange={e => {const choice = sessionChoices.find(x => x.session_id === e.target.value); setChosenSession(choice ? {workDate:choice.work_date,sessionId:choice.session_id} : null);}} style={{width:"100%",padding:8}}>
              <option value="auto">เลือกรอบที่เหมาะสมอัตโนมัติ</option>
              {sessionChoices.map(x => <option key={x.session_id} value={x.session_id}>{x.work_date} · {x.shift_name} · {x.planned_start_at.slice(11,16)} | {x.planned_end_at.slice(11,16)}</option>)}
            </select>
          </label>}
          {!readinessLoading &&
            readiness?.status !== "READY" &&
            readiness?.status !== "NOT_READY" && (
              <section
                className={styles.readyPanel}
                aria-label="สถานะความพร้อมทำงาน"
              >
                <button
                  type="button"
                  className={styles.readyButton}
                  data-testid="ready-work-button"
                  onClick={() => {
                    void handleReady();
                  }}
                  disabled={readinessSaving || readinessLoading || !canSetReadiness}
                >
                  <span className={styles.readyIcon} aria-hidden="true">
                    <TbClockShare size={24} aria-hidden="true" />
                  </span>
                  <span className={styles.readyLabel}>
                    {readinessLoading
                      ? "กำลังตรวจสอบความพร้อม..."
                      : readinessSaving
                        ? "กำลังบันทึก..."
                        : "วันนี้-พร้อมปฏิบัติงาน"}
                  </span>
                  <ChevronRight
                    className={styles.readyChevron}
                    aria-hidden="true"
                  />
                </button>

                <button
                  type="button"
                  className={`${styles.readyButton} ${styles.notReadyButton}`}
                  data-testid="not-ready-work-button"
                  onClick={openNotReadyModal}
                  disabled={readinessSaving || readinessLoading || !canSetReadiness}
                >
                  <span className={styles.readyIcon} aria-hidden="true">
                    <TbClockX size={24} aria-hidden="true" />
                  </span>

                  <span className={styles.notReadyText}>
                    <span className={styles.readyLabel}>วันนี้-ไม่พร้อมปฏิบัติงาน</span>
                    <span className={styles.notReadyHint}>(ต้องระบุสาเหตุ)</span>
                  </span>
                  <ChevronRight
                    className={styles.readyChevron}
                    aria-hidden="true"
                  />
                </button>

                {!readinessLoading && !readinessError && (
                  <p className={styles.readyNote}>
                    {attendanceContext?.status === "NO_SCHEDULE"
                      ? "ไม่พบตารางงานวันนี้ จึงไม่สามารถแจ้งความพร้อมได้"
                      : attendanceContext?.status === "OFF" || attendanceContext?.status === "HOLIDAY"
                        ? "วันนี้เป็นวันหยุด จึงไม่สามารถแจ้งความพร้อมได้"
                        : !attendanceContext
                          ? "กำลังตรวจสอบตารางงานวันนี้..."
                          : !checkinWindowOpen ? "แจ้งความพร้อมได้เมื่อถึงช่วงเวลาเข้างาน" : "กดพร้อมทำงานก่อนเริ่มลงเวลาเข้างาน • ความพร้อมแยกตามรอบการทำงาน"}
                  </p>
                )}
                {readinessError && (
                  <p className={styles.readyError} role="alert">
                    {readinessError} กรุณาลองใหม่อีกครั้ง
                  </p>
                )}
              </section>
            )}

          {(readiness?.status === "READY" ||
            readiness?.status === "NOT_READY") && (
            <>
              <section
                className={styles.attendanceSummary}
                aria-label="ตารางงานวันนี้"
              >
                {!hasAttendancePunch && <div className={styles.readinessHeadingRow}>
                  <span
                    className={`${styles.readyTodayLabel} ${
                      isReadyDisplayActive ? "" : styles.readyTodayLabelNotReady
                    }`}
                    role={isNotReadyDisplayActive && canSetReadiness ? "button" : undefined}
                    tabIndex={
                      isNotReadyDisplayActive &&
                      canSetReadiness &&
                      !readinessLoading &&
                      !readinessSaving
                        ? 0
                        : undefined
                    }
                    aria-haspopup={
                      isNotReadyDisplayActive && canSetReadiness ? "dialog" : undefined
                    }
                    aria-disabled={isNotReadyDisplayActive && !canSetReadiness ? true : undefined}
                    onClick={
                      isNotReadyDisplayActive && canSetReadiness ? openNotReadyModal : undefined
                    }
                    onKeyDown={(event) => {
                      if (
                        isNotReadyDisplayActive && canSetReadiness &&
                        (event.key === "Enter" || event.key === " ")
                      ) {
                        event.preventDefault();
                        openNotReadyModal();
                      }
                    }}
                  >
                    {isReadyDisplayActive
                      ? "วันนี้-พร้อมปฏิบัติงาน"
                      : "วันนี้ - ไม่พร้อมปฏิบัติงาน"}
                  </span>
                  <button
                    type="button"
                    className={`${styles.readinessToggle} ${
                      isReadyDisplayActive
                        ? styles.readinessToggleInactive
                        : styles.readinessToggleActive
                    }`}
                    aria-pressed={isReadyDisplayActive}
                    disabled={readinessSaving || readinessLoading || !canSetReadiness}
                    onClick={() =>
                      readiness?.ready
                        ? openNotReadyModal()
                        : void handleReady()
                    }
                  >
                    {isReadyDisplayActive
                      ? "วันนี้-ไม่พร้อมปฏิบัติงาน"
                      : "วันนี้-พร้อมปฏิบัติงาน"}
                  </button>
                </div>}

                {attendanceContext ? (
                  <>
                    <div className={styles.summaryHeading}>
                      <strong>
                        {attendanceContext.status === "WORK"
                          ? `เวลาทำงาน ${attendanceContext.shift_start ?? "--:--"} – ${attendanceContext.shift_end ?? "--:--"} น.`
                          : attendanceContext.status === "HOLIDAY"
                            ? "วันหยุดบริษัท"
                            : attendanceContext.status === "OFF"
                              ? "วันหยุดตามตาราง"
                              : "ไม่พบตารางงานวันนี้"}
                      </strong>
                      <span>
                        {attendanceContext.schedule_name ??
                          attendanceContext.reason ??
                          ""}
                      </span>
                    </div>
                    {attendanceContext.status === "WORK" && (
                      <ul>
                        <li style={{color: checkinWindowOpen ? undefined : "#64748b"}}>
                          บันทึกเข้างานได้{" "}
                          {attendanceContext.checkin_open?.slice(11, 16) ??
                            "--:--"}{" "}
                          –{" "}
                          {attendanceContext.checkin_close?.slice(11, 16) ??
                            "--:--"}{" "}
                          น.
                        </li>
                        <li style={{color: checkoutWindowOpen ? undefined : "#64748b"}}>
                          บันทึกออกงานได้{" "}
                          {attendanceContext.checkout_open?.slice(11, 16) ??
                            "--:--"}{" "}
                          –{" "}
                          {attendanceContext.checkout_close?.slice(11, 16) ??
                            "--:--"}{" "}
                          น.
                        </li>
                      </ul>
                    )}
                    {attendanceContext.status === "WORK" && attendanceContext.normal_checkin_close && <p style={{fontSize:"0.85em",color:"#64748b"}}>เวลาเข้างานปกติถึง {attendanceContext.normal_checkin_close.slice(11,16)} น. · ลงเวลาสายได้ตามช่วงที่อนุญาต</p>}
                    {attendanceContext.status === "WORK" && !checkinWindowOpen && !checkoutWindowOpen && <p role="status" style={{color:"#64748b",fontSize:"0.85em"}}>ยังไม่อยู่ในช่วงเวลาที่อนุญาตให้ลงเวลา</p>}
                    <div className={styles.lastPunches}>
                      <div className={styles.punchRow}>
                        <button type="button" className={`${styles.checkinLabel} ${styles.punchActionLabel}`} aria-label="เข้างาน" disabled={!canCheckIn} onClick={() => onGoCheckInOut(attendanceContext ? {workDate:attendanceContext.work_date, sessionId:attendanceContext.schedule_session_id ?? null} : undefined)}>
                          <span className={styles.punchActionIcon} aria-hidden="true"><FaWalking size={21} /><PiDoorOpenFill size={30} /></span>
                          <span>เข้างาน</span>
                        </button>
                        <div className={styles.punchDetail}>
                          {attendanceContext.checkin ? (
                            <>
                              <span>
                                {formatThaiPunch(
                                  attendanceContext.checkin,
                                  attendanceContext.work_date,
                                )}
                              </span>
                              <button
                                type="button"
                                className={styles.recordLocationLink}
                                onClick={() => openRecordLocation("checkin")}
                              >
                                <FontAwesomeIcon icon={faLocationDot} aria-hidden="true" />
                                <span>{attendanceContext.checkin_location_name ??
                                  "ดูตำแหน่งที่บันทึกเวลาเข้า"}</span>
                              </button>
                            </>
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                      </div>
                      <div className={styles.punchRow}>
                        <button type="button" className={`${styles.checkoutLabel} ${styles.punchActionLabel}`} aria-label="ออกงาน" disabled={!canCheckOut} onClick={() => onGoCheckInOut(attendanceContext ? {workDate:attendanceContext.work_date, sessionId:attendanceContext.schedule_session_id ?? null} : undefined)}>
                          <span className={styles.punchActionIcon} aria-hidden="true"><PiDoorOpenFill size={30} /><FaWalking size={21} className={styles.checkoutWalkingIcon} /></span>
                          <span>ออกงาน</span>
                        </button>
                        <div className={styles.punchDetail}>
                          {attendanceContext.checkout ? (
                            <>
                              <span>
                                {formatThaiPunch(
                                  attendanceContext.checkout,
                                  attendanceContext.work_date,
                                )}
                              </span>
                              <button
                                type="button"
                                className={styles.recordLocationLink}
                                onClick={() => openRecordLocation("checkout")}
                              >
                                <FontAwesomeIcon icon={faLocationDot} aria-hidden="true" />
                                <span>{attendanceContext.checkout_location_name ??
                                  "ดูตำแหน่งที่บันทึกเวลาออก"}</span>
                              </button>
                            </>
                          ) : (
                            <span>—</span>
                          )}
                        </div>
                      </div>
                    </div>
                  </>
                ) : attendanceContextError ? (
                  <p className={styles.summaryError}>
                    {attendanceContextError}
                  </p>
                ) : (
                  <p className={styles.summaryLoading}>
                    กำลังโหลดตารางงานวันนี้...
                  </p>
                )}
              </section>
            </>
          )}

          <div className={styles.menuStack}>

            <button
              type="button"
              className={styles.menuBtn}
              onClick={onGoAllowedLocations}
            >
              <div className={styles.menuBox}>
                <div className={styles.iconWrap} aria-hidden="true">
                  <FontAwesomeIcon className={styles.fa} icon={faLocationDot} />
                </div>
                <div className={styles.text}>ข้อมูลสถานที่</div>
              </div>
            </button>

            <button
              type="button"
              className={styles.menuBtn}
              onClick={onGoAttendanceRecords}
            >
              <div className={styles.menuBox}>
                <div className={styles.iconWrap} aria-hidden="true">
                  <FontAwesomeIcon className={styles.fa} icon={faFileLines} />
                </div>
                <div className={styles.text}>รายงานประวัติการลงเวลา</div>
              </div>
            </button>

            {managementRole === "admin" || managementRole === "super_admin" ? (
              <>
                <button
                  type="button"
                  className={styles.menuBtn}
                  onClick={onGoLeaveShifts}
                >
                  <div className={styles.menuBox}>
                    <div className={styles.iconWrap} aria-hidden="true">
                      <FontAwesomeIcon className={styles.fa} icon={faBed} />
                    </div>

                    <div className={styles.text}>แก้ไขข้อมูลกะงาน</div>
                  </div>
                </button>
              </>
            ) : null}

            {(canManageTeam || managementRole === "supervisor" ||
              managementRole === "admin" ||
              managementRole === "super_admin") && (
              <button
                type="button"
                className={styles.menuBtn}
                onClick={onGoOther}
                disabled={!onGoOther}
              >
                <div className={styles.menuBox}>
                  <div className={`${styles.iconWrap} ${styles.hrIconWrap}`} aria-hidden="true">
                    {managementRole === "admin" || managementRole === "super_admin"
                      ? <BsThreeDots size={25} color="#075580" aria-hidden="true" />
                      : <><HiMiniUserGroup size={24} color="#075580" aria-hidden="true" /><IoMdSettings className={styles.hrMenuGear} size={13} aria-hidden="true" /></>}
                  </div>
                  <div className={styles.text}>
                    {managementRole === "super_admin"
                      ? "จัดการระบบสูงสุด"
                      : managementRole === "admin"
                        ? "จัดการระบบ"
                        : "เมนูจัดการทีมงาน"}
                  </div>
                </div>
              </button>
            )}

            {(canViewHR || managementRole === "hr" ||
              managementRole === "admin" ||
              managementRole === "super_admin") && (
              <button
                type="button"
                className={styles.menuBtn}
                onClick={onGoHRManagement}
                disabled={!onGoHRManagement}
              >
                <div className={styles.menuBox}>
                  <div className={`${styles.iconWrap} ${styles.hrIconWrap}`} aria-hidden="true">
                    <FaSitemap size={25} color="#075580" aria-hidden="true" />
                    <IoMdSettings className={styles.hrMenuGear} size={13} aria-hidden="true" />
                  </div>
                  <div className={styles.text}>เมนูทรัพยากรบุคคล</div>
                </div>
              </button>
            )}
          </div>

          <div className={styles.actions}>
            <button className={styles.logout} type="button" onClick={onLogout}>
              ออกจากระบบ
              <FontAwesomeIcon
                className={styles.logoutFa}
                icon={faRightFromBracket}
              />
            </button>
          </div>
        </section>
      </div>
      {recordLocation && (
        <RecordLocationMapModal
          key={`${recordLocation.kind}-${recordLocation.location.location_id ?? "unregistered"}`}
          location={recordLocation.location}
          recordedLocationName={recordLocation.recordedLocationName}
          recordedPosition={recordLocation.recordedPosition}
          kind={recordLocation.kind}
          onClose={() => setRecordLocation(null)}
        />
      )}

      <UnReadyReasonTextfield
        open={showNotReadyRemark}
        value={notReadyRemark}
        onCancel={() => {
          if (readinessSaving) return;
          setShowNotReadyRemark(false);
          setNotReadyRemark("");
        }}
        onConfirm={(remark) => {
          void handleNotReady(remark);
        }}
        loading={readinessSaving}
        error={readinessError}
      />

      <ReadinessSuccessModal
        open={notReadySuccessOpen}
        title="บันทึกสำเร็จ"
        message="บันทึกสถานะไม่พร้อมทำงานเรียบร้อยแล้ว"
        okText="ตกลง"
        onOk={() => setNotReadySuccessOpen(false)}
        onClose={() => setNotReadySuccessOpen(false)}
      />
    </main>
  );
}

// ESS_ATTENDANCE_WINDOW_CONTROLS_V1

// ESS_ATTENDANCE_RECORDING_V5
