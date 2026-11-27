import type { StateCreator } from "zustand";
import { adminCatalogService } from "@/services/adminCatalog.service";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";
import type { StoreState } from "../store";

export type AssignmentsSlice = {
  assignments: AdminCatalogData["assignments"];
  assignmentsLoading: boolean;
  assignmentsError: string;
  loadAssignments: () => Promise<void>;
  clearAssignments: () => void;
};

let requestId = 0;

export const createAssignmentsSlice: StateCreator<StoreState, [], [], AssignmentsSlice> = (set) => ({
  assignments: [],
  assignmentsLoading: false,
  assignmentsError: "",
  loadAssignments: async () => {
    const currentRequest = ++requestId;
    set({ assignments: [], assignmentsLoading: true, assignmentsError: "" });
    try {
      const assignments = await adminCatalogService.getSection("assignments");
      if (currentRequest === requestId) set({ assignments, assignmentsLoading: false });
    } catch (reason) {
      if (currentRequest === requestId) set({
        assignments: [],
        assignmentsLoading: false,
        assignmentsError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearAssignments: () => {
    requestId += 1;
    set({ assignments: [], assignmentsLoading: false, assignmentsError: "" });
  },
});
