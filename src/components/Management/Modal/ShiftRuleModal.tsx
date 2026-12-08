import DismissibleNotice from "@/components/Management/DismissibleNotice";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { X, Check } from "lucide-react";
import type { ShiftFormValues } from "./ShiftFormModal";
import styles from "./ShiftRuleModal.module.css";

type Direction = "in" | "out";
type RuleKey = "grace_in_minutes" | "grace_out_minutes" |
  "checkin_open_before_minutes" | "checkin_open_after_minutes" |
  "checkout_open_before_minutes" | "checkout_open_after_minutes";
const rules: Record<Direction, Array<{ key: RuleKey; title: string; window: boolean }>> = {
  in: [
    { key: "grace_in_minutes", title: "ผ่อนผันเวลาเข้างาน (นาที)", window: false },
    { key: "checkin_open_before_minutes", title: "เปิดเช็กอินก่อนเวลา (นาที)", window: true },
    { key: "checkin_open_after_minutes", title: "เปิดเช็กอินหลังเวลา (นาที)", window: true },
  ],
  out: [
    { key: "grace_out_minutes", title: "ผ่อนผันเวลาออกงาน (นาที)", window: false },
    { key: "checkout_open_before_minutes", title: "เปิดเช็กเอาต์ก่อนเวลา (นาที)", window: true },
    { key: "checkout_open_after_minutes", title: "เปิดเช็กเอาต์หลังเวลา (นาที)", window: true },
  ],
};

type Props = {
  direction: Direction;
  values: ShiftFormValues;
  onClose: () => void;
  onSave: (updates: Partial<ShiftFormValues>) => void;
};
export default function ShiftRuleModal({ direction, values, onClose, onSave }: Props) {
  const selected = rules[direction];
  const [draft, setDraft] = useState<Record<RuleKey, number>>(() => ({
    grace_in_minutes: values.grace_in_minutes,
    grace_out_minutes: values.grace_out_minutes,
    checkin_open_before_minutes: values.checkin_open_before_minutes,
    checkin_open_after_minutes: values.checkin_open_after_minutes,
    checkout_open_before_minutes: values.checkout_open_before_minutes,
    checkout_open_after_minutes: values.checkout_open_after_minutes,
  }));
  const [error, setError] = useState("");
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);
  const submit = () => {
    if (selected.some(({ key }) => !Number.isSafeInteger(draft[key]) || draft[key] < 0)) {
      setError("กรุณากรอกจำนวนนาทีเป็นเลขจำนวนเต็มตั้งแต่ 0 ขึ้นไป");
      return;
    }
    const update: Partial<ShiftFormValues> = {};
    for (const { key } of selected) update[key] = draft[key];
    onSave(update);
  };
  return createPortal(
    <div className={styles.overlay} onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className={styles.dialog} role="dialog" aria-modal="true" aria-labelledby="shift-rule-title">
        <header className={styles.header}>
          <div>
            <h2 id="shift-rule-title">{direction === "in" ? "กติกาเช็กอิน" : "กติกาเช็กเอาต์"}</h2>
            <p>กำหนดช่วงเวลาที่อนุญาตตามกะงาน</p>
          </div>
          <button type="button" onClick={onClose} className={styles.close} aria-label="ปิด"><X size={20} /></button>
        </header>
        <div className={styles.fields}>
          {selected.map(({ key, title, window }) => {
            const isSpecified = draft[key] > 0;
            return <div className={styles.field} key={key}>
              <label htmlFor={`shift-rule-${key}`}>{title}</label>
              {window ? <div className={styles.combined}>
                <select
                  aria-label={`${title} รูปแบบ`}
                  value={isSpecified ? "FIX" : "AUTO"}
                  onChange={event => setDraft(prev => ({ ...prev, [key]: event.target.value === "FIX" ? (prev[key] || 1) : 0 }))}
                >
                  <option value="FIX">กำหนด</option><option value="AUTO">ไม่กำหนด</option>
                </select>
                <input id={`shift-rule-${key}`} type="number" min="0" step="1"
                  value={draft[key]} disabled={!isSpecified}
                  onChange={event => setDraft(prev => ({ ...prev, [key]: Number(event.target.value) }))} />
              </div> : <input id={`shift-rule-${key}`} type="number" min="0" step="1"
                value={draft[key]}
                onChange={event => setDraft(prev => ({ ...prev, [key]: Number(event.target.value) }))} />}
            </div>;
          })}
        </div>
        {error && <DismissibleNotice className={styles.error} role="alert" message={error}>{error}</DismissibleNotice>}
        <footer className={styles.footer}>
          
<button
  type="button"
  className={styles.cancel}
  onClick={onClose}
  aria-label="ยกเลิก"
  title="ยกเลิก"
>
  <X size={19} aria-hidden="true" />
</button>
<button
  type="button"
  className={styles.save}
  onClick={submit}
  aria-label="บันทึกกติกา"
  title="บันทึกกติกา"
>
  <Check size={19} aria-hidden="true" />
</button>

        </footer>
      </div>
    </div>, document.body
  );
}
