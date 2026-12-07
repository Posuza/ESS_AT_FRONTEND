import type { StateCreator } from "zustand";
import type { StoreState } from "../../store";
import { initialGenerator } from "./employeeScheduleGenerator";
import { emptyEditor } from "./employeeScheduleCalendarEditor";

export type EmployeeScheduleSlot = {
  kind: "WORK" | "OFF" | "HOLIDAY";
  templateCode: string;
  adjustment?: Record<string, string | number | null>;
  plannedStart?: string;
  plannedEnd?: string;
  workMode: "ONSITE" | "WFH";
  checkinLocation: string;
  checkoutLocation: string;
};

export type EmployeeScheduleDraft = {
  startDate: string;
  effectiveDate?: string;
  endDate: string;
  activeDate: string;
  employeeCodes: string[];
  selectedEmployee: string;
  shared: Record<string, EmployeeScheduleSlot[]>;
  overrides: Record<string, EmployeeScheduleSlot[]>;
  reason: string;
  revision: number;
};

export type EmployeeScheduleDraftSlice = {
  employeeScheduleDraft: EmployeeScheduleDraft | null;
  employeeScheduleDraftKey: string | null;
  beginEmployeeScheduleDraft: (key: string, date: string) => void;
  editEmployeeScheduleDraft: (update: (draft: EmployeeScheduleDraft) => EmployeeScheduleDraft) => void;
  clearEmployeeScheduleDraft: () => void;
};

export const createEmployeeScheduleDraftSlice: StateCreator<StoreState, [], [], EmployeeScheduleDraftSlice> = (set) => ({
  employeeScheduleDraft: null,
  employeeScheduleDraftKey: null,
  beginEmployeeScheduleDraft: (key, date) => set({ employeeScheduleGenerator: initialGenerator(), employeeScheduleCalendarEditor: emptyEditor(), employeeScheduleDraftKey: key, employeeScheduleDraft: {
    startDate: date, effectiveDate: date, endDate: date, activeDate: date, employeeCodes: [], selectedEmployee: "",
    shared: {}, overrides: {}, reason: "", revision: 0,
  } }),
  editEmployeeScheduleDraft: (update) => set(state => {
    if (!state.employeeScheduleDraft) return state;
    const next = update(state.employeeScheduleDraft);
    const rangeChanged = next.startDate !== state.employeeScheduleDraft.startDate || next.endDate !== state.employeeScheduleDraft.endDate;
    return { employeeScheduleDraft: { ...next, revision: state.employeeScheduleDraft.revision + 1 }, ...(rangeChanged ? { employeeScheduleCalendarEditor: emptyEditor(), employeeScheduleGenerator: { ...state.employeeScheduleGenerator, customDays: [] } } : {}) };
  }),
  clearEmployeeScheduleDraft: () => set({ employeeScheduleDraftKey: null, employeeScheduleDraft: null, employeeScheduleGenerator: initialGenerator(), employeeScheduleCalendarEditor: emptyEditor() }),
});
