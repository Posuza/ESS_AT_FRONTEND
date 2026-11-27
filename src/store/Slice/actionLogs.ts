import type { StateCreator } from "zustand";
import { adminCatalogService } from "@/services/adminCatalog.service";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";
import type { StoreState } from "../store";

export type ActionLogsSlice = {
  actionLogs: AdminCatalogData["actionLogs"];
  actionLogsLoading: boolean;
  actionLogsError: string;
  loadActionLogs: () => Promise<void>;
  clearActionLogs: () => void;
};

let requestId = 0;

export const createActionLogsSlice: StateCreator<StoreState, [], [], ActionLogsSlice> = (set) => ({
  actionLogs: [],
  actionLogsLoading: false,
  actionLogsError: "",
  loadActionLogs: async () => {
    const currentRequest = ++requestId;
    set({ actionLogs: [], actionLogsLoading: true, actionLogsError: "" });
    try {
      const actionLogs = await adminCatalogService.getSection("actionLogs");
      if (currentRequest === requestId) set({ actionLogs, actionLogsLoading: false });
    } catch (reason) {
      if (currentRequest === requestId) set({
        actionLogs: [],
        actionLogsLoading: false,
        actionLogsError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearActionLogs: () => {
    requestId += 1;
    set({ actionLogs: [], actionLogsLoading: false, actionLogsError: "" });
  },
});
