export function isAdminRole(roleName: string | null | undefined): boolean {
  const role = roleName?.trim().toLowerCase();
  return role === "admin" || role === "super admin";
}

export type ManagementRole = "super_admin" | "admin" | "hr" | "supervisor";

export function getManagementRole(
  roleName: string | null | undefined,
  canManage = false,
  canManageHR = false,
): ManagementRole | null {
  const role = roleName?.trim().toLowerCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  if (role === "super admin") return "super_admin";
  if (role === "admin") return "admin";
  // Management capabilities are determined by the backend's static scope rules.
  if (canManageHR) return "hr";
  if (canManage) return "supervisor";
  return null;
}

export function normalizeEmployeeCode(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
}
