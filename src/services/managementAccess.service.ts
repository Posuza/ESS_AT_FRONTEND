import api from "@/lib/api";
import type { ManagementAccessData } from "@/types/users/managementAccess";

export const managementAccessService = {
  getOverview: (workDate?: string, teamOnly = false) => api.get<ManagementAccessData>("/management/overview", { work_date: workDate, team_only: teamOnly || undefined }),
};
