import type { StateCreator } from "zustand";
import { managementAccessService } from "@/services/managementAccess.service";
import type { ManagementAccessData } from "@/types/users/managementAccess";
import type { StoreState } from "../store";

export type ManagementAccessSlice = {
  managementCapabilities: ManagementAccessData["capabilities"] | null;
  managementAccessLoading: boolean;
  managementAccessError: string;
  loadManagementAccess: () => Promise<void>;
  clearManagementAccess: () => void;
};

let requestId = 0;

export const createManagementAccessSlice: StateCreator<StoreState, [], [], ManagementAccessSlice> = (set) => ({
  managementCapabilities: null,
  managementAccessLoading: false,
  managementAccessError: "",
  loadManagementAccess: async () => {
    const currentRequest = ++requestId;
    set({ teamEmployees: [], visiblePolicies: [], managementCapabilities: null, managementAccessLoading: true, managementAccessError: "" });
    try {
      const overview = await managementAccessService.getOverview();
      if (currentRequest === requestId) set({
        teamEmployees: overview.employees,
        visiblePolicies: overview.policies,
        managementCapabilities: overview.capabilities,
        managementAccessLoading: false,
      });
    } catch (reason) {
      if (currentRequest === requestId) set({
        teamEmployees: [],
        visiblePolicies: [],
        managementCapabilities: null,
        managementAccessLoading: false,
        managementAccessError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearManagementAccess: () => {
    requestId += 1;
    set({ teamEmployees: [], visiblePolicies: [], managementCapabilities: null, managementAccessLoading: false, managementAccessError: "" });
  },
});
