import DismissibleNotice from "@/components/Management/DismissibleNotice";
import StatusBadge from "@/components/Management/StatusBadge";
import { useEffect, useState } from "react";
import { Search, Users, X } from "lucide-react";
import Header from "@/layout/Header";
import ActiveToggleButton from "@/components/ActiveToggleButton/ActiveToggleButton";
import TablePagination from "@/components/TablePagination";
import { useStore } from "@/store/store";
import type { AdminCatalogData } from "@/types/admin/adminCatalog";
import "./AdminCatalogPage.css";

type Section = "employees" | "policies" | "assignments" | "authorities" | "actionRegistry" | "actionLogs";
type Column = { key: string; label: string };

const sectionConfig: Record<Section, { title: string; columns: Column[] }> = {
  employees: { title: "จัดการพนักงาน", columns: [
    { key: "employee_code", label: "รหัส" }, { key: "first_name", label: "ชื่อ" },
    { key: "last_name", label: "นามสกุล" }, { key: "role_name", label: "บทบาท" },
    { key: "field_name", label: "สายงาน" }, { key: "department_name", label: "หน่วยงาน" },
    { key: "division_name", label: "ฝ่าย/เขต" }, { key: "route_name", label: "เส้นทาง" },
    { key: "is_active", label: "สถานะ" },
  ] },
  policies: { title: "นโยบาย", columns: [
    { key: "policy_code", label: "รหัส" }, { key: "policy_name", label: "ชื่อ" },
    { key: "policy_category", label: "กลุ่มงาน" }, { key: "allowed_actions", label: "อนุญาตให้ทำ" },
    { key: "approval_route", label: "ลำดับอนุมัติ" }, { key: "simulation_only", label: "ตัวอย่าง" },
    { key: "version", label: "เวอร์ชัน" }, { key: "status", label: "สถานะ" },
  ] },
  assignments: { title: "การมอบหมายนโยบาย", columns: [
    { key: "assignment_id", label: "รหัส" }, { key: "subject_type", label: "ประเภทผู้รับ" },
    { key: "subject_name", label: "ชื่อผู้รับ" }, { key: "subject_id", label: "รหัสผู้รับ" },
    { key: "policy_name", label: "นโยบาย" }, { key: "policy_category", label: "กลุ่มงาน" },
    { key: "auth_name", label: "ขอบเขต" }, { key: "auth_scope", label: "ระดับขอบเขต" },
    { key: "scope_targets", label: "เป้าหมาย" }, { key: "status", label: "สถานะ" },
  ] },
  authorities: { title: "ขอบเขตอำนาจ", columns: [
    { key: "auth_id", label: "รหัส" }, { key: "auth_name", label: "ชื่อ" },
    { key: "auth_scope", label: "ระดับขอบเขต" }, { key: "scope_targets", label: "เป้าหมาย" },
    { key: "description", label: "รายละเอียด" },
    { key: "active", label: "สถานะ" },
  ] },
  actionRegistry: { title: "ทะเบียนการกระทำ", columns: [
    { key: "action_id", label: "รหัส" }, { key: "action_code", label: "โค้ด" },
    { key: "action_name", label: "ชื่อ" }, { key: "resource_type", label: "กลุ่มงาน" },
    { key: "operation", label: "การทำงาน" }, { key: "simulation_only", label: "ตัวอย่าง" },
    { key: "is_active", label: "สถานะ" },
  ] },
  actionLogs: { title: "บันทึกการกระทำ", columns: [
    { key: "occurred_at", label: "เวลา" }, { key: "action_code", label: "การกระทำ" },
    { key: "actor_name", label: "ผู้ดำเนินการ" }, { key: "target_name", label: "พนักงานเป้าหมาย" },
    { key: "policy_name", label: "นโยบาย" }, { key: "policy_assignment_id", label: "การมอบหมาย" },
    { key: "authority_name", label: "ขอบเขต" }, { key: "schedule_name", label: "ตารางงาน" },
    { key: "shift_name", label: "กะงาน" }, { key: "simulation_only", label: "ตัวอย่าง" },
    { key: "decision", label: "ผลการตัดสิน" },
  ] },
};

function displayValue(value: unknown): string {
  if (typeof value === "boolean") return value ? "ใช้งาน" : "ไม่ใช้งาน";
  if (value == null || value === "") return "—";
  return String(value);
}

function eventValue(values: Record<string, unknown>, key: string): string {
  const idKey: Record<string, string> = {
    actor_name: "actor_employee_code", target_name: "target_employee_code",
    policy_name: "policy_id", authority_name: "authority_id",
  };
  const name = values[key];
  const id = values[idKey[key]];
  if (idKey[key] && id != null) return name ? `${String(name)} (${String(id)})` : String(id);
  return displayValue(name);
}

function SummaryRing({ value, progress }: { value: number | string; progress: number }) {
  return <span className="admin-records__summary-ring">
    <svg viewBox="0 0 100 100" aria-hidden="true">
      <circle className="admin-records__summary-track" cx="50" cy="50" r="45" pathLength="100" />
      <circle className="admin-records__summary-progress" cx="50" cy="50" r="45" pathLength="100"
        strokeDasharray={`${Math.max(0, Math.min(progress, 100))} 100`} />
    </svg>
    <strong>{value}</strong>
  </span>;
}

type Props = { section: Section; empCode: string; displayName: string; onBack: () => void };

export default function AdminCatalogPage({ section, empCode, displayName, onBack }: Props) {
  const records = useStore((state) => state[section]);
  const loading = useStore((state) => ({
    employees: state.employeesLoading,
    policies: state.policiesLoading,
    assignments: state.assignmentsLoading,
    authorities: state.authoritiesLoading,
    actionRegistry: state.actionRegistryLoading,
    actionLogs: state.actionLogsLoading,
  })[section]);
  const error = useStore((state) => ({
    employees: state.employeesError,
    policies: state.policiesError,
    assignments: state.assignmentsError,
    authorities: state.authoritiesError,
    actionRegistry: state.actionRegistryError,
    actionLogs: state.actionLogsError,
  })[section]);
  const [searchDraft, setSearchDraft] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [activeOnly, setActiveOnly] = useState(true);

  useEffect(() => {
    const state = useStore.getState();
    const loaders = {
      employees: state.loadEmployees,
      policies: state.loadPolicies,
      assignments: state.loadAssignments,
      authorities: state.loadAuthorities,
      actionRegistry: state.loadActionRegistry,
      actionLogs: state.loadActionLogs,
    };
    const clearers = {
      employees: state.clearEmployees,
      policies: state.clearPolicies,
      assignments: state.clearAssignments,
      authorities: state.clearAuthorities,
      actionRegistry: state.clearActionRegistry,
      actionLogs: state.clearActionLogs,
    };
    void loaders[section]();
    return clearers[section];
  }, [section]);

  const config = sectionConfig[section];
  const displayRecords = section === "employees" && activeOnly
    ? records.filter((record) => (record as AdminCatalogData["employees"][number]).is_active)
    : records;
  const statusKey = section === "employees" || section === "actionRegistry" ? "is_active" : section === "authorities" ? "active" : section === "actionLogs" ? "decision" : "status";
  const getStatus = (record: AdminCatalogData[Section][number]) =>
    displayValue((record as unknown as Record<string, unknown>)[statusKey]);
  const statusOptions = Array.from(new Set(displayRecords.map(getStatus)));
  const rows = displayRecords.filter((record) =>
    (statusFilter === "all" || getStatus(record) === statusFilter) &&
    Object.values(record).some((value) =>
      displayValue(value).toLocaleLowerCase().includes(search.trim().toLocaleLowerCase()),
    ),
  );
  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
  const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  return (
    <main className="admin-records">
      <div className="admin-records__shell">
        <Header empCode={empCode} displayName={displayName} centerUserCard />
        <div className="admin-records__heading">
          <div className="admin-records__heading-row">
            <h1>{config.title}</h1>
            {section === "employees" && <ActiveToggleButton
              checked={activeOnly}
              onChange={(checked) => { setActiveOnly(checked); setPage(1); }}
              onLabel="เปิดใช้งาน"
              offLabel="ทั้งหมด"
              ariaLabel="แสดงเฉพาะพนักงานที่เปิดใช้งาน"
            />}
          </div>
          <p>ข้อมูลจากระบบปัจจุบัน</p>
        </div>
        {error && <DismissibleNotice className="admin-records__error" role="alert" message={error}>{error}</DismissibleNotice>}
        {section === "employees" && <div className="admin-records__summary">
          <div className="admin-records__summary-card"><Users size={28} aria-hidden="true" /><span>พนักงานทั้งหมด</span><SummaryRing value={displayRecords.length} progress={100} /></div>
        </div>}
        <div className="admin-records__toolbar">
          <form className="admin-records__search" onSubmit={(event) => { event.preventDefault(); setSearch(searchDraft.trim()); setPage(1); }}>
              <input type="search" value={searchDraft} onChange={(event) => setSearchDraft(event.target.value)}
                placeholder={section === "employees" ? "ค้นหา: รหัสพนักงาน / ชื่อ / นามสกุล" : "ค้นหารายการ"} aria-label={`ค้นหา${config.title}`} />
              {searchDraft && <button className="admin-records__clear" type="button" onClick={() => { setSearchDraft(""); setSearch(""); setPage(1); }} aria-label="ล้างการค้นหา">
                <X size={18} aria-hidden="true" />
              </button>}
              <button className="admin-records__submit" type="submit" aria-label="ค้นหา"><Search size={20} aria-hidden="true" /><span>ค้นหา</span></button>
          </form>
        </div>
        <div className="admin-records__filter-row">
          <div className="admin-records__filters" role="group" aria-label="กรองสถานะ">
            <button type="button" className={statusFilter === "all" ? "selected" : ""} onClick={() => { setStatusFilter("all"); setPage(1); }}>ทั้งหมด</button>
            {statusOptions.map((status) => <button key={status} type="button" className={statusFilter === status ? "selected" : ""} onClick={() => { setStatusFilter(status); setPage(1); }}>{status}</button>)}
          </div>
          <span className="admin-records__filter-count">
            <span className="admin-records__filter-count-desktop">ทั้งหมด {displayRecords.length} / {rows.length} รายการ</span>
            <span className="admin-records__filter-count-mobile">{rows.length} / {displayRecords.length}</span>
          </span>
        </div>
        <section className="admin-records__card" aria-label={config.title}>
          {loading ? <p className="admin-records__empty">กำลังโหลดข้อมูล...</p> : rows.length ? (
            <div className="admin-records__scroll">
              <table className={section === "employees" ? "admin-records__desktop-table--employees" : undefined}>
                <thead><tr><th>ลำดับ</th>{config.columns.map((column) => <th key={column.key}>{column.label}</th>)}</tr></thead>
                <tbody>{visibleRows.map((record, index) => {
                  const values = record as unknown as Record<string, unknown>;
                  return <tr key={String(section === "actionLogs" ? values.event_id : values[config.columns[0].key] ?? index)}>
                    <td>{(currentPage - 1) * pageSize + index + 1}</td>
                    {config.columns.map((column) => <td key={column.key}>
                      {typeof values[column.key] === "boolean"
                        ? <span className={`admin-records__badge ${values[column.key] ? "admin-records__badge--good" : "admin-records__badge--muted"}`}>{column.key === "simulation_only" ? (values[column.key] ? "ตัวอย่าง" : "ระบบจริง") : displayValue(values[column.key])}</span>
                        : column.key === "status" || column.key === "decision"
                          ? <StatusBadge value={values[column.key]} label={displayValue(values[column.key])} />
                          : section === "actionLogs" ? eventValue(values, column.key) : displayValue(values[column.key])}
                    </td>)}
                  </tr>;
                })}</tbody>
              </table>
              {section === "employees" && <table className="admin-records__mobile-table">
                <thead><tr><th>ลำดับ</th><th>พนักงาน</th><th>สถานะ</th></tr></thead>
                <tbody>{visibleRows.map((record, index) => {
                  const employee = record as AdminCatalogData["employees"][number];
                  return <tr key={employee.employee_code}>
                    <td>{(currentPage - 1) * pageSize + index + 1}</td>
                    <td><strong>{employee.employee_code}</strong><small>{employee.first_name} {employee.last_name}</small><small>{[employee.field_name, employee.department_name, employee.division_name, employee.route_name].filter(Boolean).join(" · ") || "—"}</small></td>
                    <td><span className={`admin-records__badge ${employee.is_active ? "admin-records__badge--good" : "admin-records__badge--muted"}`}>{displayValue(employee.is_active)}</span></td>
                  </tr>;
                })}</tbody>
              </table>}
            </div>
          ) : <p className="admin-records__empty">ไม่พบรายการ</p>}
        </section>
        <TablePagination page={currentPage} pageSize={pageSize} total={rows.length} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} />
        <button className="admin-records__back" type="button" onClick={onBack}>
          กลับหน้าหลัก
        </button>
      </div>
    </main>
  );
}
