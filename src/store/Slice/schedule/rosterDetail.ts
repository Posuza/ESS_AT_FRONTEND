import type { StateCreator } from 'zustand';
import { rosterApiFor, type RosterApiDetail } from '@/utils/schedules/rosterApi';
import type { StoreState } from '../../store';

export type RosterDetailSlice={
  rosterDetail:RosterApiDetail|null;rosterDetailLoading:boolean;rosterDetailError:string;
  loadRosterDetail:(id:string,signal?:AbortSignal,teamMode?:boolean)=>Promise<RosterApiDetail|null>;
  commitRosterDetail:(detail:RosterApiDetail)=>void;
  clearRosterDetail:()=>void;
};

let requestId=0;
export const createRosterDetailSlice:StateCreator<StoreState,[],[],RosterDetailSlice>=(set)=>({
  rosterDetail:null,rosterDetailLoading:false,rosterDetailError:'',
  loadRosterDetail:async(id,signal,teamMode)=>{
    const current=++requestId;
    set({rosterDetail:null,rosterDetailLoading:true,rosterDetailError:''});
    try{const detail=await rosterApiFor(teamMode).get(id,signal);if(current===requestId&&!signal?.aborted){set({rosterDetail:detail,rosterDetailLoading:false});return detail;}}
    catch(error){if(current===requestId&&!signal?.aborted)set({rosterDetailError:error instanceof Error?error.message:String(error),rosterDetailLoading:false});}
    return null;
  },
  commitRosterDetail:(detail)=>set({rosterDetail:detail,rosterDetailLoading:false,rosterDetailError:''}),
  clearRosterDetail:()=>{requestId++;set({rosterDetail:null,rosterDetailLoading:false,rosterDetailError:''});},
});
