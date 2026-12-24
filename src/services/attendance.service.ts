import api from "@/lib/api";
import { currentManagementArea, type ManagementArea } from "./managementAccess.service";
import type {
  AttendanceSummaryParams, AttendanceSummaryResponse,
  AttendanceContext,
  AttendanceRecordDetail,
  AttendanceRecordsResponse,
  WorkReadinessStatus,
} from "@/types/users/attendance";

export type AttendanceSessionChoice = { emp_shift_code?: string; emp_shift_log_code?: string; session_id: string; work_date: string; shift_name: string; schedule_name: string; planned_start_at: string; planned_end_at: string };

export type AttendanceArea = "personal" | ManagementArea;
const managementArea = (area: ManagementArea | boolean = currentManagementArea()): ManagementArea =>
  typeof area === "boolean" ? (area ? "team" : currentManagementArea()) : area;

export const attendanceService = {
  getSessions: () => api.get<AttendanceSessionChoice[]>("/attendance/sessions", undefined, { cache: "no-store" }),
  getSummary: (fromDate: string, toDate: string, params: AttendanceSummaryParams, area: ManagementArea | boolean = currentManagementArea()) =>
    api.get<AttendanceSummaryResponse>(`/attendance/${managementArea(area)}/summary`, {
      ...params, from_date: fromDate, to_date: toDate,
    }, { cache: "no-store" }),
  getReadiness: (workDate?: string, sessionId?: string | null) => api.get<WorkReadinessStatus>("/attendance/readiness", { work_date: workDate, emp_shift_code: sessionId ?? undefined }, { cache: "no-store" }),
  markReady: (workDate?: string, sessionId?: string | null) => api.post<WorkReadinessStatus>("/attendance/readiness", { status: "READY", work_date: workDate, emp_shift_code: sessionId }),
  markNotReady: (remark: string, workDate?: string, sessionId?: string | null) => api.post<WorkReadinessStatus>("/attendance/readiness", { status: "NOT_READY", remark, work_date: workDate, emp_shift_code: sessionId }),
  setReadiness: (status: "READY" | "NOT_READY", remark?: string) =>
    api.post<WorkReadinessStatus>("/attendance/readiness", { status, remark }),
  getContext: (workDate?: string, fresh = false, sessionId?: string | null) =>
    api.get<AttendanceContext>("/attendance/context", { work_date: workDate, emp_shift_code: sessionId ?? undefined }, fresh ? { cache: "no-store" } : undefined),
  getRecords: (area: AttendanceArea = "personal", fromDate?: string, toDate?: string) =>
    api.get<AttendanceRecordsResponse>(`/attendance/${area}/records`, {
      from_date: fromDate,
      to_date: toDate,
    }),
  getEmployeeRecords: (employeeCode: string, fromDate: string, toDate: string, area: ManagementArea | boolean = currentManagementArea()) =>
    api.get<AttendanceRecordsResponse>(`/attendance/${managementArea(area)}/employees/${encodeURIComponent(employeeCode)}/records`, {
      from_date: fromDate,
      to_date: toDate,
    }),
  getRecordDetail: (timeRecordId: string, area: AttendanceArea = "personal") =>
    api.get<AttendanceRecordDetail>(`/attendance/${area}/records/${timeRecordId}`),
};
