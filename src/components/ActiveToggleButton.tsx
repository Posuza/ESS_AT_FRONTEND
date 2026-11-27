import type { InputHTMLAttributes } from "react";
import styles from "./ActiveToggleButton.module.css";

type Props = {
  checked: boolean;
  onChange: (checked: boolean) => void;
  onLabel?: string;
  offLabel?: string;
  ariaLabel?: string;
  disabled?: boolean;
  id?: string;
  name?: string;
  size?: "default" | "small";
  className?: string;
} & Pick<InputHTMLAttributes<HTMLInputElement>, "title">;

/** Reusable, controlled switch. Does not persist values or call APIs itself. */
export default function ActiveToggleButton({
  checked,
  onChange,
  onLabel = "เปิดใช้งาน",
  offLabel = "ปิดใช้งาน",
  ariaLabel,
  disabled = false,
  id,
  name,
  size = "default",
  className = "",
  title,
}: Props) {
  return (
    <label className={`${styles.root} ${size === "small" ? styles.small : ""} ${disabled ? styles.disabled : ""} ${className}`.trim()} title={title}>
      <span className={styles.text}>{checked ? onLabel : offLabel}</span>
      <input
        className={styles.input}
        type="checkbox"
        role="switch"
        aria-checked={checked}
        aria-label={ariaLabel || (checked ? onLabel : offLabel)}
        id={id}
        name={name}
        checked={checked}
        disabled={disabled}
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      <span className={styles.track} aria-hidden="true" />
    </label>
  );
}
