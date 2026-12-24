import { currentManagementArea, type ManagementArea } from "@/services/managementAccess.service";
import { FaCalendarAlt } from "react-icons/fa";
import { IoPersonCircleSharp } from "react-icons/io5";
import { Fragment, useEffect, useState } from "react";
import { Building2, ChevronRight, ChevronUp } from "lucide-react";
import Header from "@/layout/Header";
import DatePicker from "@/components/DatePicker/DatePicker";
import AttendanceManagementLoading from "@/components/LoadingLayout/AttendanceManagementLoading";
import AttendanceManagementFiltersLoading from "@/components/LoadingLayout/AttendanceManagementFiltersLoading";
import AttendanceManagementFilters from "@/components/Management/AttendanceManagementFilters";
import TablePagination from "@/components/TablePagination";
import { attendanceService } from "@/services/attendance.service";
import { withMinimumLoadingTime } from "@/lib/minimumLoadingTime";
import type { AttendanceSummaryResponse } from "@/types/users/attendance";
import AttendanceSelfRecord from "@/pages/User/Attendance/AttendanceSelfRecord";
import SingleAttendanceRecord from "./SingleAttendanceRecord";
import styles from "./AttendanceRecordManagement.module.css";

type Props = { empCode: string; displayName: string; attendanceArea?: "personal" | ManagementArea; onBack: () => void; embedded?: boolean };
const statusLabels: Record<string, string> = {
  RECORDED: "บันทึกแล้ว", OPEN: "ยังไม่บันทึกเวลาออก", MISSING_CHECKIN: "ไม่มีเวลาเข้า",
  MISSING_PUNCH: "ไม่มีบันทึกเวลา", UPCOMING: "รอลงเวลา", OFF: "วันหยุดตามตาราง", HOLIDAY: "วันหยุดบริษัท",
  LATE: "เข้าสาย", EARLY: "ออกก่อนเวลา", MISSING_CHECKOUT: "ไม่มีเวลาออก", ON_TIME: "ปกติ", WFH: "ทำงานที่บ้าน",
};
function formatLocalDate(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth()+1).padStart(2,"0")}-${String(date.getDate()).padStart(2,"0")}`;
}
function displayReportDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const months = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
  return `${day}-${months[month-1]}-${String((year+543)%100).padStart(2,"0")}`;
}
export default function AttendanceRecordManagement({ attendanceArea = currentManagementArea(), ...props }: Props) {
  return attendanceArea === "personal" ? <AttendanceSelfRecord {...props} attendanceArea="personal" /> : <AttendanceOverview {...props} attendanceArea={attendanceArea} />;
}
function AttendanceOverview({ empCode, displayName, attendanceArea, onBack, embedded = false }: Omit<Props,"attendanceArea"> & {attendanceArea: ManagementArea}) {
  const [data,setData] = useState<AttendanceSummaryResponse|null>(null);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [searchDraft,setSearchDraft] = useState("");
  const [search,setSearch] = useState("");
  const [fieldFilter,setFieldFilter] = useState<string | undefined>(undefined);
  const [departmentFilter,setDepartmentFilter] = useState<string | undefined>(undefined);
  const [divisionFilter,setDivisionFilter] = useState("");
  const [routeFilter,setRouteFilter] = useState("");
  const [shiftFilter,setShiftFilter] = useState("");
  const [locationFilter,setLocationFilter] = useState("");
  const [statusFilter,setStatusFilter] = useState("");
  const [grouping,setGrouping] = useState<"none"|"department"|"division">("none");
  const [page,setPage] = useState(1);
  const [rowsPerPage,setRowsPerPage] = useState(20);
  const [expandedEmployeeCode,setExpandedEmployeeCode] = useState<string|null>(null);
  const [historyEmployee,setHistoryEmployee] = useState<{code:string;name:string}|null>(null);
  const [dateRange,setDateRange] = useState(() => {
    const today = new Date();
    return {from:formatLocalDate(new Date(today.getFullYear(),today.getMonth(),1)),to:formatLocalDate(today)};
  });
  useEffect(() => {
    const timer = window.setTimeout(() => {setSearch(searchDraft.trim());setPage(1);},250);
    return () => window.clearTimeout(timer);
  },[searchDraft]);
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    setExpandedEmployeeCode(null);
    void withMinimumLoadingTime(attendanceService.getSummary(dateRange.from,dateRange.to,{
      page,page_size:rowsPerPage,search,field_name:fieldFilter,department_name:departmentFilter,prefer_own_department: true,
      division_name:divisionFilter,route_name:routeFilter,shift:shiftFilter,location:locationFilter,status:statusFilter,grouping,
    },attendanceArea))
      .then(result => {if(active)setData(result);})
      .catch((reason:unknown) => {if(active)setError(reason instanceof Error?reason.message:"โหลดรายงานไม่สำเร็จ");})
      .finally(() => {if(active)setLoading(false);});
    return () => {active=false;};
  },[attendanceArea,dateRange.from,dateRange.to,page,rowsPerPage,search,fieldFilter,departmentFilter,divisionFilter,routeFilter,shiftFilter,locationFilter,statusFilter,grouping]);
  const selectDate = (field:"from"|"to",value:string) => {
    setDateRange(current => field === "from" ? {from:value,to:current.to<value?value:current.to} : {from:current.from>value?value:current.from,to:value});
    setPage(1);
  };
  const searchEmployees = (value:string) => {setSearchDraft(value);};
  const showAllEmployees = () => {setSearchDraft("");setSearch("");setPage(1);};
  const selectedEmployee = "";
  const employees = data?.items.map(item=>item.employee) ?? [];
  const visibleSummaries = data?.items ?? [];
  const currentPage = data?.page ?? page;
  const fields=data?.filter_options.field_name ?? [];
  const departments=data?.filter_options.department_name ?? [];
  const divisions=data?.filter_options.division_name ?? [];
  const routes=data?.filter_options.route_name ?? [];
  const shiftNames=data?.filter_options.shift ?? [];
  const locationNames=data?.filter_options.location ?? [];
  const effectiveFieldFilter=fieldFilter ?? data?.effective_filters.field_name ?? "";
  const effectiveDepartmentFilter=departmentFilter ?? data?.effective_filters.department_name ?? "";
  const effectiveDivisionFilter=divisionFilter || data?.effective_filters.division_name || "";
  const effectiveRouteFilter=routeFilter || data?.effective_filters.route_name || "";
  const filters = (
    <AttendanceManagementFilters
      scope="authorized"
      employees={employees}
      selectedEmployee={selectedEmployee}
      searchDraft={searchDraft}
      onSearchDraftChange={searchEmployees}
      onSelectEmployee={(value) => {setSearchDraft(value);setSearch(value.trim());setPage(1);}}
      onShowAll={showAllEmployees}
      dateFields={<><DatePicker label="จากวันที่" value={dateRange.from} onChange={(value) => selectDate("from", value)} /><DatePicker label="ถึงวันที่" value={dateRange.to} align="end" onChange={(value) => selectDate("to", value)} /></>}
      fieldFilter={effectiveFieldFilter}
      departmentFilter={effectiveDepartmentFilter}
      divisionFilter={effectiveDivisionFilter}
      routeFilter={effectiveRouteFilter}
      shiftFilter={shiftFilter}
      locationFilter={locationFilter}
      grouping={grouping}
      statusFilter={statusFilter}
      fields={fields}
      departments={departments}
      divisions={divisions}
      routes={routes}
      shifts={shiftNames}
      locations={locationNames}
      statuses={Object.entries(statusLabels)}
      onFieldChange={(value) => { setFieldFilter(value); setDepartmentFilter(""); setDivisionFilter(""); setRouteFilter(""); setPage(1); }}
      onDepartmentChange={(value) => { setFieldFilter(effectiveFieldFilter); setDepartmentFilter(value); setDivisionFilter(""); setRouteFilter(""); setPage(1); }}
      onDivisionChange={(value) => { setFieldFilter(effectiveFieldFilter); setDepartmentFilter(effectiveDepartmentFilter); setDivisionFilter(value); setRouteFilter(""); setPage(1); }}
      onRouteChange={(value) => { setFieldFilter(effectiveFieldFilter); setDepartmentFilter(effectiveDepartmentFilter); setRouteFilter(value); setPage(1); }}
      onShiftChange={(value) => { setShiftFilter(value); setPage(1); }}
      onLocationChange={(value) => { setLocationFilter(value); setPage(1); }}
      onGroupingChange={(value) => { setGrouping(value); setPage(1); }}
      onStatusChange={(value) => { setStatusFilter(value); setPage(1); }}
    />
  );
  if (historyEmployee) return <SingleAttendanceRecord empCode={empCode} displayName={displayName} employeeCode={historyEmployee.code} employeeName={historyEmployee.name} initialDateRange={dateRange} attendanceArea={attendanceArea} embedded={embedded} onBack={()=>setHistoryEmployee(null)} />;
  return <main className={embedded ? undefined : styles.page} style={embedded ? {minHeight:"auto",padding:0,background:"transparent"}:undefined}>
    {!embedded && <Header empCode={empCode} displayName={displayName} centerUserCard />}
    <section className={styles.content} style={embedded ? {width:"100%",maxWidth:"none"}:undefined}>
      {!embedded && <><h1>รายงานการลงเวลา</h1><p className={styles.notice}>รายงานพนักงานที่ได้รับอนุญาต · เลือกดูประวัติรายบุคคล</p></>}
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {!data && loading ? <AttendanceManagementFiltersLoading scope="authorized" individual={false} /> : filters}
      {loading && <AttendanceManagementLoading individual={false} />}
      {data && !loading && !error && <>
<div className={`${styles.overviewTableWrap} ${styles.employeeOverviewWrap}`}>
          <table className={styles.overviewTable}>
            <thead><tr><th>ลำดับ</th><th>พนักงาน</th><th>ตำแหน่ง</th><th title="จำนวนกะงานทั้งหมด / จำนวนบันทึกลงเวลา">กะงาน / บันทึก</th><th>บันทึกล่าสุด</th><th>รายละเอียด</th></tr></thead>
            <tbody>{visibleSummaries.map(({ employee, count, shift_count, latest }, index) => {
              const groupName = grouping === "department" ? employee.department_name || "ไม่ระบุภาค" : grouping === "division" ? employee.division_name || "ไม่ระบุเขต" : "";
              const previous = visibleSummaries[index - 1]?.employee;
              const previousGroup = grouping === "department" ? previous?.department_name || "ไม่ระบุภาค" : grouping === "division" ? previous?.division_name || "ไม่ระบุเขต" : "";
              return <Fragment key={employee.employee_code}>
                {grouping !== "none" && (index === 0 || groupName !== previousGroup) && <tr className={styles.summaryGroup}><td colSpan={6}>{grouping === "department" ? "ภาค" : "เขต"}: {groupName}</td></tr>}
                <tr>
                  <td>{(currentPage - 1) * rowsPerPage + index + 1}</td>
                  <td><span style={{ display: "inline-flex", flexDirection: "column", alignItems: "flex-start", textDecoration: "none", cursor: "default" }}><strong>{employee.employee_code} · {[employee.first_name, employee.last_name].filter(Boolean).join(" ")}</strong><small>{[employee.field_name, employee.department_name, employee.division_name, employee.route_name].filter(Boolean).join(" / ") || "—"}</small></span></td>
                  <td>{employee.position_name || "—"}</td>
                  <td><strong title="กะงานทั้งหมด / บันทึกลงเวลา">{shift_count ?? "—"}/{count}</strong></td><td>{latest ? displayReportDate(latest) : "—"}</td>
                  <td><button
  type="button"
  className={styles.historyIconButton}
  onClick={() => setHistoryEmployee({ code: employee.employee_code, name: [employee.first_name, employee.last_name].filter(Boolean).join(" ") })}
  aria-label={`ดูประวัติ ${employee.employee_code}`}
  title="ดูประวัติ"
>
  <span className={styles.historyCalendarIcon}>
    <FaCalendarAlt size={22} aria-hidden="true" />
    <IoPersonCircleSharp
      className={styles.historyPersonBadge}
      aria-hidden="true"
    />
  </span>
</button></td>
                </tr>
              </Fragment>;
            })}{visibleSummaries.length === 0 && <tr><td colSpan={6} className={styles.empty}>ไม่พบพนักงานตามเงื่อนไข</td></tr>}</tbody>
          </table>
        </div>
        <section className={styles.employeeCards} aria-label="รายชื่อพนักงาน">
          {visibleSummaries.map(({ employee, count, shift_count, days, latest }, index) => {
            const code = employee.employee_code;
            const expanded = expandedEmployeeCode === code;
            const name = [employee.first_name, employee.last_name].filter(Boolean).join(" ");
            const groupName = grouping === "department" ? employee.department_name || "ไม่ระบุภาค" : employee.division_name || "ไม่ระบุเขต";
            const previous = visibleSummaries[index - 1]?.employee;
            const previousGroup = grouping === "department" ? previous?.department_name || "ไม่ระบุภาค" : previous?.division_name || "ไม่ระบุเขต";
            return <Fragment key={code}>
              {grouping !== "none" && (index === 0 || groupName !== previousGroup) && <h2 className={styles.employeeCardGroup}><span className={styles.employeeCardGroupLabel}><Building2 size={13} aria-hidden="true" />{grouping === "department" ? "ภาค" : "เขต"}: {groupName}</span></h2>}
              <article className={styles.employeeCard}>
                <button type="button" className={styles.employeeCardHeading} aria-expanded={expanded} aria-controls={expanded ? `employee-summary-${code}` : undefined} onClick={() => setExpandedEmployeeCode(expanded ? null : code)}>
                  <span className={styles.employeeCardIcon} aria-hidden="true"><span className={styles.historyCalendarIcon}><FaCalendarAlt size={23} /><IoPersonCircleSharp className={styles.historyPersonBadge} /></span></span>
                  <span className={styles.employeeCardIdentity}><strong>{code}{name ? ` · ${name}` : ""}</strong><span>{employee.position_name || "ไม่ระบุตำแหน่ง"}</span></span>
                  <span className={styles.employeeCardStats}><strong title="กะงานทั้งหมด / บันทึกลงเวลา">{shift_count ?? "—"}/{count} <span>กะงาน / บันทึก</span></strong><span>ล่าสุด {latest ? displayReportDate(latest) : "--.-.--:--"}</span></span>
                  {expanded ? <ChevronUp size={17} aria-hidden="true" /> : <ChevronRight size={17} aria-hidden="true" />}
                </button>
                {expanded && <div id={`employee-summary-${code}`} className={styles.employeeCardDetails}>
                  <dl>
                    <div><dt>สายงาน</dt><dd>{employee.field_name || "—"}</dd></div>
                    <div><dt>ภาค / เขต</dt><dd>{[employee.department_name, employee.division_name].filter(Boolean).join(" / ") || "—"}</dd></div>
                    <div><dt>เส้นทาง</dt><dd>{employee.route_name || "—"}</dd></div>
                    <div><dt>วันที่มีบันทึก</dt><dd>{days} วัน</dd></div>
                  </dl>
                  <button type="button" className={styles.employeeCardHistory} onClick={() => setHistoryEmployee({ code, name })}>ดูประวัติการลงเวลา <ChevronRight size={16} aria-hidden="true" /></button>
                </div>}
              </article>
            </Fragment>;
          })}
          {visibleSummaries.length === 0 && <p className={styles.empty} role="status">ไม่พบพนักงานตามเงื่อนไข</p>}
        </section>
        <TablePagination total={data.total} page={currentPage} pageSize={rowsPerPage} onPageChange={setPage} onPageSizeChange={size=>{setRowsPerPage(size);setPage(1);}} label="คน" showSinglePageControls />
      </>}
      {!embedded && <button type="button" className={styles.back} onClick={onBack}>กลับหน้าหลัก</button>}
    </section>
  </main>;
}
