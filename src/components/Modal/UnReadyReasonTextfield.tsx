import mobileStyles from "./UnReadyReasonTextfield.module.css";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

type Props = {
  open: boolean;
  value: string;
  onCancel: () => void;
  onConfirm: (remark: string) => void;
  loading?: boolean;
  error?: string;
};

export default function UnReadyReasonTextfield({
  open,
  value,
  onCancel,
  onConfirm,
  loading = false,
  error = "",
}: Props) {
  const [draftRemark, setDraftRemark] = useState(value);

  useEffect(() => {
    if (open) setDraftRemark(value);
  }, [open, value]);

  useEffect(() => {
    if (!open) return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !loading) {
        onCancel();
      }
    };

    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, loading, onCancel]);

  const canConfirm = draftRemark.trim().length > 0;

  if (!open) return null;

  return (
    <div
      className={mobileStyles.backdrop}
      role="presentation"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !loading) {
          onCancel();
        }
      }}
    >
      <section
        className={mobileStyles.mobileDialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unready-reason-title"
      >
        <button
          className={mobileStyles.closeButton}
          type="button"
          aria-label="ปิด"
          title="ปิด"
          disabled={loading}
          onClick={onCancel}
        >
          <X size={19} />
        </button>

        <h2
          className={mobileStyles.title}
          id="unready-reason-title"
        >
          ต้องระบุสาเหตุที่ไม่พร้อมปฏิบัติงาน
        </h2>
        <textarea
          className={mobileStyles.remark}
          id="unready-remark"
          aria-label="เหตุผลที่ไม่พร้อมทำงาน"
          value={draftRemark}
          maxLength={500}
          rows={6}
          disabled={loading}
          onChange={(event) => setDraftRemark(event.target.value)}
          placeholder="ระบุเหตุผลที่ไม่พร้อมทำงานวันนี้..."
        />

        <div
          className={mobileStyles.footer}
        >
          <div className={mobileStyles.counter}>
            {draftRemark.length}/500
          </div>
          <button
            className={mobileStyles.confirmButton}
            type="button"
            data-loading={loading}
            disabled={loading || !canConfirm}
            onClick={() => onConfirm(draftRemark)}
          >
            {loading ? "กำลังบันทึก..." : "ยืนยัน(ไม่พร้อมปฏิบัติงาน)"}
          </button>
        </div>

        {error && (
          <p className={mobileStyles.error} role="alert">
            {error}
          </p>
        )}
      </section>
    </div>
  );
}
