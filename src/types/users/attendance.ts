export type AttendanceRecord = {
  emp_shift_code?: string | null;
  // ESS_HR_CREATE_V1
  can_create_attendance?: boolean;
  // ESS_LOCATION_OT_V2
  checkin_location_status?: "NORMAL" | "WRONG" | "UNKNOWN" | "TEMPORARY" | "SPECIAL" | null;
  checkout_location_status?: "NORMAL" | "WRONG" | "UNKNOWN" | "TEMPORARY" | "SPECIAL" | null;
  hr_remark?: string | null;
  checkin_location_allowed?: number | null;
  checkout_location_allowed?: number | null;
  // ESS_HR_METADATA_V1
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
  leave_minutes?: number;
  expected_work_periods?: {start_at:string;end_at:string}[];
  expected_overtime_periods?: {start_at:string;end_at:string}[];
  expected_ot_type?: string;
  report_adjustment_codes?: string[];
  adjustment_report_conflict?: string | null;
  expected_work_without_master_punch_permission?: boolean;
  leave_periods?: {start_at:string;end_at:string}[];
  attendance_flags: Array<"WFH" | "LATE" | "EARLY" | "MISSING_CHECKIN" | "MISSING_CHECKOUT" | "MISSING_PUNCH" | "UPCOMING" | "ON_TIME">;
  late_minutes: number;
  early_minutes: number;
  checkin: string | null;
  checkout: string | null;
  checkin_remark: string | null;
  checkout_remark: string | null;
  checkin_location_name: string | null;
  checkout_location_name: string | null;
  checkin_location_type: "SPECIFIED" | "UNSPECIFIED" | "GROUP_ASSIGNMENT" | "OTHER" | null;
  checkout_location_type: "SPECIFIED" | "UNSPECIFIED" | "GROUP_ASSIGNMENT" | "OTHER" | null;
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
  location_type: "SPECIFIED" | "UNSPECIFIED" | "GROUP_ASSIGNMENT";
  location_name: string;
  latitude: number | null;
  longitude: number | null;
  radius_meter: number | null;
  grace_meter: number | null;
  location_detail: string | null;
 
 
  temporary_permission?: {
    code?: string;
    reason: string;
    effective_from: string;
    effective_to: string;
  };
  assignment_status?: "NORMAL" | "ABNORMAL" | "TEMPORARY" | "SPECIAL" | null;
  group_names?: string[];
  allowed_actions: Array<"CHECKIN" | "CHECKOUT">;
};

export type AttendanceContext = {
  emp_shift_code?: string | null;
  emp_shift_log_code?: string | null;
  checkin_used_at?: string | null;
  checkout_used_at?: string | null;
  schedule_session_id?: string | null;
  time_record_id?: string | null;
  employee_code: string;
  work_date: string;
  status: "WORK" | "OFF" | "HOLIDAY" | "OTHER" | "NO_SCHEDULE";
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
  normal_checkin_close?: string | null;
  normal_checkout_open?: string | null;
  normal_checkout_close?: string | null;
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
  group_locations?: AttendanceAllowedLocation[];
  group_location_statuses?: Record<string, "NORMAL" | "ABNORMAL" | "TEMPORARY" | "SPECIAL">;
};

/** Ready to Work is an acknowledgement, not a check-in/time record. */
export type WorkReadinessStatus = {
  readiness_window_open: boolean;
  checkin_window_open: boolean;
  checkout_window_open: boolean;
  emp_shift_code?: string | null;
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
  prefer_own_department?: boolean;
  page: number; page_size: number; search?: string;
  field_name?: string; department_name?: string; division_name?: string; route_name?: string;
  shift?: string; location?: string; status?: string; grouping?: string;
};
export type AttendanceSummaryResponse = {
  items: Array<{ employee: import("@/types/users/managementAccess").ManagementEmployee; count: number; shift_count: number; days: number; latest: string }>;
  total: number; page: number; page_size: number;
  filter_options: Record<string, string[]>; effective_filters: Record<string, string>;
};

// ESS_GROUP_SHIFT_MODE_V1

// ESS_INNOVATION_SELECTION_V1

// ESS_ATTENDANCE_WINDOW_CONTROLS_V1

// ESS_ATTENDANCE_RECORDING_V5

