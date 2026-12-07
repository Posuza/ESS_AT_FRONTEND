import type { StateCreator } from "zustand";
import type { StoreState } from "../../store";

export type EmployeeScheduleGenerator = {
  pattern: "all" | "weekdays" | "custom";
  customDays: string[];
  lengthFilter: "all" | "full" | "half";
  rotation: string[];
  rotationChoice: string;
  planSource: "design" | "rotation";
  designCode: string;
};

export const initialGenerator = (): EmployeeScheduleGenerator => ({
  pattern: "weekdays",
  customDays: [],
  lengthFilter: "all",
  rotation: [],
  rotationChoice: "",
  planSource: "design",
  designCode: "",
});

export type EmployeeScheduleGeneratorSlice = {
  employeeScheduleGenerator: EmployeeScheduleGenerator;
  updateEmployeeScheduleGenerator: (update: (current: EmployeeScheduleGenerator) => EmployeeScheduleGenerator) => void;
  resetEmployeeScheduleGenerator: () => void;
};

export const createEmployeeScheduleGeneratorSlice: StateCreator<StoreState, [], [], EmployeeScheduleGeneratorSlice> = (set) => ({
  employeeScheduleGenerator: initialGenerator(),
  updateEmployeeScheduleGenerator: update => set(state => ({ employeeScheduleGenerator: update(state.employeeScheduleGenerator) })),
  resetEmployeeScheduleGenerator: () => set({ employeeScheduleGenerator: initialGenerator() }),
});
