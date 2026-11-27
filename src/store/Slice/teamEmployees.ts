import type { StateCreator } from "zustand";
import type { ManagementEmployee } from "@/types/users/managementAccess";
import type { StoreState } from "../store";

export type TeamEmployeesSlice = {
  teamEmployees: ManagementEmployee[];
};

export const createTeamEmployeesSlice: StateCreator<StoreState, [], [], TeamEmployeesSlice> = () => ({
  teamEmployees: [],
});
