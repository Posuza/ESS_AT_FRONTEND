import type { StateCreator } from "zustand";
import { adminCatalogService } from "@/services/adminCatalog.service";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";
import type { StoreState } from "../store";

export type ActionRegistrySlice = {
  actionRegistry: AdminCatalogData["actionRegistry"];
  actionRegistryLoading: boolean;
  actionRegistryError: string;
  loadActionRegistry: () => Promise<void>;
  clearActionRegistry: () => void;
};

let requestId = 0;

export const createActionRegistrySlice: StateCreator<StoreState, [], [], ActionRegistrySlice> = (set) => ({
  actionRegistry: [],
  actionRegistryLoading: false,
  actionRegistryError: "",
  loadActionRegistry: async () => {
    const currentRequest = ++requestId;
    set({ actionRegistry: [], actionRegistryLoading: true, actionRegistryError: "" });
    try {
      const actionRegistry = await adminCatalogService.getSection("actionRegistry");
      if (currentRequest === requestId) set({ actionRegistry, actionRegistryLoading: false });
    } catch (reason) {
      if (currentRequest === requestId) set({
        actionRegistry: [],
        actionRegistryLoading: false,
        actionRegistryError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearActionRegistry: () => {
    requestId += 1;
    set({ actionRegistry: [], actionRegistryLoading: false, actionRegistryError: "" });
  },
});
