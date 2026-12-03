import api from '@/lib/api';
import type { Locations, Day } from './planning.types';
import type { Member, Roster, Slot } from './rosterPlanning';

// Shapes returned by the HR roster endpoints. Saved rows have database IDs;
// the editor's Roster type also permits unfinished day rows before validation.
export type RosterApiSummary = {
  id:string;code:string;name:string;source_schedule_template_code:string|null;
  start:string;end:string;status:'DRAFT'|'PUBLISHED';version:number;member_count:number;
};
export type RosterApiDetail = Locations & {
  id:string;code:string;name:string;start:string;end:string;published_until?:string|null;
  target_scope:string;target_id:string;version:number;status:'DRAFT'|'PUBLISHED';
  source_schedule_template_code:string|null;source_design_version:number|null;
  members:(Member&{schedule_member_code:string})[];
  items:(Omit<Slot,'day_type'>&{day_type:Exclude<Day['day_type'],null>;schedule_item_code:string})[];
};

export function rosterApiToDraft(value:RosterApiDetail):Roster {
  return {
    id:value.id,version:value.version,code:value.code,name:value.name,start:value.start,end:value.status==='PUBLISHED'?(value.published_until??value.end):value.end,
    target_scope:value.target_scope,target_id:value.target_id,status:value.status,is_active:true,
    source_schedule_template_code:value.source_schedule_template_code,source_design_version:value.source_design_version,
    checkin_location_type:value.checkin_location_type,checkin_location_id:value.checkin_location_id,
    checkout_location_type:value.checkout_location_type,checkout_location_id:value.checkout_location_id,
    members:value.members.map(({employee_code,effective_from,effective_to})=>({employee_code,effective_from,effective_to})),
    items:value.items.map(({work_date,employee_code,shift_sequence,day_type,shift_code,work_mode,planned_start_time,planned_end_time,reason,checkin_location_type,checkin_location_id,checkout_location_type,checkout_location_id})=>({work_date,employee_code,shift_sequence,day_type,shift_code,work_mode,planned_start_time,planned_end_time,reason,checkin_location_type,checkin_location_id,checkout_location_type,checkout_location_id})),
  };
}

type SaveItem=Omit<Slot,'day_type'>&{day_type:Exclude<Day['day_type'],null>};
export type RosterSaveRequest=Omit<Roster,'id'|'version'|'status'|'items'> & {
  expected_version?:number;reason:string;items:SaveItem[];
};
export function rosterDraftToRequest(draft:Roster):RosterSaveRequest {
  const items:SaveItem[]=draft.items.map(item=>{
    if(!item.day_type)throw Error(`ยังไม่ได้กำหนดประเภทวัน ${item.work_date}`);
    return {work_date:item.work_date,employee_code:item.employee_code,shift_sequence:item.shift_sequence,
      day_type:item.day_type,shift_code:item.shift_code,work_mode:item.work_mode,
      planned_start_time:item.planned_start_time,planned_end_time:item.planned_end_time,reason:item.reason,
      checkin_location_type:item.checkin_location_type,checkin_location_id:item.checkin_location_id,
      checkout_location_type:item.checkout_location_type,checkout_location_id:item.checkout_location_id};
  });
  return {code:draft.code,name:draft.name,start:draft.start,end:draft.end,
    target_scope:draft.target_scope,target_id:draft.target_id,is_active:draft.is_active,
    source_schedule_template_code:draft.source_schedule_template_code,source_design_version:draft.source_design_version,
    checkin_location_type:draft.checkin_location_type,checkin_location_id:draft.checkin_location_id,
    checkout_location_type:draft.checkout_location_type,checkout_location_id:draft.checkout_location_id,
    members:draft.members,items,expected_version:draft.version,reason:'Save roster planning draft'};
}

export const rosterApiFor=(teamMode=false)=>{
const endpoint=`/schedule-planning/${teamMode?'team':'hr'}/rosters`;
return {
  list:(signal?:AbortSignal)=>api.get<RosterApiSummary[]>(endpoint,undefined,{signal}),
  get:(id:string,signal?:AbortSignal)=>api.get<RosterApiDetail>(`${endpoint}/${id}`,undefined,{signal}),
  save:(draft:Roster)=>draft.id
    ?api.put<RosterApiDetail>(`${endpoint}/${draft.id}`,rosterDraftToRequest(draft))
    :api.post<RosterApiDetail>(endpoint,rosterDraftToRequest(draft)),
  publish:(id:string,version:number)=>api.post(`${endpoint}/${id}/publish`,{expected_version:version}),
};
};
export const rosterApi=rosterApiFor();
