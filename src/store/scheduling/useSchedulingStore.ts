import {create} from "zustand";
import {groupScheduling as api,type Mode,type ResolvedDay,type CatalogRow} from "@/services/groupScheduling.service";
type Entry={days:ResolvedDay[];loading:boolean;error:string;request:number};
type State={calendarSlice:Record<string,Entry>;adjustmentSlice:Record<string,Entry>;load:(mode:Mode,employee:string,month:string)=>Promise<void>;mutate:(mode:Mode,employee:string,month:string,payload:CatalogRow,code?:string,cancelReason?:string)=>Promise<void>};
export const monthKey=(mode:Mode,employee:string,month:string)=>[mode,employee,month].join(":");
let sequence=0;
export const useSchedulingStore=create<State>((set,get)=>{
 async function fetchSlice(slice:"calendarSlice"|"adjustmentSlice",mode:Mode,employee:string,month:string){
  const key=monthKey(mode,employee,month),request=++sequence;
  set(s=>({[slice]:{...s[slice],[key]:{days:s[slice][key]?.days??[],loading:true,error:"",request}}}));
  try{
   const days=await (slice==="calendarSlice"?api.monthlyBase(mode,employee,month):api.monthlyAdjustments(mode,employee,month));
   if(get()[slice][key]?.request===request)set(s=>({[slice]:{...s[slice],[key]:{days,loading:false,error:"",request}}}));
  }catch(e){if(get()[slice][key]?.request===request)set(s=>({[slice]:{...s[slice],[key]:{...s[slice][key],loading:false,error:e instanceof Error?e.message:String(e)}}}));}
 }
 return {
 calendarSlice:{},adjustmentSlice:{},
 async load(mode,employee,month){await Promise.all([fetchSlice("calendarSlice",mode,employee,month),fetchSlice("adjustmentSlice",mode,employee,month)]);},
 async mutate(mode,employee,month,payload,code,cancelReason){
  if(cancelReason!==undefined&&code)await api.cancel(mode,code,cancelReason);
  else if(code)await api.update(mode,"emp-shift-adjustments",code,payload);
  else await api.create(mode,"emp-shift-adjustments",payload);
  set(s=>({adjustmentSlice:Object.fromEntries(Object.entries(s.adjustmentSlice).filter(([k])=>k.split(":")[1]!==employee))}));
  await fetchSlice("adjustmentSlice",mode,employee,month);
 }
 };
});
