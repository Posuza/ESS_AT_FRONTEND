import type { StateCreator } from "zustand";
import { adminCatalogService } from "@/services/adminCatalog.service";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";
import type { StoreState } from "../store";

export type EmployeesSlice = {
  employees: AdminCatalogData["employees"];
  employeesLoading: boolean;
  employeesError: string;
  loadEmployees: () => Promise<void>;
  clearEmployees: () => void;
};

let requestId = 0;

export const createEmployeesSlice: StateCreator<StoreState, [], [], EmployeesSlice> = (set) => ({
  employees: [],
  employeesLoading: false,
  employeesError: "",
  loadEmployees: async () => {
    const currentRequest = ++requestId;
    set({ employees: [], employeesLoading: true, employeesError: "" });
    try {
      const employees = await adminCatalogService.getSection("employees");
      if (currentRequest === requestId) set({ employees, employeesLoading: false });
    } catch (reason) {
      if (currentRequest === requestId) set({
        employees: [],
        employeesLoading: false,
        employeesError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearEmployees: () => {
    requestId += 1;
    set({ employees: [], employeesLoading: false, employeesError: "" });
  },
});
