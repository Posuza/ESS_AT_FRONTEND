import { IoChevronBackOutline } from "react-icons/io5";
import { Clock3 } from "lucide-react";
import ShiftFormModal, { type ShiftFormValues } from "@/components/Management/Modal/ShiftFormModal";
import styles from "./SingleShift.module.css";

type Props = {
  title: string;
  rows: [string, string][];
  onBack: () => void;
  createMode?: boolean;
  editValues?: Partial<ShiftFormValues>;
  onSave?: (values: ShiftFormValues) => void;
  busy?: boolean;
  error?: string;
};

export default function SingleShift({
  title, rows, onBack, editValues, onSave,
  createMode = false, busy = false, error
}: Props) {
  const editing = Boolean(editValues && onSave);
  const formVisible = Boolean((createMode || editing) && onSave);
  const shiftRecordId = title.match(/#\s*(\d+)/)?.[1];
  const cleanTitle = title.replace(/\s*#\s*\d+\b/, "").trim();

  return <article
    className={styles.page}
    data-schedule-detail="true"
  >
    <header className={styles.header}>
      <button
        type="button"
        className={styles.back}
        onClick={onBack}
        disabled={busy}
        aria-label="กลับไปกะงาน"
      >
        <IoChevronBackOutline size={26} aria-hidden="true" />
      </button>
      <span className={styles.icon}>
        <Clock3 size={21} />
      </span>
      <div className={styles.heading}>
        <h2>{createMode ? "เพิ่มกะงาน" : editing ? `แก้ไข${cleanTitle}` : cleanTitle}</h2>
        <p>{createMode ? "สร้างข้อมูลกะงานใหม่" : editing ? "แก้ไขข้อมูลกะงาน" : "รายละเอียดกะงาน"}</p>
      </div>
    </header>

    {error && <p className={styles.error} role="alert">{error}</p>}

    {formVisible && onSave ? (
      <ShiftFormModal
        shiftRecordId={createMode ? undefined : shiftRecordId}
        isOpen
        inline
        mode={createMode ? "create" : "edit"}
        initialValues={editValues}
        onClose={() => { if (!busy) onBack(); }}
        onSubmit={onSave}
      />
    ) : (
      <section className={styles.section}>
        <h3>ข้อมูลกะงาน</h3>
        <dl>
          {rows.map(([name, value], index) => (
            <div key={`${index}-${name}`}>
              <dt>{name}</dt>
              <dd>{value || "—"}</dd>
            </div>
          ))}
        </dl>
      </section>
    )}
  </article>;
}
