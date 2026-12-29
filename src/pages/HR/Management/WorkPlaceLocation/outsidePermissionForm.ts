/** Shared validation for the save button and submit handler. */
export function isOutsidePermissionComplete(employee: string, start: string, end: string, reason: string): boolean {
  return Boolean(employee.trim() && start && end && end >= start && reason.trim());
}
