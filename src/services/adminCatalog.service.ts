import api from "@/lib/api";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";

export type AdminCatalogSection =
  | "employees"
  | "policies"
  | "assignments"
  | "authorities"
  | "actionRegistry"
  | "actionLogs";

const sectionPath: Record<AdminCatalogSection, string> = {
  employees: "employees",
  policies: "policies",
  assignments: "assignments",
  authorities: "authorities",
  actionRegistry: "action-registry",
  actionLogs: "action-logs",
};

export const adminCatalogService = {
  getSection: <Section extends AdminCatalogSection>(section: Section) =>
    api.get<AdminCatalogData[Section]>(`/admin/catalog/${sectionPath[section]}`),
};
