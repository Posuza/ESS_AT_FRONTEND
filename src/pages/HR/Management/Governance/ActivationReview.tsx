import StatusBadge from "@/components/Management/StatusBadge";
import { useEffect, useMemo, useState } from "react";
import { RefreshCcw, Search } from "lucide-react";
import api from "@/lib/api";
import TablePagination from "@/components/TablePagination";
import styles from "./GovernancePanel.module.css";

type Action = {
  code: string;
  resource: string;
  active: boolean;
  sensitivity: string;
  approval: string;
};
type Policy = {
  id: number;
  code: string;
  name: string;
  category: string;
  version: number;
  status: string;
};
type Catalogue = { actions: Action[]; policies: Policy[] };
type ReviewRow = { id: string; kind: "action" | "policy"; code: string; name: string; status: string; detail: string };

/** Read-only checklist, NOT a request or approval workflow. */
export default function ActivationReview() {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);

  useEffect(() => {
    let active = true;
    setLoading(true);
    api.get<Catalogue>("/hr/governance/catalogue")
      .then(data => { if (active) { setCatalogue(data); setError(""); } })
      .catch((err: unknown) => {
        if (active) { setCatalogue(null); setError(err instanceof Error ? err.message : "โหลดข้อมูลไม่สำเร็จ"); }
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refresh]);

  const candidates = useMemo<ReviewRow[]>(() => {
    if (!catalogue) return [];
    const actions = catalogue.actions.filter(item => !item.active).map(item => ({
      id: `action:${item.code}`, kind: "action" as const, code: item.code,
      name: item.resource, status: "INACTIVE", detail: `${item.sensitivity} · ${item.approval}`,
    }));
    const policies = catalogue.policies.filter(item => item.status.toUpperCase() !== "ACTIVE").map(item => ({
      id: `policy:${item.id}`, kind: "policy" as const, code: item.code,
      name: item.name, status: item.status, detail: `v${item.version} · ${item.category}`,
    }));
    return [...actions, ...policies];
  }, [catalogue]);
  const rows = candidates.filter(item => (kind === "all" || item.kind === kind) &&
    `${item.code} ${item.name} ${item.status} ${item.detail}`.toLocaleLowerCase().includes(query.toLocaleLowerCase().trim()));
  const currentPage = Math.min(page, Math.max(1, Math.ceil(rows.length / pageSize)));
  const visible = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  return <section className={styles.root} aria-label="ตรวจสอบการเปิดใช้งาน">
    <div className={styles.header}>
      <div><h2>ตรวจสอบการเปิดใช้งาน</h2><p>รายการ Action ที่ปิดใช้งาน และนโยบายที่ยังไม่ Active</p></div>
      <button type="button" className={styles.refresh} onClick={() => setRefresh(v => v + 1)} disabled={loading}>
        <RefreshCcw size={16} aria-hidden="true" /> รีเฟรช
      </button>
    </div>
    <p className={styles.note} role="note">หน้านี้แสดงสถานะเพื่อการตรวจสอบเท่านั้น ไม่ใช่รายการคำขออนุมัติ และไม่สามารถเปิดสิทธิ์จากหน้านี้ได้</p>
    <div className={styles.filters}>
      <label className={styles.field}><span>ค้นหารายการ</span><span className={styles.searchBox}><Search size={16}/><input value={query} onChange={e => { setQuery(e.target.value); setPage(1); }} placeholder="รหัส ชื่อ หรือสถานะ" /></span></label>
      <label className={styles.field}><span>ประเภท</span><select value={kind} onChange={e => {setKind(e.target.value);setPage(1);}}>
        <option value="all">ทั้งหมด</option><option value="action">Action</option><option value="policy">นโยบาย</option>
      </select></label>
    </div>
    {loading && <p className={styles.muted} role="status">กำลังโหลดข้อมูล...</p>}
    {error && <p className={styles.error} role="alert">{error} <button type="button" onClick={()=>setRefresh(v=>v+1)}>ลองอีกครั้ง</button></p>}
    {catalogue && !loading && <>
      <p className={styles.count}>พบ {rows.length.toLocaleString("th-TH")} รายการ</p>
      <div className={styles.scroll}><table className={styles.table}><thead><tr><th>ประเภท</th><th>รหัส</th><th>ชื่อ / Resource</th><th>รายละเอียด</th><th>สถานะ</th></tr></thead><tbody>
        {visible.map(item => <tr key={item.id}><td>{item.kind === "action" ? "Action" : "นโยบาย"}</td><td><strong>{item.code}</strong></td><td>{item.name}</td><td>{item.detail}</td><td><StatusBadge value={item.status} /></td></tr>)}
        {visible.length === 0 && <tr><td className={styles.empty} colSpan={5}>ไม่พบรายการ</td></tr>}
      </tbody></table></div>
      <TablePagination total={rows.length} page={currentPage} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={v => {setPageSize(v);setPage(1);}} />
    </>}
  </section>;
}
