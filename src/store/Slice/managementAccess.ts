import type { StateCreator } from "zustand";
import { managementAccessService, type ManagementArea } from "@/services/managementAccess.service";
import type { ManagementAccessData } from "@/types/users/managementAccess";
import type { StoreState } from "../store";

export type ManagementAccessSlice = {
  teamEmployees: ManagementAccessData["employees"];
  visiblePolicies: ManagementAccessData["policies"];
  managementCapabilities: ManagementAccessData["capabilities"] | null;
  managementAccessLoading: boolean;
  managementAccessError: string;
  loadManagementAccess: (area: ManagementArea) => Promise<void>;
  clearManagementAccess: () => void;
};

export const createManagementAccessSlice: StateCreator<StoreState, [], [], ManagementAccessSlice> = (set) => {
  let requestId = 0;
  return {
    teamEmployees: [],
    visiblePolicies: [],
    managementCapabilities: null,
    managementAccessLoading: false,
    managementAccessError: "",
    loadManagementAccess: async (area) => {
      const currentRequest = ++requestId;
      set({ teamEmployees: [], visiblePolicies: [], managementCapabilities: null, managementAccessLoading: true, managementAccessError: "" });
      try {
        const overview = await managementAccessService.getOverview(area);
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
  };
};
