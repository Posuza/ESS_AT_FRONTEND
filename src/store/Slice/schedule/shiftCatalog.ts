import type { StateCreator } from 'zustand';
import type { Shift } from '@/utils/schedules/planning.types';
import type { StoreState } from '../../store';

export type ShiftCatalogSlice={
  planningShiftSource:Shift[]|null;
  planningShifts:Shift[];
  syncPlanningShifts:(source:Shift[])=>void;
  upsertPlanningShift:(shift:Shift)=>void;
};

export const createShiftCatalogSlice:StateCreator<StoreState,[],[],ShiftCatalogSlice>=(set)=>({
  planningShiftSource:null,
  planningShifts:[],
  syncPlanningShifts:(source)=>set({planningShiftSource:source,planningShifts:source}),
  upsertPlanningShift:(shift)=>set(state=>({planningShifts:[...state.planningShifts.filter(item=>item.id!==shift.id),shift]})),
});
