import { locationStatusStyle } from "@/lib/locationStatus";
import { businessNow } from "@/lib/clock";
import { createEligibilityLoader, eligibilityWindowState } from "../CheckInOut/attendanceEligibilityRefresh";
import { locationIdentity, temporaryPermissionDateRange, visibleLocations } from "./attendanceLocationRows";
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

type GpsFix = { latitude: number; longitude: number; timestamp: number };
const GPS_MAX_AGE = 15000;

function locationDistance(location: AttendanceAllowedLocation, fix: GpsFix): number | null {
  const {latitude, longitude} = location;
  if (latitude == null || longitude == null || !Number.isFinite(latitude) || !Number.isFinite(longitude) || Math.abs(latitude)>90 || Math.abs(longitude)>180) return null;
  const rad = Math.PI / 180;
  const a = Math.sin((latitude-fix.latitude)*rad/2)**2
    + Math.cos(fix.latitude*rad)*Math.cos(latitude*rad)*Math.sin((longitude-fix.longitude)*rad/2)**2;
  return 2*6371000*Math.asin(Math.sqrt(Math.min(1,Math.max(0,a))));
}

function gpsState(location: AttendanceAllowedLocation, fix: GpsFix | null, failed: boolean) {
  if (!fix || Date.now()-fix.timestamp > GPS_MAX_AGE) return failed ? "unavailable" : "pending";
  if (location.location_type === "UNSPECIFIED") return "inside";
  const distance = locationDistance(location,fix);
  const radius = location.radius_meter ?? 0;
  const grace = location.grace_meter ?? 0;
  if (distance == null || !Number.isFinite(radius) || !Number.isFinite(grace) || radius<0 || grace<0) return "invalid";
  return distance <= radius+grace ? "inside" : "outside";
}

function validFix(position: GeolocationPosition): GpsFix | null {
  const {latitude,longitude} = position.coords;
  return Number.isFinite(latitude) && Number.isFinite(longitude) && Math.abs(latitude)<=90 && Math.abs(longitude)<=180
    ? {latitude,longitude,timestamp:position.timestamp} : null;
}

export default function AttendanceLocationSelection({
  empCode,
  displayName,
  onSelect,
  workDate,
  sessionId,
  onBack,
}: Props) {
  const [eligibility, setEligibility] = useState<AttendanceEligibility | null>(null);
  const [now, setNow] = useState(() => businessNow());
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [loadEligibility] = useState(() => createEligibilityLoader(timeRecordService.getAttendanceEligibility));
  const previousWindow = useRef<{ data: AttendanceEligibility; phase: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [context, setContext] = useState<AttendanceContext | null>(null);
  const [selectedLocation, setSelectedLocation] = useState<AttendanceAllowedLocation | null>(null);
  const [loadingLocationKey, setLoadingLocationKey] = useState<string | null>(null);
  const [error, setError] = useState("");
  const locationRequestId = useRef(0);
  const [gps, setGps] = useState<GpsFix | null>(null);
  const [gpsFailed, setGpsFailed] = useState(false);
  const [gpsAttempt, setGpsAttempt] = useState(0);

  useEffect(() => {
    setGps(null);
    setGpsFailed(false);
    if (!navigator.geolocation) { setGpsFailed(true); return; }
    let active = true;
    const refresh = () => navigator.geolocation.getCurrentPosition(position => {
      if (!active) return;
      const fix = validFix(position);
      setGps(fix);
      setGpsFailed(!fix);
    }, () => {
      if (active) { setGps(null); setGpsFailed(true); }
    }, {enableHighAccuracy:true, maximumAge:0, timeout:10000});
    refresh();
    const timer = window.setInterval(refresh, 12000);
    const expiry = window.setInterval(() => setGps(previous => previous && Date.now()-previous.timestamp > GPS_MAX_AGE ? null : previous), 1000);
    return () => { active = false; window.clearInterval(timer); window.clearInterval(expiry); };
  }, [gpsAttempt]);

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

  // The clock is local; fetch only on entry, a context change, or a window transition.
  useEffect(() => {
    const timer = window.setInterval(() => setNow(businessNow()), 1000);
    return () => window.clearInterval(timer);
  }, []);
  const eligibilityWorkDate = context?.work_date;
  const eligibilitySessionId = context?.schedule_session_id ?? null;
  useEffect(() => {
    setEligibility(null);
    if (!eligibilityWorkDate) return;
    let alive = true;
    void loadEligibility(empCode, eligibilityWorkDate, eligibilitySessionId).then(
      (result) => { if (alive) setEligibility(result); },
      () => { if (alive) setEligibility(null); },
    );
    return () => { alive = false; };
  }, [empCode, eligibilityWorkDate, eligibilitySessionId, loadEligibility, refreshVersion]);

  const windowPhase = eligibilityWindowState(eligibility, now);
  useEffect(() => {
    const previous = previousWindow.current;
    previousWindow.current = eligibility ? { data: eligibility, phase: windowPhase } : null;
    if (eligibility && previous?.data === eligibility && previous.phase !== windowPhase) {
      setRefreshVersion((version) => version + 1);
    }
  }, [eligibility, windowPhase]);

  const action = context?.checkin ? "CHECKOUT" : "CHECKIN";
  const canPunch = context?.status === "WORK" && (action === "CHECKIN" ? eligibility?.can_checkin === true : eligibility?.can_checkout === true);
  const eligibleLocations = visibleLocations(context, action);
  const regularLocations = eligibleLocations.filter(location => location.location_type !== "UNSPECIFIED");
  const unrestrictedLocations = eligibleLocations.filter(location => location.location_type === "UNSPECIFIED");
  const chooseLocation = async (location: AttendanceAllowedLocation) => {
    if (!context || !canPunch || submitting || !location.allowed_actions.includes(action) || gpsState(location,gps,gpsFailed) !== "inside") return;
    setSubmitting(true);
    setError("");
    try {
      const fresh = await attendanceService.getContext(context.work_date, true, context.schedule_session_id);
      const permission = await loadEligibility(empCode, fresh.work_date, fresh.schedule_session_id);
      setContext(fresh);
      setEligibility(permission);
      const next = fresh.checkin ? "CHECKOUT" : "CHECKIN";
      const site = fresh.allowed_locations.find(item => item.location_id === location.location_id && item.location_type === location.location_type && item.allowed_actions.includes(next));
      if (next !== action || fresh.status !== "WORK" || !site || !(next === "CHECKIN" ? permission.can_checkin : permission.can_checkout)) {
        setError("สิทธิ์หรือช่วงเวลาลงเวลาเปลี่ยนแปลง กรุณาตรวจสอบอีกครั้ง");
        return;
      }
      const position = await new Promise<GeolocationPosition>((resolve,reject) => navigator.geolocation.getCurrentPosition(resolve,reject,{enableHighAccuracy:true,maximumAge:0,timeout:10000}));
      const fix = validFix(position);
      setGps(fix);
      setGpsFailed(!fix);
      if (gpsState(site,fix,!fix) !== "inside") {
        setError("ไม่สามารถลงเวลาได้ กรุณาตรวจสอบพิกัดและพื้นที่ที่กำหนด");
        return;
      }
      onSelect(site, {workDate:fresh.work_date, sessionId:fresh.schedule_session_id ?? null});
    } catch (reason) { setError(reason instanceof Error ? reason.message : "ตรวจสอบสิทธิ์ลงเวลาไม่สำเร็จ"); }
    finally { setSubmitting(false); }
  };

  const openLocation = async (location: AttendanceAllowedLocation) => {
    const requestId = ++locationRequestId.current;
    setError("");
    setLoadingLocationKey(locationIdentity(location));
    setSelectedLocation(location);
    try {
      const latestContext = await withMinimumLoadingTime(attendanceService.getContext(context?.work_date ?? workDate, true, context?.schedule_session_id ?? sessionId));
      if (requestId !== locationRequestId.current) return;
      setContext(latestContext);
      const latestAction = latestContext.checkin ? "CHECKOUT" : "CHECKIN";
      const latestLocation = visibleLocations(latestContext, latestAction).find((item) =>
        locationIdentity(item) === locationIdentity(location),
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

  const renderLocation = (location: AttendanceAllowedLocation) => {
    const displayStatus = location.assignment_status === "NORMAL" ? null : location.assignment_status;
    const temporaryPermission = location.location_type === "UNSPECIFIED" ? location.temporary_permission : undefined;
    const permissionDates = temporaryPermissionDateRange(temporaryPermission);
    const state = gpsState(location,gps,gpsFailed);
    const distance = gps && state !== "pending" && state !== "unavailable" ? locationDistance(location,gps) : null;
    return (
    <div className={styles.row} role="row" key={locationIdentity(location)}>
      <span className={styles.locationName} role="cell">
        <span className={styles.locationDetails}>
          {location.location_type !== "UNSPECIFIED" && (
            <button style={displayStatus?{color:locationStatusStyle(displayStatus).color}:undefined} className={styles.locationLink} type="button" onClick={() => void openLocation(location)} disabled={loadingLocationKey !== null}>
              {location.location_name}
            </button>
          )}
          {(!!location.group_names?.length || displayStatus) && <small style={{display:"flex",alignItems:"baseline",flexWrap:"wrap",gap:"4px 8px"}}>{!!location.group_names?.length && <span>{location.group_names.join(" · ")}</span>}{displayStatus && <span style={{color:locationStatusStyle(displayStatus).color,background:locationStatusStyle(displayStatus).background,whiteSpace:"nowrap",display:"inline-flex",alignItems:"center",borderRadius:999,padding:"2px 8px",fontSize:"11px",fontWeight:600,lineHeight:1.4}}>{locationStatusStyle(displayStatus).label}</span>}</small>}
          {temporaryPermission?.reason && <small style={{overflowWrap:"anywhere"}}>{temporaryPermission.code ? `#${temporaryPermission.code} - ` : "หมายเหตุ: "}{temporaryPermission.reason}</small>}
          {permissionDates && <small>{permissionDates}</small>}
          {distance !== null && <small style={{color: state === "outside" ? "#b91c1c" : "#15803d"}}>ระยะห่าง {Math.round(distance).toLocaleString("th-TH")} ม.</small>}
        </span>
      </span>
      <button
        className={`${styles.selectPunchButton} ${action === "CHECKIN" ? styles.actionIn : styles.actionOut}`}
        type="button"
        disabled={!canPunch || submitting || loadingLocationKey !== null || !location.allowed_actions.includes(action) || state !== "inside"}
        onClick={() => void chooseLocation(location)}
      >
        <span>{!location.allowed_actions.includes(action) ? "ไม่อนุญาต" : state === "outside" ? "นอกพื้นที่" : state === "pending" ? "ตรวจสอบ GPS" : state === "unavailable" ? "ไม่พบพิกัด" : state === "invalid" ? "พิกัดไม่ถูกต้อง" : action === "CHECKIN" ? "เข้างาน" : "ออกงาน"}</span>
      </button>
    </div>
  );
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
            {regularLocations.map(renderLocation)}
            {context && regularLocations.length === 0 && unrestrictedLocations.length > 0 && <p className={styles.empty}>ไม่พบหน่วยงานประจำที่อนุญาต</p>}
          </div>

          {unrestrictedLocations.length > 0 && (
            <div className={`${styles.table} ${styles.temporaryTable}`} role="table" aria-label="ลงเวลาได้ทุกพื้นที่ (ชั่วคราว)">
              <div className={styles.tableHeader} role="row">
                <span role="columnheader">ลงเวลาได้ทุกพื้นที่ (ชั่วคราว)</span>
                <span role="columnheader">ลงเวลาเข้า / ออก</span>
              </div>
              {unrestrictedLocations.map(renderLocation)}
            </div>
          )}

          {context && eligibleLocations.length === 0 && (
            <p className={styles.empty}>ไม่พบพื้นที่ที่อนุญาตสำหรับวันนี้</p>
          )}
          {context && context.status !== "WORK" && (
            <p className={styles.empty}>วันนี้เป็นวันหยุดหรือไม่มีตารางปฏิบัติงาน</p>
          )}

          {context?.status === "WORK" && !canPunch && <p className={styles.hint} role="status">{(action === "CHECKIN" ? eligibility?.checkin_reason : eligibility?.checkout_reason) || "กำลังตรวจสอบสิทธิ์และช่วงเวลาลงเวลา"}</p>}
          {gpsFailed && <button type="button" className={styles.locationLink} onClick={() => setGpsAttempt(n => n+1)}>ลองตรวจสอบพิกัดอีกครั้ง</button>}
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
