import type { StateCreator } from "zustand";
import { adminCatalogService } from "@/services/adminCatalog.service";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";
import type { StoreState } from "../store";

export type AuthoritiesSlice = {
  authorities: AdminCatalogData["authorities"];
  authoritiesLoading: boolean;
  authoritiesError: string;
  loadAuthorities: () => Promise<void>;
  clearAuthorities: () => void;
};

let requestId = 0;

export const createAuthoritiesSlice: StateCreator<StoreState, [], [], AuthoritiesSlice> = (set) => ({
  authorities: [],
  authoritiesLoading: false,
  authoritiesError: "",
  loadAuthorities: async () => {
    const currentRequest = ++requestId;
    set({ authorities: [], authoritiesLoading: true, authoritiesError: "" });
    try {
      const authorities = await adminCatalogService.getSection("authorities");
      if (currentRequest === requestId) set({ authorities, authoritiesLoading: false });
    } catch (reason) {
      if (currentRequest === requestId) set({
        authorities: [],
        authoritiesLoading: false,
        authoritiesError: reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ",
      });
    }
  },
  clearAuthorities: () => {
    requestId += 1;
    set({ authorities: [], authoritiesLoading: false, authoritiesError: "" });
  },
});
