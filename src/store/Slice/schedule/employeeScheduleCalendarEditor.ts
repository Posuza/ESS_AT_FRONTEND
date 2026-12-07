import type { StateCreator } from "zustand";
import type { StoreState } from "../../store";
import type { EmployeeScheduleDraft, EmployeeScheduleSlot } from "./employeeScheduleDraft";

export type EmployeeScheduleSnapshot = Pick<EmployeeScheduleDraft, "shared" | "overrides">;

export type EmployeeScheduleCalendarEditor = {
  original: EmployeeScheduleSnapshot | null;
  past: EmployeeScheduleSnapshot[];
  future: EmployeeScheduleSnapshot[];
};

export const emptyEditor = (): EmployeeScheduleCalendarEditor => ({ original: null, past: [], future: [] });
const snapshot = (draft: EmployeeScheduleDraft): EmployeeScheduleSnapshot => ({ shared: draft.shared, overrides: draft.overrides });

export type EmployeeScheduleCalendarEditorSlice = {
  employeeScheduleCalendarEditor: EmployeeScheduleCalendarEditor;
  resetEmployeeScheduleCalendarEditor: (shared?: Record<string, EmployeeScheduleSlot[]>) => void;
  recordEmployeeScheduleCalendarEdit: (update: (draft: EmployeeScheduleDraft) => EmployeeScheduleDraft) => void;
  undoEmployeeScheduleCalendarEdit: () => void;
  redoEmployeeScheduleCalendarEdit: () => void;
};

export const createEmployeeScheduleCalendarEditorSlice: StateCreator<StoreState, [], [], EmployeeScheduleCalendarEditorSlice> = (set) => ({
  employeeScheduleCalendarEditor: emptyEditor(),
  resetEmployeeScheduleCalendarEditor: shared => set({
    employeeScheduleCalendarEditor: { ...emptyEditor(), original: shared ? { shared, overrides: {} } : null },
  }),
  recordEmployeeScheduleCalendarEdit: update => set(state => {
    const draft = state.employeeScheduleDraft;
    if (!draft) return state;
    const next = update(draft);
    return {
      employeeScheduleDraft: { ...next, revision: draft.revision + 1 },
      employeeScheduleCalendarEditor: {
        ...state.employeeScheduleCalendarEditor,
        past: [...state.employeeScheduleCalendarEditor.past, snapshot(draft)],
        future: [],
      },
    };
  }),
  undoEmployeeScheduleCalendarEdit: () => set(state => {
    const draft = state.employeeScheduleDraft;
    const { original, past, future } = state.employeeScheduleCalendarEditor;
    const previous = past[past.length - 1];
    if (!draft || !previous) return state;
    return {
      employeeScheduleDraft: { ...draft, ...previous, revision: draft.revision + 1 },
      employeeScheduleCalendarEditor: { original, past: past.slice(0, -1), future: [...future, snapshot(draft)] },
    };
  }),
  redoEmployeeScheduleCalendarEdit: () => set(state => {
    const draft = state.employeeScheduleDraft;
    const { original, past, future } = state.employeeScheduleCalendarEditor;
    const next = future[future.length - 1];
    if (!draft || !next) return state;
    return {
      employeeScheduleDraft: { ...draft, ...next, revision: draft.revision + 1 },
      employeeScheduleCalendarEditor: { original, past: [...past, snapshot(draft)], future: future.slice(0, -1) },
    };
  }),
});
