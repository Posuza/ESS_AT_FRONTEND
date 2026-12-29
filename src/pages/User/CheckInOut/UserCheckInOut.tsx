// DEV_SIMULATION: REMOVE BEFORE PRODUCTION
import { businessNow } from "@/lib/clock";
// src/pages/User/Attendance/CheckInOut/UserCheckInOut.tsx

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import {
  faPersonWalking,
  faRightToBracket,
  faRightFromBracket,
} from "@fortawesome/free-solid-svg-icons";

import Header from "@/layout/Header";
import BackButton from "@/components/BackButton";
import TimingMessagePopUp from "@/components/Popup/TimingMessagePopUp";
import { timeRecordService } from "@/services/timeRecord.service";
import type { AttendanceEligibility } from "@/services/timeRecord.service";
import { createEligibilityLoader, eligibilityWindowState } from "./attendanceEligibilityRefresh";

import styles from "./UserCheckInOut.module.css";

export type CheckInOutMode = "attendance";
export type CheckInOutPayload = {
  mode: CheckInOutMode;
  sessionId?: string | null;
  workDate?: string | null;
};

type Props = {
  empCode: string;
  displayName?: string;

  /**
   * ข้อมูลแนวสายตรวจจากหน้า Home ผ่าน App.tsx
   * ใช้ใน mode attendance โดยแสดงข้อความจริง ไม่ fix คำว่า ภาค / เขต / เส้นทาง
   */
  fieldName?: string | null;
  divisionName?: string | null;
  routeName?: string | null;

  /**
   * attendance = ลงเวลาเข้า-ออกงานปกติจากหน้า Home
   * checkpoint = ลงเวลาจากตารางงานสายตรวจ
   */
  mode?: CheckInOutMode;

  /**
   * ถ้า parent/backend ส่ง workDate มา จะใช้ค่านั้น
   * ถ้าไม่ส่งมา จะใช้วันที่ปัจจุบัน
   */
  sessionId?: string | null;
  workDate?: string | null; // YYYY-MM-DD

  unitName?: string | null;

  lastInAt?: string | null;
  lastOutAt?: string | null;

  onBack: () => void;
  onCheckIn: (payload: CheckInOutPayload) => void;
  onCheckOut: (payload: CheckInOutPayload) => void;
};

function fmtThaiDate(d: Date) {
  return new Intl.DateTimeFormat("th-TH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function fmtTimeHHMM(d: Date) {
  return new Intl.DateTimeFormat("th-TH", {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(d);
}

function safeDate(iso?: string | null) {
  if (!iso) return null;

  const d = new Date(iso);

  return Number.isNaN(d.getTime()) ? null : d;
}

function toLocalYmd(d: Date) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

function resolveWorkDate(params: {
  now: Date;
  workDate?: string | null;
}) {
  const { now, workDate } = params;

  if (workDate) return workDate;

  return toLocalYmd(now);
}

export default function UserCheckInOut({
  empCode,
  displayName,
  fieldName = null,
  divisionName = null,
  routeName = null,
  workDate = null,
  sessionId = null,
  unitName = null,
  lastInAt,
  lastOutAt,
  onBack,
  onCheckIn,
  onCheckOut,
}: Props) {
  // DEV_SIMULATION: REMOVE BEFORE PRODUCTION
  // ORIGINAL: const [now, setNow] = useState(() => new Date());
  const [now, setNow] = useState(() => businessNow());
  const [busy, setBusy] = useState(false);
  const [eligibility, setEligibility] = useState<AttendanceEligibility | null>(null);
  const [eligibilityError, setEligibilityError] = useState("");
  const [eligibilityLoading, setEligibilityLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const [loadEligibility] = useState(() =>
    createEligibilityLoader(timeRecordService.getAttendanceEligibility),
  );
  const previousWindow = useRef<{ data: AttendanceEligibility; phase: string } | null>(null);
  const [messageDialog, setMessageDialog] = useState<string | null>(null);

  const showMessage = (message: string) => {
    setMessageDialog(message.trim() || "กรุณาลองอีกครั้ง");
  };

  /**
   * แสดงข้อความแนวสายตรวจโดยไม่ fix คำว่า ภาค / เขต / เส้นทาง
   * - mode attendance: ใช้ fieldName / divisionName / routeName จากหน้า Home
   * - mode checkpoint: ใช้ patrolAreaValues ที่มาจากหน้า Checkpoint
   * - ตัดข้อความว่างและข้อความซ้ำ
   */
  const visiblePatrolAreaValues = useMemo(() => {
    const sourceValues = [fieldName, divisionName, routeName];

    if (!Array.isArray(sourceValues)) {
      return [];
    }

    const uniqueValues = new Set<string>();

    sourceValues.forEach((value) => {
      if (typeof value !== "string") {
        return;
      }

      const cleanValue = value.trim();

      if (cleanValue) {
        uniqueValues.add(cleanValue);
      }
    });

    return Array.from(uniqueValues);
  }, [
    divisionName,
    fieldName,
    routeName,
  ]);

  /**
   * ใช้ล็อกปุ่มย้อนกลับระหว่างระบบกำลังตรวจสอบ / กำลังทำงาน
   */
  const isNavigationLocked = busy;

  useEffect(() => {
    // DEV_SIMULATION: REMOVE BEFORE PRODUCTION
    // ORIGINAL: const t = setInterval(() => setNow(new Date()), 1000);
    const t = setInterval(() => setNow(businessNow()), 1000);

    return () => clearInterval(t);
  }, []);

  const workDateForOpenRecord = useMemo(() => {
    return resolveWorkDate({
      now,
      workDate,
    });
  }, [now, workDate]);

  // Keep the original check-in and latest checkout visible after every event.
  // The parent reloads today's main record (including completed records).
  const visibleLastInAt = lastInAt ?? null;
  const visibleLastOutAt = lastOutAt ?? null;

  const lastIn = useMemo(() => safeDate(visibleLastInAt), [visibleLastInAt]);
  const lastOut = useMemo(() => safeDate(visibleLastOutAt), [visibleLastOutAt]);


  const requestEligibility = useCallback(
    () => loadEligibility(empCode, workDateForOpenRecord, sessionId),
    [loadEligibility, empCode, workDateForOpenRecord, sessionId],
  );

  useEffect(() => {
    let alive = true;
    setEligibility(null);
    setEligibilityError("");
    setEligibilityLoading(true);
    void requestEligibility().then(
      (data) => {
        if (alive) { setEligibility(data); setEligibilityError(""); setEligibilityLoading(false); }
      },
      () => {
        if (alive) {
          setEligibility(null);
          setEligibilityError("ไม่สามารถตรวจสอบสิทธิ์ลงเวลาได้ กรุณาลองอีกครั้ง");
          setEligibilityLoading(false);
        }
      },
    );
    return () => { alive = false; };
  }, [requestEligibility, refreshVersion]);

  // The clock is local. Only a real transition across a known attendance
  // window triggers a new request; a newly loaded response is just a baseline.
  const windowPhase = eligibilityWindowState(eligibility, now);
  useEffect(() => {
    const previous = previousWindow.current;
    previousWindow.current = eligibility ? { data: eligibility, phase: windowPhase } : null;
    if (eligibility && previous?.data === eligibility && previous.phase !== windowPhase) {
      setRefreshVersion((version) => version + 1);
    }
  }, [eligibility, windowPhase]);

  const showUnavailableReason = (action: "checkin" | "checkout", current = eligibility) => {
    const isIn = action === "checkin";
    const title = isIn ? "ไม่สามารถลงเวลาเข้างานได้" : "ไม่สามารถลงเวลาออกงานได้";
    if (eligibilityLoading && !current) {
      showMessage("กำลังตรวจสอบสิทธิ์และกะงาน กรุณาลองอีกครั้ง");
      return;
    }
    const reason = current
      ? (isIn ? current.checkin_reason : current.checkout_reason)
      : eligibilityError || "ไม่สามารถตรวจสอบสิทธิ์ได้ กรุณาลองอีกครั้ง";
    const windowInfo = isIn ? current?.checkin_window : current?.checkout_window;
    const windowText = windowInfo && !reason.includes("ช่วงเวลาที่อนุญาต")
      ? `\nช่วงเวลาที่อนุญาต: ${windowInfo.start.slice(11, 16)}–${windowInfo.end.slice(11, 16)} น.`
      : "";
    showMessage(`${reason || title}${windowText}`);
  };

  const canCheckIn = !busy && !eligibilityLoading && eligibility?.can_checkin === true;
  const canCheckOut = !busy && !eligibilityLoading && eligibility?.can_checkout === true;
  const checkOutStatus = eligibilityError || eligibility?.checkout_reason || "ยังไม่สามารถออกงานได้";

  const checkInOutPayload = useMemo<CheckInOutPayload>(
    () => ({mode: "attendance", workDate: workDateForOpenRecord, sessionId}),
    [workDateForOpenRecord, sessionId],
  );

  const nowDate = fmtThaiDate(now);
  const nowTime = fmtTimeHHMM(now);

  function handleBackClick() {
    if (isNavigationLocked) return;

    onBack();
  }

  async function handlePunch(action: "checkin" | "checkout") {
    if (busy) return;
    // Even a cached denial can become stale (e.g. readiness or a schedule
    // changes elsewhere). Every explicit punch attempt gets fresh authorization.
    setBusy(true);
    try {
      const fresh = await requestEligibility();
      setEligibility(fresh);
      setEligibilityError("");
      if (!(action === "checkin" ? fresh.can_checkin : fresh.can_checkout)) {
        showUnavailableReason(action, fresh);
        return;
      }
      const payload = {...checkInOutPayload, sessionId: fresh.schedule_session_id ?? null};
      if (action === "checkin") onCheckIn(payload);
      else onCheckOut(payload);
    } catch (error) {
      setEligibility(null);
      setEligibilityError("ไม่สามารถตรวจสอบสิทธิ์ลงเวลาได้ กรุณาลองอีกครั้ง");
      showMessage(error instanceof Error ? error.message : "ไม่สามารถตรวจสอบสิทธิ์ลงเวลาได้ กรุณาลองอีกครั้ง");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="guts-bg">
      <div className={`guts-home ${styles.attendanceShell}`}>
        <section className="guts-home-card" aria-label="CheckInOut">
          <Header empCode={empCode} displayName={displayName} />

          <h2 className={styles.attTitle}>หน้าจอ - ลงเวลาเข้า-ออกงาน</h2>

          {visiblePatrolAreaValues.length > 0 ? (
            <div
              className={styles.patrolAreaInfo}
              aria-label="ข้อมูลแนวสายตรวจ"
            >
              {visiblePatrolAreaValues.map((value, index) => (
                <span
                  className={styles.patrolAreaValue}
                  key={`${value}-${index}`}
                >
                  {value}
                </span>
              ))}
            </div>
          ) : null}

          {unitName ? (
            <div className={styles.unitNameText}>หน่วยงาน: {unitName}</div>
          ) : null}

          <div
            className={styles.summaryCard}
            role="status"
            aria-label="สรุปเวลาเข้า-ออกงาน"
          >
            <div className={styles.col}>
              <div className={styles.colHead}>
                <FontAwesomeIcon
                  icon={faPersonWalking}
                  className={styles.walk}
                />
                <span>เข้างาน</span>
              </div>

              <div className={`${styles.time} ${styles.timeIn}`}>
                {lastIn ? fmtTimeHHMM(lastIn) : "--:--"}
              </div>

              <div className={styles.date}>
                {lastIn ? fmtThaiDate(lastIn) : "—"}
              </div>
            </div>

            <div className={styles.divider} aria-hidden="true" />

            <div className={styles.col}>
              <div className={styles.colHead}>
                <FontAwesomeIcon
                  icon={faPersonWalking}
                  className={styles.walk}
                />
                <span>ออกงาน</span>
              </div>

              <div className={`${styles.time} ${styles.timeOut}`}>{lastOut ? fmtTimeHHMM(lastOut) : "--:--"}</div>

              <div className={styles.date}>
                
              </div>
            </div>
          </div>

          

          <div className={styles.actionCard} aria-label="ลงเวลา">
            <button
              type="button"
              className={`${styles.btn} ${styles.btnIn}`}
              onClick={() => void handlePunch("checkin")}
              disabled={busy}
              aria-disabled={!canCheckIn}
              title={!canCheckIn ? "แตะเพื่อดูเหตุผลที่ไม่สามารถเข้างานได้" : "กดเข้างาน"}
              style={!canCheckIn ? { opacity: 0.55, cursor: busy ? "wait" : "pointer" } : undefined}
            >
              <span className={styles.btnText}>
                <span className={styles.btnSub}>
                  {busy ? "รอระบบตรวจสอบ..." : "กดเข้างาน"}
                </span>

                <span className={styles.btnSmall} aria-hidden="true">
                  <FontAwesomeIcon icon={faRightToBracket} />
                </span>
              </span>
            </button>

            

            <div className={styles.nowBig}>
              <div className={styles.nowDate}>{nowDate}</div>
              <div className={styles.nowTime}>{nowTime} น.</div>
            </div>

            <button
              type="button"
              className={`${styles.btn} ${styles.btnOut}`}
              onClick={() => void handlePunch("checkout")}
              disabled={busy}
              aria-disabled={!canCheckOut}
              style={!canCheckOut ? { opacity: 0.55, cursor: busy ? "wait" : "pointer" } : undefined}
              title={!canCheckOut ? "แตะเพื่อดูเหตุผลที่ไม่สามารถออกงานได้" : "กดออกงาน"}
            >
              <span className={styles.btnText}>
                <span className={styles.btnSub}>กดออกงาน</span>

                <span className={styles.btnSmall} aria-hidden="true">
                  <FontAwesomeIcon icon={faRightFromBracket} />
                </span>
              </span>
            </button>

            {!eligibilityLoading && !canCheckOut && !busy && (
              <p className={styles.actionReason}>ออกงาน: {checkOutStatus}</p>
            )}

          </div>
          <div className={styles.outsideBack}>
            <BackButton onClick={handleBackClick} disabled={isNavigationLocked} className={styles.outsideBackButton} />
          </div>
        </section>
      </div>

      <TimingMessagePopUp
        open={messageDialog !== null}
        variant="warning"
        message={messageDialog ?? ""}
        onClose={() => setMessageDialog(null)}
      />
    </main>
  );
}
