import { BsPersonCircle } from "react-icons/bs";
import styles from "./ScheduleAuditHistory.module.css";

type Props = {
  rows: [string, string][];
};

function formatAuditDate(value: string): string {
  const match = value.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}:\d{2}))?/
  );

  if (!match) return value || "—";

  const [, year, month, day, time] = match;

  const months = [
    "ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.",
    "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.",
    "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."
  ];

  return `${Number(day)} ${
    months[Number(month) - 1]
  } ${
    String(Number(year) + 543).slice(-2)
  }${time ? ` · ${time}` : ""}`;
}

export default function ScheduleAuditHistory({ rows }: Props) {
  if (!rows.length) return null;

  return (
    <ol className={styles.history}>
      {rows.map(([name, value], index) => {
        
    const raw = (value || "").trim();

    const timestampOnly =
      /^(สร้างเมื่อ|แก้ไขเมื่อ)$/.test(name.trim());

    const parts = raw.split(" · ");

    const person = timestampOnly
      ? "—"
      : (parts[0] || "—");

    const date = timestampOnly
      ? [raw]
      : parts.slice(1);

        const created = name.startsWith("สร้าง");

        return (
          <li
            key={`${name}-${index}`}
            className={
              created ? styles.created : styles.updated
            }
          >
            <div className={styles.event}>
              <time>
                {formatAuditDate(date.join(" · "))}
              </time>

              <span className={styles.badge}>
                {created ? "ผู้สร้าง" : "ผู้แก้ไข"}
              </span>
            </div>

            <div className={styles.person}>
              <BsPersonCircle
                size={18}
                aria-hidden="true"
              />
              <strong>{person || "—"}</strong>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
