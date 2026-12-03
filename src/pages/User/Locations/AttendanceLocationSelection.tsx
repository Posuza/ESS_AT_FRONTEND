import { useEffect, useRef, useState } from "react";
import BackButton from "@/components/BackButton";
import LocationListLoading from "@/components/LoadingLayout/LocationListLoading";
import LocationMapModal from "@/components/Modal/LocationMapModal";
import Header from "@/layout/Header";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import { attendanceService } from "@/services/attendance.service";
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

  // A completed pair is historical information, not a lock on future punches.
  // The employee chooses CHECKIN or CHECKOUT on the next screen, where the
  // server validates the action and shift window each time.
  const canPunch = context?.status === "WORK";
  const eligibleLocations = context?.allowed_locations.filter((location) =>
    location.allowed_actions.includes("CHECKIN") ||
    location.allowed_actions.includes("CHECKOUT"),
  ) ?? [];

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
                    <button className={styles.locationLink} type="button" onClick={() => void openLocation(location)} disabled={loadingLocationKey !== null}>
                      {location.location_name}
                    </button>
                  </span>
                </span>
                <button
                  className={styles.selectPunchButton}
                  type="button"
                  disabled={!canPunch || loadingLocationKey !== null}
                  onClick={() => {if(context) onSelect(location,{workDate:context.work_date,sessionId:context.schedule_session_id ?? null});}}
                >
                  <span>ดำเนินการต่อ</span>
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

          <p className={styles.hint}>เลือกพื้นที่เพื่อบันทึกเข้า–ออกได้หลายครั้ง ระบบจะตรวจสอบสิทธิ์และช่วงเวลาในขั้นตอนถัดไป</p>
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
