import api from "@/lib/api";
import type {
  AttendanceSummaryParams, AttendanceSummaryResponse,
  AttendanceContext,
  AttendanceRecordDetail,
  AttendanceRecordsResponse,
  WorkReadinessStatus,
} from "@/types/users/attendance";

export type AttendanceSessionChoice = { session_id: number; work_date: string; shift_name: string; schedule_name: string; planned_start_at: string; planned_end_at: string };

export const attendanceService = {
  getSessions: () => api.get<AttendanceSessionChoice[]>("/attendance/sessions", undefined, { cache: "no-store" }),
  getSummary: (fromDate: string, toDate: string, params: AttendanceSummaryParams, teamOnly = false) =>
    api.get<AttendanceSummaryResponse>("/attendance/management/summary", {
      ...params, from_date: fromDate, to_date: toDate, team_only: teamOnly || undefined,
    }, { cache: "no-store" }),
  getReadiness: (workDate?: string, sessionId?: number | null) => api.get<WorkReadinessStatus>("/attendance/readiness", { work_date: workDate, schedule_session_id: sessionId ?? undefined }, { cache: "no-store" }),
  markReady: (workDate?: string, sessionId?: number | null) => api.post<WorkReadinessStatus>("/attendance/readiness", { status: "READY", work_date: workDate, schedule_session_id: sessionId }),
  markNotReady: (remark: string, workDate?: string, sessionId?: number | null) => api.post<WorkReadinessStatus>("/attendance/readiness", { status: "NOT_READY", remark, work_date: workDate, schedule_session_id: sessionId }),
  setReadiness: (status: "READY" | "NOT_READY", remark?: string) =>
    api.post<WorkReadinessStatus>("/attendance/readiness", { status, remark }),
  getContext: (workDate?: string, fresh = false, sessionId?: number | null) =>
    api.get<AttendanceContext>("/attendance/context", { work_date: workDate, schedule_session_id: sessionId ?? undefined }, fresh ? { cache: "no-store" } : undefined),
  getRecords: (scope: "self" | "authorized" | "team" = "self", fromDate?: string, toDate?: string) =>
    api.get<AttendanceRecordsResponse>(scope === "self" ? "/attendance/personal/records" : "/attendance/management/records", {
      from_date: fromDate,
      to_date: toDate,
      team_only: scope === "team" || undefined,
    }),
  getEmployeeRecords: (employeeCode: string, fromDate: string, toDate: string, teamOnly = false) =>
    api.get<AttendanceRecordsResponse>(`/attendance/management/employees/${encodeURIComponent(employeeCode)}/records`, {
      from_date: fromDate,
      to_date: toDate,
      team_only: teamOnly || undefined,
    }),
  getRecordDetail: (timeRecordId: number, scope: "self" | "authorized" | "team" = "self") =>
    api.get<AttendanceRecordDetail>(`/attendance/${scope === "self" ? "personal" : "management"}/records/${timeRecordId}`, { team_only: scope === "team" || undefined }),
};
