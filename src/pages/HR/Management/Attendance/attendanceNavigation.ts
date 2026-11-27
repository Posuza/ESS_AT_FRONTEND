import { ROUTE_PATHS } from "@/routeConfig";

export type HRAttendanceTarget = {
  employeeCode: string;
  employeeName: string;
  fromDate: string;
  toDate: string;
};
export type HRAttendanceSelection = HRAttendanceTarget & {
  returnRoute: "hrWorkspace" | "attendanceRecords";
};

export function createHRAttendanceRecordUrl(target: HRAttendanceSelection): string {
  const params = new URLSearchParams({
    employee_code: target.employeeCode,
    employee_name: target.employeeName,
    from_date: target.fromDate,
    to_date: target.toDate,
    return_to: target.returnRoute,
  });
  return `${ROUTE_PATHS.workspaceHRAttendanceRecord}?${params}`;
}

export function readHRAttendanceSelection(search: string): HRAttendanceSelection | null {
  const params = new URLSearchParams(search);
  const employeeCode = params.get("employee_code")?.trim().toUpperCase() ?? "";
  const fromDate = params.get("from_date") ?? "";
  const toDate = params.get("to_date") ?? "";
  const validDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value)
    && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!/^[A-Z0-9]{6}$/.test(employeeCode) || !validDate(fromDate) || !validDate(toDate) || fromDate > toDate) return null;
  return {
    employeeCode, fromDate, toDate,
    employeeName: params.get("employee_name") ?? "",
    returnRoute: params.get("return_to") === "hrWorkspace" ? "hrWorkspace" : "attendanceRecords",
  };
}
