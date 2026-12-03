import type { StateCreator } from 'zustand';
import api from '@/lib/api';
import type { Design } from '@/utils/schedules/planning.types';
import type { StoreState } from '../../store';

export type TemplateListSlice={
  scheduleTemplates:Design[];
  loadScheduleTemplates:(base:string,signal?:AbortSignal)=>Promise<Design[]>;
};

let requestId=0;
export const createTemplateListSlice:StateCreator<StoreState,[],[],TemplateListSlice>=(set)=>({
  scheduleTemplates:[],
  loadScheduleTemplates:async(base,signal)=>{
    const current=++requestId;
    const templates=await api.get<Design[]>(`${base}/designs`,undefined,{signal});
    if(current===requestId&&!signal?.aborted)set({scheduleTemplates:templates});
    return templates;
  },
});
