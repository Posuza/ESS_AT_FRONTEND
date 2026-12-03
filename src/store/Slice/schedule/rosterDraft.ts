import type { StateCreator } from "zustand";
import type { Roster } from "@/utils/schedules/rosterPlanning";
import type { StoreState } from "../../store";

export type RosterDraftSlice = {
  rosterDraft: Roster | null;
  rosterDraftKey: string | null;
  rosterDraftDirty: boolean;
  rosterSavedSnapshot: string;
  beginRosterDraft: (key: string, draft: Roster | null) => void;
  editRosterDraft: (update: (draft: Roster) => Roster) => void;
  commitRosterDraft: (draft: Roster) => void;
  clearRosterDraft: () => void;
};

export const createRosterDraftSlice: StateCreator<StoreState, [], [], RosterDraftSlice> = (set) => ({
  rosterDraft: null,
  rosterDraftKey: null,
  rosterDraftDirty: false,
  rosterSavedSnapshot: "",
  beginRosterDraft: (key, draft) => set({ rosterDraftKey: key, rosterDraft: draft, rosterDraftDirty: false, rosterSavedSnapshot: draft ? JSON.stringify(draft) : "" }),
  editRosterDraft: (update) => set((state) => {
    if (!state.rosterDraft) return state;
    const draft = update(state.rosterDraft);
    return { rosterDraft: draft, rosterDraftDirty: JSON.stringify(draft) !== state.rosterSavedSnapshot };
  }),
  commitRosterDraft: (draft) => set({ rosterDraft: draft, rosterDraftDirty: false, rosterSavedSnapshot: JSON.stringify(draft) }),
  clearRosterDraft: () => set({ rosterDraftKey: null, rosterDraft: null, rosterDraftDirty: false, rosterSavedSnapshot: "" }),
});
