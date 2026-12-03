import { getManagementRole, isAdminRole } from "./utils/adminAccess";

export const ROUTE_CONFIG = {
  login: { restorable: false },
  home: { restorable: true },
  dashboard: { restorable: false },
  checkpoint: { restorable: true },
  checkInOut: { restorable: true },
  attendanceLocationSelection: { restorable: true },
  patrolReport: { restorable: true },
  patrolAreaInfo: { restorable: true },
  faceVerify: { restorable: false },
  attendanceFaceVerify: { restorable: false },
  shifts: { restorable: true },
  adminEmployees: { restorable: false },
  adminPolicies: { restorable: false },
  adminPolicyAssignments: { restorable: false },
  adminAuthorities: { restorable: false },
  adminActionRegistry: { restorable: false },
  adminActionLogs: { restorable: false },
  managementOverview: { restorable: false },
  teamLocations: { restorable: true },
  teamDashboard: { restorable: false },
  teamShifts: { restorable: false },
  teamSchedules: { restorable: false },
  teamAttendanceRecords: { restorable: true },
  teamReadiness: { restorable: true },
  userReadyToWorkList: { restorable: false },
  managementReadiness: { restorable: true },
  hrWorkspace: { restorable: false },
  hrAttendanceRecord: { restorable: false },
  attendanceRecords: { restorable: true },
  allowedLocations: { restorable: true },
} as const;

export type Route = keyof typeof ROUTE_CONFIG;
export type RouteArea = "user" | "admin" | "workspace";

export const ROUTE_PATHS = {
  userHome: "/",
  userLogin: "/login",
  adminHome: "/admin",
  adminLogin: "/admin/login",
  superAdminLogin: "/super-admin/login",
  adminEmployees: "/admin/employees",
  adminShifts: "/admin/shifts",
  adminPolicies: "/admin/policies",
  adminPolicyAssignments: "/admin/policy-assignments",
  adminAuthorities: "/admin/authorities",
  adminActionRegistry: "/admin/action-registry",
  adminActionLogs: "/admin/action-logs",
  adminAttendanceRecords: "/admin/attendance-records",
  workspaceHome: "/workspace",
  workspaceTeam: "/workspace/team",
  workspaceTeamAttendance: "/workspace/team/attendance-records",
  workspaceTeamReadiness: "/workspace/team/readiness",
  workspaceTeamLocations: "/workspace/team/locations",
  workspaceLogin: "/workspace/login",
  workspaceCheckpoint: "/workspace/checkpoint",
  workspaceOrganization: "/workspace/organization",
  workspaceReport: "/workspace/report",
  workspaceOverview: "/workspace/overview",
  workspaceTeamSchedule: "/workspace/team-schedule",
  workspaceTeamShifts: "/workspace/team/shifts",
  workspaceReadiness: "/workspace/readiness-manager",
  workspaceHR: "/workspace/hr",
  workspaceHRAttendanceRecord: "/workspace/hr/attendance-record",
  workspaceAttendanceRecords: "/workspace/attendance-records",
  userAttendanceRecords: "/attendance/records",
  userReadiness: "/attendance/readiness-list",
  userAllowedLocations: "/attendance/locations",
  userAttendanceSelection: "/attendance/select-location",
} as const;

export const APP_ROUTE_KEY = "app_route";
export const APP_CHECK_IN_OUT_MODE_KEY = "app_check_in_out_mode";

export function getRouteArea(pathname: string): RouteArea {
  if (/^\/(?:admin|super-admin)(?:\/|$)/.test(pathname)) return "admin";
  if (/^\/workspace(?:\/|$)/.test(pathname)) return "workspace";
  return "user";
}

export function loadInitialCheckInOutMode(): "attendance" | "checkpoint" {
  return "attendance";
}

export function loadInitialRoute(): Route {
  const savedRoute = sessionStorage.getItem(APP_ROUTE_KEY);
  if (savedRoute === "checkInOut") return "checkInOut";
  if (["checkpoint", "patrolReport", "patrolAreaInfo", "faceVerify"].includes(savedRoute || "")) return "home";
  if (
    savedRoute &&
    savedRoute in ROUTE_CONFIG &&
    ROUTE_CONFIG[savedRoute as Route].restorable
  ) {
    return savedRoute as Route;
  }
  return "home";
}

export function saveCurrentRoute(route: Route): void {
  if (route === "login") {
    sessionStorage.removeItem(APP_ROUTE_KEY);
    sessionStorage.removeItem(APP_CHECK_IN_OUT_MODE_KEY);
    return;
  }
  if (ROUTE_CONFIG[route].restorable) {
    sessionStorage.setItem(APP_ROUTE_KEY, route);
  }
  if (route !== "checkInOut") {
    sessionStorage.removeItem(APP_CHECK_IN_OUT_MODE_KEY);
  }
}

export function initialRouteForArea(
  area: RouteArea,
  roleName: string | null | undefined,
  hasToken: boolean,
  hasStoredAuth: boolean,
  canManage = false,
): Route {
  if (area === "admin") {
    if (!hasToken || !isAdminRole(roleName)) return "login";
    const adminRoutes: Partial<Record<string, Route>> = {
      [ROUTE_PATHS.adminEmployees]: "adminEmployees",
      [ROUTE_PATHS.adminShifts]: "shifts",
      [ROUTE_PATHS.adminPolicies]: "adminPolicies",
      [ROUTE_PATHS.adminPolicyAssignments]: "adminPolicyAssignments",
      [ROUTE_PATHS.adminAuthorities]: "adminAuthorities",
      [ROUTE_PATHS.adminActionRegistry]: "adminActionRegistry",
      [ROUTE_PATHS.adminActionLogs]: "adminActionLogs",
      [ROUTE_PATHS.adminAttendanceRecords]: "attendanceRecords",
    };
    return adminRoutes[window.location.pathname] ?? "dashboard";
  }
  if (area === "workspace") {
    const managementRole = getManagementRole(roleName, canManage);
    if (!hasToken || !managementRole) return "login";
    const workspaceRoutes: Partial<Record<string, Route>> = {
      [ROUTE_PATHS.workspaceTeam]: "teamDashboard",
      [ROUTE_PATHS.workspaceTeamAttendance]: "teamAttendanceRecords",
      [ROUTE_PATHS.workspaceTeamReadiness]: "teamReadiness",
      [ROUTE_PATHS.workspaceTeamLocations]: "teamLocations",
      [ROUTE_PATHS.workspaceOverview]: "managementOverview",
      [ROUTE_PATHS.workspaceTeamSchedule]: "teamSchedules",
      [ROUTE_PATHS.workspaceTeamShifts]: "teamShifts",
      [ROUTE_PATHS.workspaceReadiness]: "managementReadiness",
      "/workspace/readiness": "managementReadiness",
      [ROUTE_PATHS.workspaceHR]: "hrWorkspace",
      [ROUTE_PATHS.workspaceHRAttendanceRecord]: "hrAttendanceRecord",
      [ROUTE_PATHS.workspaceAttendanceRecords]: "attendanceRecords",
      [ROUTE_PATHS.workspaceCheckpoint]: "attendanceRecords",
      [ROUTE_PATHS.workspaceOrganization]: "attendanceRecords",
      [ROUTE_PATHS.workspaceReport]: "attendanceRecords",
    };
    return workspaceRoutes[window.location.pathname] ?? "dashboard";
  }
  if (hasStoredAuth && window.location.pathname === ROUTE_PATHS.userAttendanceRecords) return "attendanceRecords";
  if (hasStoredAuth && window.location.pathname === ROUTE_PATHS.userReadiness) return "userReadyToWorkList";
  if (hasStoredAuth && window.location.pathname === ROUTE_PATHS.userAllowedLocations) return "allowedLocations";
  if (hasStoredAuth && window.location.pathname === ROUTE_PATHS.userAttendanceSelection) return "attendanceLocationSelection";
  return hasStoredAuth ? loadInitialRoute() : "login";
}

export function routeAfterLogin(
  area: RouteArea,
  roleName: string | null | undefined,
  canManage = false,
): Route {
  if (area === "admin" && isAdminRole(roleName)) return "dashboard";
  if (area === "workspace" && getManagementRole(roleName, canManage)) return "dashboard";
  return "home";
}

export function syncRoutePath(area: RouteArea, route: Route): void {
  const adminPaths: Partial<Record<Route, string>> = {
    adminEmployees: ROUTE_PATHS.adminEmployees,
    shifts: ROUTE_PATHS.adminShifts,
    adminPolicies: ROUTE_PATHS.adminPolicies,
    adminPolicyAssignments: ROUTE_PATHS.adminPolicyAssignments,
    adminAuthorities: ROUTE_PATHS.adminAuthorities,
    adminActionRegistry: ROUTE_PATHS.adminActionRegistry,
    adminActionLogs: ROUTE_PATHS.adminActionLogs,
    attendanceRecords: ROUTE_PATHS.adminAttendanceRecords,
  };
  const workspacePaths: Partial<Record<Route, string>> = {
    teamDashboard: ROUTE_PATHS.workspaceTeam,
    teamShifts: ROUTE_PATHS.workspaceTeamShifts,
    teamSchedules: ROUTE_PATHS.workspaceTeamSchedule,
    teamAttendanceRecords: ROUTE_PATHS.workspaceTeamAttendance,
    teamReadiness: ROUTE_PATHS.workspaceTeamReadiness,
    managementOverview: ROUTE_PATHS.workspaceOverview,
    teamLocations: ROUTE_PATHS.workspaceTeamLocations,
    managementReadiness: ROUTE_PATHS.workspaceReadiness,
    hrWorkspace: ROUTE_PATHS.workspaceHR,
    hrAttendanceRecord: ROUTE_PATHS.workspaceHRAttendanceRecord,
    attendanceRecords: ROUTE_PATHS.workspaceAttendanceRecords,
    checkpoint: ROUTE_PATHS.workspaceCheckpoint,
    patrolAreaInfo: ROUTE_PATHS.workspaceOrganization,
    patrolReport: ROUTE_PATHS.workspaceReport,
  };
  const path =
    route === "login"
      ? area === "admin"
        ? window.location.pathname === ROUTE_PATHS.superAdminLogin
          ? ROUTE_PATHS.superAdminLogin
          : ROUTE_PATHS.adminLogin
        : area === "workspace"
          ? ROUTE_PATHS.workspaceLogin
          : null
      : route === "dashboard"
        ? area === "admin"
          ? ROUTE_PATHS.adminHome
          : area === "workspace"
            ? ROUTE_PATHS.workspaceHome
            : null
        : area === "admin"
          ? adminPaths[route] ?? null
          : area === "workspace"
            ? workspacePaths[route] ?? null
          : route === "home"
            ? ROUTE_PATHS.userHome
            : route === "attendanceRecords"
            ? ROUTE_PATHS.userAttendanceRecords
            : route === "userReadyToWorkList"
              ? ROUTE_PATHS.userReadiness
            : route === "allowedLocations"
              ? ROUTE_PATHS.userAllowedLocations
              : route === "attendanceLocationSelection"
                ? ROUTE_PATHS.userAttendanceSelection
            : null;
  if (path && window.location.pathname !== path) {
    window.history.replaceState(null, "", path);
  }
}

export function pathAfterLogin(area: RouteArea, route: Route): string {
  if (route === "dashboard") {
    return area === "admin" ? ROUTE_PATHS.adminHome : ROUTE_PATHS.workspaceHome;
  }
  return ROUTE_PATHS.userHome;
}

export function pathAfterLogout(area: RouteArea, roleName?: string | null): string {
  if (area === "admin") return getManagementRole(roleName) === "super_admin"
    ? ROUTE_PATHS.superAdminLogin : ROUTE_PATHS.adminLogin;
  if (area === "workspace") return ROUTE_PATHS.workspaceLogin;
  return ROUTE_PATHS.userLogin;
}
