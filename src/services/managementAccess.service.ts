import api from "@/lib/api";
import type { ManagementAccessData } from "@/types/users/managementAccess";

export type ManagementArea = "team" | "hr" | "admin";

export function currentManagementArea(): ManagementArea {
  const page = typeof window === "undefined" ? "" : window.location.pathname;
  if (/^\/workspace\/team(?:\/|-|$)/.test(page)) return "team";
  if (/^\/(?:super-admin|admin)(?:\/|$)/.test(page)) return "admin";
  return "hr";
}

export const managementAccessService = {
  getOverview: (workDate?: string, area: ManagementArea | boolean = currentManagementArea()) =>
    api.get<ManagementAccessData>(`/management/${typeof area === "boolean" ? (area ? "team" : currentManagementArea()) : area}/overview`, { work_date: workDate }),
};
