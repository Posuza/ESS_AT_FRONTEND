import styles from "./StatusBadge.module.css";

type Tone = "active" | "muted" | "warning" | "danger";
const tones: Record<string, Tone> = {
  ACTIVE: "active", PUBLISHED: "active", APPROVED: "active", ALLOW: "active", ALLOWED: "active",
  INACTIVE: "muted", DRAFT: "muted", ARCHIVED: "muted", CANCELLED: "muted", CANCELED: "muted", EXPIRED: "muted", DELETED: "muted", RETIRED: "muted",
  PENDING: "warning", PENDING_APPROVAL: "warning", SUSPENDED: "warning",
  REJECTED: "danger", REVOKED: "danger", DENY: "danger", DENIED: "danger",
};

type Props = { value: unknown; label?: string; tone?: Tone; className?: string };

/** Uses the existing schedule mobile and workplace status pill design. */
export default function StatusBadge({ value, label, tone, className }: Props) {
  const status = typeof value === "string" ? value.trim().toUpperCase() : "";
  const resolved = tone ?? (value === true ? "active" : value === false ? "muted" : (Object.prototype.hasOwnProperty.call(tones, status) ? tones[status] : "muted"));
  const text = label ?? (value === true ? "ใช้งาน" : value === false ? "ปิดใช้งาน" : typeof value === "string" && value.trim() ? value : "—");
  return <span className={[styles.badge, styles[resolved], className].filter(Boolean).join(" ")}>{text}</span>;
}
