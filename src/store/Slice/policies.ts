import type { StateCreator } from "zustand";
import { adminCatalogService } from "@/services/adminCatalog.service";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";
import type { StoreState } from "../store";

export type PoliciesSlice = {
  policies: AdminCatalogData["policies"];
  policiesLoading: boolean;
  policiesError: string;
  loadPolicies: () => Promise<void>;
  clearPolicies: () => void;
};

let requestId = 0;

export const createPoliciesSlice: StateCreator<StoreState, [], [], PoliciesSlice> = (set) => ({
  policies: [],
  policiesLoading: false,
  policiesError: "",
  loadPolicies: async () => {
    const currentRequest = ++requestId;
    set({ policies: [], policiesLoading: true, policiesError: "" });
    try {
      const policies = await adminCatalogService.getSection("policies");
      if (currentRequest === requestId) set({ policies, policiesLoading: false });
    } catch (reason) {
      if (currentRequest === requestId) set({
        policies: [],
        policiesLoading: false,
        policiesError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearPolicies: () => {
    requestId += 1;
    set({ policies: [], policiesLoading: false, policiesError: "" });
  },
});
