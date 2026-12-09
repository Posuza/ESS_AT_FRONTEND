export function isAdminRole(roleName: string | null | undefined): boolean {
  const role = roleName?.trim().toLowerCase();
  return role === "admin" || role === "super admin";
}

export type ManagementRole = "super_admin" | "admin" | "hr" | "supervisor";

export function getManagementRole(
  roleName: string | null | undefined,
  canManage = false,
  canViewHR = false,
): ManagementRole | null {
  const role = roleName?.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (role === "super admin") return "super_admin";
  if (role === "admin") return "admin";
  // Legacy dynamic capability-based classification (preserved for redesign):
  // if (canViewHR && !canManage) return "hr";
  // if (canManage) return "supervisor";
  // Keep server-provided scope flags as restrictions, not policy grants.
  if ((role === "hr" || role === "human resources" || role?.startsWith("hr ") || role?.startsWith("human resources ")) && canViewHR) return "hr";
  if (role && (["team lead", "head of department", "supervisor", "manager", "director"].includes(role) || / (supervisor|manager|director)$/.test(role)) && canManage) return "supervisor";
  return null;
}

export function normalizeEmployeeCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
