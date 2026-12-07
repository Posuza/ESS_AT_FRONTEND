import type { ComponentProps } from "react";
import EmpShiftCalendar from "@/components/Management/Schedules/EmployeeShiftCalendarPanel";
import EmpShiftFilters, { type ShiftFilters } from "@/components/Management/Schedules/EmpShiftFilters";
import type { CalendarResult } from "@/components/Management/Schedules/EmployeeShiftWorkspace";
import c from "@/components/Management/Schedules/PlanningWorkspace.module.css";
import s from "@/components/Management/Schedules/EmployeeShiftWorkspace.module.css";

type Props = {
  filters: ShiftFilters;
  onFiltersChange: (filters: ShiftFilters) => void;
  result: CalendarResult | null;
  loading: boolean;
  onCreateChoice?: () => void;
  calendar: ComponentProps<typeof EmpShiftCalendar>;
};

export default function EmployeeShiftListPage({ filters, onFiltersChange, result, loading, onCreateChoice, calendar }: Props) {
  return <div className={`${c.list} ${s.managementPanel}`} data-view="calendar">
    <div className={s.managementToolbar}><EmpShiftFilters value={filters} showDates={false} options={result?.options} onChange={onFiltersChange} loading={loading} onCreate={onCreateChoice}/></div>
    {loading && <p role="status">กำลังโหลด...</p>}
    <EmpShiftCalendar {...calendar}/>
  </div>;
}
