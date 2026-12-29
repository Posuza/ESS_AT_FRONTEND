import type { AttendanceAllowedLocation, AttendanceContext } from "../../../types/users/attendance";

export type PunchAction = "CHECKIN" | "CHECKOUT";

// Registered sites have one physical identity regardless of policy type.
export function locationIdentity(location: AttendanceAllowedLocation): string {
  return location.location_id == null
    ? `virtual:${location.location_type}`
    : `site:${location.location_id}`;
}

export function visibleLocations(
  context: AttendanceContext | null,
  action: PunchAction,
): AttendanceAllowedLocation[] {
  if (!context) return [];
  // Only the current backend authorization can expose an unrestricted option.
  const unrestricted = context.allowed_locations.find(location =>
    location.location_type === "UNSPECIFIED" && location.location_id == null && location.allowed_actions.includes(action),
  );
  if (unrestricted) return [unrestricted];
  const result = new Map<string, AttendanceAllowedLocation>();
  for (const location of context.group_locations ?? []) {
    if (location.location_type === "UNSPECIFIED") continue;
    result.set(locationIdentity(location), { ...location, allowed_actions: [] });
  }
  const authorized = new Map<string, AttendanceAllowedLocation>();
  for (const location of context.allowed_locations) {
    if (location.location_type === "UNSPECIFIED") continue;
    const key = locationIdentity(location);
    const previous = authorized.get(key);
    // Choose the actual authorization record for the requested action.
    // Never union permissions from different policy records.
    if (!previous || (!previous.allowed_actions.includes(action) && location.allowed_actions.includes(action))) {
      authorized.set(key, location);
    }
  }
  for (const [key, location] of authorized) {
    const metadata = result.get(key);
    result.set(key, {
      ...location,
      assignment_status: metadata?.assignment_status ?? location.assignment_status,
      group_names: [...new Set([...(metadata?.group_names ?? []), ...(location.group_names ?? [])])],
    });
  }
  return [...result.values()];
}

/** Grant timestamps are Bangkok-local; use calendar parts without timezone conversion. */
export function temporaryPermissionDateRange(permission: AttendanceAllowedLocation["temporary_permission"]): string | null {
  if (!permission) return null;
  const format = (value: string) => {
    const match = /^(\d{4})-(\d{2})-(\d{2})(?:T|$)/.exec(value);
    if (!match) return null;
    const [, year, month, day] = match;
    return `${day}/${month}/${Number(year) + 543}`;
  };
  const start = format(permission.effective_from);
  const end = format(permission.effective_to);
  return start && end ? `${start} – ${end}` : null;
}
