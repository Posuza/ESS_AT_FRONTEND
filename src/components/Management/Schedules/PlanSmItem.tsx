import { displayAttendanceCode } from "@/utils/attendanceCode";
import type { ReactNode } from "react";
import { ChevronDown, Eye, Pencil } from "lucide-react";
import { DesignTypeIcon } from "./DesignTypeLabel";
import StatusBadge from "@/components/Management/StatusBadge";
import type { Design } from "@/utils/schedules/planning.types";
import ScheduleAuditHistory from "./ScheduleAuditHistory";
import styles from "./PlanSmItem.module.css";

type Props = {
  design: Design;
  index: number;
  periodLabel: ReactNode;
  pattern: ReactNode;
  onDetails: () => void;
  onEdit?: () => void;
  onDelete?: () => void;
};

export default function PlanSmItem({ design, index, periodLabel, pattern, onDetails, onEdit, onDelete }: Props) {
  const auditRows: [string, string][] = [];
  if (design.created_by || design.created_at) auditRows.push(["สร้างโดย / เมื่อ", `${design.created_by || "—"} · ${design.created_at || "—"}`]);
  if (design.updated_by || design.updated_at) auditRows.push(["แก้ไขโดย / เมื่อ", `${design.updated_by || "—"} · ${design.updated_at || "—"}`]);
  return <details name="ess-design-mobile" className={styles.item}>
    <summary className={styles.summary}>
      <span className={styles.icon}><DesignTypeIcon design={design} size={20}/></span>
      <span className={styles.identity}><strong>{index}. {design.name}</strong><small>#{displayAttendanceCode(design.code)} · {periodLabel}</small></span>
      <StatusBadge className={styles.status} value={design.is_active}/>
      <ChevronDown className={styles.chevron} size={17} aria-hidden="true"/>
    </summary>
    <div className={styles.details}>
      <dl className={styles.fields}>
        <div><dt>รหัสแม่แบบ</dt><dd title={design.code}>{displayAttendanceCode(design.code)}</dd></div>
        <div><dt>รูปแบบ</dt><dd>{periodLabel}</dd></div>
        <div className={styles.pattern}><dt>รูปแบบวัน</dt><dd>{pattern}</dd></div>
      </dl>
      {auditRows.length>0&&<div className={styles.audit}><ScheduleAuditHistory rows={auditRows}/></div>}
      <div className={styles.actions}>
        <button type="button" onClick={onDetails}><Eye size={15} aria-hidden="true"/> ดูรายละเอียด</button>
        {onEdit&&<button type="button" onClick={onEdit}><Pencil size={15} aria-hidden="true"/> แก้ไขแม่แบบ</button>}{onDelete&&<button type="button" onClick={onDelete}>ลบแม่แบบ</button>}
      </div>
    </div>
  </details>;
}
