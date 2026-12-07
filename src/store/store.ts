import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { createAuthSlice } from "./Slice/auth";
import type { AuthSlice } from "./Slice/auth";
import { createEmployeesSlice } from "./Slice/employees";
import type { EmployeesSlice } from "./Slice/employees";
import { createPoliciesSlice } from "./Slice/policies";
import type { PoliciesSlice } from "./Slice/policies";
import { createAssignmentsSlice } from "./Slice/assignments";
import type { AssignmentsSlice } from "./Slice/assignments";
import { createAuthoritiesSlice } from "./Slice/authorities";
import type { AuthoritiesSlice } from "./Slice/authorities";
import { createActionRegistrySlice } from "./Slice/actionRegistry";
import type { ActionRegistrySlice } from "./Slice/actionRegistry";
import { createActionLogsSlice } from "./Slice/actionLogs";
import type { ActionLogsSlice } from "./Slice/actionLogs";
import { createAttendanceSlice } from "./Slice/attendance";
import type { AttendanceSlice } from "./Slice/attendance";
import { createManagementAccessSlice } from "./Slice/managementAccess";
import type { ManagementAccessSlice } from "./Slice/managementAccess";
import { createTeamEmployeesSlice } from "./Slice/teamEmployees";
import type { TeamEmployeesSlice } from "./Slice/teamEmployees";
import { createVisiblePoliciesSlice } from "./Slice/visiblePolicies";
import type { VisiblePoliciesSlice } from "./Slice/visiblePolicies";
import { createRosterDraftSlice } from "./Slice/schedule/rosterDraft";
import type { RosterDraftSlice } from "./Slice/schedule/rosterDraft";
import { createRosterListSlice } from "./Slice/schedule/rosterList";
import type { RosterListSlice } from "./Slice/schedule/rosterList";
import { createRosterDetailSlice } from "./Slice/schedule/rosterDetail";
import type { RosterDetailSlice } from "./Slice/schedule/rosterDetail";
import { createTemplateListSlice } from "./Slice/schedule/templateList";
import type { TemplateListSlice } from "./Slice/schedule/templateList";
import { createShiftCatalogSlice } from "./Slice/schedule/shiftCatalog";
import type { ShiftCatalogSlice } from "./Slice/schedule/shiftCatalog";
import { createEmployeeScheduleDraftSlice } from "./Slice/schedule/employeeScheduleDraft";
import type { EmployeeScheduleDraftSlice } from "./Slice/schedule/employeeScheduleDraft";
import { createEmployeeScheduleGeneratorSlice } from "./Slice/schedule/employeeScheduleGenerator";
import type { EmployeeScheduleGeneratorSlice } from "./Slice/schedule/employeeScheduleGenerator";
import { createEmployeeScheduleCalendarEditorSlice } from "./Slice/schedule/employeeScheduleCalendarEditor";
import type { EmployeeScheduleCalendarEditorSlice } from "./Slice/schedule/employeeScheduleCalendarEditor";

// Centralize all exports for components to import from a single entry point

export type { AuthEmployee } from "./Slice/auth";

export type StoreState = AuthSlice & EmployeesSlice & PoliciesSlice & AssignmentsSlice & AuthoritiesSlice & ActionRegistrySlice & ActionLogsSlice & AttendanceSlice & ManagementAccessSlice & TeamEmployeesSlice & VisiblePoliciesSlice & RosterDraftSlice & RosterListSlice & RosterDetailSlice & TemplateListSlice & ShiftCatalogSlice & EmployeeScheduleDraftSlice & EmployeeScheduleGeneratorSlice & EmployeeScheduleCalendarEditorSlice;

// set up connect all slice to store
export const useStore = create<StoreState>()(
  devtools((...a) => ({
    ...createAuthSlice(...a),
    ...createEmployeesSlice(...a),
    ...createPoliciesSlice(...a),
    ...createAssignmentsSlice(...a),
    ...createAuthoritiesSlice(...a),
    ...createActionRegistrySlice(...a),
    ...createActionLogsSlice(...a),
    ...createAttendanceSlice(...a),
    ...createManagementAccessSlice(...a),
    ...createTeamEmployeesSlice(...a),
    ...createVisiblePoliciesSlice(...a),
    ...createRosterDraftSlice(...a),
    ...createRosterListSlice(...a),
    ...createRosterDetailSlice(...a),
    ...createTemplateListSlice(...a),
    ...createShiftCatalogSlice(...a),
    ...createEmployeeScheduleDraftSlice(...a),
    ...createEmployeeScheduleGeneratorSlice(...a),
    ...createEmployeeScheduleCalendarEditorSlice(...a),
  })),
);
