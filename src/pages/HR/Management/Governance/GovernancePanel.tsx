import StatusBadge from "@/components/Management/StatusBadge";
import { useEffect, useMemo, useState } from "react";
import { RefreshCcw, Search } from "lucide-react";
import api from "@/lib/api";
import TablePagination from "@/components/TablePagination";
import RowActionsMenu from "@/components/Management/RowActionsMenu";
import styles from "./GovernancePanel.module.css";
import ManagementDetailModal from "@/components/Management/ManagementDetailModal";

export type GovernanceSection = "policies" | "authorities" | "actions" | "policy_assignments";

type Action = { code: string; resource: string; active: boolean; sensitivity: string; approval: string };
type Authority = { id: string; name: string; scope: string; active: boolean };
type Policy = { id: number; code: string; name: string; category: string; version: number; status: string; created_by?: string };
type Assignment = { id: string; auth_id: string; policy_id: number; subject_type: string; subject_id: string; status: string; from: string; to: string | null; approved: boolean; assigned_by?: string; approved_by?: string | null };
type Catalogue = { actions: Action[]; authorities: Authority[]; policies: Policy[]; assignments: Assignment[] };
type Detail = { title: string; rows: { label: string; value: string }[] };

const sectionTitles: Record<GovernanceSection, string> = {
  policies: "นโยบาย", authorities: "ขอบเขตอำนาจ", actions: "ทะเบียน Action", policy_assignments: "มอบหมายสิทธิ์",
};
const info = (value: string | number | boolean | null | undefined): string => {
  if (value === null || value === undefined || value === "") return "—";
  if (typeof value === "boolean") return value ? "ใช่" : "ไม่ใช่";
  return String(value);
};
const normalized = (value: unknown) => String(value ?? "").toLocaleLowerCase();
// Readable summaries are based only on fields exposed by the guarded catalogue API.
const scopeLabel = (scope: string) => ({ORGANIZATION:"ทั้งองค์กร", DEPARTMENT:"เฉพาะแผนก", DIVISION:"เฉพาะฝ่าย", EMPLOYEE:"รายพนักงาน"} as Record<string,string>)[scope] ?? scope;
const subjectLabel = (scope: string) => ({EMPLOYEE:"พนักงาน", DEPARTMENT:"แผนก", DIVISION:"ฝ่าย", ROLE:"บทบาท"} as Record<string,string>)[scope] ?? scope;
const approvalLabel = (approval: string) => ({NONE:"ไม่ต้องอนุมัติเพิ่ม", REQUIRED:"ต้องอนุมัติ", MANAGER:"หัวหน้างานอนุมัติ", HR:"HR อนุมัติ", ADMIN:"ผู้ดูแลอนุมัติ"} as Record<string,string>)[approval] ?? approval;
const sensitivityLabel = (v: string) => ({NORMAL:"ปกติ", LOW:"ต่ำ", MEDIUM:"ปานกลาง", HIGH:"สูง", CRITICAL:"วิกฤต"} as Record<string,string>)[v] ?? v;
const statusLabel = (s: string) => ({ACTIVE:"ใช้งาน", DRAFT:"ฉบับร่าง", SUSPENDED:"ระงับ", REVOKED:"เพิกถอน", EXPIRED:"หมดอายุ", INACTIVE:"ปิดใช้งาน"} as Record<string,string>)[s.toUpperCase()] ?? s;


export default function GovernancePanel({ section }: { section: GovernanceSection }) {
  const [catalogue, setCatalogue] = useState<Catalogue | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [detail, setDetail] = useState<Detail | null>(null);

  useEffect(() => { setPage(1); setSearch(""); setStatus("all"); setCategory("all"); setDetail(null); }, [section]);
  useEffect(() => { setPage(1); }, [search, status, category]);
  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.get<Catalogue>("/hr/governance/catalogue")
      .then(result => {
        if (!cancelled) { setCatalogue(result); setError(""); }
      })
      .catch((reason: unknown) => {
        if (!cancelled) { setCatalogue(null); setError(reason instanceof Error ? reason.message : "โหลดข้อมูลไม่สำเร็จ"); }
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [refreshKey]);

  const categories = useMemo(() => {
    if (!catalogue) return [];
    const values = section === "policies" ? catalogue.policies.map(p => p.category) :
      section === "authorities" ? catalogue.authorities.map(a => a.scope) :
      section === "actions" ? catalogue.actions.map(a => a.resource) :
      catalogue.assignments.map(a => a.subject_type);
    return Array.from(new Set(values.filter(Boolean))).sort((a, b) => a.localeCompare(b));
  }, [catalogue, section]);

  const rows = useMemo(() => {
    if (!catalogue) return [];
    const text = search.trim().toLocaleLowerCase();
    const matches = (...fields: unknown[]) => !text || fields.some(f => normalized(f).includes(text));
    if (section === "policies") return catalogue.policies.filter(p => matches(p.code, p.name, p.category, p.version, p.status)
      && (category === "all" || p.category === category) && (status === "all" || p.status.toUpperCase() === status));
    if (section === "authorities") return catalogue.authorities.filter(a => matches(a.id, a.name, a.scope)
      && (category === "all" || a.scope === category) && (status === "all" || (a.active ? "active" : "inactive") === status));
    if (section === "actions") return catalogue.actions.filter(a => matches(a.code, a.resource, a.sensitivity, a.approval)
      && (category === "all" || a.resource === category) && (status === "all" || (a.active ? "active" : "inactive") === status));
    return catalogue.assignments.filter(a => {
      const policy = catalogue.policies.find(p => p.id === a.policy_id);
      return matches(a.id, a.auth_id, a.subject_type, a.subject_id, a.status, policy?.code, policy?.name)
        && (category === "all" || a.subject_type === category) && (status === "all" || a.status.toUpperCase() === status);
    });
  }, [catalogue, section, search, status, category]);

  const statusOptions = useMemo(() => {
    if (!catalogue) return [];
    if (section === "authorities" || section === "actions") return [{ value: "active", label: "ใช้งาน" }, { value: "inactive", label: "ปิดใช้งาน" }];
    const values = section === "policies" ? catalogue.policies.map(p => p.status) : catalogue.assignments.map(a => a.status);
    return Array.from(new Set(values.filter(Boolean).map(s => s.toUpperCase()))).sort().map(s => ({ value: s, label: s }));
  }, [catalogue, section]);
  const maxPage = Math.max(1, Math.ceil(rows.length / pageSize));
  const current = Math.min(page, maxPage);
  const visible = rows.slice((current - 1) * pageSize, current * pageSize);
  const openDetails = (title: string, rows: { label: string; value: string | number | boolean | null | undefined }[]) =>
    setDetail({ title, rows: rows.map(r => ({ label: r.label, value: info(r.value) })) });
  // The governance catalogue has a read-only API. Only show an action that works.
  const rowActions = (onView: () => void) => <RowActionsMenu label="เปิดตัวเลือกรายการ">
    <button type="button" onClick={onView}>ดูรายละเอียด</button>
  </RowActionsMenu>;
  const headings = section === "policies" ? ["รหัส", "นโยบาย", "หมวดหมู่", "รุ่น", "สร้างโดย", "สถานะ"] :
    section === "authorities" ? ["รหัส", "ชื่อขอบเขตอำนาจ", "ใช้กับใคร", "สถานะ"] :
    section === "actions" ? ["Action", "ใช้กับข้อมูล", "ความเสี่ยง", "การอนุมัติ", "สถานะ"] :
    ["รหัส", "ผู้รับสิทธิ์", "นโยบาย", "ขอบเขตอำนาจ", "เริ่มมีผล", "สิ้นสุด", "มอบหมายโดย / อนุมัติโดย", "อนุมัติ", "สถานะ"];

  return <section className={styles.root} aria-label={sectionTitles[section]}>
    <div className={styles.header}>
      <div><h2>{sectionTitles[section]}</h2><p>ข้อมูลนโยบายและสิทธิ์ · อ่านอย่างเดียว</p></div>
      <div className={styles.headerActions}>
      <button className={styles.refresh} type="button" onClick={() => setRefreshKey(k => k + 1)} disabled={loading}>
        <RefreshCcw size={16} aria-hidden="true" /> รีเฟรช
      </button></div>
    </div>
    <div className={styles.filters}>
      <label className={styles.field}><span>ค้นหารายการ</span><span className={styles.searchBox}><Search size={16} aria-hidden="true"/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="ค้นหารหัส ชื่อ หรือผู้รับสิทธิ์" /></span></label>
      <label className={styles.field}><span>สถานะ</span><select value={status} onChange={e=>setStatus(e.target.value)}><option value="all">ทุกสถานะ</option>{statusOptions.map(x=><option key={x.value} value={x.value}>{x.label}</option>)}</select></label>
      <label className={styles.field}><span>{section === "policies" ? "หมวดหมู่" : section === "authorities" ? "ประเภทขอบเขต" : section === "actions" ? "Resource" : "ประเภทผู้รับสิทธิ์"}</span><select value={category} onChange={e=>setCategory(e.target.value)}><option value="all">ทั้งหมด</option>{categories.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
    </div>
    {error && <p className={styles.error} role="alert">{error} <button type="button" onClick={()=>setRefreshKey(k=>k+1)}>ลองอีกครั้ง</button></p>}
    {loading && <p className={styles.muted} role="status">กำลังโหลดข้อมูล...</p>}
    {catalogue && !loading && <>
      <div className={styles.count} aria-live="polite">แสดง {rows.length.toLocaleString("th-TH")} รายการ</div>
      <div className={styles.scroll}><table className={styles.table}><thead><tr>{headings.map(h=><th key={h}>{h}</th>)}<th>จัดการ</th></tr></thead><tbody>
        {section === "policies" && (visible as Policy[]).map(p=><tr key={p.id}><td><strong>{p.code}</strong></td><td>{p.name}</td><td>{p.category || "—"}</td><td>{p.version}</td><td>{p.created_by || "—"}</td><td><StatusBadge value={p.status} label={statusLabel(p.status)} /></td><td>{rowActions(()=>openDetails(p.code,[{label:"ชื่อ",value:p.name},{label:"หมวดหมู่",value:p.category},{label:"รุ่น",value:p.version},{label:"สถานะ",value:`${statusLabel(p.status)} (${p.status})`},{label:"ความหมายของสถานะ",value:p.status.toUpperCase() === "DRAFT" ? "ฉบับร่าง ยังไม่มีผลใช้งาน" : p.status.toUpperCase() === "ACTIVE" ? "นโยบายอยู่ในสถานะใช้งาน ทั้งนี้ต้องมีการมอบหมายที่อนุมัติแล้ว" : "โปรดตรวจสอบสถานะและการมอบหมายก่อนใช้งาน"},{label:"สร้างโดย",value:p.created_by},{label:"Policy ID",value:p.id}]))}</td></tr>)}
        {section === "authorities" && (visible as Authority[]).map(a=><tr key={a.id}><td><strong>{a.id}</strong></td><td>{a.name}</td><td title={a.scope}>{scopeLabel(a.scope)}</td><td><StatusBadge value={a.active} /></td><td>{rowActions(()=>openDetails(a.id,[{label:"ชื่อ",value:a.name},{label:"ขอบเขต",value:`${scopeLabel(a.scope)} (${a.scope})`},{label:"สถานะ",value:a.active?"ใช้งาน":"ปิดใช้งาน"}]))}</td></tr>)}
        {section === "actions" && (visible as Action[]).map(a=><tr key={a.code}><td><strong>{a.code}</strong></td><td>{a.resource}</td><td title={a.sensitivity}>{sensitivityLabel(a.sensitivity)}</td><td title={a.approval}>{approvalLabel(a.approval)}</td><td><StatusBadge value={a.active} /></td><td>{rowActions(()=>openDetails(a.code,[{label:"Resource",value:a.resource},{label:"Sensitivity",value:`${sensitivityLabel(a.sensitivity)} (${a.sensitivity})`},{label:"Default approval",value:`${approvalLabel(a.approval)} (${a.approval})`},{label:"สถานะ",value:a.active?"ใช้งาน":"ปิดใช้งาน"}]))}</td></tr>)}
        {section === "policy_assignments" && (visible as Assignment[]).map(a=>{const policy=catalogue.policies.find(p=>p.id===a.policy_id);return <tr key={a.id}><td><strong>{a.id}</strong></td><td>{subjectLabel(a.subject_type)} · {a.subject_id}</td><td>{policy?.code ?? a.policy_id}</td><td title={a.auth_id}>{catalogue.authorities.find(x=>x.id===a.auth_id)?.name ?? a.auth_id}</td><td>{a.from}</td><td>{a.to ?? "ไม่กำหนด"}</td><td><span className={styles.auditMetaCell}><strong>{a.assigned_by || "—"}</strong><small>อนุมัติ: {a.approved_by || "—"}</small></span></td><td><StatusBadge value={a.approved ? "APPROVED" : "PENDING"} label={a.approved ? "อนุมัติแล้ว" : "ยังไม่อนุมัติ"} /></td><td><StatusBadge value={a.status} label={statusLabel(a.status)} /></td><td>{rowActions(()=>openDetails(a.id,[{label:"ผู้รับสิทธิ์",value:`${subjectLabel(a.subject_type)} · ${a.subject_id}` },{label:"นโยบาย",value:policy?.code ?? a.policy_id},{label:"Policy name",value:policy?.name},{label:"ขอบเขตอำนาจ",value:a.auth_id},{label:"เริ่มมีผล",value:a.from},{label:"สิ้นสุด",value:a.to},{label:"มอบหมายโดย",value:a.assigned_by},{label:"อนุมัติโดย",value:a.approved_by},{label:"อนุมัติแล้ว",value:a.approved},{label:"สถานะ",value:`${statusLabel(a.status)} (${a.status})`},{label:"ความหมาย",value:a.approved && a.status.toUpperCase() === "ACTIVE" ? "บันทึกนี้อนุมัติแล้วและมีสถานะใช้งาน; ขอบเขต/วันมีผลยังต้องตรงเงื่อนไข" : "รายการนี้ยังไม่ถือเป็นสิทธิ์ใช้งานที่สมบูรณ์"}]))}</td></tr>;})}
        {visible.length === 0 && <tr><td colSpan={headings.length+1} className={styles.empty}>ไม่พบรายการที่ตรงกับตัวกรอง</td></tr>}
      </tbody></table></div>
      <TablePagination total={rows.length} page={current} pageSize={pageSize} onPageChange={setPage} onPageSizeChange={n=>{setPageSize(n);setPage(1);}}/>
      <p className={styles.note}>การเพิ่ม แก้ไข และยกเลิกสิทธิ์ต้องผ่านขั้นตอนอนุมัติในระบบก่อน จึงยังไม่เปิดให้ทำจากหน้านี้</p>
    </>}
    {detail && <ManagementDetailModal
      title={detail.title}
      section="รายละเอียดข้อมูล · อ่านอย่างเดียว"
      rows={detail.rows}
      onClose={() => setDetail(null)}
    />}
  </section>;
}
