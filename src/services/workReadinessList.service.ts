import api from "@/lib/api";
import { type ManagementArea } from "./managementAccess.service";
import type { ReadinessListParams, ReadyEmployeeDayDetail, ReadyEmployeeList, WorkScope } from "@/types/users/workReadinessList";

export type ReadinessSource = "user" | ManagementArea;
const readinessPath = (source: ReadinessSource) => source === "user"
  ? "/attendance/readiness-list"
  : `/management/${source}/readiness`;

export const workReadinessListService = {
  getList: (source: ReadinessSource, workDate?: string, params: ReadinessListParams = {}) => api.get<ReadyEmployeeList>(
    readinessPath(source),
    { ...params, work_date: workDate },
    { cache: "no-store" },
  ),
  getDayDetail: (source: ReadinessSource, employeeCode: string, workDate: string) =>
    api.get<ReadyEmployeeDayDetail>(
      `${readinessPath(source)}/${encodeURIComponent(employeeCode)}/details`,
      { work_date: workDate },
      { cache: "no-store" },
    ),
  getWorkScope: () => api.get<WorkScope>("/management/work-scope", undefined, { cache: "no-store" }),
};
