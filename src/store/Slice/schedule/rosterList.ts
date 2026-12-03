import type { StateCreator } from 'zustand';
import { rosterApiFor, type RosterApiSummary } from '@/utils/schedules/rosterApi';
import type { StoreState } from '../../store';

export type RosterListSlice={
  rosterList:RosterApiSummary[];rosterListLoading:boolean;rosterListError:string;
  loadRosterList:(signal?:AbortSignal,teamMode?:boolean)=>Promise<void>;
};

let requestId=0;
export const createRosterListSlice:StateCreator<StoreState,[],[],RosterListSlice>=(set)=>({
  rosterList:[],rosterListLoading:false,rosterListError:'',
  loadRosterList:async(signal,teamMode)=>{
    const current=++requestId;
    set({rosterListLoading:true,rosterListError:''});
    try{const list=await rosterApiFor(teamMode).list(signal);if(current===requestId&&!signal?.aborted)set({rosterList:list,rosterListLoading:false});}
    catch(error){if(current===requestId&&!signal?.aborted)set({rosterListError:error instanceof Error?error.message:String(error),rosterListLoading:false});}
  },
});
