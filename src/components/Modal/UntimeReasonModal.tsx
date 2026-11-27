import { useEffect, useId, useRef, useState } from "react";
import { X } from "lucide-react";
import styles from "./UntimeReasonModal.module.css";

export type UntimeReasonProps = { open: boolean; value?: string; onCancel: () => void; onConfirm: (reason: string) => void };

export default function UntimeReasonModal({ open, value = "", onCancel, onConfirm, title }: UntimeReasonProps & { title: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const [reason, setReason] = useState("");
  useEffect(() => {
    if (open) { setReason(value); dialog.current?.showModal(); }
    else dialog.current?.close();
  }, [open, value]);
  return <dialog ref={dialog} className={styles.dialog} aria-labelledby={titleId} onCancel={(event) => { event.preventDefault(); onCancel(); }}>
    <form onSubmit={(event) => { event.preventDefault(); if (reason.trim()) onConfirm(reason.trim()); }}>
      <button type="button" className={styles.close} aria-label="ปิด" onClick={onCancel}><X size={20} /></button>
      <h2 id={titleId}>{title}</h2>
      <textarea autoFocus required maxLength={500} rows={5} aria-label={title} placeholder="ระบุเหตุผล..." value={reason} onChange={(event) => setReason(event.target.value)} />
      <footer><span>{reason.length}/500</span><button type="submit" disabled={!reason.trim()}>ยืนยันและดำเนินการต่อ</button></footer>
    </form>
  </dialog>;
}
