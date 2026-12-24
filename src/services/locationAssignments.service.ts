import type { ManagementArea } from "./managementAccess.service";

export const locationAssignmentsPath = (area: ManagementArea) => `/${area}/locations/hr/user-location-assignments`;
