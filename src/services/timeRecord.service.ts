// src/services/timeRecord.service.ts

import { api } from "../lib/api";
import type {
  GetTimeRecordsParams,
  TimeRecordCheckIn,
  TimeRecordCheckOut,
  TimeRecordListItemResponse,
  TimeRecordResponse,
} from "../types/users/timeRecord";

const BASE_PATH = "/time-records";

// Explicit API request contracts: never serialize response-only or retired fields.
function checkInBody(p: TimeRecordCheckIn) {
  if (p.emp_shift_code != null && p.schedule_session_id != null && p.emp_shift_code !== p.schedule_session_id) {
    throw new Error("Conflicting employee shift codes");
  }
  return {
    employee_code: p.employee_code,
    work_date: p.work_date,
    emp_shift_code: p.emp_shift_code ?? p.schedule_session_id,
    shift_id: p.shift_id,
    assignment_id: p.assignment_id,
    current_latitude: p.current_latitude,
    current_longitude: p.current_longitude,
    gps_accuracy: p.gps_accuracy,
    selected_location_id: p.selected_location_id,
    checkin: p.checkin,
    checkin_lat: p.checkin_lat,
    checkin_lng: p.checkin_lng,
    checkin_remark: p.checkin_remark,
    images_checkin_1: p.images_checkin_1,
    images_checkin_2: p.images_checkin_2,
    created_by: p.created_by,
  };
}

function checkOutBody(p: TimeRecordCheckOut) {
  return {
    shift_id: p.shift_id,
    assignment_id: p.assignment_id,
    current_latitude: p.current_latitude,
    current_longitude: p.current_longitude,
    gps_accuracy: p.gps_accuracy,
    selected_location_id: p.selected_location_id,
    checkout: p.checkout,
    checkout_lat: p.checkout_lat,
    checkout_lng: p.checkout_lng,
    checkout_remark: p.checkout_remark,
    images_checkout_1: p.images_checkout_1,
    images_checkout_2: p.images_checkout_2,
    updated_by: p.updated_by,
  };
}


export type OpenAttendanceTimeRecordParams = {
  work_date: string; // YYYY-MM-DD
};

type ApiErrorLike = {
  status?: number;
  statusCode?: number;
  message?: string;
  response?: {
    status?: number;
    data?: {
      detail?: string;
    };
  };
  data?: {
    detail?: string;
  };
};

function isNotFoundError(error: unknown) {
  if (!error) {
    return false;
  }

  if (typeof error === "string") {
    return (
      error.includes("HTTP 404") ||
      error.includes("404") ||
      error.includes("Not Found") ||
      error.includes("Open time record not found") ||
      error.includes("Time record not found") ||
      error.includes("ไม่พบข้อมูล") ||
      error.includes("ไม่พบรายการ")
    );
  }

  if (typeof error !== "object") {
    return false;
  }

  const maybeError = error as ApiErrorLike;

  if (
    maybeError.status === 404 ||
    maybeError.statusCode === 404 ||
    maybeError.response?.status === 404
  ) {
    return true;
  }

  const detail =
    maybeError.response?.data?.detail ??
    maybeError.data?.detail ??
    maybeError.message ??
    "";

  return (
    detail.includes("HTTP 404") ||
    detail.includes("404") ||
    detail.includes("Not Found") ||
    detail.includes("Open time record not found") ||
    detail.includes("Time record not found") ||
    detail.includes("ไม่พบข้อมูล") ||
    detail.includes("ไม่พบรายการ")
  );
}

function validateOpenRecordParams(
  params?: OpenAttendanceTimeRecordParams | null,
): OpenAttendanceTimeRecordParams {
  if (!params) {
    throw new Error("ไม่พบข้อมูล work_date สำหรับค้นหาข้อมูลลงเวลา");
  }

  if (!params.work_date) {
    throw new Error("ไม่พบข้อมูล work_date สำหรับค้นหาข้อมูลลงเวลา");
  }

  return params;
}

function buildOpenRecordQuery(params?: OpenAttendanceTimeRecordParams | null) {
  const validParams = validateOpenRecordParams(params);

  const query = new URLSearchParams();

  query.set("work_date", validParams.work_date);

  return query.toString();
}

export type AttendanceEligibility = {
  schedule_session_id?: string | null;
  time_record_id?: string | null;
  employee_code: string;
  work_date: string;
  server_time: string;
  shift_id: string | null;
  can_checkin: boolean;
  can_checkout: boolean;
  checkin_reason: string;
  checkout_reason: string;
  checkin_window: { start: string; end: string } | null;
  checkout_window: { start: string; end: string } | null;
};

export type CheckoutRecord = {
  id: string;
  time_record_id: string;
  employee_code: string;
  work_date: string;
  checkout: string;
  checkout_location_type: string | null;
  checkout_location_id: number | null;
  checkout_lat: number | null;
  checkout_lng: number | null;
  gps_accuracy: number | null;
  checkout_remark: string | null;
  image_path: string | null;
  created_at: string;
  created_by: string;
};

export const timeRecordService = {
  getLatestAttendanceTimeRecordByEmployeeCode(employeeCode: string, workDate: string, sessionId?: string | null) {
    return api.get<TimeRecordResponse | null>(
      `${BASE_PATH}/latest/attendance/${encodeURIComponent(employeeCode)}?work_date=${encodeURIComponent(workDate)}${sessionId == null ? "" : `&emp_shift_code=${encodeURIComponent(sessionId)}`}`,
    );
  },

  getCheckoutRecords(timeRecordId: string) {
    return api.get<CheckoutRecord[]>(`${BASE_PATH}/${timeRecordId}/checkout-records`);
  },

  getAttendanceEligibility(employeeCode: string, workDate: string, sessionId?: string | null) {
    return api.get<AttendanceEligibility>(`${BASE_PATH}/eligibility/${encodeURIComponent(employeeCode)}?work_date=${encodeURIComponent(workDate)}${sessionId == null ? "" : `&emp_shift_code=${encodeURIComponent(sessionId)}`}`, undefined, { cache: "no-store" });
  },

  /**
   * สร้าง time_record
   *
   * attendance ปกติ:
   * - ไม่ส่ง shift_id
   * - ไม่ส่ง assignment_id
   *
   * checkpoint:
   * - ส่ง shift_id
   * - ส่ง assignment_id
   */
  createTimeRecord(payload: TimeRecordCheckIn) {
    return api.post<TimeRecordResponse>(`${BASE_PATH}/`, checkInBody(payload));
  },

  createExtraCheckout(employeeCode: string, workDate: string, payload: TimeRecordCheckOut) {
    return api.post<TimeRecordResponse>(
      `${BASE_PATH}/checkout-event/${encodeURIComponent(employeeCode)}?work_date=${encodeURIComponent(workDate)}`,
      checkOutBody(payload),
    );
  },

  checkIn(payload: TimeRecordCheckIn) {
    return api.post<TimeRecordResponse>(`${BASE_PATH}/`, checkInBody(payload));
  },

  /**
   * ใช้กับเมนู "ลงเวลา เข้า-ออกงาน" จากหน้า Home
   *
   * ใช้ employee_code + work_date
   * ไม่ใช้ shift_id
   *
   * Endpoint จริงหลังผ่าน api.ts:
   * GET /api/time-records/open/attendance/{employee_code}?work_date=YYYY-MM-DD
   */
  async getOpenAttendanceTimeRecordByEmployeeCode(
    employeeCode: string,
    params?: OpenAttendanceTimeRecordParams | null,
  ): Promise<TimeRecordResponse | null> {
    try {
      const query = buildOpenRecordQuery(params);

      return await api.get<TimeRecordResponse>(
        `${BASE_PATH}/open/attendance/${encodeURIComponent(
          employeeCode,
        )}?${query}`,
      );
    } catch (error) {
      if (isNotFoundError(error)) {
        return null;
      }

      throw error;
    }
  },

  /**
   * ฟังก์ชันเดิม
   *
   * ให้ชี้ไปที่ attendance
   * ใช้ employee_code + work_date
   * ไม่ใช้ shift_id
   */
  async getOpenTimeRecordByEmployeeCode(
    employeeCode: string,
    params?: OpenAttendanceTimeRecordParams | null,
  ): Promise<TimeRecordResponse | null> {
    return this.getOpenAttendanceTimeRecordByEmployeeCode(employeeCode, params);
  },

  getTimeRecordById(timeRecordId: string) {
    return api.get<TimeRecordResponse>(`${BASE_PATH}/${timeRecordId}`);
  },

  /**
   * ดึงข้อมูล time_record แบบเต็ม
   *
   * Endpoint จริงหลังผ่าน api.ts:
   * GET /api/time-records/
   */
  getTimeRecords(params?: GetTimeRecordsParams) {
    return api.get<TimeRecordResponse[]>(`${BASE_PATH}/`, params);
  },

  /**
   * ดึงข้อมูลสำหรับหน้า list/history แบบย่อ
   *
   * Endpoint จริงหลังผ่าน api.ts:
   * GET /api/time-records/list-items
   */
  getTimeRecordListItems(params?: GetTimeRecordsParams) {
    return api.get<TimeRecordListItemResponse[]>(
      `${BASE_PATH}/list-items`,
      params,
    );
  },

  /**
   * update time_record
   *
   * attendance ปกติ:
   * - ไม่ส่ง shift_id
   * - ไม่ส่ง assignment_id
   *
   * checkpoint:
   * - ส่ง shift_id
   * - ส่ง assignment_id
   */
  updateTimeRecord(timeRecordId: string, payload: TimeRecordCheckOut) {
    return api.patch<TimeRecordResponse>(
      `${BASE_PATH}/${timeRecordId}`,
      checkOutBody(payload),
    );
  },

  checkOut(timeRecordId: string, payload: TimeRecordCheckOut) {
    return api.patch<TimeRecordResponse>(
      `${BASE_PATH}/${timeRecordId}`,
      checkOutBody(payload),
    );
  },
};

/* ESS_LOCATION_ACTIONS_V1 */
