import { currentManagementArea, type ManagementArea } from "@/services/managementAccess.service";
import StatusBadge from "@/components/Management/StatusBadge";
import { useEffect, useMemo, useState } from "react";
import Header from "@/layout/Header";
import { useStore } from "@/store/store";
import type { ManagementEmployee, ManagementPolicy } from "@/types/users/managementAccess";
import styles from "./ManagementOverview.module.css";
import TablePagination from "@/components/TablePagination";

type Props = { empCode: string; displayName: string; area?: ManagementArea; onBack: () => void };

export default function ManagementOverview({ empCode, displayName, area = currentManagementArea(), onBack }: Props) {
  const capabilities = useStore((state) => state.managementCapabilities);
  const employees = useStore((state) => state.teamEmployees);
  const policies = useStore((state) => state.visiblePolicies);
  const loading = useStore((state) => state.managementAccessLoading);
  const error = useStore((state) => state.managementAccessError);
  const loadManagementAccess = useStore((state) => state.loadManagementAccess);
  const clearManagementAccess = useStore((state) => state.clearManagementAccess);
  const [query, setQuery] = useState("");
  const [tab, setTab] = useState<"employees" | "policies">("employees");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    void loadManagementAccess(area);
    return clearManagementAccess;
  }, [area, loadManagementAccess, clearManagementAccess]);

  const activeTab = capabilities && !capabilities.employee_read && capabilities.policy_read ? "policies" : tab;
  const rows = useMemo(() => {
    const term = query.trim().toLowerCase();
    if (!capabilities) return [];
    return activeTab === "employees"
      ? employees.filter((item) => `${item.employee_code} ${item.first_name} ${item.last_name}`.toLowerCase().includes(term))
      : policies.filter((item) => `${item.policy_code} ${item.policy_name}`.toLowerCase().includes(term));
  }, [capabilities, employees, policies, query, activeTab]);

  useEffect(() => { setPage(1); }, [query, activeTab]);
  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
  const visibleRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return <main className={styles.page}>
    <Header empCode={empCode} displayName={displayName} centerUserCard />
    <section className={styles.content}>
      <h1>ข้อมูลทีมและสิทธิ์</h1>
      <p>แสดงเฉพาะข้อมูลที่นโยบายและขอบเขตอำนาจอนุญาต · อ่านอย่างเดียว</p>
      {error && <p role="alert" className={styles.error}>{error}</p>}
      {loading && <p>กำลังโหลด...</p>}
      {capabilities && <>
        <nav className={styles.tabs} aria-label="ประเภทข้อมูล">
          {capabilities.employee_read && <button type="button" aria-current={activeTab === "employees"} onClick={() => setTab("employees")}>พนักงาน ({employees.length})</button>}
          {capabilities.policy_read && <button type="button" aria-current={activeTab === "policies"} onClick={() => setTab("policies")}>นโยบาย ({policies.length})</button>}
        </nav>
        <input className={styles.search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="ค้นหารหัสหรือชื่อ" aria-label="ค้นหารายการ" />
        <div className={styles.tableWrap}><table className={styles.table}>
          <thead><tr>{(activeTab === "employees" ? ["รหัส", "ชื่อ", "นามสกุล", "แผนก", "ฝ่าย"] : ["รหัส", "นโยบาย", "ประเภท", "สถานะ"]).map((heading) => <th key={heading}>{heading}</th>)}</tr></thead>
          <tbody>{visibleRows.map((item) => activeTab === "employees"
            ? <tr key={(item as ManagementEmployee).employee_code}><td>{(item as ManagementEmployee).employee_code}</td><td>{(item as ManagementEmployee).first_name}</td><td>{(item as ManagementEmployee).last_name}</td><td>{(item as ManagementEmployee).department_name ?? "—"}</td><td>{(item as ManagementEmployee).division_name ?? "—"}</td></tr>
            : <tr key={(item as ManagementPolicy).policy_code}><td>{(item as ManagementPolicy).policy_code}</td><td>{(item as ManagementPolicy).policy_name}</td><td>{(item as ManagementPolicy).policy_category}</td><td><StatusBadge value={(item as ManagementPolicy).status} /></td></tr>)}</tbody>
        </table>{rows.length === 0 && <p className={styles.empty}>ไม่พบข้อมูล</p>}</div>
        <TablePagination total={rows.length} page={currentPage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }} />
      </>}
      <button type="button" className={styles.back} onClick={onBack}>กลับหน้าหลัก</button>
    </section>
  </main>;
}
