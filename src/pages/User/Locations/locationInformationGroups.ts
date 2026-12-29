import type { AttendanceAllowedLocation } from "../../../types/users/attendance";

// Group membership is supplied by the server. All supported assignment statuses
// represent an assigned site; a missing or unknown status is not authorization.
const assignedStatuses = new Set(["NORMAL", "ABNORMAL", "TEMPORARY", "SPECIAL"]);

export function groupLocationInformation(locations: AttendanceAllowedLocation[]) {
  const authorized: AttendanceAllowedLocation[] = [];
  const unauthorized: AttendanceAllowedLocation[] = [];
  for (const location of locations) {
    (assignedStatuses.has(location.assignment_status ?? "") ? authorized : unauthorized).push(location);
  }
  return { authorized, unauthorized };
}
