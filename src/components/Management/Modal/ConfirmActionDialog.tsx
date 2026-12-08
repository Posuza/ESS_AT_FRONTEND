import { useEffect, useId, useRef } from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, Info, CircleAlert, X, CheckCircle2 } from "lucide-react";
import styles from "./ConfirmActionDialog.module.css";

type Props = {
  open: boolean;
  title: string;
  description: string;
  cancelLabel?: string;
  confirmLabel?: string;
  busy?: boolean;
  tone?: "warning" | "danger" | "info" | "error" | "success";
  appearance?: "default" | "auth";
  acknowledgeOnly?: boolean;
  dismissible?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
};

/** In-app confirmation, using the native dialog top layer for modal focus and inertness. */
export default function ConfirmActionDialog({
  open, title, description, cancelLabel = "Cancel", confirmLabel = "Confirm",
  busy = false, tone = "warning", appearance = "default", acknowledgeOnly = false, dismissible = true, onCancel, onConfirm,
}: Props) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const confirmRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    if (!dialog) return;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    dialog.showModal();
    document.body.style.overflow = "hidden";
    (acknowledgeOnly ? confirmRef : cancelRef).current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      document.body.style.overflow = previousOverflow;
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open, acknowledgeOnly]);

  if (!open) return null;

  return createPortal(
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      data-tone={tone}
      data-appearance={appearance}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      translate="no"
      onKeyDown={(event) => { if (event.key === "Escape") event.stopPropagation(); }}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy && dismissible) onCancel();
      }}
    >
      {dismissible && <button type="button" className={styles.close} disabled={busy} aria-label="ปิดหน้าต่าง" title="ปิด" onClick={onCancel}><X size={20} aria-hidden="true"/></button>}
      <div className={styles.content}>
        <span className={styles.icon} aria-hidden="true">{tone === "success" ? <CheckCircle2 size={24} /> : tone === "info" ? <Info size={24} /> : tone === "error" ? <CircleAlert size={24} /> : <AlertTriangle size={24} />}</span>
        <div className={styles.message}>
          <h2 id={titleId}>{title}</h2>
          <p id={descriptionId}>{description}</p>
        </div>
      </div>
      <div className={styles.actions}>
        {!acknowledgeOnly && <button ref={cancelRef} type="button" className={styles.cancel} disabled={busy} onClick={onCancel}>{cancelLabel}</button>}
        <button ref={confirmRef} type="button" className={styles.confirm} disabled={busy} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </dialog>,
    document.body,
  );
}
