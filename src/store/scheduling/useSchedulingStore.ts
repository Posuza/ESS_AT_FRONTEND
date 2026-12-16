import {create} from "zustand";
import {groupScheduling as api,type Mode,type ResolvedDay,type CatalogRow} from "@/services/groupScheduling.service";
type Entry={days:ResolvedDay[];loading:boolean;error:string;request:number};
type State={months:Record<string,Entry>;load:(mode:Mode,employee:string,month:string)=>Promise<void>;mutate:(mode:Mode,employee:string,month:string,payload:CatalogRow,code?:string,cancelReason?:string)=>Promise<void>};
export const monthKey=(mode:Mode,employee:string,month:string)=>[mode,employee,month].join(":");
let sequence=0;
export const useSchedulingStore=create<State>((set,get)=>({
 months:{},
 async load(mode,employee,month){
  const key=monthKey(mode,employee,month),request=++sequence;
  set(s=>({months:{...s.months,[key]:{days:s.months[key]?.days??[],loading:true,error:"",request}}}));
  try{const days=await api.resolveMonth(mode,employee,month);
   if(get().months[key]?.request===request)set(s=>({months:{...s.months,[key]:{days,loading:false,error:"",request}}}));
  }catch(e){if(get().months[key]?.request===request)set(s=>({months:{...s.months,[key]:{...s.months[key],loading:false,error:e instanceof Error?e.message:String(e)}}}));}
 },
 async mutate(mode,employee,month,payload,code,cancelReason){
  if(cancelReason!==undefined&&code)await api.cancel(mode,code,cancelReason);
  else if(code)await api.update(mode,"emp-shift-adjustments",code,payload);
  else await api.create(mode,"emp-shift-adjustments",payload);
  // Invalidate every cached month for this employee, including cross-month swaps and both scopes.
  set(s=>({months:Object.fromEntries(Object.entries(s.months).filter(([k])=>k.split(":")[1]!==employee))}));
  await get().load(mode,employee,month);
 }
}));
