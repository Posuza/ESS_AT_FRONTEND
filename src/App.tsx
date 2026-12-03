import { useAppDialogs } from "@/components/Management/Modal/AppDialogProvider";
// src/App.tsx
import { useCallback, useEffect, useRef, useState } from "react";
import "./index.css";
import RouteView from "./route";
import UserMenu from "./pages/UserMenu";
import AdminMenu from "./pages/Admin/AdminMenu";
import ManagementMenu from "./pages/Organization/OrganizationManagementMenu";
import HRManagementMenu from "./pages/HR/HRManagementMenu";
import ManagementOverview from "./pages/Organization/Management/Employees/ManagementOverview";
import TeamWorkPlaceLocation from "./pages/Organization/Management/WorkPlaceLocation/WorkPlaceLocation";
import ReadinessList from "./pages/Organization/Management/JobReadiness/readiness-list";
import ReadinessManager from "./pages/HR/Management/JobReadiness/Jobreadiness-manager";
import HRWorkspace from "./pages/HR/Management/HRWorkspace";
import HRAttendancePanel from "./pages/HR/Management/Attendance/AttendancePanel";
import HRSingleAttendanceRecord from "./pages/HR/Management/Attendance/SingleAttendanceRecord";
import { createHRAttendanceRecordUrl, readHRAttendanceSelection, type HRAttendanceSelection, type HRAttendanceTarget } from "./pages/HR/Management/Attendance/attendanceNavigation";
import type { HRWorkspaceSection } from "./pages/HR/Management/HRWorkspace";
import AttendanceSelfRecord from "./pages/User/Attendance/AttendanceSelfRecord";
import AttendanceRecordManagement from "./pages/Organization/Management/Attendance/AttendanceRecordManagement";
import AllowedLocations from "./pages/User/Locations/AllowedLocations";
import AttendanceLocationSelection from "./pages/User/Locations/AttendanceLocationSelection";
import UserCheckpoint from "./pages/User/Checkpoints/UserCheckpoint";
import UserCheckInOut from "./pages/User/CheckInOut/UserCheckInOut";
import UserPatrolReport from "./pages/Report/UserPatrolReport";
import UserFaceVerify from "./pages/User/CheckInOut/UserFaceVerify";
import UserAttendanceFaceVerify from "./pages/User/CheckInOut/UserAttendanceFaceVerify";
import AdminShifts from "./pages/Admin/Management/AdminShifts";
import AdminCatalogPage from "./pages/Admin/Management/AdminCatalogPage";
import UserPatrolAreaInfo from "./pages/User/Patrol/UserPatrolAreaInfo";
import { useStore, type AuthEmployee } from "./store/store";
import { EMP_CODE_KEY, readAuthExpiration } from "./lib/authSession";
import { attendanceService } from "./services/attendance.service";
import { timeRecordService } from "./services/timeRecord.service";
import type { TimeRecordResponse } from "./types/users/timeRecord";
import { getManagementRole, isAdminRole, normalizeEmployeeCode } from "./utils/adminAccess";
import {
  APP_CHECK_IN_OUT_MODE_KEY,
  APP_ROUTE_KEY,
  ROUTE_PATHS,
  getRouteArea,
  initialRouteForArea,
  pathAfterLogin,
  pathAfterLogout,
  routeAfterLogin,
  saveCurrentRoute,
  syncRoutePath,
  type Route,
} from "./routeConfig";

type PunchType = "in" | "out";

type CheckpointActionMode = "checkin" | "checkout";

type CheckpointAreaSelection = {
  divisionId: number;
  routeId: number;
};

type PassedLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

type SelectedCheckpoint = {
  assignmentId: string;
  unitName: string;

  /**
   * ข้อความแนวสายตรวจที่รับมาจากหน้า Checkpoint
   * ตัวอย่าง: ["ภาค 2", "เขต 2.1", "เส้นทางที่ 1"]
   *
   * ใช้แสดงบนหน้า CheckInOut โดยไม่ fix หัวข้อ
   */
  patrolAreaValues: string[];

  mode: CheckpointActionMode;
  passedLocation: PassedLocation;

  /**
   * ใช้เฉพาะกรณีมาจากหน้า Checkpoint / ตารางงานสายตรวจ
   * ใช้ส่งต่อเพื่อบันทึกลง time_record.shift_id
   */
  shiftId: string;

  workDate?: string | null;
};

type GoCheckInOutPayload = {
  assignmentId: string;
  unitName: string;

  /**
   * รับมาจากหน้า Checkpoint / ตารางงานสายตรวจ
   * เช่น ["ภาค 2", "เขต 2.1", "เส้นทางที่ 1"]
   */
  patrolAreaValues: string[];

  mode: CheckpointActionMode;
  passedLocation: PassedLocation;

  /**
   * รับมาจากหน้า Checkpoint / ตารางงานสายตรวจ
   */
  shiftId: string;

  workDate?: string | null;
};

type LocationCoords = {
  latitude: number;
  longitude: number;
  accuracy?: number;
  assignmentId?: string | null;
  unitName?: string | null;
};

type AttendanceTimeContext = {
  workDate: string;
  sessionId?: string | null;
};

type PatrolAreaInfo = {
  fieldName: string;
  divisionName: string;
  routeName: string;
};

const ROUTE_AREA = getRouteArea(window.location.pathname);
const IS_ADMIN_AREA = ROUTE_AREA === "admin";
const IS_WORKSPACE_AREA = ROUTE_AREA === "workspace";

function getEmployeeDisplayName(emp: AuthEmployee): string {
  return `${emp.first_name} ${emp.last_name}`.trim() || emp.employee_code;
}

function formatCheckTime(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");

  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());
  const hh = pad(date.getHours());
  const mi = pad(date.getMinutes());
  const ss = pad(date.getSeconds());

  return `${yyyy}-${mm}-${dd} ${hh}:${mi}:${ss}`;
}

function formatWorkDate(date = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");

  const yyyy = date.getFullYear();
  const mm = pad(date.getMonth() + 1);
  const dd = pad(date.getDate());

  return `${yyyy}-${mm}-${dd}`;
}

export default function App() {
  const authEmployee = useStore((s) => s.authEmployee);
  const authToken = useStore((s) => s.authToken);
  const refreshManagementCapability = useStore((s) => s.refreshManagementCapability);
  const managementRole = getManagementRole(authEmployee?.role_name, authEmployee?.can_manage);

  useEffect(() => {
    if (authToken) void refreshManagementCapability();
  }, [authToken, refreshManagementCapability]);

  const initialAppAuth =
    authEmployee !== null && authToken !== null
      ? {
          employeeCode: authEmployee.employee_code,
          displayName: getEmployeeDisplayName(authEmployee),
        }
      : null;

  const [hrAttendanceSelection, setHrAttendanceSelection] = useState<HRAttendanceSelection | null>(() =>
    window.location.pathname === ROUTE_PATHS.workspaceHRAttendanceRecord ? readHRAttendanceSelection(window.location.search) : null,
  );
  const [hrSection, setHrSection] = useState<HRWorkspaceSection | null>(null);
  const [stack, setStack] = useState<Route[]>(() => [
    initialRouteForArea(
      ROUTE_AREA,
      authEmployee?.role_name,
      Boolean(authToken),
      Boolean(initialAppAuth),
      authEmployee?.can_manage,
    ),
  ]);
  const route = stack[stack.length - 1];
  const { showAlert } = useAppDialogs(route);

  useEffect(() => {
    if (ROUTE_AREA === "user") saveCurrentRoute(route);
    syncRoutePath(ROUTE_AREA, route);
  }, [route]);

  const [empCode, setEmpCode] = useState(
    () => initialAppAuth?.employeeCode ?? "",
  );
  const [displayName, setDisplayName] = useState(
    () => initialAppAuth?.displayName ?? "",
  );

  /**
   * Home.tsx จะดึงข้อมูล ภาค / เขต / เส้นทาง จาก API
   * แล้วส่งค่ากลับมาผ่าน onPatrolAreaLoaded
   *
   * App.tsx เก็บค่าไว้ เพื่อส่งต่อไปหน้า Checkpoint
   * หลังผู้ใช้กดเมนู "ตารางงานสายตรวจ"
   */
  const [patrolArea, setPatrolArea] = useState<PatrolAreaInfo>({
    fieldName: "",
    divisionName: "",
    routeName: "",
  });

  const handlePatrolAreaLoaded = useCallback(
    (nextPatrolArea: PatrolAreaInfo) => {
      setPatrolArea((currentPatrolArea) => {
        const isSameValue =
          currentPatrolArea.fieldName === nextPatrolArea.fieldName &&
          currentPatrolArea.divisionName === nextPatrolArea.divisionName &&
          currentPatrolArea.routeName === nextPatrolArea.routeName;

        return isSameValue ? currentPatrolArea : nextPatrolArea;
      });
    },
    [],
  );

  const [lastInAt, setLastInAt] = useState<string | null>(null);
  const [lastOutAt, setLastOutAt] = useState<string | null>(null);
  const [punchType, setPunchType] = useState<PunchType>("in");

  const [attendanceTimeContext, setAttendanceTimeContext] =
    useState<AttendanceTimeContext | null>(null);

  const [, setOpenTimeRecord] = useState<TimeRecordResponse | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  /**
   * กันยิง create/update time_record ซ้ำ
   * ใช้ ref เพราะเปลี่ยนค่าได้ทันที ไม่ต้องรอ React setState
   */
  const submittingRef = useRef(false);

  const [selectedCheckpoint, setSelectedCheckpoint] =
    useState<SelectedCheckpoint | null>(null);
  const [selectedAttendanceLocationName, setSelectedAttendanceLocationName] =
    useState<string | null>(null);

  /**
   * จำเขต / เส้นทางที่ผู้ใช้เลือกในหน้า Checkpoint
   * หลัง Check-in / Check-out แล้วกลับมา ให้ยังคงพื้นที่เดิม
   * หากต้องการกลับพื้นที่ประจำ ผู้ใช้เลือกจาก Dropdown ตามเดิม
   */
  const [checkpointAreaSelection, setCheckpointAreaSelection] =
    useState<CheckpointAreaSelection | null>(null);

  const reset = (r: Route) => setStack([r]);

  const push = (r: Route) =>
    setStack((s) => (s[s.length - 1] === r ? s : [...s, r]));

  const openHRAttendanceRecord = (target: HRAttendanceTarget) => {
    const selection: HRAttendanceSelection = {...target, returnRoute: route === "hrWorkspace" ? "hrWorkspace" : "attendanceRecords"};
    setHrAttendanceSelection(selection);
    window.history.replaceState(null, "", createHRAttendanceRecordUrl(selection));
    push("hrAttendanceRecord");
  };

  const back = () =>
    setStack((s) => {
      /**
       * กรณีเข้าหน้าเดิมจากการ Refresh เช่น patrolReport
       * stack จะเหลือแค่ ["patrolReport"] ทำให้ย้อนกลับแบบ slice ไม่ได้
       * ดังนั้นให้ย้อนกลับไปหน้า Home แทน
       */
      if (s.length <= 1) {
        return s[0] === "home" || s[0] === "login" || s[0] === "dashboard"
          ? s
          : [IS_ADMIN_AREA || IS_WORKSPACE_AREA ? "dashboard" : "home"];
      }

      return s.slice(0, -1);
    });

  function clearCheckInOutTimeState() {
    setOpenTimeRecord(null);
    setLastInAt(null);
    setLastOutAt(null);
  }

  /**
   * ใช้ล้างค่าชั่วคราวหลังจบ Flow สายตรวจ
   * ห้ามล้างข้อมูลใน DB เพราะ time_record บันทึกเรียบร้อยแล้ว
   */
  function clearCheckpointFlowState() {
    sessionStorage.removeItem(APP_CHECK_IN_OUT_MODE_KEY);
    setSelectedCheckpoint(null);
    setSelectedAttendanceLocationName(null);
    clearCheckInOutTimeState();
    setPunchType("in");
  }

  function makeAttendanceTimeContext(params?: {
    date?: Date;
    workDate?: string | null;
  }): AttendanceTimeContext {
    const date = params?.date ?? new Date();

    return {
      workDate: params?.workDate ?? formatWorkDate(date),
    };
  }

  useEffect(() => {
    if (!authEmployee) return;
    if (IS_ADMIN_AREA && !isAdminRole(authEmployee.role_name)) return;
    if (IS_ADMIN_AREA && !authToken) return;
    if (IS_WORKSPACE_AREA && !getManagementRole(authEmployee.role_name, authEmployee.can_manage)) return;
    if (IS_WORKSPACE_AREA && !authToken) return;

    const cleanEmpCode = normalizeEmployeeCode(authEmployee.employee_code);
    const safeDisplayName = getEmployeeDisplayName(authEmployee);

    setEmpCode(cleanEmpCode);
    setDisplayName(safeDisplayName);

    setAttendanceTimeContext((current) => current ?? makeAttendanceTimeContext());

    setStack((currentStack) => {
      if (currentStack.length === 1 && currentStack[0] === "login") {
        return [routeAfterLogin(ROUTE_AREA, authEmployee.role_name, authEmployee.can_manage)];
      }

      return currentStack;
    });
  }, [authEmployee, authToken]);

  useEffect(() => {
    if (route !== "checkInOut") return;
    if (!empCode) return;

    const context = attendanceTimeContext ?? makeAttendanceTimeContext();

    setAttendanceTimeContext(context ?? null);

    void loadOpenAttendanceTimeRecord(empCode, context);
  }, [route, empCode, selectedCheckpoint]);

  useEffect(() => {
    if (!empCode) return;

    const expiresAt = readAuthExpiration();
    if (expiresAt === null) {
      void onLogout();
      return;
    }

    const remainingMs = expiresAt - Date.now();

    if (remainingMs <= 0) {
      void onLogout();
      return;
    }

    const timer = window.setTimeout(() => {
      void onLogout();
    }, remainingMs);

    return () => {
      window.clearTimeout(timer);
    };
  }, [empCode, authEmployee, authToken]);

  function handleLoginSuccess(loginEmpCode: string, loginDisplayName: string) {
    const cleanEmpCode = normalizeEmployeeCode(loginEmpCode);
    const safeDisplayName = loginDisplayName.trim() || cleanEmpCode;

    setEmpCode(cleanEmpCode);
    setDisplayName(safeDisplayName);
    setPatrolArea({
      fieldName: "",
      divisionName: "",
      routeName: "",
    });

    const context = makeAttendanceTimeContext();

    setAttendanceTimeContext(context ?? null);
    clearCheckInOutTimeState();
    setSelectedCheckpoint(null);
    setCheckpointAreaSelection(null);
    setPunchType("in");

    const nextRoute = routeAfterLogin(
      ROUTE_AREA,
      useStore.getState().authEmployee?.role_name,
      useStore.getState().authEmployee?.can_manage,
    );
    window.history.replaceState(null, "", pathAfterLogin(ROUTE_AREA, nextRoute));
    reset(nextRoute);
  }

  async function loadOpenAttendanceTimeRecord(
    employeeCode: string,
    context?: AttendanceTimeContext | null,
  ) {
    try {
      const attendanceContext = context ?? makeAttendanceTimeContext();

      const record =
        await timeRecordService.getLatestAttendanceTimeRecordByEmployeeCode(
          employeeCode,
          attendanceContext.workDate,
          attendanceContext.sessionId,
        );

      if (!record) {
        clearCheckInOutTimeState();
        return;
      }

      setOpenTimeRecord(record);
      setLastInAt(record.checkin ?? null);
      setLastOutAt(record.checkout ?? null);
    } catch (error) {
      console.error("loadOpenAttendanceTimeRecord error:", error);
      clearCheckInOutTimeState();
    }
  }

  async function loadOpenCheckpointTimeRecord(
    employeeCode: string,
    assignmentId: string,
  ) {
    try {
      const record =
        await timeRecordService.getOpenCheckpointTimeRecordByEmployeeCode(
          employeeCode,
          assignmentId,
        );

      if (!record) {
        clearCheckInOutTimeState();
        return;
      }

      setOpenTimeRecord(record);
      setLastInAt(record.checkin ?? null);
      setLastOutAt(record.checkout ?? null);
    } catch (error) {
      console.error("loadOpenCheckpointTimeRecord error:", error);
      clearCheckInOutTimeState();
    }
  }

  async function onLogout() {
    const logoutCode = authEmployee?.employee_code || empCode || sessionStorage.getItem(EMP_CODE_KEY) || "";
    const logoutRequest = useStore.getState().logout(logoutCode);

    sessionStorage.removeItem(APP_ROUTE_KEY);
    sessionStorage.removeItem(APP_CHECK_IN_OUT_MODE_KEY);

    setEmpCode("");
    setDisplayName("");
    setPatrolArea({
      fieldName: "",
      divisionName: "",
      routeName: "",
    });
    setAttendanceTimeContext(null);
    clearCheckInOutTimeState();
    setSelectedCheckpoint(null);
    setSelectedAttendanceLocationName(null);
    setCheckpointAreaSelection(null);
    setPunchType("in");

    window.history.replaceState(null, "", pathAfterLogout(ROUTE_AREA, authEmployee?.role_name));
    reset("login");
    await logoutRequest;
  }

  async function goDirectCheckInOut(pinned?: AttendanceTimeContext | null) {
    /**
     * กรณีกดเมนู "ลงเวลา เข้า-ออกงาน" จากหน้า Home
     * เป็น Attendance ปกติ:
     * - ไม่มี assignment_id
     * - ไม่ส่ง shift_id
     */
    setSelectedCheckpoint(null);
    sessionStorage.setItem(APP_CHECK_IN_OUT_MODE_KEY, "attendance");

    const active = pinned ?? await attendanceService.getContext(undefined, true).then(x => ({workDate:x.work_date,sessionId:x.schedule_session_id ?? null}));
    const context = active;

    setAttendanceTimeContext(context ?? null);
    await loadOpenAttendanceTimeRecord(empCode, context);

    push("checkInOut");
  }

  async function goCheckpoint() {
    await goDirectCheckInOut();
  }

  async function goCheckInOut(payload: GoCheckInOutPayload) {
    sessionStorage.setItem(APP_CHECK_IN_OUT_MODE_KEY, "checkpoint");

    /**
     * กรณีมาจากหน้า Checkpoint / ตารางงานสายตรวจ:
     * - ต้องเก็บ assignmentId
     * - ต้องเก็บ shiftId
     * - ใช้ส่ง shift_id ไปบันทึกลง time_record
     */
    setSelectedCheckpoint({
      assignmentId: payload.assignmentId,
      unitName: payload.unitName,
      patrolAreaValues: Array.isArray(payload.patrolAreaValues)
        ? payload.patrolAreaValues
        : [],
      mode: payload.mode,
      passedLocation: payload.passedLocation,
      shiftId: payload.shiftId,
      workDate: payload.workDate ?? formatWorkDate(),
    });

    if (payload.mode === "checkout") {
      await loadOpenCheckpointTimeRecord(empCode, payload.assignmentId);
    } else {
      clearCheckInOutTimeState();
    }

    push("checkInOut");
  }

  function goShifts() {
    push("shifts");
  }

  function goPatrolReport() {
    push("attendanceRecords");
  }

  function goPatrolAreaInfo() {
    push("attendanceRecords");
  }

  function goAttendanceFaceVerify(
    type: PunchType,
    payload?: {
      workDate?: string | null;
      sessionId?: string | null;
    },
  ) {
    /**
     * Attendance ปกติ:
     * - ล้าง selectedCheckpoint
     * - ไม่มี assignment_id
     * - ไม่ส่ง shift_id
     */
    setSelectedCheckpoint(null);

    const context = makeAttendanceTimeContext({
      workDate: payload?.workDate ?? null,
    });

    setAttendanceTimeContext({...context, sessionId:payload?.sessionId ?? null});
    setPunchType(type);
    push("attendanceFaceVerify");
  }

  function goFaceVerify(
    type: PunchType,
    payload?: {
      assignmentId?: string | null;
      unitName?: string | null;
      passedLocation?: PassedLocation | null;

      /**
       * รับต่อจากหน้า CheckInOut
       * เช่น ["ภาค 2", "เขต 2.1", "เส้นทางที่ 1"]
       */
      patrolAreaValues?: string[] | null;

      shiftId?: string | null;
      workDate?: string | null;
    },
  ) {
    if (payload?.assignmentId) {
      const passedLocation =
        payload.passedLocation ?? selectedCheckpoint?.passedLocation ?? null;

      if (!passedLocation) {
        showAlert(
          "ไม่พบข้อมูลพิกัดที่ผ่านการตรวจสอบ กรุณากลับไปเลือกจุดจากตารางงานสายตรวจก่อน",
        );
        return;
      }

      const resolvedShiftId = payload.shiftId ?? selectedCheckpoint?.shiftId;

      if (!resolvedShiftId) {
        showAlert("ไม่พบข้อมูลผลัด กรุณากลับไปเลือกผลัดจากตารางงานสายตรวจก่อน");
        return;
      }

      const resolvedWorkDate =
        payload.workDate ?? selectedCheckpoint?.workDate ?? formatWorkDate();

      setSelectedCheckpoint({
        assignmentId: payload.assignmentId,
        unitName: payload.unitName ?? "",
        patrolAreaValues: Array.isArray(payload.patrolAreaValues)
          ? payload.patrolAreaValues
          : selectedCheckpoint?.patrolAreaValues ?? [],
        mode: type === "in" ? "checkin" : "checkout",
        passedLocation,
        shiftId: resolvedShiftId,
        workDate: resolvedWorkDate,
      });
    }

    setPunchType(type);
    push("faceVerify");
  }

  async function onVerifyFaceOnly(): Promise<void> {
    return;
  }

  async function onAttendanceFaceConfirm(
    photoDataUrl: string,
    type: PunchType,
    _embedding: number[],
    location: LocationCoords,
    reason?: string,
    session?: { workDate: string; sessionId: string | null; timeRecordId: string | null },
  ) {
    if (submittingRef.current || isSubmitting) {
      throw new Error("ระบบกำลังบันทึกอยู่ กรุณารอสักครู่");
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const now = new Date();
      const nowText = new Intl.DateTimeFormat("sv-SE", {timeZone:"Asia/Bangkok",year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",second:"2-digit",hourCycle:"h23"}).format(now);

      const context =
        attendanceTimeContext ??
        makeAttendanceTimeContext({
          date: now,
        });

      const workDate = session?.workDate ?? context.workDate;

      if (type === "in") {
        /**
         * Attendance ปกติ:
         * - ไม่มี assignment_id
         * - ไม่ส่ง shift_id
         */
        const createPayload = {
          employee_code: empCode,
          work_date: workDate,
          schedule_session_id: session?.sessionId ?? undefined,

          current_latitude: location.latitude,
          current_longitude: location.longitude,
          gps_accuracy: location.accuracy ?? null,

          checkin: nowText,
          checkin_lat: location.latitude,
          checkin_lng: location.longitude,
          images_checkin_1: photoDataUrl,
          images_checkin_2: null,

          checkin_remark: reason?.trim() || null,

          created_by: empCode,
        } as Parameters<typeof timeRecordService.createTimeRecord>[0] & {
          current_latitude: number;
          current_longitude: number;
          gps_accuracy: number | null;
        };

        const created = await timeRecordService.createTimeRecord(createPayload);

        setOpenTimeRecord(created);
        setLastInAt(created.checkin ?? null);
        setLastOutAt(created.checkout ?? null);
      } else {
        const record =
          await timeRecordService.getLatestAttendanceTimeRecordByEmployeeCode(
            empCode,
            workDate,
            session?.sessionId,
          );

        /**
         * Attendance ปกติ:
         * - ไม่มี assignment_id
         * - ไม่ส่ง shift_id
         * - ส่ง current_latitude/current_longitude ให้ Backend ตรวจพิกัด
         */
        const updatePayload = {
          current_latitude: location.latitude,
          current_longitude: location.longitude,
          gps_accuracy: location.accuracy ?? null,

          checkout: nowText,
          checkout_lat: location.latitude,
          checkout_lng: location.longitude,
          images_checkout_1: photoDataUrl,
          images_checkout_2: null,

          checkout_remark: reason?.trim() || null,
          request_id: typeof crypto !== "undefined" && "randomUUID" in crypto
            ? crypto.randomUUID()
            : undefined,

          updated_by: empCode,
        } as Parameters<typeof timeRecordService.updateTimeRecord>[1] & {
          current_latitude: number;
          current_longitude: number;
          gps_accuracy: number | null;
        };

        if (!record || (session?.timeRecordId != null && record.time_record_id !== session.timeRecordId)) {
          throw new Error("กรุณาบันทึกเวลาเข้างานก่อนออกงาน");
        }
        const updated = await timeRecordService.updateTimeRecord(record.time_record_id, updatePayload);

        /**
         * ออกงานสำเร็จ:
         * ให้บันทึกค่าไว้ก่อน เพื่อให้ popup success ทำงานตาม flow เดิม
         * หลังผู้ใช้กด "ตกลง" จะไปเคลียร์ state และกลับ Home ใน goCheckInOutFromFaceVerify()
         */
        setOpenTimeRecord(null);
        setLastInAt(updated.checkin ?? null);
        setLastOutAt(updated.checkout ?? null);
      }
    } catch (error) {
      console.error("onAttendanceFaceConfirm error:", error);

      throw error instanceof Error
        ? error
        : new Error("การบันทึกเวลาล้มเหลว");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  async function onFaceConfirm(
    photoDataUrl: string,
    type: PunchType,
    _embedding: number[],
    location: LocationCoords,
  ) {
    if (submittingRef.current || isSubmitting) {
      throw new Error("ระบบกำลังบันทึกอยู่ กรุณารอสักครู่");
    }

    if (!location.assignmentId) {
      throw new Error(
        "ไม่พบ assignment_id ของจุดรักษาการณ์ กรุณากลับไปเลือกจุดจากตารางงานสายตรวจก่อน",
      );
    }

    const checkpointShiftId = selectedCheckpoint?.shiftId ?? null;

    if (!checkpointShiftId) {
      throw new Error(
        "ไม่พบข้อมูลผลัด กรุณากลับไปเลือกผลัดจากตารางงานสายตรวจก่อน",
      );
    }

    submittingRef.current = true;
    setIsSubmitting(true);

    try {
      const now = new Date();
      const nowText = formatCheckTime(now);

      const workDate = selectedCheckpoint?.workDate ?? formatWorkDate(now);

      if (type === "in") {
        const existingOpen =
          await timeRecordService.getOpenCheckpointTimeRecordByEmployeeCode(
            empCode,
            location.assignmentId,
          );

        if (existingOpen) {
          setOpenTimeRecord(existingOpen);
          setLastInAt(existingOpen.checkin ?? null);
          setLastOutAt(existingOpen.checkout ?? null);
          throw new Error("มีการลงเวลาเข้างานค้างไว้แล้วในระบบ");
        }

        /**
         * Checkpoint / ตารางงานสายตรวจ:
         * - ส่ง assignment_id
         * - ส่ง shift_id
         * - Backend บันทึกลง time_record.shift_id
         */
        const createPayload = {
          employee_code: empCode,
          work_date: workDate,

          assignment_id: location.assignmentId,
          shift_id: checkpointShiftId,

          current_latitude: location.latitude,
          current_longitude: location.longitude,
          gps_accuracy: location.accuracy ?? null,

          checkin: nowText,
          checkin_lat: location.latitude,
          checkin_lng: location.longitude,
          images_checkin_1: photoDataUrl,
          images_checkin_2: null,

          created_by: empCode,
        } as Parameters<typeof timeRecordService.createTimeRecord>[0] & {
          assignment_id: string;
          shift_id: string;
          current_latitude: number;
          current_longitude: number;
          gps_accuracy: number | null;
        };

        const created = await timeRecordService.createTimeRecord(createPayload);

        setOpenTimeRecord(created);
        setLastInAt(created.checkin ?? null);
        setLastOutAt(created.checkout ?? null);
      } else {
        const record =
          await timeRecordService.getOpenCheckpointTimeRecordByEmployeeCode(
            empCode,
            location.assignmentId,
          );

        if (!record) {
          throw new Error("ไม่พบข้อมูลการเข้างานเพื่อทำการออกงาน");
        }

        /**
         * Checkpoint / ตารางงานสายตรวจ:
         * - ส่ง assignment_id
         * - ส่ง shift_id
         * - Backend อัปเดต time_record.shift_id
         */
        const updatePayload = {
          assignment_id: location.assignmentId,
          shift_id: checkpointShiftId,

          current_latitude: location.latitude,
          current_longitude: location.longitude,
          gps_accuracy: location.accuracy ?? null,

          checkout: nowText,
          checkout_lat: location.latitude,
          checkout_lng: location.longitude,
          images_checkout_1: photoDataUrl,
          images_checkout_2: null,

          updated_by: empCode,
        } as Parameters<typeof timeRecordService.updateTimeRecord>[1] & {
          assignment_id: string;
          shift_id: string;
          current_latitude: number;
          current_longitude: number;
          gps_accuracy: number | null;
        };

        const updated = await timeRecordService.updateTimeRecord(
          record.time_record_id,
          updatePayload,
        );

        setOpenTimeRecord(null);
        setLastInAt(updated.checkin ?? null);
        setLastOutAt(updated.checkout ?? null);
      }
    } catch (error) {
      console.error("onFaceConfirm error:", error);

      throw error instanceof Error
        ? error
        : new Error("การบันทึกเวลาล้มเหลว");
    } finally {
      submittingRef.current = false;
      setIsSubmitting(false);
    }
  }

  /**
   * ใช้หลังออกงาน attendance สำเร็จ แล้วกด "ตกลง"
   * ต้องกลับหน้า Home และเคลียร์สถานะปุ่ม disabled
   *
   * ผลลัพธ์:
   * - กลับหน้า Home
   * - ล้าง lastInAt / lastOutAt
   * - ล้าง open record
   * - พอกดเมนูลงเวลาอีกครั้ง จะขึ้นหน้าเริ่มต้น
   */
  function goHomeAfterAttendanceCheckout() {
    sessionStorage.removeItem(APP_CHECK_IN_OUT_MODE_KEY);
    setSelectedCheckpoint(null);
    setSelectedAttendanceLocationName(null);

    const context = makeAttendanceTimeContext();

    setAttendanceTimeContext(context ?? null);
    clearCheckInOutTimeState();
    setPunchType("in");

    reset("home");
  }

  function goCheckInOutFromFaceVerify() {
    /**
     * กรณีเมนู "ลงเวลา เข้า-ออกงาน" ปกติ
     * หลังออกงานสำเร็จและกดตกลงใน SuccessModal
     * ให้กลับหน้า Home ไม่กลับหน้า CheckInOut
     */
    if (!selectedCheckpoint && punchType === "out") {
      goHomeAfterAttendanceCheckout();
      return;
    }

    setStack((s) => {
      const prev = s[s.length - 2];

      if (prev === "checkInOut") return s.slice(0, -1);

      return [...s.slice(0, -1), "checkInOut"];
    });
  }

  function goCheckpointFromFaceVerify() {
    /**
     * กรณี Checkpoint / ตารางงานสายตรวจ
     * หลังบันทึก time_record สำเร็จและกดตกลงใน SuccessModal:
     * - ล้าง selectedCheckpoint
     * - ล้าง open record / เวลาเข้า / เวลาออก
     * - reset punchType
     * - กลับหน้า Checkpoint เพื่อโหลดสถานะใหม่
     */
    clearCheckpointFlowState();

    setStack((s) => {
      const checkpointIndex = s.lastIndexOf("checkpoint");

      if (checkpointIndex >= 0) {
        return s.slice(0, checkpointIndex + 1);
      }

      return [...s.slice(0, -1), "checkpoint"];
    });
  }

  const isCheckpointCheckout = selectedCheckpoint?.mode === "checkout";
  const checkInOutMode = "attendance" as const;

  const checkInOutWorkDate = selectedCheckpoint
    ? selectedCheckpoint.workDate ?? null
    : attendanceTimeContext?.workDate ?? null;

  return (
    <RouteView route={route} area={ROUTE_AREA} onLoginSuccess={handleLoginSuccess}>
      {route === "home" && (
        <UserMenu
          empCode={empCode}
          managementRole={managementRole}
          canManageTeam={authEmployee?.can_manage_team}
          canViewHR={authEmployee?.can_view_hr}
          displayName={displayName}
          fieldName={patrolArea.fieldName}
          divisionName={patrolArea.divisionName}
          routeName={patrolArea.routeName}
          onPatrolAreaLoaded={handlePatrolAreaLoaded}
          onLogout={onLogout}
          onGoCheckInOut={(context) => {setAttendanceTimeContext(context ?? null); push("attendanceLocationSelection");}}
          onGoCheckpoint={() => {
            void goCheckpoint();
          }}
          onGoOrganizationInfo={goPatrolAreaInfo}
          onGoPatrolReport={goPatrolReport}
          onGoLeaveShifts={goShifts}
          onGoAllowedLocations={() => push("allowedLocations")}
          onGoAttendanceRecords={() => push("attendanceRecords")}
          onGoReadinessList={() => push("userReadyToWorkList")}
          onGoHRManagement={() =>
            window.location.assign(ROUTE_PATHS.workspaceHR)
          }
          onGoOther={() =>
            window.location.assign(isAdminRole(authEmployee?.role_name) ? ROUTE_PATHS.adminHome : managementRole === "hr" ? ROUTE_PATHS.workspaceTeam : ROUTE_PATHS.workspaceHome)
          }
        />
      )}

      {route === "patrolAreaInfo" && (
        <UserPatrolAreaInfo
          empCode={empCode}
          displayName={displayName}
          onOutsidePlanCheckInOut={() => {
            void goDirectCheckInOut();
          }}
          onBack={back}
        />
      )}

      {route === "checkpoint" && (
        <UserCheckpoint
          empCode={empCode}
          displayName={displayName}
          regionLabel={patrolArea.fieldName || null}
          districtLabel={patrolArea.divisionName || null}
          routeLabel={patrolArea.routeName || null}
          restoreDivisionId={checkpointAreaSelection?.divisionId ?? null}
          restoreRouteId={checkpointAreaSelection?.routeId ?? null}
          onPatrolAreaChange={(divisionId, routeId) => {
            setCheckpointAreaSelection({
              divisionId,
              routeId,
            });
          }}
          onBack={back}
          onGoCheckInOut={(payload) => {
            void goCheckInOut(payload).catch((error) => {
              console.error("[App] GO CHECKINOUT ERROR FROM CHECKPOINT", {
                payload,
                error,
              });

              showAlert(
                error instanceof Error
                  ? error.message
                  : "ไม่สามารถไปหน้าลงเวลาเข้า-ออกงานได้ กรุณาลองใหม่อีกครั้ง",
              );
            });
          }}
        />
      )}

      {route === "checkInOut" && (
        <UserCheckInOut
          empCode={empCode}
          displayName={displayName}
          fieldName={patrolArea.fieldName}
          divisionName={patrolArea.divisionName}
          routeName={patrolArea.routeName}
          mode={checkInOutMode}
          workDate={checkInOutWorkDate}
          sessionId={attendanceTimeContext?.sessionId}
          assignmentId={selectedCheckpoint?.assignmentId ?? null}
          unitName={selectedCheckpoint?.unitName ?? selectedAttendanceLocationName}
          passedLocation={selectedCheckpoint?.passedLocation ?? null}
          patrolAreaValues={selectedCheckpoint?.patrolAreaValues ?? null}
          shiftId={selectedCheckpoint?.shiftId ?? null}
          lastInAt={
            selectedCheckpoint
              ? isCheckpointCheckout
                ? lastInAt
                : null
              : lastInAt
          }
          lastOutAt={
            selectedCheckpoint
              ? isCheckpointCheckout
                ? lastOutAt
                : null
              : lastOutAt
          }
          onBack={back}
          onCheckIn={(payload) => {
            if (payload.mode === "attendance") {
              goAttendanceFaceVerify("in", payload);
              return;
            }

            goFaceVerify("in", payload);
          }}
          onCheckOut={(payload) => {
            if (payload.mode === "attendance") {
              goAttendanceFaceVerify("out", payload);
              return;
            }

            goFaceVerify("out", payload);
          }}
        />
      )}

      {route === "patrolReport" && <UserPatrolReport onBack={back} />}

      {route === "attendanceFaceVerify" && (
        <UserAttendanceFaceVerify
          empCode={empCode}
          displayName={displayName}
          fieldName={patrolArea.fieldName}
          divisionName={patrolArea.divisionName}
          routeName={patrolArea.routeName}
          punchType={punchType}
          workDate={attendanceTimeContext?.workDate}
          sessionId={attendanceTimeContext?.sessionId}
          onBack={back}
          onVerifyFace={onVerifyFaceOnly}
          onConfirm={onAttendanceFaceConfirm}
          onGoCheckInOut={goCheckInOutFromFaceVerify}
        />
      )}

      {route === "faceVerify" && (
        <UserFaceVerify
          empCode={empCode}
          displayName={displayName}
          assignmentId={selectedCheckpoint?.assignmentId ?? null}
          unitName={selectedCheckpoint?.unitName ?? null}
          passedLocation={selectedCheckpoint?.passedLocation ?? null}
          patrolAreaValues={selectedCheckpoint?.patrolAreaValues ?? null}
          punchType={punchType}
          onBack={back}
          onVerifyFace={onVerifyFaceOnly}
          onConfirm={onFaceConfirm}
          onGoCheckInOut={goCheckInOutFromFaceVerify}
          onGoCheckpoint={goCheckpointFromFaceVerify}
        />
      )}

      {route === "shifts" && <AdminShifts onBack={back} currentUserCode={empCode} displayName={displayName} />}

      {route === "adminEmployees" && <AdminCatalogPage section="employees" empCode={empCode} displayName={displayName} onBack={back} />}
      {route === "adminPolicies" && <AdminCatalogPage section="policies" empCode={empCode} displayName={displayName} onBack={back} />}
      {route === "adminPolicyAssignments" && <AdminCatalogPage section="assignments" empCode={empCode} displayName={displayName} onBack={back} />}
      {route === "adminAuthorities" && <AdminCatalogPage section="authorities" empCode={empCode} displayName={displayName} onBack={back} />}
      {route === "adminActionRegistry" && <AdminCatalogPage section="actionRegistry" empCode={empCode} displayName={displayName} onBack={back} />}
      {route === "adminActionLogs" && <AdminCatalogPage section="actionLogs" empCode={empCode} displayName={displayName} onBack={back} />}
      {(route === "hrWorkspace" || (route === "hrAttendanceRecord" && hrAttendanceSelection?.returnRoute === "hrWorkspace")) && IS_WORKSPACE_AREA &&
        (authEmployee?.can_view_hr ||
          managementRole === "hr" ||
          managementRole === "admin" ||
          managementRole === "super_admin") && (
          <div hidden={route === "hrAttendanceRecord"}>{hrSection === null ? (
            <HRManagementMenu
              role="hr"
              readOnlyHR={managementRole === "supervisor"}
              empCode={empCode}
              displayName={displayName}
              onGoAdmin={() => window.location.assign(ROUTE_PATHS.adminHome)}
              onGoCheckpoint={() => { void goCheckpoint(); }}
              onGoOrganization={goPatrolAreaInfo}
              onGoReport={goPatrolReport}
              onGoOverview={() => push("managementOverview")}
              onGoHRWorkspace={(section = "employees") => {
                setHrSection(section);
              }}
              onGoAttendanceRecords={() => push("attendanceRecords")}
              onGoReadinessList={() => push("managementReadiness")}
              onGoPersonal={() =>
                window.location.assign(ROUTE_PATHS.userHome)
              }
            />
          ) : (
            <HRWorkspace
              empCode={empCode}
              displayName={displayName}
              onBack={() => setHrSection(null)}
              onGoShifts={() => push("shifts")}
              onGoAttendanceRecords={() => push("attendanceRecords")}
              onGoActionLogs={
                managementRole === "admin" ||
                managementRole === "super_admin"
                  ? () => push("adminActionLogs")
                  : undefined
              }
              onOpenAttendanceRecord={openHRAttendanceRecord}
              initialSection={hrSection}
            />
          )}</div>
        )}
      {route === "teamDashboard" && IS_WORKSPACE_AREA && authEmployee?.can_manage_team && (
        <ManagementMenu
          role="supervisor"
          empCode={empCode}
          displayName={displayName}
          onGoAdmin={() => window.location.assign(ROUTE_PATHS.adminHome)}
          onGoCheckpoint={() => { void goCheckpoint(); }}
          onGoOrganization={goPatrolAreaInfo}
          onGoReport={goPatrolReport}
          onGoTeamLocations={() => push("teamLocations")}
          onGoAttendanceRecords={() => push("teamAttendanceRecords")}
          onGoReadinessList={() => push("teamReadiness")}
          onGoTeamShifts={() => push("teamShifts")}
          onGoTeamSchedules={() => push("teamSchedules")}
          onGoPersonal={() => window.location.assign(ROUTE_PATHS.userHome)}
        />
      )}
      {(route === "teamShifts" || route === "teamSchedules") && IS_WORKSPACE_AREA && authEmployee?.can_manage_team && (
        <HRWorkspace key={route} teamMode empCode={empCode} displayName={displayName}
          initialSection={route === "teamShifts" ? "shifts" : "schedules"}
          onBack={() => reset("teamDashboard")} onGoShifts={() => reset("teamShifts")}
          onGoAttendanceRecords={() => reset("teamAttendanceRecords")} />
      )}
      {route === "teamAttendanceRecords" && IS_WORKSPACE_AREA && authEmployee?.can_manage_team && (
        <AttendanceRecordManagement empCode={empCode} displayName={displayName} scope="team" onBack={() => reset("teamDashboard")} />
      )}
      {route === "teamReadiness" && IS_WORKSPACE_AREA && authEmployee?.can_manage_team && (
        <ReadinessList empCode={empCode} displayName={displayName} source="team" onBack={() => reset("teamDashboard")} />
      )}
      {(["teamDashboard", "teamAttendanceRecords", "teamReadiness", "teamShifts", "teamSchedules"] as Route[]).includes(route) && IS_WORKSPACE_AREA && !authEmployee?.can_manage_team && (
        <main><p role="alert">ตำแหน่งนี้ไม่มีสิทธิ์จัดการทีมงาน</p><button type="button" onClick={() => window.location.assign(ROUTE_PATHS.userHome)}>กลับหน้าส่วนตัว</button></main>
      )}
      {route === "teamLocations" && IS_WORKSPACE_AREA && managementRole && (
        <TeamWorkPlaceLocation empCode={empCode} displayName={displayName} role={managementRole} onBack={back} />
      )}
      {route === "userReadyToWorkList" && ROUTE_AREA === "user" && (
        <ReadinessList empCode={empCode} displayName={displayName} onBack={back} />
      )}
      {route === "managementReadiness" && IS_WORKSPACE_AREA && managementRole && (
        managementRole === "supervisor"
          ? <ReadinessList empCode={empCode} displayName={displayName} onBack={back} source="management" />
          : <ReadinessManager empCode={empCode} displayName={displayName} onBack={back} />
      )}
      {route === "managementOverview" && IS_WORKSPACE_AREA && (
        <ManagementOverview empCode={empCode} displayName={displayName} onBack={back} />
      )}
      {(route === "attendanceRecords" || (route === "hrAttendanceRecord" && hrAttendanceSelection?.returnRoute === "attendanceRecords")) && IS_WORKSPACE_AREA && (
        <div hidden={route === "hrAttendanceRecord"}>{managementRole === "hr" || managementRole === "admin" || managementRole === "super_admin"
          ? <HRAttendancePanel empCode={empCode} displayName={displayName} onBack={back} onOpenRecord={openHRAttendanceRecord} embedded={false} />
          : <AttendanceRecordManagement empCode={empCode} displayName={displayName} scope="authorized" onBack={back} />
        }</div>
      )}
      {route === "hrAttendanceRecord" && IS_WORKSPACE_AREA && (
        (managementRole === "hr" || managementRole === "admin" || managementRole === "super_admin") && hrAttendanceSelection
          ? <HRSingleAttendanceRecord
              empCode={empCode}
              displayName={displayName}
              employeeCode={hrAttendanceSelection.employeeCode}
              employeeName={hrAttendanceSelection.employeeName}
              initialDateRange={{from:hrAttendanceSelection.fromDate,to:hrAttendanceSelection.toDate}}
              scope="authorized"
              onBack={() => {
                if (stack.length > 1) back();
                else {
                  if (hrAttendanceSelection.returnRoute === "hrWorkspace") setHrSection("attendance");
                  reset(hrAttendanceSelection.returnRoute);
                }
              }}
            />
          : <main><p role="alert">ไม่พบข้อมูลพนักงานหรือไม่มีสิทธิ์เปิดหน้านี้</p><button type="button" onClick={() => reset("attendanceRecords")}>กลับรายชื่อพนักงาน</button></main>
      )}
      {route === "attendanceRecords" && !IS_WORKSPACE_AREA && (
        <AttendanceSelfRecord
          empCode={empCode}
          displayName={displayName}
          scope={ROUTE_AREA === "user" ? "self" : "authorized"}
          onBack={back}
        />
      )}

      {route === "allowedLocations" && ROUTE_AREA === "user" && (
        <AllowedLocations empCode={empCode} displayName={displayName} onBack={back} />
      )}

      {route === "attendanceLocationSelection" && ROUTE_AREA === "user" && (
        <AttendanceLocationSelection
          empCode={empCode}
          displayName={displayName}
          onBack={back}
          workDate={attendanceTimeContext?.workDate}
          sessionId={attendanceTimeContext?.sessionId}
          onSelect={(location, context) => {
            setSelectedAttendanceLocationName(location.location_name);
            void goDirectCheckInOut(context);
          }}
        />
      )}

      {route === "dashboard" && IS_ADMIN_AREA && isAdminRole(authEmployee?.role_name) && (
        <AdminMenu
          empCode={empCode}
          displayName={displayName}
          onLogout={onLogout}
          onGoEmployees={() => push("adminEmployees")}
          onGoShifts={goShifts}
          onGoPolicies={() => push("adminPolicies")}
          onGoPolicyAssignments={() => push("adminPolicyAssignments")}
          onGoAuthorities={() => push("adminAuthorities")}
          onGoActionRegistry={() => push("adminActionRegistry")}
          onGoActionLogs={() => push("adminActionLogs")}
          onGoAttendanceRecords={() => push("attendanceRecords")}
        />
      )}

      {route === "dashboard" && IS_WORKSPACE_AREA && managementRole === "hr" && (
        <HRManagementMenu
          role="hr"
          empCode={empCode}
          displayName={displayName}
          onGoAdmin={() => window.location.assign(ROUTE_PATHS.adminHome)}
          onGoCheckpoint={() => { void goCheckpoint(); }}
          onGoOrganization={goPatrolAreaInfo}
          onGoReport={goPatrolReport}
          onGoOverview={() => push("managementOverview")}
          onGoHRWorkspace={(section = "employees") => { setHrSection(section); push("hrWorkspace"); }}
          onGoAttendanceRecords={() => push("attendanceRecords")}
          onGoReadinessList={() => push("managementReadiness")}
          onGoPersonal={() => window.location.assign(ROUTE_PATHS.userHome)}
        />
      )}

      {route === "dashboard" && IS_WORKSPACE_AREA && managementRole && managementRole !== "hr" && (
        <ManagementMenu
          role={managementRole}
          empCode={empCode}
          displayName={displayName}
          onGoAdmin={() => window.location.assign(ROUTE_PATHS.adminHome)}
          onGoCheckpoint={() => { void goCheckpoint(); }}
          onGoOrganization={goPatrolAreaInfo}
          onGoReport={goPatrolReport}
          onGoTeamLocations={() => push("teamLocations")}
          onGoAttendanceRecords={() => push("attendanceRecords")}
          onGoReadinessList={() => push("managementReadiness")}
          onGoTeamShifts={authEmployee?.can_manage_team ? () => push("teamShifts") : undefined}
          onGoTeamSchedules={authEmployee?.can_manage_team ? () => push("teamSchedules") : undefined}
          onGoPersonal={() => window.location.assign(ROUTE_PATHS.userHome)}
        />
      )}

    </RouteView>
  );
}
