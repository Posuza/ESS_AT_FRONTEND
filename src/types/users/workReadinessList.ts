import type { AttendanceAllowedLocation } from "@/types/users/attendance";

export type ReadyEmployee = {
  employee_code: string;
  first_name: string;
  last_name: string;
  field_id: number | null;
  department_id: number | null;
  division_id: number | null;
  field_name: string | null;
  department_name: string | null;
  division_name: string | null;
  zone_name: string | null;
  route_name: string | null;
  position_name: string | null;
  ready: boolean;
  status: "READY" | "NOT_READY" | "NONE";
  remark: string | null;
  ready_at: string | null;
  updated_at?: string | null;
  created_at?: string | null;
};

export type ReadyEmployeeList = {
  as_of: string;
  employees: ReadyEmployee[];
  total: number;
  page: number;
  page_size: number;
  filter_options: Record<string, string[]>;
  effective_filters: Record<string, string>;

};

export type ReadinessHistoryEvent = {
  readiness_id: string;
  status: "READY" | "NOT_READY";
  remark: string | null;
  submitted_at: string;
};

export type ReadinessCheckoutEvent = {
  id: string;
  checkout: string;
  checkout_location_name: string | null;
  checkout_location: AttendanceAllowedLocation;
  checkout_lat: number | null;
  checkout_lng: number | null;
  checkout_remark: string | null;
  image_path: string | null;
};

export type ReadinessAttendanceRecord = {
  time_record_id: string;
  shift_name: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  checkin: string | null;
  checkout: string | null;
  checkin_location_name: string | null;
  checkout_location_name: string | null;
  checkin_location: AttendanceAllowedLocation;
  checkout_location: AttendanceAllowedLocation;
  checkin_lat: number | null;
  checkin_lng: number | null;
  checkout_lat: number | null;
  checkout_lng: number | null;
  checkin_remark: string | null;
  checkout_remark: string | null;
  checkin_image: string | null;
  checkout_image: string | null;
  checkout_events: ReadinessCheckoutEvent[];
};

export type ReadyEmployeeDayDetail = {
  employee_code: string;
  work_date: string;
  readiness_events: ReadinessHistoryEvent[];
  attendance_access: boolean;
  attendance_records: ReadinessAttendanceRecord[];
};

export type WorkScope = {
  field_id: number | null;
  department_id: number | null;
  division_id: number | null;
};

export type ReadinessListParams = {
  page?: number;
  page_size?: number;
  search?: string;
  status?: string;
  field_name?: string;
  department_name?: string;
  division_name?: string;
  route_name?: string;
  prefer_own_department?: boolean;
};
