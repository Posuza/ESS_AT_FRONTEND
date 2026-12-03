import { useEffect, useState, type ReactNode } from "react";
import { Search, X } from "lucide-react";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import styles from "@/components/Management/Workspace.module.css";
import tableStyles from "./EmployeesPanel.module.css";

export type Employee = {
  employee_code: string;
  first_name: string;
  last_name: string;
  field_id: number | null;
  department_id: number | null;
  division_id: number | null;
  position_id: number | null;
  phone_number: string | null;
  email: string | null;
  is_active: boolean;
  can_update?: boolean;
};
export type IdName = { id: number; name: string };
type Props = {
  readOnly?: boolean;
  employees: Employee[];
  startIndex: number;
  pagination: ReactNode;
  total: number;
  fields: IdName[];
  departments: (IdName & { field_id: number })[];
  divisions: (IdName & { department_id: number })[];
  positions: IdName[];
  query: string;
  setQuery: (query: string) => void;
  field: string;
  setField: (id: string) => void;
  department: string;
  setDepartment: (id: string) => void;
  division: string;
  setDivision: (id: string) => void;
  position: string;
  setPosition: (id: string) => void;
  openEmployee: (employee: Employee, mode: "view" | "edit") => Promise<void>;
};

export default function EmployeesPanel({
  readOnly = false,
  employees, startIndex, pagination, total, fields, departments, divisions, positions,
  query, setQuery, field, setField, department, setDepartment, division,
  setDivision, position, setPosition, openEmployee,
}: Props) {
  const [searchDraft, setSearchDraft] = useState(query);
  useEffect(() => { setSearchDraft(query); }, [query]);

  const availableDepartments = field
    ? departments.filter(item => item.field_id === Number(field)) : departments;
  const availableDivisions = divisions.filter(item => {
    if (department) return item.department_id === Number(department);
    return !field || availableDepartments.some(parent => parent.id === item.department_id);
  });

  return <>
    <form className={tableStyles.employeeFilters} role="search" onSubmit={event => { event.preventDefault(); setQuery(searchDraft.trim()); }}>
      <label className={tableStyles.employeeFilterField}><span>สายงาน</span><select value={field} onChange={event => setField(event.target.value)}><option value="">ทุกสายงาน</option>{fields.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className={tableStyles.employeeFilterField}><span>ภาค</span><select value={department} onChange={event => setDepartment(event.target.value)}><option value="">ทุกภาค</option>{availableDepartments.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className={tableStyles.employeeFilterField}><span>เขต / ฝ่าย</span><select value={division} onChange={event => setDivision(event.target.value)}><option value="">ทุกเขต / ฝ่าย</option>{availableDivisions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <label className={tableStyles.employeeFilterField}><span>ตำแหน่ง</span><select value={position} onChange={event => setPosition(event.target.value)}><option value="">ทุกตำแหน่ง</option>{positions.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div className={tableStyles.employeeSearchGroup}>
        <div className={tableStyles.employeeSearchField}>
          <label htmlFor="employee-management-search">ค้นหาพนักงาน</label>
          <div className={tableStyles.employeeSearchInputWrap}>
            <input id="employee-management-search" type="search" value={searchDraft} onChange={event => setSearchDraft(event.target.value)} placeholder="ค้นหารหัสหรือชื่อพนักงาน" />
            {searchDraft && <button className={tableStyles.employeeClearSearch} type="button" aria-label="ล้างการค้นหา" title="ล้างการค้นหา" onClick={() => { setSearchDraft(""); setQuery(""); }}><X size={15} strokeWidth={2.5} aria-hidden="true" /></button>}
          </div>
        </div>
        <button className={tableStyles.employeeSubmitSearch} type="submit"><Search size={18} aria-hidden="true" /><span>ค้นหา</span></button>
      </div>
    </form>
    <div className={tableStyles.employeeTableCount}>
      แสดง {total} คน
    </div>
    <div className={styles.tableScroll}><table className={tableStyles.employeeTable}>
      <thead><tr><th className={tableStyles.serialColumn} scope="col">ลำดับ</th><th scope="col">พนักงาน</th><th className={tableStyles.orgColumn} scope="col">สายงาน</th><th className={tableStyles.orgColumn} scope="col">ภาค</th><th className={tableStyles.orgColumn} scope="col">เขต / ฝ่าย</th><th className={tableStyles.orgColumn} scope="col">ตำแหน่ง</th><th className={tableStyles.mobileOrgColumn} scope="col">ตำแหน่ง / สังกัด</th><th className={tableStyles.statusColumn} scope="col">สถานะ</th><th className={tableStyles.actionsColumn} scope="col">จัดการ</th></tr></thead>
      <tbody>{employees.map((employee, index) => <tr key={employee.employee_code}>
        <td>{startIndex + index + 1}</td>
        <td><span className={tableStyles.identity}><strong>{employee.employee_code}</strong><span>{employee.first_name} {employee.last_name}</span></span></td>
        <td className={tableStyles.orgColumn}>{fields.find(item => item.id === employee.field_id)?.name || "—"}</td>
        <td className={tableStyles.orgColumn}>{departments.find(item => item.id === employee.department_id)?.name || "—"}</td>
        <td className={tableStyles.orgColumn}>{divisions.find(item => item.id === employee.division_id)?.name || "—"}</td>
        <td className={tableStyles.orgColumn}>{positions.find(item => item.id === employee.position_id)?.name || "—"}</td>
        <td className={tableStyles.mobileOrgColumn}>
          <span className={tableStyles.mobileOrganization}>
            <strong>{positions.find(item => item.id === employee.position_id)?.name || "ไม่ระบุตำแหน่ง"}</strong>
            <span>{[
              fields.find(item => item.id === employee.field_id)?.name,
              departments.find(item => item.id === employee.department_id)?.name,
              divisions.find(item => item.id === employee.division_id)?.name,
            ].filter(Boolean).join(" / ") || "ไม่ระบุสังกัด"}</span>
          </span>
        </td>
        <td><span className={employee.is_active ? tableStyles.activeStatus : tableStyles.inactiveStatus}>{employee.is_active ? "ใช้งาน" : "ไม่ใช้งาน"}</span></td>
        <td><RowActionsMenu label={`จัดการพนักงาน ${employee.employee_code}`}>
          <button type="button" onClick={() => void openEmployee(employee, "view")}>ดู</button>
          {!readOnly && employee.can_update && <button type="button" onClick={() => void openEmployee(employee, "edit")}>แก้ไข</button>}
        </RowActionsMenu></td>
      </tr>)}</tbody>
    </table></div>
    {pagination}
    {!employees.length && <p className={styles.empty}>ไม่พบพนักงานตามเงื่อนไข</p>}
    {!readOnly && <p className={styles.hint}>การแก้ไขข้อมูลยังต้องได้รับสิทธิ์ตามนโยบาย employee.update</p>}
  </>;
}
