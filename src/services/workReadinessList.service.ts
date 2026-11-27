import api from "@/lib/api";
import type { ReadinessListParams, ReadyEmployeeDayDetail, ReadyEmployeeList, WorkScope } from "@/types/users/workReadinessList";

export const workReadinessListService = {
  getList: (source: "user" | "management" | "team", workDate?: string, params: ReadinessListParams = {}) => api.get<ReadyEmployeeList>(
    source === "user" ? "/attendance/readiness-list" : "/management/readiness",
    { ...params, work_date: workDate, team_only: source === "team" || undefined },
    { cache: "no-store" },
  ),
  getDayDetail: (source: "user" | "management" | "team", employeeCode: string, workDate: string) =>
    api.get<ReadyEmployeeDayDetail>(
      source === "user"
        ? `/attendance/readiness-list/${encodeURIComponent(employeeCode)}/details`
        : `/management/readiness/${encodeURIComponent(employeeCode)}/details`,
      { work_date: workDate, team_only: source === "team" || undefined },
      { cache: "no-store" },
    ),
  getWorkScope: () => api.get<WorkScope>("/management/work-scope", undefined, { cache: "no-store" }),
};
