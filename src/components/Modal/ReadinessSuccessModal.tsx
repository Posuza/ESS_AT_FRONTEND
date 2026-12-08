import { useEffect, useId } from "react";
import { Check, X } from "lucide-react";
import styles from "./ReadinessSuccessModal.module.css";

type Props = {
  open: boolean;
  title?: string;
  message?: string;
  okText?: string;
  onOk: () => void;
  onClose: () => void;
};

export default function ReadinessSuccessModal({
  open,
  title = "บันทึกสำเร็จ",
  message = "บันทึกสถานะไม่พร้อมทำงานเรียบร้อยแล้ว",
  okText = "ตกลง",
  onOk,
  onClose,
}: Props) {
  const titleId = useId();
  const messageId = useId();
  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className={styles.backdrop}>
      <section
        className={styles.dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={messageId}
      >
        <button type="button" className={styles.close} aria-label="ปิดหน้าต่าง" title="ปิด" onClick={onClose}><X size={20} aria-hidden="true"/></button>
        <div className={styles.iconCircle} aria-hidden="true">
          <Check size={32} strokeWidth={3.5} />
        </div>

        <h2 id={titleId} className={styles.title}>
          {title}
        </h2>

        <p id={messageId} className={styles.message}>
          {message}
        </p>

        <button
          type="button"
          className={styles.confirmButton}
          onClick={onOk}
        >
          {okText}
        </button>
      </section>
    </div>
  );
}
