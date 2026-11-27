import { useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import type { ReactNode } from "react";
import type { ManagementEmployee } from "@/types/users/managementAccess";
import styles from "./AttendanceManagementFilters.module.css";

type Props = {
  scope: "self" | "authorized";
  employees: ManagementEmployee[];
  selectedEmployee: string;
  searchDraft: string;
  onSearchDraftChange: (value: string) => void;
  onSelectEmployee: (code: string) => void;
  onShowAll: () => void;
  dateFields: ReactNode;
  fieldFilter: string;
  departmentFilter: string;
  divisionFilter: string;
  routeFilter: string;
  shiftFilter: string;
  locationFilter: string;
  statusFilter: string;
  grouping: "none" | "department" | "division";
  fields: string[];
  departments: string[];
  divisions: string[];
  routes: string[];
  shifts: string[];
  locations: string[];
  statuses: Array<[string, string]>;
  onFieldChange: (value: string) => void;
  onDepartmentChange: (value: string) => void;
  onDivisionChange: (value: string) => void;
  onRouteChange: (value: string) => void;
  onShiftChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onGroupingChange: (value: "none" | "department" | "division") => void;
  onStatusChange: (value: string) => void;
};

export default function AttendanceManagementFilters(props: Props) {
  const [searchFocused, setSearchFocused] = useState(false);
  const individual = props.scope === "self" || Boolean(props.selectedEmployee);
  const query = props.searchDraft.trim().toLocaleLowerCase();
  const matches = useMemo(() => {
    if (!query || individual) return [];
    return props.employees.filter((employee) => [
      employee.employee_code, employee.first_name, employee.last_name,
      `${employee.first_name} ${employee.last_name}`,
    ].some((field) => String(field ?? "").toLocaleLowerCase().includes(query))).slice(0, 8);
  }, [props.employees, query, individual]);

  return <section className={styles.panel} aria-label="ตัวกรองรายงานการลงเวลา">
    <div className={styles.advancedFields}>
      {props.scope === "authorized" && <label className={styles.field}><span>สายงาน</span><select value={props.fieldFilter} onChange={(event) => props.onFieldChange(event.target.value)}>{props.fields.length !== 1 && <option value="">ทุกสายงาน</option>}{props.fields.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>}
      {props.scope === "authorized" && <label className={styles.field}><span>ภาค</span><select value={props.departmentFilter} onChange={(event) => props.onDepartmentChange(event.target.value)}>{props.departments.length !== 1 && <option value="">ทุกภาค</option>}{props.departments.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>}
      {props.scope === "authorized" && <label className={styles.field}><span>เขต</span><select value={props.divisionFilter} onChange={(event) => props.onDivisionChange(event.target.value)}>{props.divisions.length !== 1 && <option value="">ทุกเขต</option>}{props.divisions.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>}
      {props.scope === "authorized" && <label className={styles.field}><span>เส้นทาง</span><select value={props.routeFilter} onChange={(event) => props.onRouteChange(event.target.value)}><option value="">ทุกเส้นทาง</option>{props.routes.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>}
      <label className={styles.field}><span>ผลัด / กะ</span><select value={props.shiftFilter} onChange={(event) => props.onShiftChange(event.target.value)}><option value="">ทุกผลัด</option>{props.shifts.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
      {props.scope === "authorized" && <label className={styles.field}><span>สถานที่ลงเวลา</span><select value={props.locationFilter} onChange={(event) => props.onLocationChange(event.target.value)}><option value="">ทุกสถานที่</option>{props.locations.map((value) => <option key={value} value={value}>{value}</option>)}</select></label>}
      <label className={styles.field}><span>สถานะ</span><select value={props.statusFilter} onChange={(event) => props.onStatusChange(event.target.value)}><option value="">ทุกสถานะ</option>{props.statuses.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
      {props.scope === "authorized" && !individual && <label className={styles.field}><span>จัดกลุ่มตาราง</span><select value={props.grouping} onChange={(event) => props.onGroupingChange(event.target.value as "none" | "department" | "division")}><option value="none">ไม่จัดกลุ่ม</option><option value="department">ตามภาค</option><option value="division">ตามเขต</option></select></label>}
    </div>
    <div className={styles.primaryRow}>
      <div className={styles.dateFields}>{props.dateFields}</div>
      {props.scope === "authorized" && <div className={styles.searchWrap}>
        <label htmlFor="attendance-employee-search">ค้นหาพนักงาน</label>
        <div className={styles.searchBox}>
          <input id="attendance-employee-search" type="search" autoComplete="off"
            value={props.searchDraft}
            onFocus={() => setSearchFocused(true)}
            onBlur={() => window.setTimeout(() => setSearchFocused(false), 150)}
            onChange={(event) => props.onSearchDraftChange(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Escape") { setSearchFocused(false); event.currentTarget.blur(); }
              if (event.key === "Enter") { event.preventDefault(); props.onSelectEmployee(props.searchDraft); setSearchFocused(false); }
            }}
            placeholder="ค้นหารหัสหรือชื่อพนักงาน" />
          {props.searchDraft && <button type="button" className={styles.clearSearch} aria-label="ล้างการค้นหา" title="ล้างการค้นหา" onMouseDown={(event) => event.preventDefault()} onClick={() => { props.onSearchDraftChange(""); if (individual) props.onShowAll(); setSearchFocused(false); }}><X size={15} strokeWidth={2.5} aria-hidden="true" /></button>}
          <button type="button" className={styles.searchSubmit} aria-label="ค้นหา" onMouseDown={(event) => event.preventDefault()} onClick={() => { props.onSelectEmployee(props.searchDraft); setSearchFocused(false); }}><Search size={20} aria-hidden="true" /></button>
        </div>
        {searchFocused && matches.length > 0 && <div className={styles.suggestions} role="listbox" aria-label="เลือกพนักงาน">
          {matches.map((employee) => <button key={employee.employee_code} type="button" role="option" aria-selected={false}
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => { props.onSelectEmployee(employee.employee_code); setSearchFocused(false); }}>
            <strong>{employee.employee_code}</strong><span>{employee.first_name} {employee.last_name}</span>
          </button>)}
        </div>}
      </div>}
    </div>
  </section>;
}
