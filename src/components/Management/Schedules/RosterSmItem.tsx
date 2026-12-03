import { useEffect, useState } from "react";
import { CalendarDays, CalendarCheck, ChevronDown, Eye, Pencil, RefreshCw, UserRound } from "lucide-react";
import api from "@/lib/api";
import StatusBadge from "@/components/Management/StatusBadge";
import { errorText, type Data, type Design } from "@/utils/schedules/planning.types";
import { formatDate } from "@/utils/schedules/rosterPlanning";
import type { RosterApiSummary, RosterApiDetail } from "@/utils/schedules/rosterApi";
import styles from "./RosterSmItem.module.css";

type HistoryResult = {
  total: number;
  items: { log_id: number; employee_code: string | null; timestamp: string; action: string; reason: string | null }[];
  publication: { first_published_at: string | null; last_published_at: string | null; current_count: number; version_count: number } | null;
};
type Props = { teamMode?:boolean; roster: RosterApiSummary; index: number; data: Data; designs: Design[]; onDetails: () => void; onEdit: () => void; onPublished: () => void };
const auditLabels: Record<string, string> = { ROSTER_DRAFT_SAVED: "บันทึกฉบับร่าง", ROSTER_PUBLISHED: "เผยแพร่", ROSTER_DAY_REVISED: "ปรับรอบงาน" };
function auditDate(value: string) {
  const m = value.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/);
  if (!m) return value || "—";
  const months = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];
  return `${Number(m[3])} ${months[Number(m[2])-1]} ${String(Number(m[1])+543).slice(-2)}${m[4] ? ` · ${m[4]}` : ""}`;
}

// Calendar dates, not elapsed working hours; count both endpoints in UTC.
function periodDays(start: string, end: string): number | null {
  const parse = (value: string) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
    const stamp = Date.parse(`${value}T00:00:00Z`);
    return Number.isFinite(stamp) && new Date(stamp).toISOString().slice(0, 10) === value ? stamp : NaN;
  };
  const days = (parse(end) - parse(start)) / 86400000 + 1;
  return Number.isInteger(days) && days >= 1 ? days : null;
}

function RosterPeriod({ start, end }: { start: string; end: string }) {
  const days = periodDays(start, end);
  return <section className={styles.period} aria-label="ระยะเวลาตารางงาน">
    <div className={styles.periodHeading}><span>ระยะเวลาตารางงาน</span>{days !== null && <strong>{days.toLocaleString()} วัน</strong>}</div>
    <ol className={styles.periodDates}>
      <li><strong>{formatDate(start)}</strong><span>วันที่เริ่ม</span></li>
      <li><strong>{formatDate(end)}</strong><span>วันที่สิ้นสุด</span></li>
    </ol>
  </section>;
}

function RosterDetail({ roster, data, designs, teamMode=false }: Pick<Props, "roster" | "data" | "designs" | "teamMode">) {
  const rosterEndpoint=`/schedule-planning/${teamMode?"team":"hr"}/rosters`;
  const [detail, setDetail] = useState<RosterApiDetail | null>(null);
  const [history, setHistory] = useState<HistoryResult | null>(null);
  const [detailError, setDetailError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    api.get<RosterApiDetail>(`${rosterEndpoint}/${roster.id}`, undefined, { signal })
      .then(value => { if (!signal.aborted) setDetail(value); })
      .catch(error => { if (!signal.aborted) setDetailError(errorText(error)); });
    api.get<HistoryResult>(`${rosterEndpoint}/${roster.id}/history`, { limit: 5 }, { signal })
      .then(value => { if (!signal.aborted) setHistory(value); })
      .catch(error => { if (!signal.aborted) setHistoryError(errorText(error)); });
    return () => controller.abort();
  }, [roster.id, retry]);
  const scope = detail?.target_scope;
  const target = scope === "EMPLOYEE" ? data.employees.find(e => e.employee_code === String(detail?.target_id)) : undefined;
  const collection = scope === "DEPARTMENT" ? data.departments : scope === "DIVISION" ? data.divisions : scope === "FIELD" ? data.fields : [];
  const targetName = target ? `${target.first_name} ${target.last_name}`.trim() : collection.find(e => String(e.id) === String(detail?.target_id))?.name ?? detail?.target_id ?? "—";
  const location = (kind: string | null, id: number | null) => kind === "UNREGISTERED" ? "ไม่ลงทะเบียน" : kind === "REGISTERED" ? data.locations.find(l => l.id === id)?.name ?? (id == null ? "—" : `#${id}`) : "—";
  const rows: [string, string][] = [];
  if (detail) rows.push(
    ["หน่วยงาน / พนักงาน", targetName],
    ["แม่แบบ", detail.source_schedule_template_code == null ? "กำหนดเอง" : designs.find(d => d.id === detail.source_schedule_template_code)?.name ?? `#${detail.source_schedule_template_code}`],
    ["เช็กอินเริ่มต้น", location(detail.checkin_location_type, detail.checkin_location_id)],
    ["เช็กเอาต์เริ่มต้น", location(detail.checkout_location_type, detail.checkout_location_id)],
  );
  if (roster.status === "PUBLISHED" && history?.publication) rows.push(["รายการตารางงานที่เผยแพร่", history.publication.current_count.toLocaleString()]);
  return <>
    <RosterPeriod start={roster.start} end={roster.end}/>
    <dl className={styles.fields}><div><dt>รหัสตารางงาน</dt><dd>#{roster.code}</dd></div><div className={styles.nameRow}><dt>ชื่อตารางงาน</dt><dd>{roster.name}</dd></div></dl>
    <dl className={styles.fields}><div><dt>พนักงาน</dt><dd>{roster.member_count.toLocaleString()} คน</dd></div></dl>
    {rows.length>0&&<dl className={styles.fields}>{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    {!detail && <p className={styles.note} role={detailError ? "alert" : "status"}>{detailError ? `ไม่สามารถโหลดรายละเอียด: ${detailError}` : "กำลังโหลดรายละเอียด..."}</p>}
    {history?.items.length ? <ol className={styles.history} aria-label="ประวัติล่าสุด">{[...history.items].reverse().map(event => <li key={event.log_id}><div className={styles.event}><time>{auditDate(event.timestamp)}</time><span>{auditLabels[event.action] ?? event.action}</span></div><div className={styles.person}><UserRound size={16} aria-hidden="true"/><strong>{event.employee_code || "—"}</strong></div></li>)}</ol> : history?.publication?.first_published_at ? <div className={styles.publication}><CalendarCheck size={16} aria-hidden="true"/><div><strong>ข้อมูลการเผยแพร่</strong><small>{auditDate(history.publication.first_published_at)}</small></div></div> : history ? <p className={styles.note}>ไม่มีประวัติที่บันทึกไว้</p> : <p className={styles.note} role={historyError ? "alert" : "status"}>{historyError ? "ไม่สามารถโหลดประวัติ" : "กำลังโหลดประวัติ..."}</p>}
    {history && history.total > history.items.length && <p className={styles.note}>แสดง {history.items.length} รายการล่าสุด จาก {history.total} รายการ</p>}
    {(detailError || historyError) && <div className={styles.actions}><button type="button" onClick={() => {setDetail(null);setHistory(null);setDetailError("");setHistoryError("");setRetry(n => n + 1);}}><RefreshCw size={15}/> โหลดใหม่</button></div>}
  </>;
}

export default function RosterSmItem({ roster, index, data, designs, onDetails, onEdit, onPublished, teamMode=false }: Props) {
  const [open, setOpen] = useState(false);
  return <details name="ess-roster-mobile" className={styles.item} onToggle={e => setOpen(e.currentTarget.open)}>
    <summary className={styles.summary}>
      <span className={styles.icon}><CalendarDays size={20} aria-hidden="true"/></span>
      <span className={styles.identity}><strong>{index}. {roster.name}</strong><small>#{roster.code} · {roster.member_count.toLocaleString()} คน</small></span>
      <span className={styles.meta}><StatusBadge className={styles.status} value={roster.status} label={roster.status === "PUBLISHED" ? "เผยแพร่แล้ว" : "ฉบับร่าง"}/><small className={styles.dateRange}>{formatDate(roster.start)} – {formatDate(roster.end)}</small></span>
      <ChevronDown className={styles.chevron} size={17} aria-hidden="true"/>
    </summary>
    <div className={styles.details}>
      {open && <RosterDetail teamMode={teamMode} roster={roster} data={data} designs={designs}/>}
      <div className={styles.actions}>
        <button type="button" onClick={onDetails}><Eye size={17}/> ดูรายละเอียด</button>
        {roster.status === "PUBLISHED" ? <button type="button" onClick={onPublished}><CalendarCheck size={17}/> ปฏิทินพนักงาน</button> : <button type="button" onClick={onEdit}><Pencil size={17}/> แก้ไขตารางงาน</button>}
      </div>
    </div>
  </details>;
}
