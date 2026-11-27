import StatusBadge from "@/components/Management/StatusBadge";
import { useEffect, useMemo, useState } from "react";
import { RefreshCcw, Search, X } from "lucide-react";
import api from "@/lib/api";
import TablePagination from "@/components/TablePagination";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import styles from "./ActionLogs.module.css";

type ActionRow = {
  id: string; instance_id: string; action_code: string; event_type: string;
  decision: string; actor: string; resource_type: string; resource_id: string;
  policy_id: number | null; policy_assignment_id: string | null; authority_id: string | null;
  occurred_at: string; simulated: boolean; details: Record<string, string>;
};
type LogResponse = { items: ActionRow[]; total: number; page: number; page_size: number };
const formats = (value: unknown) => value === null || value === undefined || value === "" ? "—" : String(value);

type ActionLogsProps = { onOpenAdminLogs?: () => void };

// Keep compatibility with HRWorkspace while showing the real, protected at_action_logs table.
export default function ActionLogs(_props: ActionLogsProps) {
  const [search, setSearch] = useState("");
  const [decision, setDecision] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [refresh, setRefresh] = useState(0);
  const [data, setData] = useState<LogResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [denied, setDenied] = useState(false);
  const [detail, setDetail] = useState<ActionRow | null>(null);
  useEffect(() => {
    if (!detail) return;
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === "Escape") setDetail(null); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [detail]);
  useEffect(() => {
    let live = true;
    setLoading(true); setError(""); setDenied(false);
    const params = new URLSearchParams({ page: String(page), page_size: String(pageSize) });
    if (search.trim()) params.set("search", search.trim());
    if (decision) params.set("decision", decision);
    if (fromDate) params.set("from_date", fromDate);
    if (toDate) params.set("to_date", toDate);
    const handle = window.setTimeout(() => {
      api.get<LogResponse>(`/hr/governance/action-logs?${params.toString()}`)
        .then(result => { if (live) setData(result); })
        .catch((e: unknown) => {
          if (!live) return;
          const message = e instanceof Error ? e.message : "โหลดประวัติไม่สำเร็จ";
          setDenied(/\b403\b|forbidden|not approved|organization-wide|inactive/i.test(message));
          setData(null); setError(message);
        }).finally(() => { if (live) setLoading(false); });
    }, search ? 300 : 0);
    return () => { live = false; window.clearTimeout(handle); };
  }, [page, pageSize, search, decision, fromDate, toDate, refresh]);
  const items = data?.items ?? [];
  const total = data?.total ?? 0;
  const validDates = !fromDate || !toDate || fromDate <= toDate;
  const formatDetails = useMemo(() => detail ? [
    ["รหัสเหตุการณ์", detail.id], ["Action instance", detail.instance_id],
    ["Action", detail.action_code], ["Event type", detail.event_type],
    ["Decision", detail.decision], ["ผู้ดำเนินการ", detail.actor],
    ["Resource", `${detail.resource_type} / ${detail.resource_id}`],
    ["Policy ID", detail.policy_id], ["Policy Assignment", detail.policy_assignment_id],
    ["Authority ID", detail.authority_id], ["เวลาที่บันทึก", detail.occurred_at],
    ["ประเภทข้อมูล", detail.simulated ? "SIMULATION ONLY" : "บันทึกเหตุการณ์"],
    ...Object.entries(detail.details),
  ] : [], [detail]);
  const reset = () => setPage(1);
  return <section className={styles.root} aria-label="ประวัติการดำเนินการ">
    <header className={styles.head}><div><h2>ประวัติการดำเนินการ</h2><p>ข้อมูลจาก at_action_logs · การอนุมัติและการดำเนินการตาม Action Registry</p></div>
      <button type="button" className={styles.button} onClick={() => setRefresh(k => k + 1)} disabled={loading}><RefreshCcw size={15}/> รีเฟรช</button></header>
    <div className={styles.filters}>
      <label><span>ค้นหา Action / ผู้ดำเนินการ / Resource</span><span className={styles.search}><Search size={16}/><input value={search} onChange={e => { setSearch(e.target.value); reset(); }} placeholder="ค้นหารายการ" /></span></label>
      <label><span>ผลการตัดสินใจ</span><select value={decision} onChange={e => { setDecision(e.target.value); reset(); }}><option value="">ทุกสถานะ</option><option value="APPROVED">APPROVED</option><option value="PENDING">PENDING</option><option value="REJECTED">REJECTED</option><option value="ALLOW">ALLOW</option><option value="DENY">DENY</option></select></label>
      <label><span>ตั้งแต่วันที่</span><input type="date" value={fromDate} onChange={e => { setFromDate(e.target.value); reset(); }}/></label>
      <label><span>ถึงวันที่</span><input type="date" value={toDate} onChange={e => { setToDate(e.target.value); reset(); }}/></label>
    </div>
    {!validDates && <p className={styles.error}>วันที่เริ่มต้นต้องไม่เกินวันที่สิ้นสุด</p>}
    {error && <p className={styles.error} role="alert">{denied ? "ไม่มีสิทธิ์อ่าน Action Logs ตามขอบเขตนโยบายปัจจุบัน" : `โหลดข้อมูลไม่สำเร็จ: ${error}`}</p>}
    {loading && <p className={styles.note} role="status">กำลังโหลดข้อมูล...</p>}
    {!loading && !error && data && <>
      <p className={styles.count}>ทั้งหมด {total.toLocaleString("th-TH")} รายการ</p>
      <div className={styles.scroll}><table className={styles.table}><thead><tr><th>วันที่ / เวลา</th><th>Action</th><th>เหตุการณ์</th><th>ผู้ดำเนินการ</th><th>Decision</th><th>ประเภท</th><th>จัดการ</th></tr></thead><tbody>
        {items.map(row => <tr key={row.id}><td>{row.occurred_at}</td><td>{row.action_code}</td><td>{row.event_type}</td><td>{row.actor}</td><td><StatusBadge value={row.decision} /></td><td>{row.simulated ? <strong className={styles.sim}>จำลอง</strong> : "บันทึกจริง"}</td><td><RowActionsMenu label={`จัดการ Action Log ${row.id}`}><button type="button" onClick={() => setDetail(row)}>ดูรายละเอียด</button></RowActionsMenu></td></tr>)}
        {!items.length && <tr><td colSpan={7} className={styles.empty}>ไม่มีบันทึกตรงกับเงื่อนไข</td></tr>}
      </tbody></table></div>
      <TablePagination total={total} page={page} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={size => { setPageSize(size); setPage(1); }}/>
      <p className={styles.note}>รายการ SIMULATED ไม่ใช่การอนุมัติหรือการเปลี่ยนสิทธิ์จริง · หน้านี้อ่านอย่างเดียว</p>
    </>}
    {detail && <div className={styles.backdrop} onMouseDown={() => setDetail(null)}><section className={styles.dialog} role="dialog" aria-modal="true" aria-label="รายละเอียด Action Log" onMouseDown={e => e.stopPropagation()}>
      <div className={styles.modalHead}><h3>รายละเอียด Action Log</h3><button type="button" aria-label="ปิด" onClick={() => setDetail(null)}><X size={19}/></button></div>
      {detail.simulated && <p className={styles.warning}>SIMULATION ONLY — ไม่ใช่การอนุมัติจริง</p>}
      <dl>{formatDetails.map(([label,value],index) => <div key={`${label}-${index}`}><dt>{label}</dt><dd>{formats(value)}</dd></div>)}</dl>
      <button type="button" className={styles.button} onClick={() => setDetail(null)}>ปิด</button>
    </section></div>}
  </section>;
}
