import api, { type QueryParams } from "@/lib/api";

export type Mode = "hr" | "team";
export type Resource = "employee-groups" | "group-shifts" | "calendar-items" | "employee-group-assignments" | "emp-shift-adjustments";
export type CatalogRow = Record<string, string | number | boolean | null>;
export type Interval = {start_at:string;end_at:string};
export type AdjustmentDetail = CatalogRow & {adjustment_code:string; adjustment_type:string; from_date:string|null;to_date:string|null;reason:string};
export type ResolvedSchedule = {
  employee_code:string; work_date:string; assignment_code:string; employee_group_code:string;
  calendar_item_code:string; group_shift_code:string|null; shift_name:string|null; day_type:string;
  base_day_type:string; duration_type:24|48; work_periods:Interval[]; overtime_periods:Interval[];
  ot_type:"NONE"|"FIXED"|"FLEXIBLE"; ot_duration:number|null; flexible_ot_start_at:string|null;
  adjustment_codes:string[]; source:string;
  independent_leave?:boolean; leave_create_allowed?:boolean; leave_hr_create_allowed?:boolean;
  personal_adjustments_record_only?:boolean; adjustment_create_allowed?:boolean; adjustment_hr_create_allowed?:boolean;
  attendance_work_periods?:Interval[]; applied_adjustment_codes?:string[]; attendance_adjustment_codes?:string[];
  base_work_periods:Interval[]; base_overtime_periods:Interval[]; non_working_periods:Interval[];
  employee_group_name:string; adjustments:AdjustmentDetail[]; half_options:Partial<Record<'HALF_FIRST'|'HALF_SECOND',Interval>>;
};
export type ResolvedDay = {work_date:string;schedule:ResolvedSchedule|null;error:string|null};
export function monthRange(month:string){
  const [year,m]=month.split("-").map(Number);
  return {start:month+"-01",end:month+"-"+String(new Date(year,m,0).getDate()).padStart(2,"0")};
}
const path = (mode:Mode, resource:Resource) => `/schedule-planning/${mode}/catalog/${resource}`;
export const groupScheduling = {
  async list(mode:Mode,resource:Resource,params:QueryParams={}):Promise<CatalogRow[]> {
    const result:CatalogRow[]=[];
    const limit=200;
    for(let offset=0;;offset+=limit){
      const batch=await api.get<CatalogRow[]>(path(mode,resource),{...params,offset,limit});
      result.push(...batch);
      if(batch.length<limit)return result;
    }
  },
  create(mode:Mode,resource:Resource,payload:CatalogRow){return api.post<CatalogRow>(path(mode,resource),payload);},
  createCalendarBulk(items:CatalogRow[]){
    return api.post<CatalogRow[]>(path("hr","calendar-items")+"/bulk",{items});
  },
  updateCalendar(code:string,payload:CatalogRow,expected:CatalogRow){
    return api.put<CatalogRow>(path("hr","calendar-items")+"/"+encodeURIComponent(code),{...payload,expected});
  },
  update(mode:Mode,resource:"employee-groups"|"emp-shift-adjustments",code:string,payload:CatalogRow){
    return api.put<CatalogRow>(`${path(mode,resource)}/${encodeURIComponent(code)}`,payload);
  },
  cancel(mode:Mode,code:string){return api.post(`${path(mode,"emp-shift-adjustments")}/${encodeURIComponent(code)}/cancel`,{});},
  monthlyBase(mode:Mode,employee_code:string,month:string){
    return api.get<ResolvedDay[]>(`/schedule-planning/${mode}/monthly-base`,{employee_code,...monthRange(month)});
  },
  monthlyAdjustments(mode:Mode,employee_code:string,month:string){
    return api.get<ResolvedDay[]>(`/schedule-planning/${mode}/monthly-adjustments`,{employee_code,...monthRange(month)});
  },
  resolveMonth(mode:Mode,employee_code:string,month:string){
    return api.get<ResolvedDay[]>(`/schedule-planning/${mode}/resolved-schedules`,{employee_code,...monthRange(month)});
  },
  resolve(mode:Mode,employee_code:string,work_date:string){
    return api.get<ResolvedSchedule|null>(`/schedule-planning/${mode}/resolved-schedule`,{employee_code,work_date});
  },
};

