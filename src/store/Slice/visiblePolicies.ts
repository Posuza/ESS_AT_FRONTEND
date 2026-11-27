import type { StateCreator } from "zustand";
import type { ManagementPolicy } from "@/types/users/managementAccess";
import type { StoreState } from "../store";

export type VisiblePoliciesSlice = {
  visiblePolicies: ManagementPolicy[];
};

export const createVisiblePoliciesSlice: StateCreator<StoreState, [], [], VisiblePoliciesSlice> = () => ({
  visiblePolicies: [],
});
