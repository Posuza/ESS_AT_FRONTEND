import { useEffect, useRef, useState } from "react";
import BackButton from "@/components/BackButton";
import LocationListLoading from "@/components/LoadingLayout/LocationListLoading";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import Header from "@/layout/Header";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import { attendanceService } from "@/services/attendance.service";
import { timeRecordService, type AttendanceEligibility } from "@/services/timeRecord.service";
import type {
  AttendanceAllowedLocation,
  AttendanceContext,
} from "@/types/users/attendance";

import styles from "./AttendanceLocationSelection.module.css";

type Props = {
  empCode: string;
  displayName: string;
  workDate?: string;
  sessionId?: string | null;
  onSelect: (location: AttendanceAllowedLocation, context: {workDate:string;sessionId:string | null}) => void;
  onBack: () => void;
};

export default function AttendanceLocationSelection({
  empCode,
  displayName,
  onSelect,
  workDate,
  sessionId,
  onBack,
}: Props) {
  const [eligibility, setEligibility] = useState<AttendanceEligibility | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [context, setContext] = useState<AttendanceContext | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<AttendanceAllowedLocation | null>(null);
  const [loadingLocationKey, setLoadingLocationKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const locationRequestId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    withMinimumLoadingTime(attendanceService.getContext(workDate, true, sessionId))
      .then((result) => {
        if (!cancelled) setContext(result);
      })
      .catch((reason: unknown) => {
        if (!cancelled) {
          setError(reason instanceof Error ? reason.message : "โหลดพื้นที่ลงเวลาไม่สำเร็จ");
        }
      });
    return () => {
      cancelled = true;
      locationRequestId.current += 1;
    };
  }, [workDate, sessionId]);

  // Server eligibility is authoritative; location status is separate from action color.
  useEffect(() => {
    setEligibility(null);
    if (!context) return;
    let alive = true;
    let running = false;
    const refresh = async () => {
      if (running) return;
      running = true;
      try {
        const result = await timeRecordService.getAttendanceEligibility(empCode, context.work_date, context.schedule_session_id);
        if (alive) setEligibility(result);
      } catch { if (alive) setEligibility(null); }
      finally { running = false; }
    };
    void refresh();
    const timer = window.setInterval(() => void refresh(), 5000);
    return () => { alive = false; window.clearInterval(timer); };
  }, [empCode, context]);

  const action = context?.checkin ? "CHECKOUT" : "CHECKIN";
  const canPunch = context?.status === "WORK" && (action === "CHECKIN" ? eligibility?.can_checkin === true : eligibility?.can_checkout === true);
  const eligibleLocations = context?.allowed_locations.filter(location => location.allowed_actions.includes(action)) ?? [];
  const chooseLocation = async (location: AttendanceAllowedLocation) => {
    if (!context || !canPunch || submitting || !location.allowed_actions.includes(action) || location.assignment_status === "ABNORMAL") return;
    setSubmitting(true);
    setError("");
    try {
      const fresh = await attendanceService.getContext(context.work_date, true, context.schedule_session_id);
      const permission = await timeRecordService.getAttendanceEligibility(empCode, fresh.work_date, fresh.schedule_session_id);
      setContext(fresh);
      setEligibility(permission);
      const next = fresh.checkin ? "CHECKOUT" : "CHECKIN";
      const site = fresh.allowed_locations.find(item => item.location_id === location.location_id && item.location_type === location.location_type && item.allowed_actions.includes(next) && item.assignment_status !== "ABNORMAL");
      if (next !== action || fresh.status !== "WORK" || !site || !(next === "CHECKIN" ? permission.can_checkin : permission.can_checkout)) {
        setError("สิทธิ์หรือช่วงเวลาลงเวลาเปลี่ยนแปลง กรุณาตรวจสอบอีกครั้ง");
        return;
      }
      onSelect(site, {workDate:fresh.work_date, sessionId:fresh.schedule_session_id ?? null});
    } catch (reason) { setError(reason instanceof Error ? reason.message : "ตรวจสอบสิทธิ์ลงเวลาไม่สำเร็จ"); }
    finally { setSubmitting(false); }
  };

  const openLocation = async (location: AttendanceAllowedLocation) => {
    const requestId = ++locationRequestId.current;
    setError("");
    setLoadingLocationKey(`${location.location_type}-${location.location_id ?? "any"}`);
    setSelectedLocation(location);
    try {
      const latestContext = await withMinimumLoadingTime(attendanceService.getContext(context?.work_date ?? workDate, true, context?.schedule_session_id ?? sessionId));
      if (requestId !== locationRequestId.current) return;
      setContext(latestContext);
      const latestLocation = latestContext.allowed_locations.find((item) =>
        item.location_id === location.location_id && item.location_type === location.location_type,
      );
      if (!latestLocation) {
        setSelectedLocation(null);
        setError("ไม่พบสถานที่นี้ในรายการที่อนุญาตล่าสุด");
        return;
      }
      setSelectedLocation(latestLocation);
    } catch (reason) {
      if (requestId === locationRequestId.current) {
        setSelectedLocation(null);
        setError(reason instanceof Error ? reason.message : "โหลดข้อมูลสถานที่ล่าสุดไม่สำเร็จ");
      }
    } finally {
      if (requestId === locationRequestId.current) setLoadingLocationKey(null);
    }
  };

  const closeLocation = () => {
    locationRequestId.current += 1;
    setLoadingLocationKey(null);
    setSelectedLocation(null);
  };

  return (
    <main className="guts-bg">
      <div className={styles.shell}>
        <section className="guts-home-card" aria-label="เลือกพื้นที่ลงเวลา">
          <Header empCode={empCode} displayName={displayName} />
          <h1 className={styles.title}>หน้าจอ - เลือกหน่วยงาน</h1>
          <p className={styles.subtitle}>เลือกหน่วยงานที่ต้องการลงเวลาปฏิบัติงาน</p>

          {error && <p className={styles.error} role="alert">{error}</p>}

          <div className={styles.table} role="table" aria-label="เลือกหน่วยงานลงเวลา">
            <div className={styles.tableHeader} role="row">
              <span role="columnheader">หน่วยงาน</span>
              <span role="columnheader">ลงเวลาเข้า / ออก</span>
            </div>
            {!context && !error && <LocationListLoading variant="selection" />}
            {eligibleLocations.map((location) => (
              <div className={styles.row} role="row" key={`${location.location_type}-${location.location_id ?? "any"}`}>
                <span className={styles.locationName} role="cell">
                  <span className={styles.locationDetails}>
                    <button style={location.assignment_status === "NORMAL" ? {color: "#15803d"} : location.assignment_status === "ABNORMAL" ? {color: "#dc2626"} : undefined} className={styles.locationLink} type="button" onClick={() => void openLocation(location)} disabled={loadingLocationKey !== null}>
                      {location.location_name}
                    </button>
                    {!!location.group_names?.length && <small>{location.group_names.join(" · ")}</small>}
                  </span>
                </span>
                <button
                  className={`${styles.selectPunchButton} ${action === "CHECKIN" ? styles.actionIn : styles.actionOut}`}
                  type="button"
                  disabled={!canPunch || submitting || loadingLocationKey !== null || location.assignment_status === "ABNORMAL"}
                  onClick={() => void chooseLocation(location)}
                >
                  <span>{action === "CHECKIN" ? "เข้างาน" : "ออกงาน"}</span>
                </button>
              </div>
            ))}
          </div>

          {context && eligibleLocations.length === 0 && (
            <p className={styles.empty}>ไม่พบพื้นที่ที่อนุญาตสำหรับวันนี้</p>
          )}
          {context && context.status !== "WORK" && (
            <p className={styles.empty}>วันนี้เป็นวันหยุดหรือไม่มีตารางปฏิบัติงาน</p>
          )}

          {context?.status === "WORK" && !canPunch && <p className={styles.hint} role="status">{(action === "CHECKIN" ? eligibility?.checkin_reason : eligibility?.checkout_reason) || "กำลังตรวจสอบสิทธิ์และช่วงเวลาลงเวลา"}</p>}
          <p className={styles.hint}>เลือกสถานที่ลงเวลา ระบบจะตรวจสอบพิกัดและช่วงเวลาอีกครั้งก่อนบันทึก</p>
          <div className={styles.bottom}>
            <BackButton onClick={onBack} className={styles.compactBack} />
          </div>
        </section>
      </div>
      {selectedLocation && (
        <LocationMapModal location={selectedLocation} loading={loadingLocationKey !== null} onClose={closeLocation} />
      )}
    </main>
  );
}

// ESS_INNOVATION_SELECTION_V1

/* ESS_LOCATION_ACTIONS_V1 */
