export type AttendanceRecord = {
  time_record_id: string | null;
  employee_code: string;
  employee_name: string | null;
  position_name: string | null;
  work_date: string;
  shift_name: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  ot_schedule: string | null;
  overtime_mode: "NONE" | "FIXED" | "ADDITIONAL" | null;
  overtime_minutes: number;
  day_type: "WORK" | "OFF" | "HOLIDAY" | null;
  work_mode: "ONSITE" | "WFH" | null;
  schedule_note: string | null;
  attendance_flags: Array<"WFH" | "LATE" | "EARLY" | "MISSING_CHECKIN" | "MISSING_CHECKOUT" | "MISSING_PUNCH" | "UPCOMING" | "ON_TIME">;
  late_minutes: number;
  early_minutes: number;
  checkin: string | null;
  checkout: string | null;
  checkin_remark: string | null;
  checkout_remark: string | null;
  checkin_location_name: string | null;
  checkout_location_name: string | null;
  checkin_location_type: "REGISTERED" | "UNREGISTERED" | null;
  checkout_location_type: "REGISTERED" | "UNREGISTERED" | null;
  checkin_location_id: number | null;
  checkout_location_id: number | null;
  image_count: number;
  source: "ATTENDANCE" | "CHECKPOINT" | "SCHEDULE";
  schedule_assign_id?: string | null;
  schedule_id?: string | null;
  schedule_name?: string | null;
  schedule_effective_from?: string | null;
  schedule_effective_to?: string | null;
  status: "MISSING_CHECKIN" | "OPEN" | "RECORDED" | "MISSING_PUNCH" | "UPCOMING" | "OFF" | "HOLIDAY";
};

export type AttendanceRecordsResponse = {
  actor: string;
  records: AttendanceRecord[];
};

export type AttendanceCheckoutEvent = {
  id: string;
  checkout: string;
  checkout_location_name: string | null;
  checkout_location: AttendanceAllowedLocation | null;
  checkout_lat: number | null;
  checkout_lng: number | null;
  checkout_remark: string | null;
  image_path: string | null;
};

export type AttendanceRecordDetail = {
  time_record_id: string;
  employee_code: string;
  employee_name: string | null;
  position_name: string | null;
  work_date: string;
  schedule_name: string | null;
  shift_name: string | null;
  scheduled_start: string | null;
  scheduled_end: string | null;
  checkin: string | null;
  checkout: string | null;
  checkin_location_name: string | null;
  checkout_location_name: string | null;
  checkin_location: AttendanceAllowedLocation | null;
  checkout_location: AttendanceAllowedLocation | null;
  checkin_lat: number | null;
  checkin_lng: number | null;
  checkout_lat: number | null;
  checkout_lng: number | null;
  checkin_remark: string | null;
  checkout_remark: string | null;
  images_checkin: string[];
  images_checkout: string[];
  checkout_events: AttendanceCheckoutEvent[];
};

export type AttendanceAllowedLocation = {
  location_id: number | null;
  location_type: "REGISTERED" | "UNREGISTERED";
  location_name: string;
  latitude: number | null;
  longitude: number | null;
  radius_meter: number | null;
  grace_meter: number | null;
  location_detail: string | null;
  radius_status?: string | null;
  radius_status_color?: string | null;
  allowed_actions: Array<"CHECKIN" | "CHECKOUT">;
};

export type AttendanceContext = {
  schedule_session_id?: string | null;
  time_record_id?: string | null;
  employee_code: string;
  work_date: string;
  status: "WORK" | "OFF" | "HOLIDAY" | "NO_SCHEDULE";
  schedule_assign_id: string | null;
  schedule_id: string | null;
  schedule_code: string | null;
  schedule_name: string | null;
  shift_id: string | null;
  shift_name: string | null;
  work_mode: "ONSITE" | "WFH" | null;
  shift_start: string | null;
  shift_end: string | null;
  grace_in_minutes?: number;
  grace_out_minutes?: number;
  checkin_open: string | null;
  checkin_close: string | null;
  checkout_open: string | null;
  checkout_close: string | null;
  checkin: string | null;
  checkout: string | null;
  checkin_location_name: string | null;
  checkout_location_name: string | null;
  checkin_record_location: AttendanceAllowedLocation | null;
  checkout_record_location: AttendanceAllowedLocation | null;
  checkin_lat: number | null;
  checkin_lng: number | null;
  checkout_lat: number | null;
  checkout_lng: number | null;
  reason: string | null;
  allowed_locations: AttendanceAllowedLocation[];
};

/** Ready to Work is an acknowledgement, not a check-in/time record. */
export type WorkReadinessStatus = {
  schedule_session_id?: string | null;
  ready: boolean;
  status: "READY" | "NOT_READY" | "NONE";
  work_date: string;
  readiness_id: string | null;
  remark: string | null;
  created_at: string | null;
  updated_at: string | null;
  created_by: string | null;
  server_time: string;
};

export type AttendanceSummaryParams = {
  page: number; page_size: number; search?: string;
  field_name?: string; department_name?: string; division_name?: string; route_name?: string;
  shift?: string; location?: string; status?: string; grouping?: string;
};
export type AttendanceSummaryResponse = {
  items: Array<{ employee: import("@/types/users/managementAccess").ManagementEmployee; count: number; days: number; latest: string }>;
  total: number; page: number; page_size: number;
  filter_options: Record<string, string[]>; effective_filters: Record<string, string>;
};
