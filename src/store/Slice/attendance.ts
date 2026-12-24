import type { StateCreator } from "zustand";
import { attendanceService, type AttendanceArea } from "@/services/attendance.service";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import type { AttendanceRecordsResponse } from "@/types/users/attendance";
import type { StoreState } from "../store";

export type AttendanceSlice = {
  attendanceRecords: AttendanceRecordsResponse | null;
  attendanceRecordsLoading: boolean;
  attendanceRecordsError: string;
  loadAttendanceRecords: (area?: AttendanceArea | "self" | "authorized", fromDate?: string, toDate?: string) => Promise<void>;
  clearAttendanceRecords: () => void;
};

let requestId = 0;

export const createAttendanceSlice: StateCreator<StoreState, [], [], AttendanceSlice> = (set) => ({
  attendanceRecords: null,
  attendanceRecordsLoading: false,
  attendanceRecordsError: "",
  loadAttendanceRecords: async (area = "personal", fromDate?: string, toDate?: string) => {
    const currentRequest = ++requestId;
    set({ attendanceRecordsLoading: true, attendanceRecordsError: "" });
    try {
      const attendanceRecords = await withMinimumLoadingTime(attendanceService.getRecords(area, fromDate, toDate));
      if (currentRequest === requestId) set({ attendanceRecords, attendanceRecordsLoading: false });
    } catch (reason) {
      if (currentRequest === requestId) set({
        attendanceRecords: null,
        attendanceRecordsLoading: false,
        attendanceRecordsError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearAttendanceRecords: () => {
    requestId += 1;
    set({ attendanceRecords: null, attendanceRecordsLoading: false, attendanceRecordsError: "" });
  },
});
